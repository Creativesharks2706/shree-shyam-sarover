// Prices, which flats are sold, and the WhatsApp message. Everything comes from assets/sales.json, for the page, the 3D tour and the brochure.
export const ORDN = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
export const STATUS = {available: ['Available', '#2fae6a'], booked: ['Booked', '#e0a52e'], sold: ['Sold', '#d2463c']};
export const KIND = {s: 'Studio', 1: '1 BHK', 2: '2 BHK', 3: '3 BHK', 4: '4 BHK', p: '3 BHK with pool'};
export const crore = v => v >= 1e7 ? '₹' + (v / 1e7).toFixed(2) + ' crore' : '₹' + (v / 1e5).toFixed(1) + ' lakh', lakh = v => v >= 1e5 ? '₹' + (v / 1e5).toFixed(2) + ' lakh' : '₹' + Math.round(v).toLocaleString('en-IN');
export const rupees = v => '₹' + Math.round(v).toLocaleString('en-IN');
export const emi = (loan, years, rate) => { const r = rate / 1200, n = years * 12; return r ? loan * r / (1 - (1 + r) ** -n) : loan / n; };
const read = async () => {
  const D = await (await fetch(new URL('assets/sales.json?t=' + Math.floor(Date.now() / 9000), import.meta.url), {cache: 'no-store'})).json();
  if (D.sheet) try { // a published Google Sheet with two columns, flat number and status, wins over the list in the file
    for (const l of (await (await fetch(D.sheet, {cache: 'no-store'})).text()).split(/\r?\n/)) { const [id, s] = l.split(',').map(v => v.trim().replace(/^"|"$/g, '')); if (/^[AB]-\d{3,4}$/i.test(id)) D.status[id.toUpperCase()] = /sold/i.test(s) ? 'sold' : /book|hold/i.test(s) ? 'booked' : 'available'; }
  } catch (e) { console.warn('sheet', e); }
  return D;
};
// the view and the light from a flat, in plain words
const view = f => f.tower === 'A' ? f.back ? (f.x1 < 10 ? 'Party lawn and jogging track' : 'Clubhouse and the city') : (f.x1 < 12 ? 'Central garden and kids play area' : 'Fountain, pool and the lake') : f.back ? (f.x1 < -92 ? 'Pet park' : "Seniors' garden") : (f.x1 < -95 ? 'Tennis court and the lake' : f.x0 > -84 ? 'Yoga deck and amphitheatre' : 'Forecourt and the lake');
export const parkFacing = f => f.tower === 'A' ? (f.back ? f.x1 < 10 : f.x1 < 12) : f.back || f.x0 > -84;
let now;
export async function loadSales() {
  let D = await read(); const here = new URL('.', import.meta.url).href, heard = [];
  now = {get D() { return D; },
    status: f => D.status[f.id] || 'available', count: (list, s) => list.filter(f => now.status(f) === s).length,
    area: f => D.area[f.t], view, facing: f => f.back ? 'North' : 'South', sun: f => f.back ? 'Soft daylight, no direct sun' : 'Direct sun from noon to evening',
    price(f) { // every part of the price, in rupees
      const a = D.area[f.t], r = D.rate[f.tower] + D.rise * (f.floor - 1), L = [[`${a.toLocaleString('en-IN')} sq ft at ${rupees(r)}`, a * r]]; if (f.corner) L.push(['Corner flat', D.corner]); if (parkFacing(f)) L.push(['Garden view', D.park]); if (f.t === 'p') L.push(['Private pool and deck', D.pool]); L.push([f.t === '4' || f.t === 'p' ? 'Covered parking, 2 cars' : 'Covered parking, 1 car', D.parking * (f.t === '4' || f.t === 'p' ? 2 : 1)]);
      const base = L.reduce((s, q) => s + q[1], 0), gst = base * D.gst / 100; L.push([`GST ${D.gst}%`, gst]); return {lines: L, total: Math.round((base + gst) / 1000) * 1000}; },
    plan(f) { const t = now.price(f).total; return D.plan.map(([n, p]) => [n, p, t * p / 100]); }, booking: f => now.price(f).total * D.plan[0][1] / 100,
    monthly: f => emi(now.price(f).total * D.loan.share / 100, D.loan.years, D.loan.rate),
    // a flat in a few tidy lines. The link comes first: WhatsApp shows its photo above the message
    lines: f => `${here}f/${f.id}.html\n\n🏠 *Flat ${f.id}, ${KIND[f.t]}*\n📍 Tower ${f.tower}, ${ORDN(f.floor)} floor, ${now.facing(f)} facing\n📐 About ${now.area(f).toLocaleString('en-IN')} sq ft with the balcony\n🌳 ${view(f)}` + (now.status(f) === 'sold' ? '\n🔴 Sold' : `\n💰 ${crore(now.price(f).total)}${D.sample ? ' (sample price)' : ' with parking and GST'}\n${now.status(f) === 'booked' ? '🟡 Booked' : '🟢 Available'}`),
    whatsapp: f => `https://wa.me/${D.phone}?text=${encodeURIComponent(`*Keshav Apartments, Mansarovar, Jaipur*\n\nHello, ${now.status(f) === 'sold' ? 'I liked this flat but it is sold. Please show me a similar one.' : 'I am interested in this flat. Please send me the details.'}\n\n${now.lines(f)}\n\n📄 Brochure: ${here}Keshav-Apartments-Brochure.pdf`)}`,
    onChange(fn) { heard.push(fn); }};
  setInterval(async () => { if (document.hidden) return; try { const n = await read(); if (JSON.stringify(n) !== JSON.stringify(D)) { D = n; heard.forEach(f => f()); } } catch { /* try again in ten seconds */ } }, 10000);
  return now;
}
