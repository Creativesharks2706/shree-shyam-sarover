// Shared by the page and the 3D tour: the site visit form, saved flats, the live status board, WhatsApp, and sheets that close with a downward swipe.
import {STATUS, KIND, ORDN, crore} from './sales.js?v=11';
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };

/* ---- saved flats, kept on this phone only ---- */
const KEY = 'keshav-saved', told = []; let list = []; try { list = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* private mode */ }
export const saved = {get all() { return list; }, has: id => list.includes(id), toggle(id) { list = list.includes(id) ? list.filter(v => v !== id) : [...list, id]; try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* private mode */ } told.forEach(f => f()); return list.includes(id); }, onChange: f => told.push(f)};

/* ---- a sheet follows the finger down and closes ---- */
export function swipeDown(sheet, close) {
  let y0 = 0, x0 = 0, d = 0, on = false, t0 = 0, id = null;
  const top = t => { if (t.closest('.top')) return true; for (let e = t; e && e !== sheet.parentElement; e = e.parentElement) if (e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollTop > 1) return false; return true; };
  sheet.addEventListener('touchstart', e => { id = null; if (e.touches.length > 1 || innerWidth > 700 && innerHeight > 500 || e.target.closest('input[type=range],.maplibregl-map,select') || !top(e.target)) return; const t = e.touches[0]; id = t.identifier; y0 = t.clientY; x0 = t.clientX; d = 0; on = false; t0 = performance.now(); }, {passive: true});
  sheet.addEventListener('touchmove', e => {
    if (id === null) return; const t = e.touches[0], dy = t.clientY - y0, dx = t.clientX - x0;
    if (!on) { if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return; if (dy < 0 || Math.abs(dx) > dy) { id = null; return; } on = true; sheet.style.transition = 'none'; }
    d = Math.max(0, dy); sheet.style.translate = `0 ${d}px`; if (e.cancelable) e.preventDefault();
  }, {passive: false});
  const end = () => { if (id === null || !on) { id = null; return; } id = null; on = false; const go = d > 90 || d / Math.max(1, performance.now() - t0) > .55; sheet.style.transition = 'translate .22s ease-out'; sheet.style.translate = go ? '0 100%' : '0 0'; setTimeout(() => { if (go) close(); sheet.style.transition = sheet.style.translate = ''; }, 230); };
  sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', end);
}

/* ---- every flat of both towers at a glance ---- */
export function board(root, {sales, flats, pass = () => true, pick, now}) {
  root.replaceChildren(); for (const k of ['A', 'B']) {
    const T = flats.filter(f => f.tower === k), n = Math.max(...T.map(f => f.n)), g = el('div', 'bd'), h = el('div', 'bd-h'); g.style.setProperty('--n', n);
    h.append(el('b', '', 'Tower ' + k), el('span', '', `${sales.count(T, 'available')} available, ${sales.count(T, 'booked')} booked, ${sales.count(T, 'sold')} sold`)); root.append(h, g);
    const top = T.filter(f => f.floor === 15).sort((a, b) => a.n - b.n); g.append(el('i', 'z', 'Floor')); for (const f of top) g.append(el('i', 'z', {s: 'St', p: '3B', 1: '1B', 2: '2B', 3: '3B', 4: '4B'}[f.t]));
    for (let fl = 15; fl > 0; fl--) { g.append(el('i', 'f', fl)); for (const f of T.filter(q => q.floor === fl).sort((a, b) => a.n - b.n)) { const s = sales.status(f), b = el('button', s + (pass(f) ? '' : ' dim') + (now === f.id ? ' now' : '') + (f.t === 'p' ? ' pool' : ''), fl * 100 + f.n); b.type = 'button'; b.dataset.f = f.id; b.setAttribute('aria-label', `Flat ${f.id}, ${KIND[f.t]}, ${STATUS[s][0]}`); g.append(b); } }
  }
  root.onclick = e => { const b = e.target.closest('button[data-f]'); if (b) pick(flats.find(f => f.id === b.dataset.f)); };
}

/* ---- WhatsApp ---- */
export const waLink = (phone, text) => `https://wa.me/${phone || ''}?text=${encodeURIComponent(text)}`;
export const ASK = [['Price list', 'Hello, please send me the price list of Keshav Apartments, Mansarovar, Jaipur.'], ['Flats available now', 'Hello, which flats are available now at Keshav Apartments, Mansarovar, Jaipur?'], ['Ask something else', 'Hello, I have a question about Keshav Apartments, Mansarovar, Jaipur.']];
export function askMenu(root, {phone, flat, sales, visit, close}) { // what the round WhatsApp button opens
  const L = flat ? [[`About flat ${flat.id}`, null, sales.whatsapp(flat)]] : []; root.replaceChildren(el('b', '', 'Chat on WhatsApp'), el('p', '', 'Choose a message to send.'));
  const v = el('button', '', 'Book a site visit'); v.type = 'button'; v.onclick = () => { close(); visit(); };
  for (const [t, m, h] of [...L, ...ASK]) { const a = el('a', '', t); a.target = '_blank'; a.rel = 'noopener'; a.href = h || waLink(phone, m); a.onclick = () => setTimeout(close, 200); root.append(a); if (t === 'Price list') root.append(v); }
}

/* ---- site visit ---- */
const SLOT = ['10 am to 12 pm', '12 pm to 2 pm', '2 pm to 4 pm', '4 pm to 6 pm']; const mine = {name: '', tel: '', mail: '', slot: SLOT[0]};
export function visitForm(root, {sales, flats, flat = null, done}) {
  const day = n => { const d = new Date(Date.now() + n * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  root.innerHTML = `<form class="vf" novalidate><label>Name<input name="name" autocomplete="name" required></label><label>Mobile number<input name="tel" type="tel" inputmode="numeric" autocomplete="tel" maxlength="16" required></label><label>Email<input name="mail" type="email" inputmode="email" autocomplete="email"></label><label>Flat<select name="flat"></select></label><label>Date<input name="date" type="date" required></label><fieldset><legend>Time</legend>${SLOT.map(s => `<button type="button" data-s="${s}">${s}</button>`).join('')}</fieldset><p class="er" role="alert" hidden></p><button class="wa" type="submit">Send on WhatsApp</button><p class="sm">WhatsApp opens with these details filled in. Press send there to confirm. Nothing is stored on this site.</p></form>`;
  const F = root.firstChild, q = F.elements, err = F.querySelector('.er'), slots = [...F.querySelectorAll('[data-s]')], mark = () => slots.forEach(b => b.setAttribute('aria-pressed', b.dataset.s === mine.slot));
  for (const k of ['name', 'tel', 'mail']) { q[k].value = mine[k]; q[k].oninput = () => mine[k] = q[k].value; } q.date.min = day(0); q.date.value = day(1); mark(); slots.forEach(b => b.onclick = () => { mine.slot = b.dataset.s; mark(); });
  const opt = (v, t) => { const o = el('option', '', t); o.value = v; return o; }, ids = [...new Set([flat?.id, ...saved.all].filter(Boolean))]; q.flat.append(...ids.map(i => opt(i, `${i}, ${KIND[flats.find(f => f.id === i).t]}`)), ...['s', '1', '2', '3', '4', 'p'].map(t => opt('t' + t, `Any ${KIND[t]}`)), opt('', 'Not decided yet')); q.flat.value = flat?.id || ids[0] || '';
  F.onsubmit = e => {
    e.preventDefault(); const tel = q.tel.value.replace(/\D/g, '').replace(/^(0|91)(?=\d{10}$)/, ''), bad = !q.name.value.trim() ? ['name', 'Write your name'] : !/^[6-9]\d{9}$/.test(tel) ? ['tel', 'Write a 10 digit mobile number'] : q.mail.value && !/^\S+@\S+\.\S+$/.test(q.mail.value) ? ['mail', 'Check the email address'] : !q.date.value || q.date.value < q.date.min ? ['date', 'Pick a date from today on'] : null;
    err.hidden = !bad; if (bad) { err.textContent = bad[1]; q[bad[0]].focus(); return; }
    const f = flats.find(v => v.id === q.flat.value), d = new Date(q.date.value + 'T12:00').toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
    const what = f ? sales.lines(f) : q.flat.value ? `🏠 Any ${KIND[q.flat.value.slice(1)]}` : '🏠 Flat not decided yet';
    window.open(waLink(sales.D.phone, `*Site visit request*\n*Keshav Apartments, Mansarovar, Jaipur*\n\n👤 ${q.name.value.trim()}\n📞 ${tel}${q.mail.value ? `\n✉️ ${q.mail.value.trim()}` : ''}\n📅 ${d}\n🕙 ${mine.slot}\n\n${what}`), '_blank', 'noopener'); done?.();
  };
}
