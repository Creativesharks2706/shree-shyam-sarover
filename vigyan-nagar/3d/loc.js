// Where Vigyan Nagar is: a real map with the road to each place, and the distances beside it.
// Distances and times were read from Google Maps driving directions; road shapes come from OpenStreetMap.
const HERE = new URL('.', import.meta.url), LIB = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl', STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
let lib; const maplibre = () => lib ||= new Promise((ok, no) => { const l = mk('link'), s = mk('script'); l.rel = 'stylesheet'; l.href = LIB + '.css'; s.src = LIB + '.js'; s.onload = () => ok(self.maplibregl); s.onerror = no; document.head.append(l, s); });
const dir = (to, from) => 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + to[1] + ',' + to[0] + (from ? '&origin=' + from[1] + ',' + from[0] : '');

export async function mountLocation(root, { heading = 'h2', first = 'airport', page = false } = {}) {
  const D = await (await fetch(new URL('assets/location.json?v=3', HERE))).json(), all = D.groups.flatMap(g => g.p), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const box = mk('div', 'loc'), mapBox = mk('div', 'loc-map'), side = mk('div', 'loc-side'), head = mk('div', 'loc-head'), list = mk('div', 'loc-list'), foot = mk('div', 'loc-foot'), row = mk('div', 'r'), go = mk('a', '', 'Directions from me'), see = mk('a', '', 'Open Google Maps');
  head.append(mk(heading, '', 'How far is it?'), mk('p', '', 'By road to the entrance gate. Pick a place to see the way.'));
  for (const g of D.groups) { list.append(mk('h4', '', g.t)); for (const p of g.p) { const b = mk('button'); b.type = 'button'; b.append(mk('b', '', p.n), mk('strong', '', p.km), mk('small', '', p.s), mk('small', '', p.t)); b.onclick = () => pick(p); p.b = b; list.append(b); } }
  for (const a of [go, see]) { a.target = '_blank'; a.rel = 'noopener'; } go.href = dir(D.gate); row.append(go, see); foot.append(row, mk('p', '', 'Distance and time from Google Maps, in light traffic. Times change with traffic.'));
  side.append(head, list, foot); box.append(mapBox, side); root.replaceChildren(box);
  const tab = mk('div', 'loc-tab'), tR = mk('button', '', 'Full route'), tS = mk('button', '', 'Near the site'); for (const b of [tR, tS]) b.type = 'button'; tab.append(tR, tS); mapBox.append(tab);
  let map, G, pin, cur, near = false;
  const edges = () => { const w = mapBox.clientWidth, s = w < 620; return s ? { top: 112, bottom: 62, left: 76, right: 76 } : { top: 110, bottom: 80, left: 110, right: 110 }; };
  function look(fast) {
    tR.setAttribute('aria-pressed', !near); tS.setAttribute('aria-pressed', near); if (!map) return; const o = { padding: edges(), duration: fast || still ? 0 : 1100, maxZoom: 16.2 };
    if (near) { map.easeTo({ center: [D.gate[0] - .0002, D.gate[1] + .0014], zoom: mapBox.clientWidth < 620 ? 14.3 : 15.3, duration: o.duration }); return; }
    const b = new G.LngLatBounds(D.gate, D.gate); cur.line.forEach(q => b.extend(q)); b.extend(cur.at); map.fitBounds(b, o);
  }
  function draw(fast) {
    if (!map) return; map.getSource('way')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: cur.line } }); pin?.remove();
    const e = mk('div', 'loc-pin' + (cur.at[1] < D.gate[1] ? ' under' : '')); e.append(mk('span', '', `${cur.n}, ${cur.km}`), mk('i')); pin = new G.Marker({ element: e, anchor: cur.at[1] < D.gate[1] ? 'top' : 'bottom', offset: [0, cur.at[1] < D.gate[1] ? -7 : 7] }).setLngLat(cur.at).addTo(map); site(); look(fast);
  }
  let home; function site() { home?.remove(); const up = cur.at[1] < D.gate[1], e = mk('div', 'loc-pin site' + (up ? '' : ' under')); e.append(mk('span', '', 'Vigyan Nagar'), mk('i')); home = new G.Marker({ element: e, anchor: up ? 'bottom' : 'top', offset: [0, up ? 9 : -9] }).setLngLat(D.gate).addTo(map); }
  function pick(p, fast) { cur = p; near = false; for (const q of all) q.b.setAttribute('aria-pressed', q === p); see.href = dir(D.gate, p.at); see.setAttribute('aria-label', `See the way from ${p.n} on Google Maps`); tR.setAttribute('aria-pressed', true); tS.setAttribute('aria-pressed', false); draw(fast); }
  tR.onclick = () => { near = false; look(); }; tS.onclick = () => { near = true; look(); };
  pick(all.find(p => p.id === first) || all[0], true);
  try {
    G = await maplibre(); const el = mk('div'); mapBox.prepend(el); map = new G.Map({ container: el, style: STYLE, center: D.gate, zoom: 8, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, cooperativeGestures: page });
    map.touchZoomRotate.disableRotation(); map.addControl(new G.NavigationControl({ showCompass: false }), 'bottom-right'); map.addControl(new G.ScaleControl({ maxWidth: 90 }), 'bottom-left');
    if (mapBox.clientWidth < 620) map.once('load', () => el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));
    new ResizeObserver(() => { map.resize(); }).observe(mapBox); draw(true);
    map.on('style.load', () => { map.addSource('way', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: cur.line } } }); map.addSource('site', { type: 'geojson', data: D.site }); const is = ['get', 'b']; map.addLayer({ id: 'site', type: 'fill', source: 'site', minzoom: 12.5, filter: ['==', is, 'site'], paint: { 'fill-color': '#7d8696' } }); map.addLayer({ id: 'plots', type: 'fill', source: 'site', minzoom: 12.5, filter: ['!=', is, 'site'], paint: { 'fill-color': ['match', is, 'A', '#c9d6f2', 'B', '#bfe3d3', 'C', '#f0dfae', 'S', '#f5b58c', '#4db57d'], 'fill-outline-color': '#fff' } }); const l = { 'line-cap': 'round', 'line-join': 'round' }; map.addLayer({ id: 'way-edge', type: 'line', source: 'way', layout: l, paint: { 'line-color': '#fff', 'line-width': 9 } }); map.addLayer({ id: 'way', type: 'line', source: 'way', layout: l, paint: { 'line-color': '#e2601a', 'line-width': 5 } }); });
  } catch (e) { map = null; tab.hidden = true; mapBox.append(mk('p', 'loc-no', 'The map could not load. The distances are in the list, and Google Maps opens from the button.')); }
  return { pick: id => pick(all.find(p => p.id === id)), get map() { return map; } };
}
