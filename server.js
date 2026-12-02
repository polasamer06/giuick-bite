// GIUick Bite Pre-order. Zero dependencies. Node 22+ (uses built-in node:sqlite).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'data.db');
const PUB = path.join(__dirname, 'public');
const db = new DatabaseSync(DB_FILE);
db.exec(`
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS restaurants(id INTEGER PRIMARY KEY, username TEXT UNIQUE, name TEXT, name_en TEXT, emoji TEXT, salt TEXT, hash TEXT, open INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS students(id INTEGER PRIMARY KEY, username TEXT UNIQUE, name TEXT, salt TEXT, hash TEXT);
CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY, restaurant_id INTEGER, name TEXT, name_en TEXT, emoji TEXT, price REAL, stock INTEGER, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, student_id INTEGER, restaurant_id INTEGER, status TEXT, total REAL, pay TEXT, pickup TEXT, note TEXT, created INTEGER, updated INTEGER);
CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY, order_id INTEGER, item_id INTEGER, name TEXT, name_en TEXT, emoji TEXT, qty INTEGER, price REAL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, role TEXT, uid INTEGER, created INTEGER);
`);

const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
function mkUser(table, fields, pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const cols = [...Object.keys(fields), 'salt', 'hash'];
  const vals = [...Object.values(fields), salt, hashPw(pw, salt)];
  return db.prepare(`INSERT INTO ${table}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).run(...vals).lastInsertRowid;
}
function seed() {
  if (db.prepare('SELECT COUNT(*) c FROM restaurants').get().c) return;
  const data = [
    ['burger', 'برجر يارد', 'Burger Yard', '🍔', [['برجر لحم', 'Beef Burger', '🍔', 85, 40], ['تشيز برجر', 'Cheeseburger', '🧀', 95, 30], ['بطاطس', 'Fries', '🍟', 35, 60], ['كولا', 'Cola', '🥤', 20, 80]]],
    ['shawarma', 'بيت الشاورما', 'Shawarma House', '🌯', [['شاورما فراخ', 'Chicken Shawarma', '🌯', 60, 50], ['شاورما لحم', 'Beef Shawarma', '🥙', 75, 35], ['عصير برتقال', 'Orange Juice', '🍊', 30, 25]]],
    ['cafe', 'كافيه كورنر', 'Cafe Corner', '☕', [['قهوة', 'Coffee', '☕', 35, 70], ['ساندوتش جبنة', 'Cheese Sandwich', '🥪', 40, 30], ['كرواسون', 'Croissant', '🥐', 30, 20], ['بيتزا ميني', 'Mini Pizza', '🍕', 45, 25]]],
  ];
  for (const [u, n, ne, e, items] of data) {
    const rid = mkUser('restaurants', { username: u, name: n, name_en: ne, emoji: e }, 'demo1234');
    for (const [a, b, c, p, s] of items) db.prepare('INSERT INTO items(restaurant_id,name,name_en,emoji,price,stock) VALUES(?,?,?,?,?,?)').run(rid, a, b, c, p, s);
  }
  mkUser('students', { username: 'student', name: 'طالب تجريبي' }, 'demo1234');
}
seed();

const now = () => Date.now();
const send = (res, code, obj, headers = {}) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }); res.end(JSON.stringify(obj)); };
const fail = (res, code, msg) => send(res, code, { error: msg });
function body(req) { return new Promise((ok, no) => { let b = ''; req.on('data', d => { b += d; if (b.length > 1e5) { req.destroy(); no(new Error('big')); } }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch { no(new Error('json')); } }); }); }
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(x => x[0]).map(([k, ...v]) => [k, v.join('=')]));
function auth(req, role) {
  const t = cookies(req)['sid_' + role]; if (!t) return null;
  const s = db.prepare('SELECT * FROM sessions WHERE token=? AND role=?').get(t, role); if (!s) return null;
  return db.prepare(`SELECT * FROM ${role === 'student' ? 'students' : 'restaurants'} WHERE id=?`).get(s.uid);
}
function login(res, role, user, pw) {
  const table = role === 'student' ? 'students' : 'restaurants';
  const u = db.prepare(`SELECT * FROM ${table} WHERE username=?`).get(String(user || '').toLowerCase().trim());
  const ok = u && crypto.timingSafeEqual(Buffer.from(hashPw(String(pw || ''), u.salt), 'hex'), Buffer.from(u.hash, 'hex'));
  if (!ok) return fail(res, 401, 'bad_login');
  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(token, role, u.id, now());
  send(res, 200, { ok: true }, { 'Set-Cookie': `sid_${role}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000` });
}
const attempts = new Map();
function throttled(req) { const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress; const a = (attempts.get(ip) || []).filter(t => now() - t < 60000); a.push(now()); attempts.set(ip, a); return a.length > 20; }

// live events
const clients = new Set();
function emit(role, uid, type) { for (const c of clients) if (c.role === role && c.uid === uid) c.res.write(`data: ${type}\n\n`); }
function notifyOrder(o) { emit('student', o.student_id, 'orders'); emit('restaurant', o.restaurant_id, 'orders'); }

const orderOut = o => ({ ...o, items: db.prepare('SELECT name,name_en,emoji,qty,price FROM order_items WHERE order_id=?').all(o.id) });
const STATUSES = ['new', 'preparing', 'ready', 'collected', 'cancelled'];

function cancelRestock(o) { for (const it of db.prepare('SELECT item_id,qty FROM order_items WHERE order_id=?').all(o.id)) db.prepare('UPDATE items SET stock=stock+? WHERE id=?').run(it.qty, it.item_id); }

async function api(req, res, url) {
  const p = url.pathname, m = req.method;
  if (m === 'POST' && (p === '/api/s/login' || p === '/api/r/login')) { if (throttled(req)) return fail(res, 429, 'slow_down'); const b = await body(req); return login(res, p[5] === 's' ? 'student' : 'restaurant', b.username, b.password); }
  if (m === 'POST' && p === '/api/s/signup') {
    if (throttled(req)) return fail(res, 429, 'slow_down');
    const b = await body(req); const u = String(b.username || '').toLowerCase().trim(), n = String(b.name || '').trim().slice(0, 60), pw = String(b.password || '');
    if (!/^[a-z0-9_.]{3,30}$/.test(u) || !n || pw.length < 6) return fail(res, 400, 'invalid');
    if (db.prepare('SELECT 1 FROM students WHERE username=?').get(u)) return fail(res, 409, 'taken');
    mkUser('students', { username: u, name: n }, pw); return login(res, 'student', u, pw);
  }
  if (m === 'POST' && p === '/api/r/signup') {
    if (throttled(req)) return fail(res, 429, 'slow_down');
    const b = await body(req); const u = String(b.username || '').toLowerCase().trim(), n = String(b.name || '').trim().slice(0, 60), ne = String(b.name_en || n).trim().slice(0, 60), pw = String(b.password || '');
    if (process.env.RESTAURANT_CODE && b.code !== process.env.RESTAURANT_CODE) return fail(res, 403, 'bad_code');
    if (!/^[a-z0-9_.]{3,30}$/.test(u) || !n || pw.length < 6) return fail(res, 400, 'invalid');
    if (db.prepare('SELECT 1 FROM restaurants WHERE username=?').get(u)) return fail(res, 409, 'taken');
    mkUser('restaurants', { username: u, name: n, name_en: ne, emoji: String(b.emoji || '🍽️').slice(0, 4) }, pw); return login(res, 'restaurant', u, pw);
  }
  const role = p.startsWith('/api/s/') ? 'student' : p.startsWith('/api/r/') ? 'restaurant' : null;
  if (!role) return fail(res, 404, 'nf');
  if (p.endsWith('/logout')) { const t = cookies(req)['sid_' + role]; if (t) db.prepare('DELETE FROM sessions WHERE token=?').run(t); return send(res, 200, { ok: true }, { 'Set-Cookie': `sid_${role}=; Path=/; Max-Age=0` }); }
  const me = auth(req, role); if (!me) return fail(res, 401, 'auth');
  const sub = p.slice(7);
  if (sub === 'me') return send(res, 200, { id: me.id, name: me.name, name_en: me.name_en, username: me.username, emoji: me.emoji, open: me.open });
  if (sub === 'events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' }); res.write('retry: 3000\n\n');
    const c = { res, role, uid: me.id }; clients.add(c); const ka = setInterval(() => res.write(': ka\n\n'), 25000);
    req.on('close', () => { clients.delete(c); clearInterval(ka); }); return;
  }
  if (role === 'student') {
    if (sub === 'restaurants' && m === 'GET') return send(res, 200, db.prepare('SELECT id,name,name_en,emoji,open FROM restaurants').all());
    let mm; if ((mm = sub.match(/^menu\/(\d+)$/)) && m === 'GET') return send(res, 200, db.prepare('SELECT id,name,name_en,emoji,price,stock FROM items WHERE restaurant_id=? AND active=1').all(+mm[1]));
    if (sub === 'orders' && m === 'GET') return send(res, 200, db.prepare('SELECT o.*, r.name rname, r.name_en rname_en, r.emoji remoji FROM orders o JOIN restaurants r ON r.id=o.restaurant_id WHERE student_id=? ORDER BY o.id DESC LIMIT 100').all(me.id).map(orderOut));
    if (sub === 'spending' && m === 'GET') {
      const ok = "student_id=? AND status!='cancelled'";
      const tot = db.prepare(`SELECT COALESCE(SUM(total),0) s, COUNT(*) c FROM orders WHERE ${ok}`).get(me.id);
      const wk = db.prepare(`SELECT COALESCE(SUM(total),0) s FROM orders WHERE ${ok} AND created>?`).get(me.id, now() - 7 * 864e5);
      const by = db.prepare(`SELECT r.name,r.name_en,r.emoji,SUM(o.total) s,COUNT(*) c FROM orders o JOIN restaurants r ON r.id=o.restaurant_id WHERE o.student_id=? AND o.status!='cancelled' GROUP BY r.id ORDER BY s DESC`).all(me.id);
      return send(res, 200, { total: tot.s, count: tot.c, week: wk.s, by });
    }
    if (sub === 'orders' && m === 'POST') {
      const b = await body(req); const rid = +b.restaurant_id; const lines = Array.isArray(b.items) ? b.items : [];
      if (!lines.length || lines.length > 30) return fail(res, 400, 'empty');
      if (b.pay !== 'cash') return fail(res, 400, 'pay_unavailable');
      const r = db.prepare('SELECT * FROM restaurants WHERE id=?').get(rid); if (!r || !r.open) return fail(res, 400, 'closed');
      let created;
      try {
        db.exec('BEGIN IMMEDIATE');
        let total = 0; const prepared = [];
        for (const l of lines) {
          const q = Math.floor(+l.qty); if (!(q >= 1 && q <= 20)) throw new Error('qty');
          const it = db.prepare('SELECT * FROM items WHERE id=? AND restaurant_id=? AND active=1').get(+l.item_id, rid); if (!it) throw new Error('item');
          if (it.stock < q) { const e = new Error('stock'); e.item = it.name; throw e; }
          db.prepare('UPDATE items SET stock=stock-? WHERE id=?').run(q, it.id); total += q * it.price; prepared.push([it, q]);
        }
        const pkx = String(b.pickup); const pts = pkx.startsWith('at:') ? +pkx.slice(3) : 0;
        const pickup = ['asap', '5', '10', '15'].includes(pkx) ? pkx : (pts && Math.abs(pts - now()) < 2 * 86400000 ? 'at:' + Math.round(pts) : 'asap');
        const id = db.prepare('INSERT INTO orders(student_id,restaurant_id,status,total,pay,pickup,note,created,updated) VALUES(?,?,?,?,?,?,?,?,?)').run(me.id, rid, 'new', total, 'cash', pickup, String(b.note || '').slice(0, 200), now(), now()).lastInsertRowid;
        for (const [it, q] of prepared) db.prepare('INSERT INTO order_items(order_id,item_id,name,name_en,emoji,qty,price) VALUES(?,?,?,?,?,?,?)').run(id, it.id, it.name, it.name_en, it.emoji, q, it.price);
        db.exec('COMMIT'); created = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
      } catch (e) { try { db.exec('ROLLBACK'); } catch {} return send(res, 400, { error: e.message === 'stock' ? 'stock' : 'invalid', item: e.item }); }
      notifyOrder(created); return send(res, 200, orderOut(created));
    }
    if ((mm = sub.match(/^orders\/(\d+)\/cancel$/)) && m === 'POST') {
      const o = db.prepare('SELECT * FROM orders WHERE id=? AND student_id=?').get(+mm[1], me.id); if (!o) return fail(res, 404, 'nf');
      if (o.status !== 'new') return fail(res, 400, 'too_late');
      db.prepare("UPDATE orders SET status='cancelled',updated=? WHERE id=?").run(now(), o.id); cancelRestock(o); notifyOrder(o); return send(res, 200, { ok: true });
    }
  } else {
    if (sub === 'orders' && m === 'GET') return send(res, 200, db.prepare('SELECT o.*, s.name sname FROM orders o JOIN students s ON s.id=o.student_id WHERE restaurant_id=? ORDER BY o.id DESC LIMIT 150').all(me.id).map(orderOut));
    let mm;
    if ((mm = sub.match(/^orders\/(\d+)\/status$/)) && m === 'POST') {
      const b = await body(req); if (!STATUSES.includes(b.status)) return fail(res, 400, 'invalid');
      const o = db.prepare('SELECT * FROM orders WHERE id=? AND restaurant_id=?').get(+mm[1], me.id); if (!o) return fail(res, 404, 'nf');
      if (['collected', 'cancelled'].includes(o.status)) return fail(res, 400, 'final');
      if (b.status === 'cancelled') cancelRestock(o);
      db.prepare('UPDATE orders SET status=?,updated=? WHERE id=?').run(b.status, now(), o.id); notifyOrder(o); return send(res, 200, { ok: true });
    }
    if (sub === 'income' && m === 'GET') {
      const ok = "restaurant_id=? AND status!='cancelled'";
      const d0 = new Date(); d0.setHours(0, 0, 0, 0);
      const t = db.prepare(`SELECT COALESCE(SUM(total),0) s, COUNT(*) c FROM orders WHERE ${ok}`).get(me.id);
      const td = db.prepare(`SELECT COALESCE(SUM(total),0) s, COUNT(*) c FROM orders WHERE ${ok} AND created>=?`).get(me.id, d0.getTime());
      const days = []; for (let i = 6; i >= 0; i--) { const a = d0.getTime() - i * 864e5; const r = db.prepare(`SELECT COALESCE(SUM(total),0) s FROM orders WHERE ${ok} AND created>=? AND created<?`).get(me.id, a, a + 864e5); days.push({ t: a, s: r.s }); }
      const top = db.prepare(`SELECT oi.name,oi.name_en,oi.emoji,SUM(oi.qty) q FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.restaurant_id=? AND o.status!='cancelled' GROUP BY oi.item_id ORDER BY q DESC LIMIT 5`).all(me.id);
      return send(res, 200, { total: t.s, count: t.c, today: td.s, todayCount: td.c, days, top });
    }
    if (sub === 'items' && m === 'GET') return send(res, 200, db.prepare('SELECT * FROM items WHERE restaurant_id=? AND active=1 ORDER BY id').all(me.id));
    if (sub === 'items' && m === 'POST') {
      const b = await body(req); const price = +b.price, stock = Math.floor(+b.stock);
      if (!String(b.name || '').trim() || !(price >= 0 && price < 100000) || !(stock >= 0 && stock < 100000)) return fail(res, 400, 'invalid');
      const id = db.prepare('INSERT INTO items(restaurant_id,name,name_en,emoji,price,stock) VALUES(?,?,?,?,?,?)').run(me.id, String(b.name).trim().slice(0, 60), String(b.name_en || b.name).trim().slice(0, 60), String(b.emoji || '🍽️').slice(0, 4), price, stock).lastInsertRowid;
      emit('student', 0, 'x'); for (const c of clients) if (c.role === 'student') c.res.write('data: menu\n\n'); return send(res, 200, { id });
    }
    if ((mm = sub.match(/^items\/(\d+)$/))) {
      const it = db.prepare('SELECT * FROM items WHERE id=? AND restaurant_id=?').get(+mm[1], me.id); if (!it) return fail(res, 404, 'nf');
      if (m === 'DELETE') db.prepare('UPDATE items SET active=0 WHERE id=?').run(it.id);
      else if (m === 'PUT') {
        const b = await body(req); const price = b.price === undefined ? it.price : +b.price, stock = b.stock === undefined ? it.stock : Math.floor(+b.stock);
        if (!(price >= 0 && price < 100000) || !(stock >= 0 && stock < 100000)) return fail(res, 400, 'invalid');
        db.prepare('UPDATE items SET name=?,name_en=?,emoji=?,price=?,stock=? WHERE id=?').run(String(b.name ?? it.name).slice(0, 60), String(b.name_en ?? it.name_en).slice(0, 60), String(b.emoji ?? it.emoji).slice(0, 4), price, stock, it.id);
      } else return fail(res, 405, 'm');
      for (const c of clients) if (c.role === 'student') c.res.write('data: menu\n\n'); return send(res, 200, { ok: true });
    }
    if (sub === 'open' && m === 'POST') { const b = await body(req); db.prepare('UPDATE restaurants SET open=? WHERE id=?').run(b.open ? 1 : 0, me.id); for (const c of clients) if (c.role === 'student') c.res.write('data: menu\n\n'); return send(res, 200, { ok: true }); }
  }
  return fail(res, 404, 'nf');
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' };
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    let f = url.pathname === '/' ? '/index.html' : url.pathname === '/student' ? '/student.html' : url.pathname === '/restaurant' ? '/restaurant.html' : url.pathname;
    const full = path.normalize(path.join(PUB, f));
    if (!full.startsWith(PUB) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); fs.createReadStream(full).pipe(res);
  } catch (e) { console.error(e); if (!res.headersSent) fail(res, 500, 'server'); }
}).listen(PORT, () => console.log('GIUick Bite on :' + PORT));
