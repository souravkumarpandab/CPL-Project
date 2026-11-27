import fs from 'fs';
import path from 'path';
import XLSX from 'xlsx';
import { fileURLToPath } from 'url';
import { CATEGORIES, DATA_DIR, db, getSetting } from './db.js';
import { getDisplayPhotoUrl } from './imageCache.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PLAYER_DATA_DIR = path.join(ROOT_DIR, 'player data');

export const TARGET_EXCEL_FILENAME =
  'CHANDAN PREMIER LEAGUE (CPL) – DEULATARA Season 8 – Player Registration Form (Responses).xlsx';

export function findDefaultExcelPath() {
  const candidates = [
    path.join(PLAYER_DATA_DIR, TARGET_EXCEL_FILENAME),
    path.join(DATA_DIR, TARGET_EXCEL_FILENAME),
    path.join(ROOT_DIR, TARGET_EXCEL_FILENAME),
  ];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }

  // Fallback: look for any matching CPL / Registration .xlsx in player data/, data/, or root
  for (const dir of [PLAYER_DATA_DIR, DATA_DIR, ROOT_DIR]) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.xlsx'));
    const preferred = files.find(
      (f) =>
        !f.startsWith('~$') &&
        (f.toLowerCase().includes('chandan') ||
          f.toLowerCase().includes('cpl') ||
          f.toLowerCase().includes('registration'))
    );
    if (preferred) return path.join(dir, preferred);
  }

  return null;
}

export function normalizeCategory(raw) {
  const str = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');

  if (!str) return 'Batsman';

  // Check Wicket Keeper BEFORE Batsman so "Wicket Keeper Batsman" matches cleanly
  if (
    str.includes('wicket') ||
    str.includes('keeper') ||
    str === 'wk' ||
    str.includes('wk ')
  ) {
    return 'Wicket Keeper Batsman';
  }
  if (str.includes('all round') || str.includes('allround')) {
    return 'All-Rounder';
  }
  if (str.includes('bowl')) {
    return 'Bowler';
  }
  if (str.includes('bat')) {
    return 'Batsman';
  }
  return 'Batsman';
}

function normalizeHeader(h) {
  return String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findColumnKey(rowKeys, aliases) {
  const normalizedMap = new Map();
  for (const k of rowKeys) {
    normalizedMap.set(normalizeHeader(k), k);
  }
  for (const alias of aliases) {
    if (normalizedMap.has(alias)) return normalizedMap.get(alias);
  }
  for (const [norm, orig] of normalizedMap.entries()) {
    for (const alias of aliases) {
      if (norm.includes(alias)) return orig;
    }
  }
  return null;
}

function normalizeMobile(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function normalizeName(raw) {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function importPlayersFromExcelBuffer(buffer, sourceName = 'uploaded.xlsx') {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('Excel workbook contains no sheets.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  if (!rows.length) {
    throw new Error('Excel sheet has no player rows.');
  }

  const sampleKeys = Object.keys(rows[0]);
  const nameKey = findColumnKey(sampleKeys, [
    'full name',
    'player name',
    'name',
  ]);
  const mobileKey = findColumnKey(sampleKeys, [
    'mobile number',
    'mobile no',
    'mobile',
    'phone number',
    'contact number',
    'whatsapp',
    'phone',
  ]);
  const ageKey = findColumnKey(sampleKeys, ['age', 'player age']);
  const typeKey = findColumnKey(sampleKeys, [
    'select your player type',
    'player type',
    'category',
    'role',
    'playing role',
  ]);
  const photoKey = findColumnKey(sampleKeys, [
    'upload your recent photograph',
    'recent photograph',
    'photograph',
    'photo',
    'image',
    'picture',
  ]);
  const availabilityKey = findColumnKey(sampleKeys, [
    'available and committed',
    'availability',
    'commit to playing',
  ]);

  if (!nameKey || !typeKey) {
    throw new Error(
      `Required Excel columns missing. Found columns: ${sampleKeys.join(', ')}`
    );
  }

  const basePrice = Number(getSetting('base_price', '50')) || 50;

  // Remove any temporary demo players when importing real Excel data
  const demoCount = db
    .prepare('SELECT COUNT(*) AS c FROM players WHERE is_demo = 1')
    .get().c;
  if (demoCount > 0) {
    db.prepare('DELETE FROM players WHERE is_demo = 1').run();
    db.prepare(`
      UPDATE auction_state
      SET current_batch_json = '[]', current_player_id = NULL, leading_team_id = NULL,
          bidding_active = 0, last_outcome_json = NULL
      WHERE id = 1
    `).run();
  }

  const existingPlayers = db
    .prepare('SELECT id, full_name, mobile_number, age, dedup_key, serial_no FROM players')
    .all();

  const existingMobiles = new Set();
  const existingNameAge = new Set();
  const existingDedupKeys = new Set();

  for (const p of existingPlayers) {
    existingDedupKeys.add(p.dedup_key);
    if (p.mobile_number) existingMobiles.add(normalizeMobile(p.mobile_number));
    existingNameAge.add(
      `${p.full_name.toLowerCase().trim()}|${p.age ?? ''}`
    );
  }

  let nextIndex = existingPlayers.length + 1;
  let imported = 0;
  let updated = 0;
  let duplicatesSkipped = 0;
  let invalidSkipped = 0;
  const skippedNames = [];

  const insertStmt = db.prepare(`
    INSERT INTO players (
      serial_no, full_name, mobile_number, age, category, raw_category,
      photo_url, availability, dedup_key, status, base_price, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE', ?, 0)
  `);

  const updateExistingStmt = db.prepare(`
    UPDATE players
    SET full_name = ?,
        age = COALESCE(?, age),
        category = ?,
        raw_category = ?,
        availability = COALESCE(NULLIF(?, ''), availability),
        photo_url = CASE
          WHEN photo_url LIKE '/uploads/%' OR photo_url LIKE '/player-photos/%' THEN photo_url
          ELSE COALESCE(NULLIF(?, ''), photo_url)
        END
    WHERE dedup_key = ?
  `);

  db.exec('BEGIN');
  try {
    for (const row of rows) {
      const fullName = normalizeName(row[nameKey]);
      if (!fullName) {
        invalidSkipped++;
        continue;
      }

      const rawMobile = mobileKey ? String(row[mobileKey] || '').trim() : '';
      const normMobile = normalizeMobile(rawMobile);
      const parsedAge = ageKey ? parseInt(String(row[ageKey] || '').trim(), 10) : null;
      const age = Number.isFinite(parsedAge) && parsedAge > 0 && parsedAge < 100 ? parsedAge : null;
      const rawCategory = String(row[typeKey] || '').trim();
      const category = normalizeCategory(rawCategory);
      const rawPhoto = photoKey ? String(row[photoKey] || '').trim() : '';
      const rawAvail = availabilityKey ? String(row[availabilityKey] || '').trim() : '';

      const nameAgeKey = `${fullName.toLowerCase()}|${age ?? ''}`;
      const dedupKey = normMobile
        ? `mob:${normMobile}`
        : `name:${fullName.toLowerCase()}|age:${age ?? ''}|cat:${category}`;

      const isDuplicate =
        existingDedupKeys.has(dedupKey) ||
        (normMobile && existingMobiles.has(normMobile)) ||
        existingNameAge.has(nameAgeKey);

      if (isDuplicate) {
        duplicatesSkipped++;
        skippedNames.push(fullName);
        if (existingDedupKeys.has(dedupKey)) {
          updateExistingStmt.run(
            fullName,
            age,
            category,
            rawCategory,
            rawAvail,
            rawPhoto,
            dedupKey
          );
          updated++;
        }
        continue;
      }

      const serialNo = `CPL-${String(nextIndex).padStart(3, '0')}`;
      nextIndex++;

      insertStmt.run(
        serialNo,
        fullName,
        rawMobile || null,
        age,
        category,
        rawCategory,
        rawPhoto || null,
        rawAvail || null,
        dedupKey,
        basePrice
      );

      existingDedupKeys.add(dedupKey);
      if (normMobile) existingMobiles.add(normMobile);
      existingNameAge.add(nameAgeKey);
      imported++;
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const totalPlayers = db.prepare('SELECT COUNT(*) AS c FROM players').get().c;
  const categoryCounts = {};
  for (const cat of CATEGORIES) {
    categoryCounts[cat] = db
      .prepare('SELECT COUNT(*) AS c FROM players WHERE category = ?')
      .get(cat).c;
  }

  return {
    sourceName,
    sheetName,
    totalRowsInSheet: rows.length,
    imported,
    updated,
    duplicatesSkipped,
    invalidSkipped,
    skippedNames: skippedNames.slice(0, 20),
    totalPlayers,
    categoryCounts,
  };
}

export function importPlayersFromExcelFile(filePath) {
  const buffer = fs.readFileSync(filePath);
  return importPlayersFromExcelBuffer(buffer, path.basename(filePath));
}

export function exportAuctionWorkbookBuffer() {
  const wb = XLSX.utils.book_new();

  const teams = db.prepare('SELECT * FROM teams ORDER BY slot ASC').all();
  const players = db
    .prepare(`
      SELECT p.*, t.name AS sold_team_name, t.short_name AS sold_team_short
      FROM players p
      LEFT JOIN teams t ON p.sold_team_id = t.id
      ORDER BY p.id ASC
    `)
    .all();
  const transactions = db
    .prepare('SELECT * FROM bid_transactions ORDER BY id ASC')
    .all();

  const soldPlayers = players.filter((p) => p.status === 'SOLD');
  const unsoldPlayers = players.filter((p) => p.status === 'UNSOLD');
  const remainingPlayers = players.filter(
    (p) => p.status === 'AVAILABLE' || p.status === 'LIVE_BIDDING'
  );

  // Sheet 1: Summary
  const totalSpent = soldPlayers.reduce((sum, p) => sum + (p.sold_price || 0), 0);
  const summaryRows = [
    { Metric: 'League', Value: getSetting('league_title') },
    { Metric: 'Season', Value: getSetting('season_label') },
    { Metric: 'Exported At', Value: new Date().toISOString() },
    { Metric: 'Total Registered Players', Value: players.length },
    { Metric: 'Total Players Sold', Value: soldPlayers.length },
    { Metric: 'Total Players Unsold', Value: unsoldPlayers.length },
    { Metric: 'Remaining Players', Value: remainingPlayers.length },
    { Metric: 'Total Auction Spending (₹)', Value: totalSpent },
    {},
    { Metric: '--- TEAM SUMMARY ---', Value: '' },
    ...teams.map((t) => {
      const squad = soldPlayers.filter((p) => p.sold_team_id === t.id);
      return {
        Metric: `${t.name} (${t.short_name})`,
        Value: `Players: ${squad.length} | Spent: ₹${
          t.initial_budget - t.remaining_purse
        } | Remaining: ₹${t.remaining_purse} / ₹${t.initial_budget}`,
      };
    }),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(summaryRows),
    'Auction Summary'
  );

  // Sheet 2: Sold Players
  const soldRows = soldPlayers.map((p) => ({
    'Serial No': p.serial_no,
    'Full Name': p.full_name,
    Age: p.age ?? '',
    Category: p.category,
    'Mobile Number': p.mobile_number ?? '',
    'Base Price (₹)': p.base_price,
    'Sold Price (₹)': p.sold_price ?? 0,
    Team: p.sold_team_name ?? '',
    'Auction Round': p.auction_round,
    'Auctioned At': p.auctioned_at ?? '',
    'Photo URL': getDisplayPhotoUrl(p.photo_url) ?? '',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      soldRows.length ? soldRows : [{ Info: 'No players sold yet' }]
    ),
    'Sold Players'
  );

  // Sheet 3: Unsold Players
  const unsoldRows = unsoldPlayers.map((p) => ({
    'Serial No': p.serial_no,
    'Full Name': p.full_name,
    Age: p.age ?? '',
    Category: p.category,
    'Mobile Number': p.mobile_number ?? '',
    'Base Price (₹)': p.base_price,
    'Photo URL': getDisplayPhotoUrl(p.photo_url) ?? '',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      unsoldRows.length ? unsoldRows : [{ Info: 'No unsold players' }]
    ),
    'Unsold Players'
  );

  // Sheet 4: Team Squads
  const squadRows = [];
  for (const t of teams) {
    const squad = soldPlayers.filter((p) => p.sold_team_id === t.id);
    if (!squad.length) {
      squadRows.push({
        Team: t.name,
        'Initial Budget (₹)': t.initial_budget,
        'Remaining Purse (₹)': t.remaining_purse,
        'Serial No': '-',
        'Player Name': 'No players purchased',
        Category: '-',
        Age: '-',
        'Price (₹)': 0,
      });
    } else {
      for (const p of squad) {
        squadRows.push({
          Team: t.name,
          'Initial Budget (₹)': t.initial_budget,
          'Remaining Purse (₹)': t.remaining_purse,
          'Serial No': p.serial_no,
          'Player Name': p.full_name,
          Category: p.category,
          Age: p.age ?? '',
          'Price (₹)': p.sold_price ?? 0,
        });
      }
    }
  }
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(squadRows),
    'Team Squads'
  );

  // Sheet 5: Bid History
  const txRows = transactions.map((tx) => ({
    ID: tx.id,
    Timestamp: tx.created_at,
    Round: tx.round_mode,
    Action: tx.action_type,
    Player: tx.player_name,
    Category: tx.category,
    Team: tx.team_name ?? '-',
    'Amount (₹)': tx.amount ?? '-',
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(
      txRows.length ? txRows : [{ Info: 'No transactions recorded yet' }]
    ),
    'Bid History'
  );

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}
