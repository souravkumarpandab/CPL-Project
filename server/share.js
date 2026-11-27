import fs from 'fs';
import { Tunnel, bin, install } from 'cloudflared';

const PORT = Number(process.env.PORT || 3001);
const LOCAL_URL = `http://127.0.0.1:${PORT}`;

async function isServerUp() {
  for (const host of [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`]) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(`${host}/api/health`, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) return true;
    } catch {
      // try next host
    }
  }
  return false;
}

async function waitForServer(maxWaitMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    if (await isServerUp()) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function main() {
  if (!(await isServerUp())) {
    await import('./server.js');
    const ready = await waitForServer();
    if (!ready) {
      throw new Error(`Local server did not become ready on port ${PORT}.`);
    }
  }

  if (!fs.existsSync(bin)) {
    console.log('[CPL Share] Installing cloudflared tunnel binary...');
    await install(bin);
  }

  console.log(`[CPL Share] Opening public Cloudflare tunnel for ${LOCAL_URL}...`);
  const t = Tunnel.quick(LOCAL_URL, {
    '--protocol': 'http2',
    '--no-autoupdate': true,
    '--metrics': '127.0.0.1:0',
  });

  const shutdown = () => {
    try {
      t.stop();
    } catch {
      // ignore
    }
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  t.on('url', (url) => {
    console.log('');
    console.log('======================================================');
    console.log('CPL SEASON 8 AUCTION - PUBLIC SHAREABLE LINKS:');
    console.log(`Main App:      ${url}`);
    console.log(`Projector:     ${url}/?mode=projector`);
    console.log('======================================================');
    console.log('');
  });

  t.on('connected', (conn) => {
    console.log(`[CPL Share] Tunnel connected (${conn.location || 'edge'}).`);
  });

  t.on('error', (err) => {
    console.error('[CPL Share] Tunnel error:', err.message || err);
  });

  t.on('exit', (code) => {
    console.log(`[CPL Share] Tunnel exited with code ${code}`);
  });
}

main().catch((err) => {
  console.error('[CPL Share] Failed:', err);
  process.exit(1);
});
