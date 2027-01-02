// Prices, which flats are sold, and the WhatsApp message. Everything comes from assets/sales.json, for the page and for the 3D tour.
export const ORDN = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
export const STATUS = {available: ['Available', '#2fae6a'], hold: ['On hold', '#e0a52e'], sold: ['Sold', '#d2463c']};
export const crore = v => '₹' + (v / 1e7).toFixed(2) + ' crore', lakh = v => v >= 1e5 ? '₹' + (v / 1e5).toFixed(2) + ' lakh' : '₹' + Math.round(v).toLocaleString('en-IN');
export const emi = (loan, years, rate) => { const r = rate / 1200, n = years * 12; return r ? loan * r / (1 - (1 + r) ** -n) : loan / n; };
let data; export const loadSales = () => data ||= fetch(new URL('assets/sales.json?d=' + new Date().toISOString().slice(0, 13), import.meta.url)).then(r => r.json()).then(D => {
  const of = n => D.floors[n], all = Object.values(D.floors), count = s => all.filter(f => f.status === s).length, here = new URL('.', import.meta.url).href;
  return {D, of, count, monthly: n => emi(of(n).price * D.loan.share / 100, D.loan.years, D.loan.rate),
    whatsapp(n) { const f = of(n), t = f.status === 'sold' ? `Hello, I liked the ${ORDN(n)} floor flat at Keshav Apartments, but it is sold. Please tell me about a similar flat.` : `Hello, I like the ${ORDN(n)} floor flat at Keshav Apartments, Mansarovar, Jaipur.\n${D.flat}, about ${D.area.toLocaleString('en-IN')} sq ft, ${crore(f.price)}${f.status === 'hold' ? ' (on hold)' : ''}.\nPlease send me the details and a time to visit.`; return `https://wa.me/${D.phone}?text=${encodeURIComponent(t + `\n\nSee it in 3D: ${here}3d/index.html#floor-${n}\nBrochure: ${here}Keshav-Apartments-Brochure.pdf`)}`; }};
});
