import { $, esc, cacheGet, cacheSet, openModal, closeModal, toast } from './core.js';
import { ESRI_KEY } from './config.js';

// Gemensamma kartor för hela appen. Vanlig karta från OpenStreetMap, flygfoto från Esri.
const OSM_ATTR = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> bidragsgivare';
const ESRI_ATTR = 'Bilder: Esri, Maxar, Earthstar Geographics och GIS User Community';
export function baseLayers() {
  const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: OSM_ATTR });
  const satUrl = ESRI_KEY
    ? `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${ESRI_KEY}`
    : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const sat = L.tileLayer(satUrl, { maxZoom: 19, attribution: ESRI_ATTR });
  return { osm, sat };
}
export function makeMap(el, { zoomControl = true } = {}) {
  const map = L.map(el, { zoomControl: false, attributionControl: true });
  map.attributionControl.setPrefix(false);
  const { osm, sat } = baseLayers();
  (cacheGet('mapLayer') === 'sat' ? sat : osm).addTo(map);
  L.control.layers({ 'Karta': osm, 'Flygfoto': sat }, null, { position: 'topright' }).addTo(map);
  map.on('baselayerchange', e => cacheSet('mapLayer', e.layer === sat ? 'sat' : 'osm'));
  if (zoomControl) L.control.zoom({ position: 'bottomright' }).addTo(map);
  setTimeout(() => map.invalidateSize(), 200);
  return map;
}

// ---------- plats för pass och träffar ----------
export const pinIcon = () => L.divIcon({ className: 'mk', html: '<span>📍</span>', iconSize: [30, 30], iconAnchor: [15, 28] });
export const directions = (lat, lng) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

export function placeHtml(lat, lng, name, id = 'pmap') {
  if (lat == null || lng == null) return '';
  return `<div class="map placemap" id="${id}"></div>
    <div class="btns" style="margin-top:6px"><a class="btn secondary small" target="_blank" rel="noopener" href="${directions(lat, lng)}">🧭 Vägbeskrivning${name ? ' till ' + esc(name) : ''}</a></div>`;
}
export function drawPlace(el, lat, lng) {
  if (!el || !window.L || lat == null) return;
  const map = makeMap(el);
  L.marker([lat, lng], { icon: pinIcon() }).addTo(map);
  map.setView([lat, lng], 15);
}

// Välj plats: tryck på kartan eller använd din position
export function pickPlace(cur, onPick) {
  openModal(`<div class="row between"><h2 style="margin:0">📍 Var ska ni träna?</h2><button class="btn ghost small" id="cl">✕</button></div>
    <div class="small muted" style="margin:6px 0">Tryck på kartan där ni ses, eller använd din position.</div>
    <div class="map" id="pp" style="height:52dvh"></div>
    <div class="btns"><button class="btn secondary" id="me">🎯 Min position</button>${cur?.lat != null ? '<button class="btn secondary" id="rm">Ta bort plats</button>' : ''}</div>
    <div class="btns"><button class="btn" id="ok">Använd platsen</button></div>`, s => {
    const map = makeMap($('#pp', s));
    let pos = cur?.lat != null ? [cur.lat, cur.lng] : null, mk = null;
    const set = p => { pos = [+p[0].toFixed(6), +p[1].toFixed(6)]; if (mk) mk.setLatLng(pos); else mk = L.marker(pos, { icon: pinIcon(), draggable: true }).addTo(map).on('dragend', e => { const ll = e.target.getLatLng(); pos = [+ll.lat.toFixed(6), +ll.lng.toFixed(6)]; }); };
    if (pos) { set(pos); map.setView(pos, 15); } else map.setView(cacheGet('lastPlace') || [59.3, 16.5], cacheGet('lastPlace') ? 13 : 6);
    map.on('click', e => set([e.latlng.lat, e.latlng.lng]));
    $('#cl', s).onclick = closeModal;
    $('#me', s).onclick = () => navigator.geolocation?.getCurrentPosition(p => { set([p.coords.latitude, p.coords.longitude]); map.setView(pos, 16); },
      () => toast('Kunde inte hämta din position'), { enableHighAccuracy: true, timeout: 15000 });
    if ($('#rm', s)) $('#rm', s).onclick = () => { closeModal(); onPick(null); };
    $('#ok', s).onclick = () => { if (!pos) return toast('Tryck på kartan först'); cacheSet('lastPlace', pos); closeModal(); onPick({ lat: pos[0], lng: pos[1] }); };
  });
}
