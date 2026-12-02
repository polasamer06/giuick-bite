// GIUick Bite on Cloudflare Workers: one Durable Object (SQLite) holds all data and live events.
import { DurableObject } from 'cloudflare:workers';

const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
async function hashPw(pw, salt) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 10000 }, k, 256));
}
const now = () => Date.now();
const DAY = 864e5, CAIRO = 2 * 36e5;
const send = (code, obj, headers = {}) => new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
const fail = (code, msg) => send(code, { error: msg });
const cookies = req => Object.fromEntries((req.headers.get('cookie') || '').split(';').map(c => c.trim().split('=')).filter(x => x[0]).map(([k, ...v]) => [k, v.join('=')]));
const STATUSES = ['new', 'preparing', 'ready', 'collected', 'cancelled'];

export class App extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env; this.clients = new Set(); this.attempts = new Map();
    const sql = ctx.storage.sql;
    this.db = {
      exec: q => { sql.exec(q); },
      prepare: q => ({
        get: (...a) => sql.exec(q, ...a).toArray()[0],
        all: (...a) => sql.exec(q, ...a).toArray(),
        run: (...a) => { sql.exec(q, ...a); return { lastInsertRowid: sql.exec('SELECT last_insert_rowid() r').one().r }; },
      }),
    };
    ctx.blockConcurrencyWhile(async () => {
      this.db.exec(`
CREATE TABLE IF NOT EXISTS restaurants(id INTEGER PRIMARY KEY, username TEXT UNIQUE, name TEXT, name_en TEXT, emoji TEXT, salt TEXT, hash TEXT, open INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS students(id INTEGER PRIMARY KEY, username TEXT UNIQUE, name TEXT, salt TEXT, hash TEXT);
CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY, restaurant_id INTEGER, name TEXT, name_en TEXT, emoji TEXT, price REAL, stock INTEGER, active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, student_id INTEGER, restaurant_id INTEGER, status TEXT, total REAL, pay TEXT, pickup TEXT, note TEXT, created INTEGER, updated INTEGER);
CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY, order_id INTEGER, item_id INTEGER, name TEXT, name_en TEXT, emoji TEXT, qty INTEGER, price REAL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, role TEXT, uid INTEGER, created INTEGER);`);
      await this.seed();
    });
  }

  async mkUser(table, fields, pw) {
    const salt = rnd(16);
    const cols = [...Object.keys(fields), 'salt', 'hash'];
    const vals = [...Object.values(fields), salt, await hashPw(pw, salt)];
    return this.db.prepare(`INSERT INTO ${table}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).run(...vals).lastInsertRowid;
  }
  async seed() {
    const db = this.db;
    if (db.prepare('SELECT COUNT(*) c FROM restaurants').get().c) return;
    const data = [
      ['burger', 'برجر يارد', 'Burger Yard', '🍔', [['برجر لحم', 'Beef Burger', '🍔', 85, 40], ['تشيز برجر', 'Cheeseburger', '🧀', 95, 30], ['بطاطس', 'Fries', '🍟', 35, 60], ['كولا', 'Cola', '🥤', 20, 80]]],
      ['shawarma', 'بيت الشاورما', 'Shawarma House', '🌯', [['شاورما فراخ', 'Chicken Shawarma', '🌯', 60, 50], ['شاورما لحم', 'Beef Shawarma', '🥙', 75, 35], ['عصير برتقال', 'Orange Juice', '🍊', 30, 25]]],
      ['cafe', 'كافيه كورنر', 'Cafe Corner', '☕', [['قهوة', 'Coffee', '☕', 35, 70], ['ساندوتش جبنة', 'Cheese Sandwich', '🥪', 40, 30], ['كرواسون', 'Croissant', '🥐', 30, 20], ['بيتزا ميني', 'Mini Pizza', '🍕', 45, 25]]],
    ];
    for (const [u, n, ne, e, items] of data) {
      const rid = await this.mkUser('restaurants', { username: u, name: n, name_en: ne, emoji: e }, 'demo1234');
      for (const [a, b, c, p, s] of items) db.prepare('INSERT INTO items(restaurant_id,name,name_en,emoji,price,stock) VALUES(?,?,?,?,?,?)').run(rid, a, b, c, p, s);
    }
    await this.mkUser('students', { username: 'student', name: 'طالب تجريبي' }, 'demo1234');
  }

  emit(role, uid, type) { for (const c of this.clients) if (c.role === role && c.uid === uid) this.write(c, `data: ${type}\n\n`); }
  menuChanged() { for (const c of this.clients) if (c.role === 'student') this.write(c, 'data: menu\n\n'); }
  write(c, s) { try { c.ctl.enqueue(enc.encode(s)); } catch { this.clients.delete(c); clearInterval(c.ka); } }
  notifyOrder(o) { this.emit('student', o.student_id, 'orders'); this.emit('restaurant', o.restaurant_id, 'orders'); }
  orderOut(o) { return { ...o, items: this.db.prepare('SELECT name,name_en,emoji,qty,price FROM order_items WHERE order_id=?').all(o.id) }; }
  cancelRestock(o) { for (const it of this.db.prepare('SELECT item_id,qty FROM order_items WHERE order_id=?').all(o.id)) this.db.prepare('UPDATE items SET stock=stock+? WHERE id=?').run(it.qty, it.item_id); }
  throttled(req) {
    const ip = req.headers.get('cf-connecting-ip') || 'x';
    const a = (this.attempts.get(ip) || []).filter(t => now() - t < 60000); a.push(now()); this.attempts.set(ip, a); return a.length > 20;
  }
  auth(req, role) {
    const db = this.db, t = cookies(req)['sid_' + role]; if (!t) return null;
    const s = db.prepare('SELECT * FROM sessions WHERE token=? AND role=?').get(t, role); if (!s) return null;
    return db.prepare(`SELECT * FROM ${role === 'student' ? 'students' : 'restaurants'} WHERE id=?`).get(s.uid);
  }
  async login(role, user, pw) {
    const db = this.db, table = role === 'student' ? 'students' : 'restaurants';
    const u = db.prepare(`SELECT * FROM ${table} WHERE username=?`).get(String(user || '').toLowerCase().trim());
    const ok = u && (await hashPw(String(pw || ''), u.salt)) === u.hash;
    if (!ok) return fail(401, 'bad_login');
    const token = rnd(24);
    db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(token, role, u.id, now());
    return send(200, { ok: true }, { 'Set-Cookie': `sid_${role}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000` });
  }

  async fetch(req) {
    try { return await this.api(req, new URL(req.url)); }
    catch (e) { console.error(e); return fail(e && e.badjson ? 400 : 500, e && e.badjson ? 'json' : 'server'); }
  }
  async body(req) { try { const t = await req.text(); if (t.length > 1e5) throw 0; return t ? JSON.parse(t) : {}; } catch { const e = new Error('json'); e.badjson = true; throw e; } }

  async api(req, url) {
    const db = this.db, p = url.pathname, m = req.method;
    if (m === 'POST' && (p === '/api/s/login' || p === '/api/r/login')) { if (this.throttled(req)) return fail(429, 'slow_down'); const b = await this.body(req); return this.login(p[5] === 's' ? 'student' : 'restaurant', b.username, b.password); }
    if (m === 'POST' && p === '/api/s/signup') {
      if (this.throttled(req)) return fail(429, 'slow_down');
      const b = await this.body(req); const u = String(b.username || '').toLowerCase().trim(), n = String(b.name || '').trim().slice(0, 60), pw = String(b.password || '');
      if (!/^[a-z0-9_.]{3,30}$/.test(u) || !n || pw.length < 6) return fail(400, 'invalid');
      if (db.prepare('SELECT 1 FROM students WHERE username=?').get(u)) return fail(409, 'taken');
      await this.mkUser('students', { username: u, name: n }, pw); return this.login('student', u, pw);
    }
    if (m === 'POST' && p === '/api/r/signup') {
      if (this.throttled(req)) return fail(429, 'slow_down');
      const b = await this.body(req); const u = String(b.username || '').toLowerCase().trim(), n = String(b.name || '').trim().slice(0, 60), ne = String(b.name_en || n).trim().slice(0, 60), pw = String(b.password || '');
      if (this.env.RESTAURANT_CODE && b.code !== this.env.RESTAURANT_CODE) return fail(403, 'bad_code');
      if (!/^[a-z0-9_.]{3,30}$/.test(u) || !n || pw.length < 6) return fail(400, 'invalid');
      if (db.prepare('SELECT 1 FROM restaurants WHERE username=?').get(u)) return fail(409, 'taken');
      await this.mkUser('restaurants', { username: u, name: n, name_en: ne, emoji: String(b.emoji || '🍽️').slice(0, 4) }, pw); return this.login('restaurant', u, pw);
    }
    const role = p.startsWith('/api/s/') ? 'student' : p.startsWith('/api/r/') ? 'restaurant' : null;
    if (!role) return fail(404, 'nf');
    if (p.endsWith('/logout')) { const t = cookies(req)['sid_' + role]; if (t) db.prepare('DELETE FROM sessions WHERE token=?').run(t); return send(200, { ok: true }, { 'Set-Cookie': `sid_${role}=; Path=/; Max-Age=0` }); }
    const me = this.auth(req, role); if (!me) return fail(401, 'auth');
    const sub = p.slice(7);
    if (sub === 'me') return send(200, { id: me.id, name: me.name, name_en: me.name_en, username: me.username, emoji: me.emoji, open: me.open });
    if (sub === 'events') {
      const c = { role, uid: me.id };
      const stream = new ReadableStream({
        start: ctl => { c.ctl = ctl; ctl.enqueue(enc.encode('retry: 3000\n\n')); this.clients.add(c); c.ka = setInterval(() => this.write(c, ': ka\n\n'), 25000); },
        cancel: () => { this.clients.delete(c); clearInterval(c.ka); },
      });
      return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform' } });
    }
    let mm;
    if (role === 'student') {
      if (sub === 'restaurants' && m === 'GET') return send(200, db.prepare('SELECT id,name,name_en,emoji,open FROM restaurants').all());
      if ((mm = sub.match(/^menu\/(\d+)$/)) && m === 'GET') return send(200, db.prepare('SELECT id,name,name_en,emoji,price,stock FROM items WHERE restaurant_id=? AND active=1').all(+mm[1]));
      if (sub === 'orders' && m === 'GET') return send(200, db.prepare('SELECT o.*, r.name rname, r.name_en rname_en, r.emoji remoji FROM orders o JOIN restaurants r ON r.id=o.restaurant_id WHERE student_id=? ORDER BY o.id DESC LIMIT 100').all(me.id).map(o => this.orderOut(o)));
      if (sub === 'spending' && m === 'GET') {
        const ok = "student_id=? AND status!='cancelled'";
        const tot = db.prepare(`SELECT COALESCE(SUM(total),0) s, COUNT(*) c FROM orders WHERE ${ok}`).get(me.id);
        const wk = db.prepare(`SELECT COALESCE(SUM(total),0) s FROM orders WHERE ${ok} AND created>?`).get(me.id, now() - 7 * DAY);
        const by = db.prepare(`SELECT r.name,r.name_en,r.emoji,SUM(o.total) s,COUNT(*) c FROM orders o JOIN restaurants r ON r.id=o.restaurant_id WHERE o.student_id=? AND o.status!='cancelled' GROUP BY r.id ORDER BY s DESC`).all(me.id);
        return send(200, { total: tot.s, count: tot.c, week: wk.s, by });
      }
      if (sub === 'orders' && m === 'POST') {
        const b = await this.body(req); const rid = +b.restaurant_id; const lines = Array.isArray(b.items) ? b.items : [];
        if (!lines.length || lines.length > 30) return fail(400, 'empty');
        if (b.pay !== 'cash') return fail(400, 'pay_unavailable');
        const r = db.prepare('SELECT * FROM restaurants WHERE id=?').get(rid); if (!r || !r.open) return fail(400, 'closed');
        let created;
        try {
          this.ctx.storage.transactionSync(() => {
            let total = 0; const prepared = [];
            for (const l of lines) {
              const q = Math.floor(+l.qty); if (!(q >= 1 && q <= 20)) throw new Error('qty');
              const it = db.prepare('SELECT * FROM items WHERE id=? AND restaurant_id=? AND active=1').get(+l.item_id, rid); if (!it) throw new Error('item');
              if (it.stock < q) { const e = new Error('stock'); e.item = it.name; throw e; }
              db.prepare('UPDATE items SET stock=stock-? WHERE id=?').run(q, it.id); total += q * it.price; prepared.push([it, q]);
            }
            const pkx = String(b.pickup); const pts = pkx.startsWith('at:') ? +pkx.slice(3) : 0;
            const pickup = ['asap', '5', '10', '15'].includes(pkx) ? pkx : (pts && Math.abs(pts - now()) < 2 * DAY ? 'at:' + Math.round(pts) : 'asap');
            const id = db.prepare('INSERT INTO orders(student_id,restaurant_id,status,total,pay,pickup,note,created,updated) VALUES(?,?,?,?,?,?,?,?,?)').run(me.id, rid, 'new', total, 'cash', pickup, String(b.note || '').slice(0, 200), now(), now()).lastInsertRowid;
            for (const [it, q] of prepared) db.prepare('INSERT INTO order_items(order_id,item_id,name,name_en,emoji,qty,price) VALUES(?,?,?,?,?,?,?)').run(id, it.id, it.name, it.name_en, it.emoji, q, it.price);
            created = db.prepare('SELECT * FROM orders WHERE id=?').get(id);
          });
        } catch (e) { return send(400, { error: e.message === 'stock' ? 'stock' : 'invalid', item: e.item }); }
        this.notifyOrder(created); return send(200, this.orderOut(created));
      }
      if ((mm = sub.match(/^orders\/(\d+)\/cancel$/)) && m === 'POST') {
        const o = db.prepare('SELECT * FROM orders WHERE id=? AND student_id=?').get(+mm[1], me.id); if (!o) return fail(404, 'nf');
        if (o.status !== 'new') return fail(400, 'too_late');
        db.prepare("UPDATE orders SET status='cancelled',updated=? WHERE id=?").run(now(), o.id); this.cancelRestock(o); this.notifyOrder(o); return send(200, { ok: true });
      }
    } else {
      if (sub === 'orders' && m === 'GET') return send(200, db.prepare('SELECT o.*, s.name sname FROM orders o JOIN students s ON s.id=o.student_id WHERE restaurant_id=? ORDER BY o.id DESC LIMIT 150').all(me.id).map(o => this.orderOut(o)));
      if ((mm = sub.match(/^orders\/(\d+)\/status$/)) && m === 'POST') {
        const b = await this.body(req); if (!STATUSES.includes(b.status)) return fail(400, 'invalid');
        const o = db.prepare('SELECT * FROM orders WHERE id=? AND restaurant_id=?').get(+mm[1], me.id); if (!o) return fail(404, 'nf');
        if (['collected', 'cancelled'].includes(o.status)) return fail(400, 'final');
        if (b.status === 'cancelled') this.cancelRestock(o);
        db.prepare('UPDATE orders SET status=?,updated=? WHERE id=?').run(b.status, now(), o.id); this.notifyOrder(o); return send(200, { ok: true });
      }
      if (sub === 'income' && m === 'GET') {
        const ok = "restaurant_id=? AND status!='cancelled'";
        const d0 = Math.floor((now() + CAIRO) / DAY) * DAY - CAIRO;
        const t = db.prepare(`SELECT COALESCE(SUM(total),0) s, COUNT(*) c FROM orders WHERE ${ok}`).get(me.id);
        const td = db.prepare(`SELECT COALESCE(SUM(total),0) s, COUNT(*) c FROM orders WHERE ${ok} AND created>=?`).get(me.id, d0);
        const days = []; for (let i = 6; i >= 0; i--) { const a = d0 - i * DAY; const r = db.prepare(`SELECT COALESCE(SUM(total),0) s FROM orders WHERE ${ok} AND created>=? AND created<?`).get(me.id, a, a + DAY); days.push({ t: a, s: r.s }); }
        const top = db.prepare(`SELECT oi.name,oi.name_en,oi.emoji,SUM(oi.qty) q FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.restaurant_id=? AND o.status!='cancelled' GROUP BY oi.item_id ORDER BY q DESC LIMIT 5`).all(me.id);
        return send(200, { total: t.s, count: t.c, today: td.s, todayCount: td.c, days, top });
      }
      if (sub === 'items' && m === 'GET') return send(200, db.prepare('SELECT * FROM items WHERE restaurant_id=? AND active=1 ORDER BY id').all(me.id));
      if (sub === 'items' && m === 'POST') {
        const b = await this.body(req); const price = +b.price, stock = Math.floor(+b.stock);
        if (!String(b.name || '').trim() || !(price >= 0 && price < 100000) || !(stock >= 0 && stock < 100000)) return fail(400, 'invalid');
        const id = db.prepare('INSERT INTO items(restaurant_id,name,name_en,emoji,price,stock) VALUES(?,?,?,?,?,?)').run(me.id, String(b.name).trim().slice(0, 60), String(b.name_en || b.name).trim().slice(0, 60), String(b.emoji || '🍽️').slice(0, 4), price, stock).lastInsertRowid;
        this.menuChanged(); return send(200, { id });
      }
      if ((mm = sub.match(/^items\/(\d+)$/))) {
        const it = db.prepare('SELECT * FROM items WHERE id=? AND restaurant_id=?').get(+mm[1], me.id); if (!it) return fail(404, 'nf');
        if (m === 'DELETE') db.prepare('UPDATE items SET active=0 WHERE id=?').run(it.id);
        else if (m === 'PUT') {
          const b = await this.body(req); const price = b.price === undefined ? it.price : +b.price, stock = b.stock === undefined ? it.stock : Math.floor(+b.stock);
          if (!(price >= 0 && price < 100000) || !(stock >= 0 && stock < 100000)) return fail(400, 'invalid');
          db.prepare('UPDATE items SET name=?,name_en=?,emoji=?,price=?,stock=? WHERE id=?').run(String(b.name ?? it.name).slice(0, 60), String(b.name_en ?? it.name_en).slice(0, 60), String(b.emoji ?? it.emoji).slice(0, 4), price, stock, it.id);
        } else return fail(405, 'm');
        this.menuChanged(); return send(200, { ok: true });
      }
      if (sub === 'open' && m === 'POST') { const b = await this.body(req); db.prepare('UPDATE restaurants SET open=? WHERE id=?').run(b.open ? 1 : 0, me.id); this.menuChanged(); return send(200, { ok: true }); }
    }
    if (m === 'GET' && p === '/api/_stats') { const q = x => db.prepare(x).all(); return send(200, { students: q('SELECT id FROM students').length, restaurants: q('SELECT id FROM restaurants').length, orders: q('SELECT student_id s, restaurant_id r, status st, created c FROM orders'), sessions: q('SELECT role, COUNT(*) n FROM sessions GROUP BY role') }); }
    return fail(404, 'nf');
  }
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname.startsWith('/api/')) return env.APP.get(env.APP.idFromName('main')).fetch(req);
    const f = u.pathname === '/' ? '/index.html' : u.pathname === '/student' ? '/student.html' : u.pathname === '/restaurant' ? '/restaurant.html' : u.pathname;
    const r = await env.ASSETS.fetch(new Request(new URL(f, u), req));
    if (r.status === 404) return new Response('Not found', { status: 404 });
    return r;
  },
};
