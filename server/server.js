import crypto from 'crypto';
import cors from 'cors';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  clearLastOutcome,
  drawNextSixPlayers,
  getFullSnapshot,
  incrementCurrentBidAdmin,
  markCurrentPlayerSold,
  markCurrentPlayerUnsold,
  nextPlayerInBatch,
  pauseAuction,
  placeTeamBid,
  resetAuctionState,
  selectCategoryAndRound,
  selectStagePlayer,
  skipAndSwapRandomPlayer,
  startBiddingOnCurrentPlayer,
  startOrResumeAuction,
  undoLastAction,
} from './auctionEngine.js';
import {
  DATA_DIR,
  LOCAL_PHOTOS_DIR,
  LOGOS_DIR,
  PLAYER_PHOTOS_DIR,
  UPLOADS_DIR,
  db,
  getSetting,
  setSetting,
} from './db.js';
import { loadDemoPlayers } from './demoData.js';
import {
  TARGET_EXCEL_FILENAME,
  exportAuctionWorkbookBuffer,
  findDefaultExcelPath,
  importPlayersFromExcelBuffer,
  importPlayersFromExcelFile,
} from './excel.js';
import { detectFaceInFile } from './faceDetect.js';
import {
  extractGoogleDriveFileId,
  fetchAndCacheImage,
  findLocalFolderPhoto,
  getCachedFilePath,
} from './imageCache.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const app = express();
const PORT = Number(process.env.PORT || 3001);

const staticCacheOpts = { maxAge: '7d', etag: true };
app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use('/uploads', express.static(UPLOADS_DIR, staticCacheOpts));
app.use('/images', express.static(path.join(ROOT_DIR, 'images'), staticCacheOpts));
app.use('/player-photos', express.static(LOCAL_PHOTOS_DIR, staticCacheOpts));

// Persistent HMAC-signed Admin Session Tokens (survive server restarts & redeploys)
const revokedTokens = new Set();

function getAuthSigningKey() {
  let secret = process.env.AUTH_SECRET || getSetting('auth_secret', '');
  if (!secret) {
    secret = crypto.randomBytes(32).toString('hex');
    setSetting('auth_secret', secret);
  }
  const passcode = getSetting('admin_passcode', '2026');
  return `${secret}:${passcode}`;
}

function issueAdminToken() {
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', iat: Date.now(), nonce: crypto.randomBytes(8).toString('hex') })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getAuthSigningKey())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token) {
  if (!token || revokedTokens.has(token)) return false;
  const parts = String(token).split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', getAuthSigningKey())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!verifyAdminToken(token)) {
    return res.status(401).json({
      error: 'Administrator authentication required.',
      code: 'ADMIN_AUTH_REQUIRED',
    });
  }
  next();
}

// SSE clients for instant multi-window sync (Admin Console + Projector Screen)
const sseClients = new Set();

function broadcastSnapshot(reason = 'update') {
  const snapshot = getFullSnapshot();
  const payload = `event: snapshot\ndata: ${JSON.stringify({
    reason,
    snapshot,
  })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
  return snapshot;
}

// Multer setup for Excel and Team Logo uploads
const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

const logoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, LOGOS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase() || '.png';
    cb(null, `team-${req.params.id}-${Date.now()}${ext}`);
  },
});
const uploadLogo = multer({
  storage: logoStorage,
  limits: { fileSize: 8 * 1024 * 1024 },
});

const playerPhotoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, PLAYER_PHOTOS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '.jpg').toLowerCase() || '.jpg';
    const tag = req.params.id ? `player-${req.params.id}` : 'batch';
    cb(null, `${tag}-${Date.now()}-${Math.round(Math.random() * 1e4)}${ext}`);
  },
});
const uploadPlayerPhoto = multer({
  storage: playerPhotoStorage,
  limits: { fileSize: 12 * 1024 * 1024 },
});

async function applyFaceDetection(playerId, diskFilePath) {
  if (!diskFilePath || !fs.existsSync(diskFilePath)) return null;
  const face = await detectFaceInFile(diskFilePath);
  if (face && face.detected) {
    db.prepare(`
      UPDATE players
      SET face_cx = ?, face_cy = ?, face_zoom = ?, face_box_json = ?
      WHERE id = ?
    `).run(face.cx, face.cy, face.zoom || 1, JSON.stringify(face), playerId);
    return face;
  }
  return null;
}

function getDiskPathForPlayer(player) {
  if (player.photo_url?.startsWith('/uploads/players/')) {
    const p = path.join(PLAYER_PHOTOS_DIR, path.basename(player.photo_url));
    if (fs.existsSync(p)) return p;
  }
  if (player.photo_url?.startsWith('/player-photos/')) {
    const p = path.join(LOCAL_PHOTOS_DIR, decodeURIComponent(path.basename(player.photo_url)));
    if (fs.existsSync(p)) return p;
  }
  const localMatch = findLocalFolderPhoto(player);
  if (localMatch) return localMatch;
  return getCachedFilePath(player.photo_url);
}

// Auto-sync real-world Excel on startup from player data/ (imports new & updates changed fields safely)
function tryAutoImportDefaultExcel() {
  try {
    const excelPath = findDefaultExcelPath();
    if (excelPath) {
      const result = importPlayersFromExcelFile(excelPath);
      console.log(
        `[CPL] Synced ${result.totalPlayers} players (${result.imported} new, ${result.updated || 0} updated) from ${path.basename(excelPath)}`
      );
      const stateRow = db.prepare('SELECT current_batch_json FROM auction_state WHERE id = 1').get();
      if (stateRow && stateRow.current_batch_json === '[]') {
        drawNextSixPlayers();
      }
      return result;
    }
  } catch (err) {
    console.warn('[CPL] Auto-import skipped:', err.message);
  }
  return null;
}

tryAutoImportDefaultExcel();

// ----------------- ROUTES -----------------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, excelFound: Boolean(findDefaultExcelPath()) });
});

app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  sseClients.add(res);
  const initial = getFullSnapshot();
  res.write(
    `event: snapshot\ndata: ${JSON.stringify({
      reason: 'init',
      snapshot: initial,
    })}\n\n`
  );

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

app.get('/api/state', (_req, res) => {
  res.json({
    ...getFullSnapshot(),
    excelAvailableOnServer: Boolean(findDefaultExcelPath()),
    targetExcelFilename: TARGET_EXCEL_FILENAME,
  });
});

// Admin Auth
app.post('/api/auth/login', (req, res) => {
  const { passcode } = req.body || {};
  const expected = String(getSetting('admin_passcode', '2026')).trim();
  if (String(passcode || '').trim() !== expected) {
    return res.status(403).json({ error: 'Incorrect administrator passcode.' });
  }
  const token = issueAdminToken();
  res.json({ token });
});

app.post('/api/auth/verify', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  res.json({ valid: verifyAdminToken(token) });
});

app.post('/api/auth/logout', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (token) revokedTokens.add(token);
  res.json({ ok: true });
});

// Image Proxy + Offline Cache (handles Google Drive URLs reliably)
app.get('/api/image-proxy', async (req, res) => {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) return res.status(400).send('Missing url');

  if (rawUrl.startsWith('data:image/')) {
    const commaIdx = rawUrl.indexOf(',');
    if (commaIdx > -1) {
      const header = rawUrl.slice(5, commaIdx);
      const mime = header.split(';')[0] || 'image/svg+xml';
      const body = rawUrl.slice(commaIdx + 1);
      res.setHeader('Content-Type', mime);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.send(
        header.includes('base64')
          ? Buffer.from(body, 'base64')
          : decodeURIComponent(body)
      );
    }
  }

  const cached = await fetchAndCacheImage(rawUrl);
  if (!cached) {
    return res.status(404).send('Image unavailable');
  }
  res.setHeader('Content-Type', cached.contentType);
  res.setHeader('Cache-Control', 'public, max-age=604800');
  fs.createReadStream(cached.binPath).pipe(res);
});

// Pre-cache all player photos for offline venue safety & detect faces
app.post('/api/players/cache-photos', requireAdmin, async (_req, res) => {
  const players = db
    .prepare("SELECT * FROM players WHERE is_demo = 0")
    .all();
  let cachedCount = 0;
  let failedCount = 0;
  let facesDetected = 0;

  for (const p of players) {
    // 1. Check if photo exists locally in player data/photos/
    const localFile = findLocalFolderPhoto(p);
    if (localFile) {
      const relUrl = `/player-photos/${encodeURIComponent(path.basename(localFile))}`;
      db.prepare('UPDATE players SET photo_url = ? WHERE id = ?').run(relUrl, p.id);
      cachedCount++;
      const face = await applyFaceDetection(p.id, localFile);
      if (face) facesDetected++;
      continue;
    }

    if (!p.photo_url) {
      failedCount++;
      continue;
    }

    if (p.photo_url.startsWith('/uploads/') || p.photo_url.startsWith('/player-photos/')) {
      const diskPath = getDiskPathForPlayer(p);
      if (diskPath) {
        cachedCount++;
        const face = await applyFaceDetection(p.id, diskPath);
        if (face) facesDetected++;
      } else {
        failedCount++;
      }
      continue;
    }

    const result = await fetchAndCacheImage(p.photo_url);
    if (result) {
      cachedCount++;
      const face = await applyFaceDetection(p.id, result.binPath);
      if (face) facesDetected++;
    } else {
      failedCount++;
    }
  }
  const snapshot = broadcastSnapshot('cache_photos');
  res.json({ total: players.length, cachedCount, failedCount, facesDetected, snapshot });
});

// Detect faces on all available local/cached player photos
app.post('/api/players/detect-faces', requireAdmin, async (_req, res) => {
  const players = db.prepare('SELECT * FROM players WHERE is_demo = 0').all();
  let matchedLocal = 0;
  let facesDetected = 0;

  for (const p of players) {
    let diskPath = getDiskPathForPlayer(p);
    if (diskPath && !p.photo_url?.startsWith('/uploads/')) {
      const localFile = findLocalFolderPhoto(p);
      if (localFile && diskPath === localFile) {
        const relUrl = `/player-photos/${encodeURIComponent(path.basename(localFile))}`;
        db.prepare('UPDATE players SET photo_url = ? WHERE id = ?').run(relUrl, p.id);
        matchedLocal++;
      }
    }
    if (diskPath) {
      const face = await applyFaceDetection(p.id, diskPath);
      if (face) facesDetected++;
    }
  }

  const snapshot = broadcastSnapshot('detect_faces');
  res.json({ total: players.length, matchedLocal, facesDetected, snapshot });
});

// Update and store player photo crop/fit settings in database
app.put('/api/players/:id/photo-fit', requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    const player = db.prepare('SELECT id FROM players WHERE id = ?').get(id);
    if (!player) return res.status(404).json({ error: 'Player not found.' });

    const { face_cx, face_cy, face_zoom, face_fit_mode } = req.body || {};
    const cx = Math.max(0, Math.min(100, Number(face_cx ?? 50)));
    const cy = Math.max(0, Math.min(100, Number(face_cy ?? 22)));
    const zoom = Math.max(1, Math.min(3.5, Number(face_zoom ?? 1)));
    const fitMode = face_fit_mode === 'cover' ? 'cover' : 'contain';

    db.prepare(`
      UPDATE players
      SET face_cx = ?, face_cy = ?, face_zoom = ?, face_fit_mode = ?
      WHERE id = ?
    `).run(cx, cy, zoom, fitMode, id);

    res.json({ snapshot: broadcastSnapshot('player_photo_fit') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Upload a single player photo + detect face
app.post(
  '/api/players/:id/photo',
  requireAdmin,
  uploadPlayerPhoto.single('photo'),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      const player = db.prepare('SELECT * FROM players WHERE id = ?').get(id);
      if (!player) return res.status(404).json({ error: 'Player not found.' });
      if (!req.file) return res.status(400).json({ error: 'No photo uploaded.' });

      const photoUrl = `/uploads/players/${req.file.filename}`;
      db.prepare('UPDATE players SET photo_url = ? WHERE id = ?').run(photoUrl, id);
      const face = await applyFaceDetection(id, req.file.path);

      res.json({
        photoUrl,
        faceDetected: Boolean(face),
        snapshot: broadcastSnapshot('player_photo'),
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }
);

// Batch upload multiple player photos + auto-match by filename/Drive ID + detect faces
app.post(
  '/api/players/upload-photos-batch',
  requireAdmin,
  uploadPlayerPhoto.array('photos', 200),
  async (req, res) => {
    try {
      const files = req.files || [];
      if (!files.length) {
        return res.status(400).json({ error: 'Please select one or more image files.' });
      }
      const players = db.prepare('SELECT * FROM players WHERE is_demo = 0').all();
      let matched = 0;
      let facesDetected = 0;

      for (const file of files) {
        const orig = file.originalname || '';
        const base = path.parse(orig).name.toLowerCase();
        const normBase = base.replace(/[^a-z0-9]/g, '');

        const target = players.find((p) => {
          const driveId = extractGoogleDriveFileId(p.photo_url);
          if (driveId && orig.includes(driveId)) return true;
          if (p.serial_no && base.includes(p.serial_no.toLowerCase())) return true;
          const normName = String(p.full_name || '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '');
          return Boolean(
            normName &&
            normBase &&
            (normBase === normName ||
              normBase.includes(normName) ||
              normName.includes(normBase))
          );
        });

        if (target) {
          const photoUrl = `/uploads/players/${file.filename}`;
          db.prepare('UPDATE players SET photo_url = ? WHERE id = ?').run(
            photoUrl,
            target.id
          );
          matched++;
          const face = await applyFaceDetection(target.id, file.path);
          if (face) facesDetected++;
        }
      }

      const snapshot = broadcastSnapshot('batch_photos');
      res.json({
        uploaded: files.length,
        matched,
        facesDetected,
        snapshot,
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }
);

// Excel Import & Refresh
app.post(
  '/api/excel/upload',
  requireAdmin,
  uploadMemory.single('file'),
  (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Please select an .xlsx file.' });
      }
      // Also save a copy in server/data so Refresh works later
      const savePath = path.join(DATA_DIR, TARGET_EXCEL_FILENAME);
      fs.writeFileSync(savePath, req.file.buffer);

      const summary = importPlayersFromExcelBuffer(
        req.file.buffer,
        req.file.originalname
      );
      const snapshot = broadcastSnapshot('excel_import');
      res.json({ summary, snapshot });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }
);

app.post('/api/excel/refresh', requireAdmin, (_req, res) => {
  try {
    const excelPath = findDefaultExcelPath();
    if (!excelPath) {
      return res.status(404).json({
        error: `Excel file not found. Place "${TARGET_EXCEL_FILENAME}" in server/data/ or upload it directly.`,
      });
    }
    const summary = importPlayersFromExcelFile(excelPath);
    const snapshot = broadcastSnapshot('excel_refresh');
    res.json({ summary, snapshot });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/demo/load', requireAdmin, (_req, res) => {
  try {
    const result = loadDemoPlayers();
    const snapshot = broadcastSnapshot('demo_loaded');
    res.json({ result, snapshot });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/excel/export', (_req, res) => {
  const buf = exportAuctionWorkbookBuffer();
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="CPL-Season8-Auction-Results-${stamp}.xlsx"`
  );
  res.send(buf);
});

// Auction Controls
app.post('/api/auction/start', requireAdmin, (_req, res) => {
  try {
    startOrResumeAuction('Start');
    res.json({ snapshot: broadcastSnapshot('start') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/pause', requireAdmin, (_req, res) => {
  try {
    pauseAuction();
    res.json({ snapshot: broadcastSnapshot('pause') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/resume', requireAdmin, (_req, res) => {
  try {
    startOrResumeAuction('Resume');
    res.json({ snapshot: broadcastSnapshot('resume') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/category', requireAdmin, (req, res) => {
  try {
    const { category, roundMode } = req.body || {};
    selectCategoryAndRound({ category, roundMode });
    res.json({ snapshot: broadcastSnapshot('category') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/draw-six', requireAdmin, (_req, res) => {
  try {
    drawNextSixPlayers();
    res.json({ snapshot: broadcastSnapshot('draw_six') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/select-player', requireAdmin, (req, res) => {
  try {
    const { playerId } = req.body || {};
    selectStagePlayer(Number(playerId));
    res.json({ snapshot: broadcastSnapshot('select_player') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/start-bidding', requireAdmin, (_req, res) => {
  try {
    startBiddingOnCurrentPlayer();
    res.json({ snapshot: broadcastSnapshot('start_bidding') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/bid', requireAdmin, (req, res) => {
  try {
    const { teamId } = req.body || {};
    placeTeamBid(Number(teamId));
    res.json({ snapshot: broadcastSnapshot('bid') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/increment-bid', requireAdmin, (_req, res) => {
  try {
    incrementCurrentBidAdmin();
    res.json({ snapshot: broadcastSnapshot('increment_bid') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/sold', requireAdmin, (_req, res) => {
  try {
    markCurrentPlayerSold();
    res.json({ snapshot: broadcastSnapshot('sold') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/unsold', requireAdmin, (_req, res) => {
  try {
    markCurrentPlayerUnsold();
    res.json({ snapshot: broadcastSnapshot('unsold') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/next-player', requireAdmin, (_req, res) => {
  try {
    nextPlayerInBatch();
    res.json({ snapshot: broadcastSnapshot('next_player') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/skip-player', requireAdmin, (_req, res) => {
  try {
    skipAndSwapRandomPlayer();
    res.json({ snapshot: broadcastSnapshot('skip_player') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/clear-outcome', requireAdmin, (_req, res) => {
  try {
    clearLastOutcome();
    res.json({ snapshot: broadcastSnapshot('clear_outcome') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/undo', requireAdmin, (_req, res) => {
  try {
    const result = undoLastAction();
    const snapshot = broadcastSnapshot('undo');
    res.json({ undone: result.undone, snapshot });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/auction/reset', requireAdmin, (req, res) => {
  try {
    const { clearPlayers } = req.body || {};
    resetAuctionState({ clearPlayers: Boolean(clearPlayers) });
    res.json({ snapshot: broadcastSnapshot('reset') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Teams management
app.put('/api/teams/:id', requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(id);
    if (!team) return res.status(404).json({ error: 'Team not found' });

    const { name, short_name, color, initial_budget } = req.body || {};
    const nextName = String(name ?? team.name).trim() || team.name;
    const nextShort =
      String(short_name ?? team.short_name).trim().toUpperCase().slice(0, 5) ||
      team.short_name;
    const nextColor = String(color ?? team.color).trim() || team.color;
    const nextBudget =
      initial_budget !== undefined
        ? Math.max(0, Number(initial_budget) || 0)
        : team.initial_budget;

    const spentSoFar = team.initial_budget - team.remaining_purse;
    const nextRemaining = nextBudget - spentSoFar;
    if (nextRemaining < 0) {
      return res.status(400).json({
        error: `Budget cannot be lower than already spent amount (₹${spentSoFar}).`,
      });
    }

    db.prepare(`
      UPDATE teams
      SET name = ?, short_name = ?, color = ?, initial_budget = ?, remaining_purse = ?
      WHERE id = ?
    `).run(nextName, nextShort, nextColor, nextBudget, nextRemaining, id);

    res.json({ snapshot: broadcastSnapshot('team_updated') });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post(
  '/api/teams/:id/logo',
  requireAdmin,
  uploadLogo.single('logo'),
  (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!req.file) {
        return res.status(400).json({ error: 'No logo file uploaded.' });
      }
      const logoUrl = `/uploads/logos/${req.file.filename}`;
      db.prepare('UPDATE teams SET logo_url = ? WHERE id = ?').run(logoUrl, id);
      res.json({ logoUrl, snapshot: broadcastSnapshot('team_logo') });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }
);

// Settings
app.put('/api/settings', requireAdmin, (req, res) => {
  try {
    const {
      base_price,
      bid_increment,
      default_team_budget,
      league_title,
      season_label,
      new_admin_passcode,
    } = req.body || {};

    if (base_price !== undefined && Number(base_price) > 0) {
      const bp = Math.round(Number(base_price));
      setSetting('base_price', bp);
      db.prepare("UPDATE players SET base_price = ? WHERE status = 'AVAILABLE'").run(bp);
    }
    if (bid_increment !== undefined && Number(bid_increment) > 0) {
      setSetting('bid_increment', Math.round(Number(bid_increment)));
    }
    if (default_team_budget !== undefined && Number(default_team_budget) >= 0) {
      const budgetVal = Math.round(Number(default_team_budget));
      setSetting('default_team_budget', budgetVal);
      if (req.body.apply_budget_to_all) {
        const allTeams = db.prepare('SELECT * FROM teams').all();
        const upd = db.prepare(
          'UPDATE teams SET initial_budget = ?, remaining_purse = ? WHERE id = ?'
        );
        for (const t of allTeams) {
          const spent = t.initial_budget - t.remaining_purse;
          if (budgetVal >= spent) {
            upd.run(budgetVal, budgetVal - spent, t.id);
          }
        }
      }
    }
    if (league_title) setSetting('league_title', String(league_title).trim());
    if (season_label) setSetting('season_label', String(season_label).trim());
    let newToken = null;
    if (new_admin_passcode && String(new_admin_passcode).trim().length >= 3) {
      setSetting('admin_passcode', String(new_admin_passcode).trim());
      newToken = issueAdminToken();
    }

    res.json({
      snapshot: broadcastSnapshot('settings'),
      ...(newToken ? { token: newToken } : {}),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Serve built React app in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`CPL Season 8 Auction Server listening on http://localhost:${PORT}`);
});
