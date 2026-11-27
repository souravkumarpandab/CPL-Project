import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { IMAGE_CACHE_DIR, LOCAL_PHOTOS_DIR } from './db.js';

/**
 * Extract a Google Drive file ID from common Google Drive / Google Forms URLs.
 */
export function extractGoogleDriveFileId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const firstPart = rawUrl.split(/[\s,]+/).find((s) => s.startsWith('http')) || rawUrl;
  const trimmed = firstPart.trim();
  if (!trimmed) return null;

  const patterns = [
    /[?&]id=([a-zA-Z0-9_-]{15,})/,
    /\/file\/d\/([a-zA-Z0-9_-]{15,})/,
    /\/d\/([a-zA-Z0-9_-]{15,})/,
    /googleusercontent\.com\/d\/([a-zA-Z0-9_-]{15,})/,
  ];

  for (const re of patterns) {
    const match = trimmed.match(re);
    if (match && match[1]) return match[1];
  }
  return null;
}

/**
 * Convert raw photograph URL (especially Google Drive links) into candidate fetch URLs.
 */
export function buildCandidatePhotoUrls(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return [];
  const trimmed = rawUrl.trim();
  if (!trimmed) return [];

  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    return [
      `https://drive.google.com/thumbnail?id=${driveId}&sz=w900`,
      `https://lh3.googleusercontent.com/d/${driveId}=w900`,
      `https://drive.google.com/uc?export=view&id=${driveId}`,
    ];
  }

  return [trimmed];
}

const negativeCache = new Map();
const NEGATIVE_TTL_MS = 10 * 60 * 1000;

export function getDisplayPhotoUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    return `https://drive.google.com/thumbnail?id=${driveId}&sz=w900`;
  }
  return trimmed;
}

function hashUrl(url) {
  return crypto.createHash('sha256').update(url).digest('hex').slice(0, 24);
}

function getCachedFile(hash) {
  const metaPath = path.join(IMAGE_CACHE_DIR, `${hash}.json`);
  const binPath = path.join(IMAGE_CACHE_DIR, `${hash}.bin`);
  if (fs.existsSync(metaPath) && fs.existsSync(binPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      return { binPath, contentType: meta.contentType || 'image/jpeg' };
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Fetch and cache an image locally on disk so offline / unstable venue Wi-Fi never breaks photos.
 */
export async function fetchAndCacheImage(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const hash = hashUrl(trimmed);
  const existing = getCachedFile(hash);
  if (existing) {
    return existing;
  }

  const failedAt = negativeCache.get(hash);
  if (failedAt && Date.now() - failedAt < NEGATIVE_TTL_MS) {
    return null;
  }

  const candidates = buildCandidatePhotoUrls(trimmed);
  for (const candidate of candidates) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(candidate, {
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        },
      });
      clearTimeout(timeout);

      // If Google Drive redirects to Sign-In, stop retrying other Drive endpoints immediately
      if (res.url && res.url.includes('accounts.google.com')) {
        negativeCache.set(hash, Date.now());
        return null;
      }

      if (!res.ok) continue;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) continue;

      const arrayBuf = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      if (buffer.length < 250) continue;

      const binPath = path.join(IMAGE_CACHE_DIR, `${hash}.bin`);
      const metaPath = path.join(IMAGE_CACHE_DIR, `${hash}.json`);
      fs.writeFileSync(binPath, buffer);
      fs.writeFileSync(
        metaPath,
        JSON.stringify({ url: trimmed, resolvedFrom: candidate, contentType })
      );
      negativeCache.delete(hash);
      return { binPath, contentType };
    } catch {
      // Try next candidate URL
    }
  }
  negativeCache.set(hash, Date.now());
  return null;
}

export function isImageCached(rawUrl) {
  if (!rawUrl) return false;
  return Boolean(getCachedFile(hashUrl(rawUrl.trim())));
}

export function getCachedFilePath(rawUrl) {
  if (!rawUrl) return null;
  const cached = getCachedFile(hashUrl(rawUrl.trim()));
  return cached ? cached.binPath : null;
}

export function findLocalFolderPhoto(player) {
  if (!fs.existsSync(LOCAL_PHOTOS_DIR)) return null;
  const files = fs.readdirSync(LOCAL_PHOTOS_DIR).filter((f) =>
    /\.(jpe?g|png|webp|gif)$/i.test(f)
  );
  if (!files.length) return null;

  const driveId = extractGoogleDriveFileId(player.photo_url);
  const normName = String(player.full_name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const normSerial = String(player.serial_no || '').toLowerCase();

  for (const file of files) {
    const base = path.parse(file).name.toLowerCase();
    const normBase = base.replace(/[^a-z0-9]/g, '');
    if (driveId && file.includes(driveId)) {
      return path.join(LOCAL_PHOTOS_DIR, file);
    }
    if (normSerial && base.includes(normSerial)) {
      return path.join(LOCAL_PHOTOS_DIR, file);
    }
    if (normName && normBase && (normBase === normName || normBase.includes(normName) || normName.includes(normBase))) {
      return path.join(LOCAL_PHOTOS_DIR, file);
    }
  }
  return null;
}
