const ROLE = document.body.dataset.role; // 'student' | 'restaurant'
const API = '/api/' + (ROLE === 'student' ? 's' : 'r') + '/';
const T = {
 ar:{title_s:'اطلب أكلك من المحاضرة',title_r:'لوحة المطعم',login:'تسجيل الدخول',signup:'حساب جديد',user:'اسم المستخدم',pass:'كلمة المرور',name:'الاسم',name_en:'الاسم بالإنجليزي',rname:'اسم المطعم',logout:'خروج',bad_login:'بيانات الدخول غير صحيحة',taken:'اسم المستخدم مستخدم',invalid:'بيانات غير صالحة (الباسورد 6 حروف على الأقل)',slow_down:'حاول بعد دقيقة',bad_code:'كود التسجيل غير صحيح',
 menu:'المطاعم',cart:'السلة',orders:'طلباتي',spend:'مصروفي',home:'الرئيسية',pickTitle:'اختار مطعم',closed:'مغلق',add:'إضافة',left:'متبقي',soldout:'خلص',egp:'ج.م',total:'الإجمالي',checkout:'تأكيد الطلب',pay:'طريقة الدفع',cash:'كاش عند الاستلام',visa:'فيزا (قريباً)',insta:'إنستا باي (قريباً)',pickup:'موعد الاستلام',asap:'أسرع وقت',min:'بعد {n} دقيقة',note:'ملاحظات (اختياري)',empty:'لا يوجد شيء هنا',placed:'تم إرسال الطلب للمطعم ✅',stockErr:'الكمية غير متاحة: ',tooLate:'لا يمكن الإلغاء بعد بدء التحضير',cancel:'إلغاء',
 new:'جديد',preparing:'جاري التحضير',ready:'جاهز للاستلام',collected:'تم الاستلام',cancelled:'ملغي',
 spent:'إجمالي المصروف',week:'آخر 7 أيام',cnt:'عدد الطلبات',by:'حسب المطعم',
 board:'الطلبات',income:'الدخل',stock:'المخزون',today:'اليوم',allTime:'الإجمالي',last7:'آخر 7 أيام',top:'الأكثر مبيعاً',start:'ابدأ التحضير',markReady:'جاهز',done:'تم التسليم',open:'مفتوح',shut:'مغلق',newItem:'صنف جديد',price:'السعر',qty:'الكمية',save:'حفظ',del:'حذف',emoji:'إيموجي',code:'كود التسجيل (لو مطلوب)',student:'طالب',demo:'حساب تجريبي',noPay:'الدفع بالفيزا وإنستا باي قريباً',newOrder:'طلب جديد!',changed:'اتحدّث',orderNo:'طلب رقم',lowStock:'قليل',
 wait:'منتظر',eta:'جاهز تقريباً بعد',etaLate:'بيتأخر شوية',etaReady:'اطلبك جاهز! تعالى استلمه 🎉',exact:'أو اكتب معاد الاستلام بالظبط',needTime:'حدد معاد الاستلام الأول',lateBy:'متأخر',press:'ضغط',s_new:'اتبعت',s_prep:'بيتحضّر',s_ready:'جاهز',s_done:'استلمت',cNew:'جديد',cPrep:'بيتحضّر',cReady:'جاهز',cartBtn:'السلة',sub_s:'اطلب قبل نهاية المحاضرة واستلم في البريك',sub_r:'استقبل الطلبات مباشرة وتابع دخلك ومخزونك'},
 en:{title_s:'Order food from your lecture',title_r:'Restaurant dashboard',login:'Log in',signup:'Sign up',user:'Username',pass:'Password',name:'Name',name_en:'Name in English',rname:'Restaurant name',logout:'Log out',bad_login:'Wrong username or password',taken:'Username already taken',invalid:'Invalid data (password min 6 chars)',slow_down:'Try again in a minute',bad_code:'Wrong sign-up code',
 menu:'Restaurants',cart:'Cart',orders:'My orders',spend:'Spending',home:'Home',pickTitle:'Pick a restaurant',closed:'Closed',add:'Add',left:'left',soldout:'Sold out',egp:'EGP',total:'Total',checkout:'Place order',pay:'Payment',cash:'Cash on pickup',visa:'Visa (soon)',insta:'InstaPay (soon)',pickup:'Pickup time',asap:'ASAP',min:'In {n} min',note:'Notes (optional)',empty:'Nothing here yet',placed:'Order sent to the restaurant ✅',stockErr:'Not enough stock: ',tooLate:'Too late to cancel',cancel:'Cancel',
 new:'New',preparing:'Preparing',ready:'Ready for pickup',collected:'Collected',cancelled:'Cancelled',
 spent:'Total spent',week:'Last 7 days',cnt:'Orders',by:'By restaurant',
 board:'Orders',income:'Income',stock:'Stock',today:'Today',allTime:'All time',last7:'Last 7 days',top:'Best sellers',start:'Start preparing',markReady:'Ready',done:'Handed over',open:'Open',shut:'Closed',newItem:'New item',price:'Price',qty:'Qty',save:'Save',del:'Delete',emoji:'Emoji',code:'Sign-up code (if required)',student:'Student',demo:'Demo account',noPay:'Visa and InstaPay are coming soon',newOrder:'New order!',changed:'Updated',orderNo:'Order #',lowStock:'low',
 wait:'Waiting',eta:'Ready in about',etaLate:'Running a bit late',etaReady:'Your order is ready! Come pick it up 🎉',exact:'Or type an exact pickup time',needTime:'Pick a pickup time first',lateBy:'Late by',press:'Pressure',s_new:'Sent',s_prep:'Preparing',s_ready:'Ready',s_done:'Picked up',cNew:'New',cPrep:'Preparing',cReady:'Ready',cartBtn:'Cart',sub_s:'Order before the lecture ends, pick up at your break',sub_r:'Get orders live and track income and stock'}};
let lang = localStorage.lang || 'ar';
const t = (k, v) => (T[lang][k] ?? k).replace('{n}', v ?? '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nm = o => lang === 'ar' ? o.name || o.rname : (o.name_en || o.rname_en || o.name || o.rname);
const rnm = o => lang === 'ar' ? o.rname : (o.rname_en || o.rname);
const money = n => (Math.round(n * 100) / 100).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US') + ' ' + t('egp');
const $ = s => document.querySelector(s);
async function api(path, method = 'GET', data) {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json' }, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || 'err'); e.status = r.status; e.data = j; throw e; } return j;
}
function toast(m) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }
function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = .15; o.start(); o.stop(c.currentTime + .25); } catch {} }
function setLang(l) { lang = l; localStorage.lang = l; document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; render(); }
function toggleLang() { setLang(lang === 'ar' ? 'en' : 'ar'); }
const S = { me: null, tab: ROLE === 'student' ? 'menu' : 'board', authMode: 'login', err: '', cart: {}, rest: null, restaurants: [], menu: [], orders: [], spend: null, income: null, items: [], pay: 'cash', pickup: 'asap', pickupTime: '', note: '', edit: null };

const ticker = () => `<div class="ticker"><div>${Array(8).fill('<b>●</b>BURGERS<b>●</b>SHAWARMA<b>●</b>COFFEE<b>●</b>PIZZA<b>●</b>FRIES').join('')}</div></div>`;
const topbar = () => `<header class="top"><img class="logo" src="/logo-mark.svg" alt="GIUick Bite"><h1>GIUick Bite</h1>
 <button class="pill" onclick="toggleLang()">${lang === 'ar' ? 'English' : 'عربي'}</button>
 ${S.me ? `<button class="pill" onclick="logout()">${t('logout')}</button>` : ''}</header>`;

function authView() {
  const s = S.authMode === 'signup', r = ROLE === 'restaurant';
  return `${topbar()}<div class="card hero"><span class="eyebrow">GIU · FOOD COURT</span><br><img class="logo-hero" src="/logo-mark.svg" alt="GIUick Bite"><div class="big" style="font-size:30px">${r ? '🍳' : '🥪'}</div><h2>${t(r ? 'title_r' : 'title_s')}</h2><div class="mut">${t(r ? 'sub_r' : 'sub_s')}</div></div>
 <div class="card"><form onsubmit="submitAuth(event)">
 ${s ? `<label>${t(r ? 'rname' : 'name')}</label><input id="f_name" required maxlength="60">${r ? `<label>${t('name_en')}</label><input id="f_nameen" maxlength="60"><label>${t('emoji')}</label><input id="f_emoji" value="🍽️" maxlength="4">` : ''}` : ''}
 <label>${t('user')}</label><input id="f_user" autocomplete="username" autocapitalize="none" required>
 <label>${t('pass')}</label><input id="f_pass" type="password" autocomplete="${s ? 'new-password' : 'current-password'}" required>
 ${s && r ? `<label>${t('code')}</label><input id="f_code">` : ''}
 <div class="err">${esc(S.err)}</div><button class="btn">${t(s ? 'signup' : 'login')}</button></form>
 <p style="text-align:center"><a href="#" onclick="S.authMode='${s ? 'login' : 'signup'}';S.err='';render();return false">${t(s ? 'login' : 'signup')}</a></p></div>
 ${ticker()}<div class="card mut">${t('demo')}: <b>${r ? 'burger' : 'student'}</b> / <b>demo1234</b></div>`;
}
async function submitAuth(e) {
  e.preventDefault(); const s = S.authMode === 'signup';
  const d = { username: $('#f_user').value, password: $('#f_pass').value };
  if (s) { d.name = $('#f_name').value; if (ROLE === 'restaurant') { d.name_en = $('#f_nameen').value; d.emoji = $('#f_emoji').value; d.code = $('#f_code').value; } }
  try { await api(s ? 'signup' : 'login', 'POST', d); await boot(); } catch (x) { S.err = t(x.message); render(); }
}
async function logout() { await api('logout', 'POST'); S.me = null; if (S.es) S.es.close(); render(); }

// ---------- student ----------
const cartCount = () => Object.values(S.cart).reduce((a, b) => a + b, 0);
const cartTotal = () => S.menu.reduce((a, i) => a + (S.cart[i.id] || 0) * i.price, 0);
function studentView() {
  let v = '';
  if (S.tab === 'menu') {
    if (!S.rest) v = `<h2>${t('pickTitle')}</h2>` + S.restaurants.map(r => `<div class="card row" onclick="${r.open ? `openRest(${r.id})` : ''}" style="cursor:pointer;${r.open ? '' : 'opacity:.5'}"><div class="emo">${esc(r.emoji)}</div><div class="grow"><b>${esc(nm(r))}</b><div class="mut">${r.open ? '' : t('closed')}</div></div><span>›</span></div>`).join('');
    else v = `<button class="pill" onclick="S.rest=null;S.cart={};render()">${lang === 'ar' ? '→' : '←'} ${t('menu')}</button><h2>${esc(nm(S.rest))}</h2>` + S.menu.map(i => {
      const q = S.cart[i.id] || 0;
      return `<div class="card row"><div class="emo">${esc(i.emoji)}</div><div class="grow"><b>${esc(nm(i))}</b><div><span class="price">${money(i.price)}</span> <span class="mut">${i.stock > 0 ? (i.stock <= 10 ? i.stock + ' ' + t('left') : '') : t('soldout')}</span></div></div>
      ${i.stock > 0 ? `<div class="qty"><button onclick="cartAdd(${i.id},-1)">−</button><b class="${S.bumpId === i.id ? 'bump' : ''}">${q}</b><button onclick="cartAdd(${i.id},1)">+</button></div>` : ''}</div>`; }).join('');
    if (S.rest && cartCount()) v += `<div class="cartbar"><button class="btn" onclick="S.tab='cart';render()"><span>🛒 ${t('cartBtn')}<span class="ct">${cartCount()}</span></span><span>${money(cartTotal())}</span></button></div>`;
  } else if (S.tab === 'cart') {
    const lines = S.menu.filter(i => S.cart[i.id]);
    v = !lines.length ? `<div class="card hero">🛒<div class="mut">${t('empty')}</div></div>` : `<h2>${esc(nm(S.rest))}</h2><div class="card">${lines.map(i => `<div class="row" style="margin:8px 0"><div class="emo">${esc(i.emoji)}</div><div class="grow"><b>${esc(nm(i))}</b><div class="mut">${money(i.price)}</div></div><div class="qty"><button onclick="cartAdd(${i.id},-1)">−</button><b>${S.cart[i.id]}</b><button onclick="cartAdd(${i.id},1)">+</button></div></div>`).join('')}
      <hr style="border:0;border-top:1px solid #d3e8f5"><div class="row"><b class="grow">${t('total')}</b><b class="price">${money(cartTotal())}</b></div></div>
      <label>${t('pay')}</label><div class="opt"><button class="on">💵 ${t('cash')}</button><button disabled>💳 ${t('visa')}</button><button disabled>📱 ${t('insta')}</button></div>
      <label>${t('pickup')}</label><div class="opt">${['asap', '5', '10', '15'].map(p => `<button class="${S.pickup === p ? 'on' : ''}" onclick="S.pickup='${p}';render()">${p === 'asap' ? t('asap') : t('min', p)}</button>`).join('')}</div>
      <label>${t('exact')}</label><input type="time" id="pickTime" class="${S.pickup === 'at' ? 'on' : ''}" value="${esc(S.pickupTime || '')}" onchange="S.pickupTime=this.value;S.pickup='at';render()" onclick="this.showPicker&&this.showPicker()">
      <label>${t('note')}</label><input value="${esc(S.note)}" oninput="S.note=this.value" maxlength="200"><br><br><button class="btn" id="placeBtn" onclick="placeOrder()">${t('checkout')}</button>`;
  } else if (S.tab === 'orders') {
    v = `<h2>${t('orders')}</h2>` + (S.orders.length ? S.orders.map(o => orderCard(o, false)).join('') : `<div class="card mut">${t('empty')}</div>`);
  } else if (S.tab === 'spend') {
    const p = S.spend; v = `<h2>${t('spend')}</h2>` + (p ? `<div class="stat"><div class="card"><b>${money(p.total)}</b><span class="mut">${t('spent')}</span></div><div class="card"><b>${money(p.week)}</b><span class="mut">${t('week')}</span></div></div><div class="card"><b>${p.count}</b> <span class="mut">${t('cnt')}</span></div><h2>${t('by')}</h2>` + p.by.map(r => `<div class="card row"><div class="emo">${esc(r.emoji)}</div><div class="grow"><b>${esc(nm(r))}</b><div class="mut">${r.c} ${t('cnt')}</div></div><b class="price">${money(r.s)}</b></div>`).join('') : '');
  }
  const act = o => o.status === 'new';
  return `${topbar()}${S.tab === 'menu' && !S.rest ? ticker() : ''}${v}<nav class="tabs">${[['menu', '🍽️', t('menu')], ['cart', '🛒', t('cart') + (cartCount() ? ' ' + cartCount() : '')], ['orders', '🧾', t('orders')], ['spend', '💰', t('spend')]].map(([k, e, l]) => `<button class="${S.tab === k ? 'on' : ''}" onclick="go('${k}')"><span>${e}</span>${l}</button>`).join('')}</nav>`;
}
function orderCard(o, r) {
  const items = o.items.map(i => `${i.qty}× ${esc(i.emoji)} ${esc(nm(i))}`).join('<br>');
  const when = new Date(o.created).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  const pk = o.pickup === 'asap' ? t('asap') : String(o.pickup).startsWith('at:') ? '🕝 ' + new Date(+o.pickup.slice(3)).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' }) : t('min', o.pickup);
  let btns = '';
  if (r) { if (o.status === 'new') btns = `<button class="btn sm" onclick="setStatus(${o.id},'preparing')">${t('start')}</button> <button class="btn sm bad" onclick="setStatus(${o.id},'cancelled')">${t('cancel')}</button>`; else if (o.status === 'preparing') btns = `<button class="btn sm ok" onclick="setStatus(${o.id},'ready')">${t('markReady')}</button>`; else if (o.status === 'ready') btns = `<button class="btn sm ok" onclick="setStatus(${o.id},'collected')">${t('done')}</button>`; }
  else if (o.status === 'new') btns = `<button class="btn sm bad" onclick="cancelOrder(${o.id})">${t('cancel')}</button>`;
  const fresh = S.fresh && S.fresh.has(o.id) ? ' fresh' : '';
  const track = (!r && o.status !== 'cancelled') ? tracker(o) : '';
  const timer = (r && ['new', 'preparing'].includes(o.status)) ? `<span class="timer" data-since="${o.created}"></span>` : '';
  const press = (r && ['new', 'preparing'].includes(o.status)) ? `<span class="press" data-press="${etaTarget(o)}" style="display:none">🔥 ${t('press')}</span>` : '';
  return `<div class="card${fresh}"><div class="row"><b class="grow">${t('orderNo')}${o.id} ${r ? '· ' + esc(o.sname) : '· ' + esc(o.remoji) + ' ' + esc(rnm(o))}</b>${timer}${press}<span class="st ${o.status}">${t(o.status)}</span></div>${track}
  <div style="margin:8px 0">${items}</div>${o.note ? `<div class="mut">📝 ${esc(o.note)}</div>` : ''}<div class="mut">${when} · ⏱ ${pk} · 💵</div><div class="row" style="margin-top:8px"><b class="price grow">${money(o.total)}</b>${btns}</div></div>`;
}
const PREP = 8; // estimated minutes
function etaTarget(o) { if (String(o.pickup).startsWith('at:')) return Math.max(o.created + PREP * 60000, +o.pickup.slice(3)); const lead = o.pickup === 'asap' ? 0 : +o.pickup; return o.created + Math.max(PREP, lead) * 60000; }
function tracker(o) {
  const idx = ['new', 'preparing', 'ready', 'collected'].indexOf(o.status);
  const lab = [['🧾', 's_new'], ['👨‍🍳', 's_prep'], ['✅', 's_ready'], ['🎉', 's_done']];
  let eta = '';
  if (o.status === 'ready') eta = `<div class="eta rdy">${t('etaReady')}</div>`;
  else if (o.status !== 'collected') eta = `<div class="eta" data-eta="${etaTarget(o)}"></div>`;
  return `<div class="steps">${lab.map(([e, k], i) => `<div class="s ${i < idx || o.status === 'collected' ? 'done' : ''} ${i === idx && o.status !== 'collected' ? 'cur done' : ''}"><i>${e}</i>${t(k)}</div>`).join('')}</div>${eta}`;
}
function tickUI() {
  const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  document.querySelectorAll('[data-eta]').forEach(el => { const ms = +el.dataset.eta - Date.now(); if (ms > 0) { const s = Math.ceil(ms / 1000); el.classList.remove('late'); el.textContent = '⏳ ' + t('eta') + ' ' + fmt(s); } else { const s = Math.floor(-ms / 1000); el.classList.add('late'); el.textContent = '⏰ ' + t('lateBy') + ' ' + fmt(s); } });
  document.querySelectorAll('[data-press]').forEach(el => { el.style.display = Date.now() > +el.dataset.press ? '' : 'none'; });
  document.querySelectorAll('[data-since]').forEach(el => { const s = Math.max(0, Math.floor((Date.now() - +el.dataset.since) / 1000)); el.textContent = '⏱ ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); el.className = 'timer' + (s > 600 ? ' hot' : s > 300 ? ' warn' : ''); });
}
setInterval(tickUI, 1000);
function confetti() { const em = ['🍔', '🍕', '🍟', '🌯', '🥤', '🍩', '⭐']; for (let i = 0; i < 28; i++) { const d = document.createElement('div'); d.className = 'cf'; d.textContent = em[i % em.length]; d.style.left = Math.random() * 100 + 'vw'; d.style.animationDelay = Math.random() * .6 + 's'; d.style.fontSize = 18 + Math.random() * 18 + 'px'; document.body.appendChild(d); setTimeout(() => d.remove(), 3200); } }
async function go(tab) { S.tab = tab; await refresh(); }
async function openRest(id) { S.rest = S.restaurants.find(r => r.id === id); S.cart = {}; S.menu = await api('menu/' + id); render(); }
function cartAdd(id, d) { const i = S.menu.find(x => x.id === id); const n = Math.max(0, Math.min(i.stock, (S.cart[id] || 0) + d)); if (n) S.cart[id] = n; else delete S.cart[id]; S.bumpId = id; render(); S.bumpId = null; document.querySelectorAll('.cartbar .btn').forEach(b => b.classList.add('bump')); }
async function placeOrder() {
  let pickup = S.pickup;
  if (pickup === 'at') {
    const mtm = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(S.pickupTime || '');
    if (!mtm) { toast(t('needTime')); return; }
    const d = new Date(); d.setHours(+mtm[1], +mtm[2], 0, 0);
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    pickup = 'at:' + d.getTime();
  }
  $('#placeBtn').disabled = true;
  try { await api('orders', 'POST', { restaurant_id: S.rest.id, items: Object.entries(S.cart).map(([item_id, qty]) => ({ item_id: +item_id, qty })), pay: 'cash', pickup, note: S.note }); toast(t('placed')); confetti(); S.cart = {}; S.note = ''; S.pickup = 'asap'; S.pickupTime = ''; S.tab = 'orders'; await refresh(); }
  catch (e) { toast(e.data?.error === 'stock' ? t('stockErr') + (e.data.item || '') : t('invalid')); S.menu = await api('menu/' + S.rest.id); render(); }
}
async function cancelOrder(id) { try { await api(`orders/${id}/cancel`, 'POST'); } catch { toast(t('tooLate')); } refresh(); }

// ---------- restaurant ----------
const sum = (a) => a.reduce((x, y) => x + y, 0);
function restaurantView() {
  let v = '';
  const newCount = S.orders.filter(o => o.status === 'new').length;
  if (S.tab === 'board') {
    const act = S.orders.filter(o => ['new', 'preparing', 'ready'].includes(o.status)), old = S.orders.filter(o => !['new', 'preparing', 'ready'].includes(o.status)).slice(0, 15);
    v = `<div class="card row"><b class="grow">${esc(S.me.emoji)} ${esc(lang === 'ar' ? S.me.name : (S.me.name_en || S.me.name))}</b><button class="pill" onclick="toggleOpen()">${S.me.open ? '🟢 ' + t('open') : '🔴 ' + t('shut')}</button></div><div class="chips"><div class="card ${newCount ? 'hl' : ''}"><b>${newCount}</b><span class="mut">${t('cNew')}</span></div><div class="card"><b>${S.orders.filter(o => o.status === 'preparing').length}</b><span class="mut">${t('cPrep')}</span></div><div class="card"><b>${S.orders.filter(o => o.status === 'ready').length}</b><span class="mut">${t('cReady')}</span></div></div><h2>${t('board')}</h2>` + (act.length ? act.map(o => orderCard(o, true)).join('') : `<div class="card mut">${t('empty')}</div>`) + (old.length ? `<h2>…</h2>` + old.map(o => orderCard(o, true)).join('') : '');
  } else if (S.tab === 'income') {
    const p = S.income; if (p) { const mx = Math.max(1, ...p.days.map(d => d.s)); v = `<h2>${t('income')}</h2><div class="stat"><div class="card"><b>${money(p.today)}</b><span class="mut">${t('today')} · ${p.todayCount} ${t('cnt')}</span></div><div class="card"><b>${money(p.total)}</b><span class="mut">${t('allTime')} · ${p.count} ${t('cnt')}</span></div></div>
      <h2>${t('last7')}</h2><div class="card"><div class="bars">${p.days.map(d => `<div><i style="height:${Math.round(d.s / mx * 80)}px"></i>${new Date(d.t).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'short' })}</div>`).join('')}</div></div>
      <h2>${t('top')}</h2>` + (p.top.length ? p.top.map(x => `<div class="card row"><div class="emo">${esc(x.emoji)}</div><b class="grow">${esc(nm(x))}</b><b>×${x.q}</b></div>`).join('') : `<div class="card mut">${t('empty')}</div>`); }
  } else if (S.tab === 'stock') {
    v = `<h2>${t('stock')}</h2>` + S.items.map(i => S.edit === i.id ? itemForm(i) : `<div class="card row" onclick="S.edit=${i.id};render()"><div class="emo">${esc(i.emoji)}</div><div class="grow"><b>${esc(nm(i))}</b><div class="price">${money(i.price)}</div></div><div style="text-align:center"><b style="font-size:20px;color:${i.stock <= 5 ? 'var(--bad)' : 'var(--ink)'}">${i.stock}</b><div class="mut">${i.stock <= 5 ? t('lowStock') : t('qty')}</div></div></div>`).join('') + (S.edit === 'new' ? itemForm({ id: 'new', name: '', name_en: '', emoji: '🍽️', price: '', stock: '' }) : `<button class="btn" onclick="S.edit='new';render()">＋ ${t('newItem')}</button>`);
  }
  return `${topbar()}${v}<nav class="tabs">${[['board', '🧾', t('board')], ['income', '💰', t('income')], ['stock', '📦', t('stock')]].map(([k, e, l]) => `<button class="${S.tab === k ? 'on' : ''}" onclick="go('${k}')"><span>${e}</span>${l}${k === 'board' && newCount ? `<i class="badge">${newCount}</i>` : ''}</button>`).join('')}</nav>`;
}
function itemForm(i) {
  return `<div class="card"><label>${t('name')}</label><input id="e_name" value="${esc(i.name)}"><label>${t('name_en')}</label><input id="e_nameen" value="${esc(i.name_en)}"><label>${t('emoji')}</label><input id="e_emoji" value="${esc(i.emoji)}" maxlength="4">
  <div class="row"><div class="grow"><label>${t('price')}</label><input id="e_price" type="number" inputmode="decimal" value="${i.price}"></div><div class="grow"><label>${t('qty')}</label><input id="e_stock" type="number" inputmode="numeric" value="${i.stock}"></div></div>
  <div class="row" style="margin-top:8px"><button class="btn sm" onclick="saveItem('${i.id}')">${t('save')}</button><button class="btn sm sec" onclick="S.edit=null;render()">✕</button>${i.id !== 'new' ? `<button class="btn sm bad" onclick="delItem(${i.id})">${t('del')}</button>` : ''}</div></div>`;
}
async function saveItem(id) {
  const d = { name: $('#e_name').value, name_en: $('#e_nameen').value, emoji: $('#e_emoji').value, price: $('#e_price').value, stock: $('#e_stock').value };
  try { await (id === 'new' ? api('items', 'POST', d) : api('items/' + id, 'PUT', d)); S.edit = null; await refresh(); } catch { toast(t('invalid')); }
}
async function delItem(id) { await api('items/' + id, 'DELETE'); S.edit = null; refresh(); }
async function setStatus(id, status) { try { await api(`orders/${id}/status`, 'POST', { status }); } catch {} refresh(); }
async function toggleOpen() { await api('open', 'POST', { open: !S.me.open }); S.me.open = S.me.open ? 0 : 1; render(); }

// ---------- shared ----------
function render() { setTimeout(tickUI, 0); const key = !!S.me + '|' + S.tab + '|' + (S.rest ? S.rest.id : '') + '|' + S.authMode + '|' + lang; $('#app').classList.toggle('still', key === S.lastKey); S.lastKey = key; if (!S.me) { $('#app').innerHTML = authView(); return; } const keep = document.activeElement?.id; $('#app').innerHTML = ROLE === 'student' ? studentView() : restaurantView(); }
async function refresh() {
  const knownIds = new Set(S.orders.map(o => o.id));
  try {
    if (ROLE === 'student') {
      if (S.tab === 'menu') { S.restaurants = await api('restaurants'); if (S.rest) { S.menu = await api('menu/' + S.rest.id); } }
      if (S.tab === 'cart' && !S.rest) S.tab = 'menu';
      S.orders = await api('orders'); if (S.tab === 'spend') S.spend = await api('spending');
    } else {
      S.orders = await api('orders'); if (S.tab === 'income') S.income = await api('income'); if (S.tab === 'stock') S.items = await api('items');
      S.me = { ...S.me, ...(await api('me')) };
    }
  } catch (e) { if (e.status === 401) { S.me = null; } }
  if (ROLE === 'restaurant' && knownIds.size) S.fresh = new Set(S.orders.filter(o => !knownIds.has(o.id)).map(o => o.id)); else S.fresh = null;
  render();
}
function connect() {
  if (S.es) S.es.close(); S.es = new EventSource(API + 'events');
  S.es.onmessage = async e => {
    if (e.data === 'orders') { const before = S.orders.filter(o => o.status === 'new').length, prev = JSON.stringify(S.orders.map(o => o.status)); if (S.edit && S.tab === 'stock') { S.orders = await api('orders'); return; } await refresh(); if (ROLE === 'restaurant' && S.orders.filter(o => o.status === 'new').length > before) { beep(); toast('🔔 ' + t('newOrder')); if (navigator.vibrate) navigator.vibrate(200); } else if (ROLE === 'student' && JSON.stringify(S.orders.map(o => o.status)) !== prev) { const rd = S.orders.some(o => o.status === 'ready'); toast(rd ? '🔔 ' + t('etaReady') : '🔔 ' + t('changed')); if (rd) { beep(); confetti(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } } }
    else if (e.data === 'menu' && ROLE === 'student' && S.tab !== 'cart') { if (S.tab === 'menu') refresh(); }
  };
}
async function boot() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  try { S.me = await api('me'); connect(); await refresh(); } catch { S.me = null; render(); }
}
boot();
