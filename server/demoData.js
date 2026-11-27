import { db, getSetting } from './db.js';

const DEMO_PLAYERS = [
  // Batsmen (8)
  { name: 'Arjun Chatterjee', age: 24, cat: 'Batsman', mobile: '9830100001' },
  { name: 'Sourav Mondal', age: 26, cat: 'Batsman', mobile: '9830100002' },
  { name: 'Rohan Das', age: 22, cat: 'Batsman', mobile: '9830100003' },
  { name: 'Anirban Sen', age: 28, cat: 'Batsman', mobile: '9830100004' },
  { name: 'Subhajit Roy', age: 23, cat: 'Batsman', mobile: '9830100005' },
  { name: 'Koushik Banerjee', age: 27, cat: 'Batsman', mobile: '9830100006' },
  { name: 'Dipankar Ghosh', age: 25, cat: 'Batsman', mobile: '9830100007' },
  { name: 'Prasenjit Sarkar', age: 29, cat: 'Batsman', mobile: '9830100008' },
  // Bowlers (8)
  { name: 'Bikramjit Jana', age: 25, cat: 'Bowler', mobile: '9830100009' },
  { name: 'Tanmoy Halder', age: 21, cat: 'Bowler', mobile: '9830100010' },
  { name: 'Sayan Mukherjee', age: 24, cat: 'Bowler', mobile: '9830100011' },
  { name: 'Debashis Naskar', age: 27, cat: 'Bowler', mobile: '9830100012' },
  { name: 'Abhijit Patra', age: 23, cat: 'Bowler', mobile: '9830100013' },
  { name: 'Suvojit Pal', age: 26, cat: 'Bowler', mobile: '9830100014' },
  { name: 'Ritwik Maity', age: 22, cat: 'Bowler', mobile: '9830100015' },
  { name: 'Chiranjit Dey', age: 28, cat: 'Bowler', mobile: '9830100016' },
  // All-Rounders (8)
  { name: 'Soumyadeep Paul', age: 25, cat: 'All-Rounder', mobile: '9830100017' },
  { name: 'Kaustav Chakraborty', age: 24, cat: 'All-Rounder', mobile: '9830100018' },
  { name: 'Arijit Bera', age: 27, cat: 'All-Rounder', mobile: '9830100019' },
  { name: 'Suman Karmakar', age: 23, cat: 'All-Rounder', mobile: '9830100020' },
  { name: 'Niladri Biswas', age: 26, cat: 'All-Rounder', mobile: '9830100021' },
  { name: 'Tamal Hazra', age: 22, cat: 'All-Rounder', mobile: '9830100022' },
  { name: 'Indrajit Manna', age: 29, cat: 'All-Rounder', mobile: '9830100023' },
  { name: 'Pritam Adhikary', age: 21, cat: 'All-Rounder', mobile: '9830100024' },
  // Wicket Keeper Batsmen (7)
  { name: 'Sagarika... wait no', age: 24, cat: 'Wicket Keeper Batsman', mobile: '9830100025' },
].map((p, idx) =>
  idx === 24 ? { name: 'Sayantan Dutta', age: 24, cat: 'Wicket Keeper Batsman', mobile: '9830100025' } : p
);

DEMO_PLAYERS.push(
  { name: 'Rishav Mitra', age: 22, cat: 'Wicket Keeper Batsman', mobile: '9830100026' },
  { name: 'Tathagata Bose', age: 26, cat: 'Wicket Keeper Batsman', mobile: '9830100027' },
  { name: 'Mayukh Guha', age: 25, cat: 'Wicket Keeper Batsman', mobile: '9830100028' },
  { name: 'Aniket Poddar', age: 23, cat: 'Wicket Keeper Batsman', mobile: '9830100029' },
  { name: 'Joydeep Kundu', age: 27, cat: 'Wicket Keeper Batsman', mobile: '9830100030' },
  { name: 'Swarnendu Saha', age: 21, cat: 'Wicket Keeper Batsman', mobile: '9830100031' }
);

function buildPortraitSvgDataUri(name, serial, cat) {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const palette = {
    Batsman: ['#1e3a8a', '#eab308'],
    Bowler: ['#7f1d1d', '#f97316'],
    'All-Rounder': ['#064e3b', '#10b981'],
    'Wicket Keeper Batsman': ['#4c1d95', '#a855f7'],
  };
  const [bg, accent] = palette[cat] || ['#0f172a', '#eab308'];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 480">
    <defs>
      <radialGradient id="g" cx="50%" cy="35%" r="70%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="${bg}" stop-opacity="1"/>
      </radialGradient>
    </defs>
    <rect width="400" height="480" fill="#070d1f"/>
    <rect width="400" height="480" fill="url(#g)"/>
    <circle cx="200" cy="175" r="78" fill="#0b132b" stroke="${accent}" stroke-width="4"/>
    <path d="M75 430 C75 315 325 315 325 430 Z" fill="#0b132b" stroke="${accent}" stroke-width="4"/>
    <text x="200" y="196" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="56" fill="#ffffff">${initials}</text>
    <text x="200" y="458" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="18" fill="${accent}">${serial} • DEMO PLAYER</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function loadDemoPlayers() {
  const existingCount = db.prepare('SELECT COUNT(*) AS c FROM players').get().c;
  if (existingCount > 0) {
    throw new Error('Clear or reset existing players before loading demo data.');
  }

  const basePrice = Number(getSetting('base_price', '50')) || 50;
  const insert = db.prepare(`
    INSERT INTO players (
      serial_no, full_name, mobile_number, age, category, raw_category,
      photo_url, dedup_key, status, base_price, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'AVAILABLE', ?, 1)
  `);

  db.exec('BEGIN');
  try {
    DEMO_PLAYERS.forEach((p, idx) => {
      const serial = `CPL-${String(idx + 1).padStart(3, '0')}`;
      const photo = buildPortraitSvgDataUri(p.name, serial, p.cat);
      insert.run(
        serial,
        p.name,
        p.mobile,
        p.age,
        p.cat,
        p.cat,
        photo,
        `demo:${p.mobile}`,
        basePrice
      );
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return { imported: DEMO_PLAYERS.length };
}
