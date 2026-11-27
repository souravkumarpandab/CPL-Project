export function extractDriveId(url) {
  if (!url || typeof url !== 'string') return null;
  const patterns = [
    /[?&]id=([a-zA-Z0-9_-]{15,})/,
    /\/file\/d\/([a-zA-Z0-9_-]{15,})/,
    /\/d\/([a-zA-Z0-9_-]{15,})/,
    /googleusercontent\.com\/d\/([a-zA-Z0-9_-]{15,})/,
  ];
  for (const re of patterns) {
    const m = url.trim().match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

/**
 * Returns ordered candidate URLs for fast loading:
 * - Local/cached images load straight from our server (<10ms).
 * - Uncached Google Drive images use right-sized Drive thumbnails (w400 for cards, w900 for stage)
 *   directly first so we don't stall waiting for server-side proxy retries.
 */
export function getPhotoCandidates(rawUrl, { cached = false, large = false } = {}) {
  if (!rawUrl || typeof rawUrl !== 'string') return [];
  const trimmed = rawUrl.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('/')) {
    return [trimmed];
  }

  const proxyUrl = `/api/image-proxy?url=${encodeURIComponent(trimmed)}`;
  if (cached) {
    return [proxyUrl];
  }

  const size = large ? 'w900' : 'w400';
  const driveId = extractDriveId(trimmed);
  if (driveId) {
    return [
      `https://drive.google.com/thumbnail?id=${driveId}&sz=${size}`,
      `https://lh3.googleusercontent.com/d/${driveId}=${size}`,
      `https://drive.google.com/uc?export=view&id=${driveId}`,
      proxyUrl,
    ];
  }
  return [trimmed, proxyUrl];
}
