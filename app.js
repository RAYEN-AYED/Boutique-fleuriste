/* =========================================================
   Corolle — maison florale
   Atelier bouquet, boutique, saisons, commandes, stock, chiffres
   ========================================================= */
(function () {
  'use strict';

  /* ---------- Utilitaires ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('corolle-' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('corolle-' + k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }
  };
  const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
  const dt = (n) => nf.format(Math.round(n * 10) / 10) + ' DT';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const highlight = (text, q) => {
    if (!q) return esc(text);
    const n = norm(text), i = n.indexOf(norm(q));
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  };
  const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const shade = (hex, amt) => {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  };
  const plural = (n, s, p) => n + ' ' + (n > 1 ? (p || s + 's') : s);

  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('#toasts').appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 2600);
  }

  /* ---------- Données ---------- */
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const FLOWERS = [
    { id: 'rose', name: 'Rose', price: 4.5, ui: '#D9486B', kind: 'focal', size: 1, season: [3, 4, 5, 6, 7, 8, 9],
      colors: [{ n: 'Rouge', c: '#B3122E', fam: 'rouge' }, { n: 'Rose', c: '#E8879B', fam: 'rose' }, { n: 'Crème', c: '#F3E6D4', fam: 'blanc' }, { n: 'Pêche', c: '#F2AE86', fam: 'pêche' }, { n: 'Jaune', c: '#F2D06B', fam: 'jaune' }] },
    { id: 'pivoine', name: 'Pivoine', price: 9, ui: '#EE8FA9', kind: 'focal', size: 1.25, season: [4, 5],
      colors: [{ n: 'Rose poudré', c: '#F2B3C2', fam: 'rose' }, { n: 'Fuchsia', c: '#D9447F', fam: 'rouge' }, { n: 'Corail', c: '#F0846E', fam: 'pêche' }, { n: 'Blanc', c: '#F7EEE8', fam: 'blanc' }] },
    { id: 'tulipe', name: 'Tulipe', price: 3.5, ui: '#EF6A3A', kind: 'focal', size: .95, season: [11, 0, 1, 2, 3],
      colors: [{ n: 'Orange', c: '#F07A36', fam: 'orange' }, { n: 'Rouge', c: '#D2352E', fam: 'rouge' }, { n: 'Jaune', c: '#F4CC40', fam: 'jaune' }, { n: 'Rose', c: '#EE8DB0', fam: 'rose' }, { n: 'Blanc', c: '#F5F0E4', fam: 'blanc' }, { n: 'Violet', c: '#6E3E8E', fam: 'violet' }] },
    { id: 'renoncule', name: 'Renoncule', price: 5, ui: '#F2A66E', kind: 'focal', size: .95, season: [11, 0, 1, 2, 3],
      colors: [{ n: 'Pêche', c: '#F6B892', fam: 'pêche' }, { n: 'Rose', c: '#F19BB0', fam: 'rose' }, { n: 'Blanc', c: '#F7F1E8', fam: 'blanc' }, { n: 'Jaune', c: '#F3D06A', fam: 'jaune' }, { n: 'Bordeaux', c: '#8E2538', fam: 'rouge' }] },
    { id: 'lys', name: 'Lys', price: 7, ui: '#B9A48F', kind: 'focal', size: 1.15, season: [5, 6, 7, 8],
      colors: [{ n: 'Blanc', c: '#FBF5EE', fam: 'blanc' }, { n: 'Rose', c: '#F4A6BF', fam: 'rose' }, { n: 'Orange', c: '#F49A4A', fam: 'orange' }] },
    { id: 'anemone', name: 'Anémone', price: 4, ui: '#8E5BD0', kind: 'focal', size: .95, season: [10, 11, 0, 1, 2],
      colors: [{ n: 'Violet', c: '#6A3FB5', fam: 'violet' }, { n: 'Blanc', c: '#F6F3EF', fam: 'blanc' }, { n: 'Rouge', c: '#C8243A', fam: 'rouge' }, { n: 'Bleu', c: '#3E4FA8', fam: 'bleu' }] },
    { id: 'mimosa', name: 'Mimosa', price: 3, ui: '#E5B522', kind: 'filler', size: 1, season: [11, 0, 1, 2],
      colors: [{ n: 'Jaune soleil', c: '#F2C230', fam: 'jaune' }] },
    { id: 'lavande', name: 'Lavande', price: 2.5, ui: '#9C8BE0', kind: 'filler', size: 1, season: [5, 6, 7],
      colors: [{ n: 'Lavande', c: '#8A79C9', fam: 'violet' }, { n: 'Mauve clair', c: '#B7A6E0', fam: 'violet' }] },
    { id: 'gypsophile', name: 'Gypsophile', price: 2, ui: '#9DB0BF', kind: 'filler', size: 1, season: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      colors: [{ n: 'Blanc', c: '#FFFFFF', fam: 'blanc' }, { n: 'Rose pâle', c: '#F6D2DE', fam: 'rose' }] },
    { id: 'eucalyptus', name: 'Eucalyptus', price: 2, ui: '#5F8F6F', kind: 'foliage', size: 1, season: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      colors: [{ n: 'Bleu-vert', c: '#8FAE9C', fam: 'vert' }, { n: 'Argenté', c: '#AFC2BA', fam: 'vert' }] }
  ];
  FLOWERS.forEach((f) => { f.color = f.colors[0].c; });
  const F = Object.fromEntries(FLOWERS.map((f) => [f.id, f]));
  const variant = (id, c) => F[id].colors.find((v) => v.c.toLowerCase() === String(c).toLowerCase()) || null;
  const colorName = (id, c) => (variant(id, c) || { n: 'Personnalisé' }).n;
  const WRAP_STYLES = [
    { id: 'kraft', name: 'Kraft', price: 3 },
    { id: 'soie', name: 'Papier de soie', price: 4 },
    { id: 'coreen', name: 'Papier coréen', price: 6 },
    { id: 'feutre', name: 'Feutrine', price: 7 }
  ];
  const WS = Object.fromEntries(WRAP_STYLES.map((w) => [w.id, w]));
  const PAPER_COLORS = ['#C9A27E', '#EFC3CB', '#A9BFA3', '#F1E6D6', '#2F2A33', '#FFFFFF', '#B8CCE4', '#E9C46A'];
  const RIBBON_COLORS = ['#D9486B', '#D4A24C', '#FFFFFF', '#5F7F5B', '#2F2A33', '#8E5BD0'];
  const DEFAULT_WRAP = { style: 'kraft', outer: '#C9A27E', inner: '#F1E6D6', ribbon: '#D9486B' };
  const wrapPrice = (w) => (WS[w && w.style] || WS.kraft).price;
  // composition = liste de [fleur, couleur, quantité]
  const PRESETS = [
    { id: 'aube', name: 'Aube', occ: 'Amour', desc: 'Roses rouges, nuage de gypsophile et eucalyptus.', comp: [['rose', '#B3122E', 7], ['gypsophile', '#FFFFFF', 4], ['eucalyptus', '#8FAE9C', 3]], wrap: { style: 'coreen', outer: '#EFC3CB', inner: '#FFFFFF', ribbon: '#D9486B' }, tint: '#FBE3E8' },
    { id: 'avril', name: "Jardin d'avril", occ: 'Anniversaire', desc: 'Tulipes orangées et renoncules pêche, esprit jardin.', comp: [['tulipe', '#F07A36', 7], ['renoncule', '#F6B892', 3], ['eucalyptus', '#8FAE9C', 3]], wrap: { style: 'kraft', outer: '#C9A27E', inner: '#F1E6D6', ribbon: '#5F7F5B' }, tint: '#FDE6D6' },
    { id: 'promesse', name: 'Promesse', occ: 'Mariage', desc: 'Lys immaculés, renoncules blanches et gypsophile.', comp: [['lys', '#FBF5EE', 3], ['renoncule', '#F7F1E8', 4], ['gypsophile', '#FFFFFF', 5], ['eucalyptus', '#AFC2BA', 3]], wrap: { style: 'soie', outer: '#F1E6D6', inner: '#FFFFFF', ribbon: '#D4A24C' }, tint: '#F6EEE4' },
    { id: 'soleil', name: "Soleil d'hiver", occ: 'Merci', desc: 'Mimosa lumineux et tulipes jaunes pour dire merci.', comp: [['mimosa', '#F2C230', 6], ['tulipe', '#F4CC40', 5], ['eucalyptus', '#8FAE9C', 3]], wrap: { style: 'kraft', outer: '#C9A27E', inner: '#F1E6D6', ribbon: '#D4A24C' }, tint: '#FCF0CF' },
    { id: 'nuit', name: 'Nuit violette', occ: 'Anniversaire', desc: 'Anémones, lavande et roses sur papier nuit.', comp: [['anemone', '#6A3FB5', 5], ['lavande', '#8A79C9', 5], ['rose', '#E8879B', 3]], wrap: { style: 'coreen', outer: '#2F2A33', inner: '#B7A6E0', ribbon: '#D4A24C' }, tint: '#E9E1F6' },
    { id: 'reine', name: 'Pivoine reine', occ: 'Amour', desc: 'Pivoines généreuses, eucalyptus et gypsophile.', comp: [['pivoine', '#F2B3C2', 5], ['eucalyptus', '#8FAE9C', 4], ['gypsophile', '#FFFFFF', 3]], wrap: { style: 'soie', outer: '#A9BFA3', inner: '#F1E6D6', ribbon: '#FFFFFF' }, tint: '#FBE6EC' },
    { id: 'douceur', name: 'Douceur', occ: 'Naissance', desc: 'Renoncules roses, gypsophile et lavande.', comp: [['renoncule', '#F19BB0', 5], ['gypsophile', '#FFFFFF', 6], ['lavande', '#B7A6E0', 3]], wrap: { style: 'feutre', outer: '#F1E6D6', inner: '#EFC3CB', ribbon: '#D9486B' }, tint: '#FDEBDD' },
    { id: 'serenite', name: 'Sérénité', occ: 'Condoléances', desc: 'Lys blancs et feuillage, tout en retenue.', comp: [['lys', '#FBF5EE', 5], ['eucalyptus', '#AFC2BA', 5], ['gypsophile', '#FFFFFF', 4]], wrap: { style: 'soie', outer: '#A9BFA3', inner: '#FFFFFF', ribbon: '#FFFFFF' }, tint: '#E6EEE3' }
  ];
  const P = Object.fromEntries(PRESETS.map((p) => [p.id, p]));
  const OCCASIONS = ['Tous', 'Amour', 'Anniversaire', 'Mariage', 'Naissance', 'Merci', 'Condoléances'];
  const compPrice = (comp, wrap) => comp.reduce((s, [id, , n]) => s + F[id].price * n, 0) + wrapPrice(wrap);
  const compStems = (comp) => comp.reduce((a, x) => a + x[2], 0);
  const compItems = (comp) => { const out = []; let u = 1; comp.forEach(([id, c, n]) => { for (let i = 0; i < n; i++) out.push({ uid: u++, id, color: c }); }); return out; };
  PRESETS.forEach((p) => { p.price = Math.round(compPrice(p.comp, p.wrap) + 6); });

  const STATUSES = [
    { id: 'prep', name: 'À préparer', c: 'var(--rose)' },
    { id: 'atelier', name: 'En atelier', c: 'var(--gold)' },
    { id: 'route', name: 'En livraison', c: 'var(--plum)' },
    { id: 'done', name: 'Livrée', c: 'var(--sage)' }
  ];
  const SEED_ORDERS = [
    { id: 'C-1047', client: 'Nour Jaziri', what: 'Douceur', total: P.douceur.price + 7, slot: "Aujourd'hui · 16h–18h", status: 'prep' },
    { id: 'C-1046', client: 'Karim Haddad', what: 'Nuit violette', total: P.nuit.price, slot: "Aujourd'hui · 14h–16h", status: 'prep' },
    { id: 'C-1045', client: 'Amira Labidi', what: "Soleil d'hiver", total: P.soleil.price + 7, slot: "Aujourd'hui · 11h–13h", status: 'prep' },
    { id: 'C-1044', client: 'Youssef Ammar', what: 'Promesse ×2', total: P.promesse.price * 2, slot: "Aujourd'hui · 11h–13h", status: 'atelier' },
    { id: 'C-1043', client: 'Inès Trabelsi', what: 'Bouquet sur mesure · 12 tiges', total: 64, slot: "Aujourd'hui · 9h–11h", status: 'atelier' },
    { id: 'C-1042', client: 'Mehdi Kefi', what: "Jardin d'avril", total: P.avril.price, slot: "Aujourd'hui · 9h–11h", status: 'route' },
    { id: 'C-1041', client: 'Sarra Ben Salah', what: 'Aube', total: P.aube.price, slot: 'Hier · 18h–20h', status: 'done' },
    { id: 'C-1040', client: 'Rania Mejri', what: 'Sérénité', total: P.serenite.price, slot: 'Hier · 16h–18h', status: 'done' }
  ];
  const SEED_STOCK = {
    rose: { qty: 120, age: 2, life: 9 }, pivoine: { qty: 18, age: 4, life: 6 }, tulipe: { qty: 80, age: 1, life: 7 },
    renoncule: { qty: 45, age: 5, life: 8 }, lys: { qty: 30, age: 7, life: 10 }, anemone: { qty: 24, age: 6, life: 7 },
    mimosa: { qty: 60, age: 2, life: 5 }, lavande: { qty: 12, age: 3, life: 14 }, gypsophile: { qty: 90, age: 1, life: 12 },
    eucalyptus: { qty: 70, age: 3, life: 14 }
  };
  const SEED_STATS = {
    weeks: [2140, 2380, 2210, 2650, 2490, 2820, 3010, 2760, 3240, 3580, 3920, 3150],
    orders: 46,
    sold: { rose: 420, tulipe: 260, pivoine: 140, renoncule: 180, lys: 150, anemone: 90, mimosa: 120, lavande: 70, gypsophile: 210, eucalyptus: 230 }
  };

  /* ---------- État ---------- */
  const savedAtelier = store.get('atelier2', {});
  const state = {
    atelier: Object.assign({ items: [], wrap: Object.assign({}, DEFAULT_WRAP), pick: {}, msg: '', seed: 7, view: '3d' }, savedAtelier),
    cart: store.get('cart2', []),
    orders: store.get('orders', null) || SEED_ORDERS.slice(),
    stock: Object.assign({}, JSON.parse(JSON.stringify(SEED_STOCK)), store.get('stock', {})),
    stats: store.get('stats', null) || JSON.parse(JSON.stringify(SEED_STATS)),
    occ: 'Tous', q: '', sort: 'pop', month: new Date().getMonth(), stockFilter: 'all', range: 12, delivery: { day: null, slot: null },
    selected: null
  };
  state.atelier.items = (state.atelier.items || []).filter((it) => F[it.id]).map((it) => Object.assign({ color: F[it.id].color }, it));
  if (!state.atelier.wrap || typeof state.atelier.wrap !== 'object') state.atelier.wrap = Object.assign({}, DEFAULT_WRAP);
  state.atelier.view = '3d';
  let uidCounter = state.atelier.items.reduce((m, it) => Math.max(m, it.uid), 0) + 1;
  const saveAtelier = () => store.set('atelier2', state.atelier);
  const pickColor = (id) => { const i = state.atelier.pick[id] || 0; return (F[id].colors[i] || F[id].colors[0]).c; };

  /* ---------- Dessin des fleurs (SVG) ---------- */
  function headSVG(id, color) {
    const f = F[id], c = color || f.color, d = shade(c, -.25), l = shade(c, .35);
    let s = '';
    switch (id) {
      case 'rose':
        for (let i = 0; i < 5; i++) s += `<ellipse rx="11" ry="14" cy="-9" fill="${shade(c, .08)}" transform="rotate(${i * 72})"/>`;
        s += `<circle r="14" fill="${c}"/><circle r="10" fill="${shade(c, -.1)}"/>`;
        s += `<path d="M0-10a10 10 0 1 1-9 5M0-6a6 6 0 1 1-5 3M-1-2a2.6 2.6 0 1 1 3 2.6" fill="none" stroke="${shade(c, -.35)}" stroke-width="1.5" stroke-linecap="round"/>`;
        break;
      case 'pivoine':
        for (let i = 0; i < 10; i++) s += `<ellipse rx="11" ry="15" cy="-11" fill="${l}" transform="rotate(${i * 36 + 8})"/>`;
        for (let i = 0; i < 8; i++) s += `<ellipse rx="8" ry="11" cy="-7" fill="${c}" transform="rotate(${i * 45})"/>`;
        s += `<circle r="8" fill="${shade(c, -.08)}"/><path d="M-5-2q5-6 10 0M-4 3q4-4 8 0" fill="none" stroke="${d}" stroke-width="1.3" stroke-linecap="round"/>`;
        break;
      case 'tulipe':
        s += `<path d="M-13-2C-16-20-7-27 0-19C7-27 16-20 13-2C11 11-11 11-13-2Z" fill="${c}"/>`;
        s += `<path d="M-6 3C-8-14-3-24 0-24C3-24 8-14 6 3C4 8-4 8-6 3Z" fill="${shade(c, -.14)}"/>`;
        s += `<path d="M-9-4C-9-12-6-17-3-19" fill="none" stroke="${l}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`;
        break;
      case 'renoncule':
        [17, 14, 11, 8, 5].forEach((r, i) => { s += `<circle r="${r}" fill="${i % 2 ? shade(c, -.06) : c}" stroke="${shade(c, -.2)}" stroke-width=".9"/>`; });
        s += `<circle r="2.4" fill="${shade(c, -.4)}"/>`;
        break;
      case 'lys':
        for (let i = 0; i < 6; i++) s += `<path d="M0 0C7-9 6-22 0-29C-6-22-7-9 0 0Z" fill="${i % 2 ? shade(c, -.05) : c}" stroke="#E8D7CB" stroke-width=".8" transform="rotate(${i * 60})"/>`;
        for (let i = 0; i < 6; i++) s += `<path d="M0 0L${(Math.cos(i) * 11).toFixed(1)} ${(Math.sin(i) * 11).toFixed(1)}" stroke="#8BA25E" stroke-width="1.1"/><circle cx="${(Math.cos(i) * 11).toFixed(1)}" cy="${(Math.sin(i) * 11).toFixed(1)}" r="1.8" fill="#C8642E"/>`;
        s += `<circle r="3" fill="#DDE7B8"/>`;
        break;
      case 'anemone':
        for (let i = 0; i < 6; i++) s += `<ellipse rx="10" ry="12" cy="-10" fill="${i % 2 ? shade(c, .1) : c}" transform="rotate(${i * 60})"/>`;
        s += `<circle r="7" fill="#231A2E"/>`;
        for (let i = 0; i < 10; i++) s += `<circle cx="${(Math.cos(i * .63) * 9).toFixed(1)}" cy="${(Math.sin(i * .63) * 9).toFixed(1)}" r="1.3" fill="#231A2E"/>`;
        break;
      case 'mimosa': {
        const pts = [[0, 0], [7, -4], [-7, -3], [3, -10], [-4, -11], [10, 4], [-10, 5], [2, 8], [-3, 4], [12, -6], [-12, -7], [6, 11], [-7, 12], [0, -16]];
        pts.forEach(([x, y], i) => { s += `<circle cx="${x}" cy="${y}" r="${i % 3 ? 4 : 4.6}" fill="${i % 2 ? c : shade(c, .2)}"/>`; });
        s += `<path d="M0 18L0-14M0 4L10-4M0 8L-10 0" stroke="#7E9A5C" stroke-width="1" fill="none"/>`;
        pts.slice(0, 7).forEach(([x, y]) => { s += `<circle cx="${x + 1}" cy="${y - 1}" r="1.3" fill="${shade(c, .5)}"/>`; });
        break;
      }
      case 'lavande':
        s += `<path d="M0 10L0-34" stroke="#6F8A5A" stroke-width="1.4"/>`;
        for (let i = 0; i < 9; i++) { const y = 4 - i * 4.4, w = 4.6 - i * .25; s += `<ellipse cx="-2.4" cy="${y}" rx="${w}" ry="3" fill="${i % 2 ? c : shade(c, -.15)}" transform="rotate(-20 -2.4 ${y})"/><ellipse cx="2.4" cy="${y - 1.5}" rx="${w}" ry="3" fill="${i % 2 ? shade(c, -.15) : c}" transform="rotate(20 2.4 ${y - 1.5})"/>`; }
        break;
      case 'gypsophile': {
        s += `<path d="M0 14L0-4M0 2L-10-8M0 0L9-10M0-4L-3-14M-10-8L-14-12M9-10L13-6" stroke="#93A585" stroke-width=".8" fill="none"/>`;
        const pts = [[0, -6], [-10, -9], [9, -11], [-3, -15], [-14, -13], [13, -6], [5, -17], [-8, -18], [15, -14], [-16, -5], [2, -22], [-12, -22], [10, -21], [-5, -9], [6, -6]];
        pts.forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="2.6" fill="${c}" stroke="#D9DCD3" stroke-width=".7"/>`; });
        break;
      }
      case 'eucalyptus':
        s += `<path d="M0 16C-2 0 2-18 -1-36" stroke="#6E8A74" stroke-width="1.5" fill="none"/>`;
        for (let i = 0; i < 7; i++) { const y = 10 - i * 6.6, side = i % 2 ? 1 : -1, r = 6.2 - i * .45; s += `<circle cx="${side * (r + 1)}" cy="${y}" r="${r}" fill="${i % 2 ? c : shade(c, -.12)}" stroke="${shade(c, -.25)}" stroke-width=".6"/>`; }
        break;
    }
    return s;
  }
  const iconSVG = (id, color, vb = '-26 -34 52 60') => `<svg viewBox="${vb}" aria-hidden="true">${headSVG(id, color)}</svg>`;

  /* ---------- Composition : calcul des positions ---------- */
  const KIND_ORDER = { focal: 0, filler: 1, foliage: 2 };
  function layout(items, seed) {
    const n = items.length;
    const rand = rng(seed * 97 + 13);
    const RAD = n ? Math.min(138, 22 + 25 * Math.sqrt(n)) : 60;
    const ordered = items.map((it, i) => ({ it, i, k: KIND_ORDER[F[it.id].kind] + rand() * .8 + (F[it.id].size > 1.1 ? -.3 : 0) }))
      .sort((a, b) => a.k - b.k);
    const pos = {};
    ordered.forEach((o, i) => {
      const r = RAD * Math.sqrt(i / Math.max(n, 1)) + (i ? 4 : 0);
      const a = i * 2.39996 + seed * .7;
      let x = 200 + r * Math.cos(a) * 1.12 + (rand() - .5) * 10;
      let y = 214 + r * Math.sin(a) * .5 - (RAD - r) * .32 + (rand() - .5) * 8;
      const rot = Math.atan2(x - 200, 340 - y) * 180 / Math.PI * .85 + (F[o.it.id].kind === 'focal' ? (rand() - .5) * 40 : 0);
      pos[o.it.uid] = { x, y, rot, s: F[o.it.id].size * 1.75 };
    });
    return { pos, RAD };
  }
  const stemD = (p) => {
    const sx = 200 + (p.x - 200) * .06, cx = 200 + (p.x - 200) * .18;
    return `M${sx.toFixed(1)} 432 Q${cx.toFixed(1)} 330 ${p.x.toFixed(1)} ${(p.y + 6).toFixed(1)}`;
  };
  const wrapShapes = (RAD, n) => {
    const w = 66 + RAD * .55, top = 286 - RAD * .12;
    return {
      back: `M${(200 - w - 18).toFixed(1)} ${(top - 30).toFixed(1)} Q200 ${(top - 70).toFixed(1)} ${(200 + w + 18).toFixed(1)} ${(top - 30).toFixed(1)} L214 452 L186 452 Z`,
      front: `M${(200 - w).toFixed(1)} ${(top + 10).toFixed(1)} Q200 ${(top + 54).toFixed(1)} ${(200 + w).toFixed(1)} ${(top + 10).toFixed(1)} L208 456 L192 456 Z`,
      fold: `M${(200 - w).toFixed(1)} ${(top + 10).toFixed(1)} L192 456 L200 456 Q170 ${(top + 80).toFixed(1)} ${(200 - w * .45).toFixed(1)} ${(top + 30).toFixed(1)} Z`,
      empty: !n
    };
  };
  const ribbonSVG = (col) => {
    const d = shade(col, -.25);
    return `<g class="ribbon-g" transform="translate(200 378)"><path d="M-3 4L-16 40L-9 38L-4 44Z" fill="${d}"/><path d="M3 4L15 42L8 40L4 46Z" fill="${d}"/><ellipse class="ribbon" cx="-15" cy="-2" rx="16" ry="8" fill="${col}" stroke="${d}" stroke-width="1" transform="rotate(-18 -15 -2)"/><ellipse class="ribbon" cx="15" cy="-2" rx="16" ry="8" fill="${col}" stroke="${d}" stroke-width="1" transform="rotate(18 15 -2)"/><circle r="6" fill="${d}"/></g>`;
  };

  /* Bouquet statique (vignettes boutique / panier) */
  function staticBouquet(comp, wrap, seed = 3) {
    const items = compItems(comp);
    const { pos, RAD } = layout(items, seed);
    const ws = wrapShapes(RAD, items.length), wc = wrap.outer;
    let stems = '', heads = { focal: '', filler: '', foliage: '' };
    items.forEach((it) => {
      const p = pos[it.uid];
      stems += `<path d="${stemD(p)}" fill="none" stroke="#5d7a4a" stroke-width="2.4" stroke-linecap="round"/>`;
      heads[F[it.id].kind] += `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(1)}) scale(${p.s})">${headSVG(it.id, it.color)}</g>`;
    });
    return `<svg viewBox="0 0 400 470" aria-hidden="true"><path d="${ws.back}" fill="${shade(wc, -.12)}"/>${stems}${heads.foliage}${heads.filler}${heads.focal}<path d="${ws.front}" fill="${wc}"/><path d="${ws.fold}" fill="${shade(wrap.inner, 0)}" opacity=".7"/>${ribbonSVG(wrap.ribbon)}</svg>`;
  }

  /* ---------- Accueil ---------- */
  function initHero() {
    const svg = $('#heroBloom');
    const rings = [
      { n: 12, len: 175, w: 54, from: 'var(--rose-2)', to: 'var(--rose-soft)', off: 0, delay: 0 },
      { n: 10, len: 130, w: 46, from: 'var(--rose)', to: 'var(--rose-2)', off: 18, delay: .25 },
      { n: 8, len: 88, w: 36, from: 'color-mix(in srgb, var(--rose) 70%, #401020)', to: 'var(--rose)', off: 8, delay: .5 }
    ];
    let defs = '<defs>', out = '';
    rings.forEach((r, ri) => {
      defs += `<linearGradient id="pg${ri}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" style="stop-color:${r.from}"/><stop offset="1" style="stop-color:${r.to}"/></linearGradient>`;
      out += '<g class="ring">';
      for (let i = 0; i < r.n; i++) {
        const rot = i * 360 / r.n + r.off;
        out += `<path class="petal" style="--r:${rot}deg;--d:${(r.delay + i * .05).toFixed(2)}s" d="M0 0C${r.w} -${r.len * .3} ${r.w * .8} -${r.len * .8} 0 -${r.len}C-${r.w * .8} -${r.len * .8} -${r.w} -${r.len * .3} 0 0Z" fill="url(#pg${ri})" stroke="color-mix(in srgb, var(--rose) 30%, transparent)" stroke-width="1"/>`;
      }
      out += '</g>';
    });
    defs += '<radialGradient id="pc"><stop offset="0" stop-color="#F7D88A"/><stop offset="1" stop-color="#C98A2E"/></radialGradient></defs>';
    out += '<circle r="30" fill="url(#pc)" class="petal" style="--r:0deg;--d:.9s"/>';
    for (let i = 0; i < 26; i++) { const a = i * 2.4, rr = 6 + (i % 5) * 4.5; out += `<circle class="petal" style="--r:0deg;--d:${(1 + i * .02).toFixed(2)}s" cx="${(Math.cos(a) * rr).toFixed(1)}" cy="${(Math.sin(a) * rr).toFixed(1)}" r="2.2" fill="#8A5A1C"/>`; }
    svg.innerHTML = defs + out;

    const petals = $('#petals');
    for (let i = 0; i < 16; i++) {
      const el = document.createElement('i');
      el.style.left = (Math.random() * 100).toFixed(1) + '%';
      el.style.setProperty('--dx', ((Math.random() - .5) * 220).toFixed(0) + 'px');
      el.style.animationDuration = (9 + Math.random() * 9).toFixed(1) + 's';
      el.style.animationDelay = (-Math.random() * 16).toFixed(1) + 's';
      el.style.transform = `scale(${(.6 + Math.random() * .8).toFixed(2)})`;
      if (i % 3 === 0) el.style.background = 'var(--gold)';
      petals.appendChild(el);
    }
  }

  function countUp(el, to, dur = 1400, fmt = (v) => nf.format(Math.round(v))) {
    const from = parseFloat(el.dataset.v || '0') || 0;
    el.dataset.v = to;
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Atelier ---------- */
  const HAS3D = !!(window.Atelier3D && window.Atelier3D.supported);
  let eng = null;

  function countItems(items = state.atelier.items) {
    const c = {};
    items.forEach((it) => { c[it.id] = (c[it.id] || 0) + 1; });
    return c;
  }
  function groups(items = state.atelier.items) {
    const map = new Map();
    items.forEach((it) => {
      const k = it.id + '|' + it.color.toLowerCase();
      if (!map.has(k)) map.set(k, { id: it.id, color: it.color, uids: [] });
      map.get(k).uids.push(it.uid);
    });
    return Array.from(map.values());
  }
  const itemsToComp = (items) => groups(items).map((g) => [g.id, g.color, g.uids.length]);

  function renderPalette() {
    const counts = countItems();
    $('#palette').innerHTML = FLOWERS.map((f) => {
      const left = state.stock[f.id].qty - (counts[f.id] || 0);
      const ci = state.atelier.pick[f.id] || 0;
      return `<div class="flower${left <= 0 ? ' is-out' : ''}" data-id="${f.id}" title="Glisser ${f.name.toLowerCase()} dans le vase">
        <span class="qty${counts[f.id] ? ' on' : ''}">${counts[f.id] || 0}</span>
        <button class="plus" type="button" aria-label="Ajouter : ${f.name}">+</button>
        <span class="flower__icon">${iconSVG(f.id, f.colors[ci].c)}</span><b>${f.name}</b><small>${dt(f.price)}</small>
        ${f.colors.length > 1 ? `<span class="dots" role="radiogroup" aria-label="Couleur : ${f.name}">${f.colors.map((v, i) => `<button type="button" class="dot" role="radio" aria-checked="${i === ci}" data-ci="${i}" style="--c:${v.c}" aria-label="${f.name} ${v.n.toLowerCase()}" title="${v.n}"></button>`).join('')}</span>` : `<span class="dots"><span class="dot dot--solo" style="--c:${f.colors[0].c}" title="${f.colors[0].n}"></span></span>`}
      </div>`;
    }).join('');
  }
  function updatePaletteCounts() {
    const counts = countItems();
    $$('#palette .flower').forEach((el) => {
      const id = el.dataset.id, q = el.querySelector('.qty');
      q.textContent = counts[id] || 0;
      q.classList.toggle('on', !!counts[id]);
      el.classList.toggle('is-out', state.stock[id].qty - (counts[id] || 0) <= 0);
    });
  }

  /* Emballage */
  function renderWrapControls() {
    const w = state.atelier.wrap;
    $('#wrapStyles').innerHTML = WRAP_STYLES.map((s) => `<button type="button" role="radio" aria-checked="${w.style === s.id}" data-style="${s.id}">${s.name}<small>+${dt(s.price)}</small></button>`).join('');
    const sw = (key, list) => list.map((c) => `<button type="button" class="swatch" role="radio" aria-checked="${w[key].toLowerCase() === c.toLowerCase()}" data-key="${key}" data-c="${c}" style="--c:${c}" aria-label="Couleur ${c}"></button>`).join('')
      + `<label class="swatch swatch--pick" title="Couleur libre" style="--c:${w[key]}"><input type="color" value="${w[key]}" data-key="${key}" aria-label="Choisir une couleur libre"></label>`;
    $('#wrapOuter').innerHTML = sw('outer', PAPER_COLORS);
    $('#wrapInner').innerHTML = sw('inner', PAPER_COLORS);
    $('#ribbons').innerHTML = sw('ribbon', RIBBON_COLORS);
  }
  function setWrap(patch) {
    Object.assign(state.atelier.wrap, patch);
    saveAtelier();
    renderWrapControls();
    if (eng) eng.setWrap(state.atelier.wrap); else drawFallback();
    updateAtelierInfo();
  }

  /* Rendu */
  function drawFallback() {
    if (eng) return;
    const a = state.atelier;
    $('#viewer').innerHTML = staticBouquet(itemsToComp(a.items), a.wrap, a.seed);
  }
  function refresh(fit = true) {
    const a = state.atelier;
    if (eng) eng.setItems(a.items, a.seed); else drawFallback();
    $('#dropEmpty').style.opacity = a.items.length ? 0 : 1;
    updateAtelierInfo();
    renderComp();
    renderSel();
  }

  function harmony(items) {
    const counts = countItems(items);
    const n = items.length;
    const focal = items.filter((it) => F[it.id].kind === 'focal').length;
    const fams = new Set(items.filter((it) => F[it.id].kind !== 'foliage').map((it) => (variant(it.id, it.color) || F[it.id].colors[0]).fam));
    const tips = [
      { ok: !!counts.eucalyptus, t: 'Un feuillage pour la structure' },
      { ok: focal > 0 && focal % 2 === 1, t: 'Un nombre impair de fleurs principales' },
      { ok: fams.size >= 2 && fams.size <= 4, t: 'Deux à quatre couleurs, pas plus' },
      { ok: items.some((it) => F[it.id].kind === 'filler'), t: 'Une touche légère (gypsophile, lavande, mimosa)' },
      { ok: n >= 9, t: 'Au moins 9 tiges pour un bouquet généreux' }
    ];
    const score = n ? 20 + tips.filter((t) => t.ok).length * 16 : 0;
    const label = !n ? 'Ajoutez quelques fleurs' : score < 40 ? 'Esquisse' : score < 70 ? 'Équilibré' : score < 90 ? 'Très harmonieux' : 'Somptueux';
    return { score, label, tips };
  }
  function atelierPrice() {
    const a = state.atelier;
    if (!a.items.length) return 0;
    return a.items.reduce((s, it) => s + F[it.id].price, 0) + wrapPrice(a.wrap);
  }
  function updateAtelierInfo() {
    const a = state.atelier, n = a.items.length;
    $('#stemCount').textContent = plural(n, 'tige');
    const h = harmony(a.items);
    countUp($('#harmony'), h.score, 700);
    $('#gaugeArc').style.strokeDashoffset = (157.08 * (1 - h.score / 100)).toFixed(1);
    $('#gaugeArc').style.stroke = h.score >= 84 ? 'var(--sage)' : h.score >= 52 ? 'var(--gold)' : 'var(--rose)';
    $('#harmonyLabel').textContent = h.label;
    $('#tips').innerHTML = h.tips.map((t) => `<li class="${t.ok ? 'ok' : ''}">${t.t}</li>`).join('');
    const price = atelierPrice();
    $('#atelierTotal').textContent = dt(price);
    $('#atelierDetail').textContent = n ? `${plural(n, 'tige')} + ${WS[a.wrap.style].name.toLowerCase()} (${dt(wrapPrice(a.wrap))})` : 'Tiges + emballage';
    $('#addBouquetBtn').disabled = !n;
    const tag = $('#tagCard');
    tag.hidden = !(n && a.msg.trim());
    $('#tagText').textContent = a.msg.trim();
    updatePaletteCounts();
  }

  /* Composition (liste) */
  function renderComp() {
    const gs = groups();
    $('#compList').innerHTML = gs.length ? gs.map((g) => `
      <li class="comp" data-id="${g.id}" data-color="${g.color}">
        <button type="button" class="comp__name" data-act="sel" aria-label="Sélectionner ${F[g.id].name} ${colorName(g.id, g.color).toLowerCase()}"><i style="--c:${g.color}"></i>${F[g.id].name} <span>${colorName(g.id, g.color).toLowerCase()}</span></button>
        <span class="comp__q">
          <button type="button" data-act="minus" aria-label="Retirer une ${F[g.id].name.toLowerCase()} ${colorName(g.id, g.color).toLowerCase()}">−</button>
          <b>${g.uids.length}</b>
          <button type="button" data-act="plusg" aria-label="Ajouter une ${F[g.id].name.toLowerCase()} ${colorName(g.id, g.color).toLowerCase()}">+</button>
        </span>
      </li>`).join('') : '<li class="comp comp--empty">Aucune tige pour l\'instant.</li>';
  }

  /* Sélection d'une tige */
  function select(uid) {
    state.selected = uid;
    if (eng) eng.select(uid); else renderSel();
  }
  function renderSel() {
    const box = $('#selPanel');
    const it = state.atelier.items.find((x) => x.uid === state.selected);
    if (!it) { box.hidden = true; return; }
    const f = F[it.id];
    box.hidden = false;
    $('#selName').textContent = `${f.name} · ${colorName(it.id, it.color).toLowerCase()}`;
    $('#selColors').innerHTML = f.colors.map((v) => `<button type="button" class="swatch" role="radio" aria-checked="${v.c.toLowerCase() === it.color.toLowerCase()}" data-c="${v.c}" style="--c:${v.c}" aria-label="${f.name} ${v.n.toLowerCase()}" title="${v.n}"></button>`).join('');
  }

  function addStem(id, opts = {}) {
    const a = state.atelier;
    if (a.items.length >= 30) { if (!opts.silent) toast('30 tiges maximum par bouquet'); return false; }
    const used = countItems()[id] || 0;
    if (used >= state.stock[id].qty) { if (!opts.silent) toast(`Plus de ${F[id].name.toLowerCase()} en stock`); return false; }
    const it = { uid: uidCounter++, id, color: opts.color || pickColor(id) };
    if (opts.p) it.p = opts.p;
    a.items.push(it);
    saveAtelier();
    refresh();
    return true;
  }
  function removeStem(uid) {
    const a = state.atelier;
    const it = a.items.find((x) => x.uid === uid);
    a.items = a.items.filter((x) => x.uid !== uid);
    if (state.selected === uid) select(null);
    saveAtelier();
    refresh();
    if (it) toast(`${F[it.id].name} retirée du bouquet`);
  }
  function loadComp(comp, wrap) {
    const a = state.atelier;
    a.items = [];
    select(null);
    if (wrap) a.wrap = Object.assign({}, wrap);
    renderWrapControls();
    if (eng) eng.setWrap(a.wrap);
    refresh();
    const list = [];
    comp.forEach(([id, c, n]) => { for (let i = 0; i < n; i++) list.push([id, c]); });
    list.sort((x, y) => ({ focal: 0, filler: 1, foliage: 2 }[F[y[0]].kind]) - ({ focal: 0, filler: 1, foliage: 2 }[F[x[0]].kind]));
    list.forEach(([id, c], i) => setTimeout(() => addStem(id, { color: c, silent: true }), 90 + i * 75));
    return list.length;
  }
  function surprise() {
    const m = state.month;
    const inSeason = FLOWERS.filter((f) => f.kind === 'focal' && f.season.includes(m) && state.stock[f.id].qty > 6);
    const pool = inSeason.length >= 2 ? inSeason : FLOWERS.filter((f) => f.kind === 'focal');
    const pick = pool.slice().sort(() => Math.random() - .5);
    const fillers = FLOWERS.filter((f) => f.kind === 'filler' && state.stock[f.id].qty > 4).sort(() => Math.random() - .5);
    const rc = (f) => f.colors[Math.floor(Math.random() * f.colors.length)].c;
    const comp = [[pick[0].id, rc(pick[0]), 5], [pick[1].id, rc(pick[1]), 2]];
    if (fillers[0]) comp.push([fillers[0].id, fillers[0].colors[0].c, 3]);
    comp.push(['eucalyptus', '#8FAE9C', 3]);
    state.atelier.seed = Math.floor(Math.random() * 50) + 1;
    const styles = WRAP_STYLES.map((s) => s.id);
    loadComp(comp, { style: styles[Math.floor(Math.random() * styles.length)], outer: PAPER_COLORS[Math.floor(Math.random() * 5)], inner: '#FFFFFF', ribbon: RIBBON_COLORS[Math.floor(Math.random() * 4)] });
  }
  function setView(v) {
    state.atelier.view = v;
    $$('#viewSeg button').forEach((b) => b.setAttribute('aria-selected', b.dataset.view === v));
    $('#stage').classList.toggle('is-top', v === 'top');
    $('#viewHint').textContent = v === 'top' ? 'Vue de dessus : glissez une fleur pour la placer' : HAS3D ? 'Glissez pour tourner · touchez une fleur pour la modifier' : 'Touchez « + » pour ajouter une fleur';
    if (eng) eng.setView(v);
  }

  function initAtelier() {
    renderPalette();
    renderWrapControls();
    $('#cardMsg').value = state.atelier.msg;
    if (HAS3D) {
      try {
        eng = window.Atelier3D.create($('#viewer'));
        eng.on('select', (uid) => { state.selected = uid; renderSel(); });
        eng.on('move', () => saveAtelier());
        eng.setWrap(state.atelier.wrap);
        $('#stage').classList.add('has-3d');
      } catch (e) { eng = null; }
    }
    if (!eng) $('#viewSeg').hidden = true;
    setView('3d');
    refresh();

    $('#palette').addEventListener('click', (e) => {
      const fl = e.target.closest('.flower');
      if (!fl || Date.now() < suppressClickUntil) return;
      const dot = e.target.closest('.dot[data-ci]');
      if (dot) {
        state.atelier.pick[fl.dataset.id] = +dot.dataset.ci;
        saveAtelier();
        $$('.dot', fl).forEach((d) => d.setAttribute('aria-checked', d === dot));
        fl.querySelector('.flower__icon').innerHTML = iconSVG(fl.dataset.id, pickColor(fl.dataset.id));
        return;
      }
      addStem(fl.dataset.id);
    });
    $('#compList').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const li = b.closest('.comp'), id = li.dataset.id, color = li.dataset.color;
      const g = groups().find((x) => x.id === id && x.color === color);
      if (!g) return;
      if (b.dataset.act === 'minus') removeStem(g.uids[g.uids.length - 1]);
      else if (b.dataset.act === 'plusg') addStem(id, { color });
      else select(g.uids[g.uids.length - 1]);
    });
    $('#selColors').addEventListener('click', (e) => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      const it = state.atelier.items.find((x) => x.uid === state.selected); if (!it) return;
      it.color = b.dataset.c;
      saveAtelier(); refresh();
    });
    $('#selDelete').addEventListener('click', () => { if (state.selected != null) removeStem(state.selected); });
    $('#selClose').addEventListener('click', () => select(null));
    document.addEventListener('keydown', (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && state.selected != null && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); removeStem(state.selected); }
    });
    $('#viewSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b) setView(b.dataset.view); });
    $('#wrapStyles').addEventListener('click', (e) => { const b = e.target.closest('[data-style]'); if (b) setWrap({ style: b.dataset.style }); });
    ['#wrapOuter', '#wrapInner', '#ribbons'].forEach((sel) => {
      $(sel).addEventListener('click', (e) => { const b = e.target.closest('button[data-c]'); if (b) setWrap({ [b.dataset.key]: b.dataset.c }); });
      $(sel).addEventListener('input', (e) => {
        const inp = e.target.closest('input[type=color]'); if (!inp) return;
        Object.assign(state.atelier.wrap, { [inp.dataset.key]: inp.value });
        inp.parentElement.style.setProperty('--c', inp.value);
        if (eng) eng.setWrap(state.atelier.wrap); else drawFallback();
        saveAtelier();
      });
      $(sel).addEventListener('change', (e) => { if (e.target.matches('input[type=color]')) renderWrapControls(); });
    });
    $('#cardMsg').addEventListener('input', (e) => { state.atelier.msg = e.target.value; saveAtelier(); updateAtelierInfo(); });
    $('#shuffleBtn').addEventListener('click', () => {
      if (!state.atelier.items.length) { toast('Le vase est vide'); return; }
      state.atelier.items.forEach((it) => { delete it.p; });
      state.atelier.seed = (state.atelier.seed % 60) + 1 + Math.floor(Math.random() * 5);
      saveAtelier(); refresh();
    });
    $('#clearBtn').addEventListener('click', () => { state.atelier.items = []; select(null); saveAtelier(); refresh(); });
    $('#surpriseBtn').addEventListener('click', surprise);
    $('#addBouquetBtn').addEventListener('click', () => {
      const a = state.atelier;
      if (!a.items.length) return;
      let img = null;
      if (HAS3D) { try { img = window.Atelier3D.snapshot(a.items, a.wrap, 200, 230, a.seed); } catch (e) { img = null; } }
      addToCart({ kind: 'custom', name: 'Bouquet sur mesure', comp: itemsToComp(a.items), wrap: Object.assign({}, a.wrap), msg: a.msg.trim(), unit: Math.round(atelierPrice() * 10) / 10, seed: a.seed, img });
      flyToCart($('#viewer'));
    });
    initDrag();
  }

  /* Glisser-déposer des fleurs (souris, tactile, stylet) */
  let suppressClickUntil = 0;
  function initDrag() {
    const ghost = $('#ghost'), dz = $('#dropzone');
    let drag = null;
    const inZone = (x, y) => { const r = dz.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
    $('#palette').addEventListener('pointerdown', (e) => {
      const fl = e.target.closest('.flower');
      if (!fl || e.button > 0 || e.target.closest('.dot')) return;
      drag = { id: fl.dataset.id, x: e.clientX, y: e.clientY, on: false, el: fl };
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.on) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
        drag.on = true;
        ghost.innerHTML = iconSVG(drag.id, pickColor(drag.id));
        ghost.classList.add('on');
        document.body.classList.add('is-dragging');
      }
      e.preventDefault();
      ghost.style.transform = `translate(${e.clientX - 37}px, ${e.clientY - 44}px)`;
      dz.classList.toggle('is-over', inZone(e.clientX, e.clientY));
    }, { passive: false });
    const end = (e) => {
      if (!drag) return;
      if (drag.on) {
        suppressClickUntil = Date.now() + 350;
        if (e.type === 'pointerup' && inZone(e.clientX, e.clientY)) {
          const p = eng && state.atelier.view === 'top' ? eng.toBouquet(e.clientX, e.clientY) : null;
          addStem(drag.id, p ? { p } : {});
        }
        ghost.classList.remove('on');
        document.body.classList.remove('is-dragging');
        dz.classList.remove('is-over');
      }
      drag = null;
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  function flyToCart(srcEl) {
    const btn = $('#cartBtn');
    const a = srcEl.getBoundingClientRect(), b = btn.getBoundingClientRect();
    let clone;
    const cv = srcEl.querySelector('canvas');
    if (cv) { clone = new Image(); try { clone.src = cv.toDataURL(); } catch (e) { return; } }
    else clone = srcEl.cloneNode(true);
    clone.removeAttribute('id');
    Object.assign(clone.style, { position: 'fixed', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', zIndex: 95, pointerEvents: 'none', margin: 0, objectFit: 'contain' });
    document.body.appendChild(clone);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const anim = clone.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * .5}px, ${dy * .5 - 60}px) scale(.45)`, opacity: .9, offset: .6 },
      { transform: `translate(${dx}px, ${dy}px) scale(.06)`, opacity: .2 }
    ], { duration: 850, easing: 'cubic-bezier(.5,0,.3,1)' });
    anim.onfinish = () => clone.remove();
  }

  /* ---------- Boutique ---------- */
  const shots = {};
  function presetArt(p) {
    return shots[p.id] ? `<img class="art3d" src="${shots[p.id]}" alt="">` : staticBouquet(p.comp, p.wrap, 3);
  }
  function renderPresetShots() {
    if (!HAS3D) return;
    const todo = PRESETS.filter((p) => !shots[p.id]);
    const next = () => {
      const p = todo.shift(); if (!p) return;
      try { shots[p.id] = window.Atelier3D.snapshot(compItems(p.comp), p.wrap, 360, 400, 3); } catch (e) { return; }
      const art = $(`#shop .product[data-id="${p.id}"] .product__art`);
      if (art) { const old = art.querySelector('svg, img'); if (old) old.outerHTML = presetArt(p); }
      setTimeout(next, 30);
    };
    setTimeout(next, 400);
  }
  function initShop() {
    $('#occasionFilters').innerHTML = OCCASIONS.map((o) => `<button role="tab" aria-selected="${o === state.occ}" data-occ="${o}">${o}</button>`).join('');
    $('#occasionFilters').addEventListener('click', (e) => {
      const b = e.target.closest('[data-occ]'); if (!b) return;
      state.occ = b.dataset.occ;
      $$('#occasionFilters button').forEach((x) => x.setAttribute('aria-selected', x === b));
      renderShop();
    });
    $('#shopSearch').addEventListener('input', (e) => { state.q = e.target.value.trim(); renderShop(); });
    $('#shopSort').addEventListener('change', (e) => { state.sort = e.target.value; renderShop(); });
    $('#shop').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-act]'); if (!b) return;
      const p = P[b.dataset.id];
      if (b.dataset.act === 'add') {
        addToCart({ kind: 'preset', pid: p.id, name: p.name, comp: p.comp, wrap: p.wrap, unit: p.price, img: shots[p.id] || null });
        flyToCart(b.closest('.product').querySelector('.product__art'));
      } else {
        state.atelier.seed = 3;
        state.atelier.msg = '';
        $('#cardMsg').value = '';
        loadComp(p.comp, p.wrap);
        document.getElementById('atelier').scrollIntoView({ behavior: 'smooth' });
        toast(`« ${p.name} » chargé dans l'atelier`);
      }
    });
    renderShop();
    renderPresetShots();
  }
  function renderShop() {
    let list = PRESETS.filter((p) => (state.occ === 'Tous' || p.occ === state.occ) && (!state.q || norm(p.name + ' ' + p.desc + ' ' + p.occ).includes(norm(state.q))));
    if (state.sort === 'asc') list = list.slice().sort((a, b) => a.price - b.price);
    if (state.sort === 'desc') list = list.slice().sort((a, b) => b.price - a.price);
    $('#shop').innerHTML = list.map((p, i) => `
      <article class="card product" style="--d:${i * .06}s" data-id="${p.id}">
        <div class="product__art" style="--tint:${p.tint}"><span class="product__tag">${p.occ}</span>${presetArt(p)}</div>
        <div class="product__body">
          <h3>${highlight(p.name, state.q)}</h3>
          <p>${highlight(p.desc, state.q)}</p>
          <div class="product__foot"><b>${dt(p.price)}</b>
            <div class="product__btns">
              <button type="button" data-act="custom" data-id="${p.id}" aria-label="Personnaliser ${esc(p.name)}">Personnaliser</button>
              <button type="button" class="add" data-act="add" data-id="${p.id}" aria-label="Ajouter ${esc(p.name)} au panier">Ajouter</button>
            </div>
          </div>
        </div>
      </article>`).join('');
    $('#shopEmpty').hidden = list.length > 0;
  }

  /* ---------- Saisons ---------- */
  function arcPath(r, m0, m1) {
    const a0 = (m0 * 30 - 90 + 3) * Math.PI / 180, a1 = ((m1 + 1) * 30 - 90 - 3) * Math.PI / 180;
    const large = (a1 - a0) > Math.PI ? 1 : 0;
    return `M${(Math.cos(a0) * r).toFixed(1)} ${(Math.sin(a0) * r).toFixed(1)} A${r} ${r} 0 ${large} 1 ${(Math.cos(a1) * r).toFixed(1)} ${(Math.sin(a1) * r).toFixed(1)}`;
  }
  function runs(months) {
    const set = new Set(months), out = [];
    months.filter((m) => !set.has((m + 11) % 12)).forEach((start) => {
      let end = start;
      while (set.has((end + 1) % 12) && (end + 1) % 12 !== start) end++;
      out.push([start, end]);
    });
    return out;
  }
  function initSeasons() {
    const range = $('#monthRange');
    range.value = state.month;
    const svg = $('#wheel');
    let s = '';
    FLOWERS.forEach((f, i) => {
      const r = 92 + i * 10;
      s += `<circle class="track" r="${r}" stroke-width="1"/>`;
      if (f.season.length === 12) s += `<circle class="arc" data-f="${f.id}" r="${r}" stroke="${f.ui}" stroke-width="7"/>`;
      else runs(f.season).forEach(([a, b]) => { s += `<path class="arc" data-f="${f.id}" d="${arcPath(r, a, b)}" stroke="${f.ui}" stroke-width="7"/>`; });
    });
    for (let m = 0; m < 12; m++) {
      const a = (m * 30 + 15 - 90) * Math.PI / 180;
      s += `<text class="mlabel" data-m="${m}" x="${(Math.cos(a) * 196).toFixed(1)}" y="${(Math.sin(a) * 196).toFixed(1)}">${MONTHS[m].slice(0, 3)}.</text>`;
    }
    s += `<g class="needle" id="needle"><path d="M0 -84 L0 -186" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="3 4"/><circle cy="-186" r="5" fill="var(--rose)"/></g>`;
    s += `<text class="center-t" y="4" id="wheelMonth"></text><text class="center-s" y="24" id="wheelCount"></text>`;
    svg.innerHTML = s;
    range.addEventListener('input', () => setMonth(+range.value));
    svg.addEventListener('click', (e) => { const t = e.target.closest('.mlabel'); if (t) setMonth(+t.dataset.m); });
    setMonth(state.month);
  }
  let needleTurns = 0, lastMonth = null;
  function setMonth(m) {
    if (lastMonth !== null) {
      let diff = m - lastMonth;
      if (diff > 6) diff -= 12; if (diff < -6) diff += 12;
      needleTurns += diff;
    } else needleTurns = m;
    lastMonth = m;
    state.month = m;
    const range = $('#monthRange');
    range.value = m;
    range.style.setProperty('--p', (m / 11 * 100).toFixed(1) + '%');
    $('#needle').style.transform = `rotate(${needleTurns * 30 + 15}deg)`;
    const inS = FLOWERS.filter((f) => f.season.includes(m));
    $('#monthName').textContent = MONTHS[m];
    $('#wheelMonth').textContent = MONTHS[m].charAt(0).toUpperCase() + MONTHS[m].slice(1);
    $('#wheelCount').textContent = `${inS.length} fleurs de saison`;
    $$('#wheel .arc').forEach((p) => {
      const f = F[p.dataset.f];
      p.classList.toggle('dim', !f.season.includes(m));
      p.setAttribute('stroke-width', f.season.includes(m) ? 9 : 7);
    });
    $$('#wheel .mlabel').forEach((t) => t.classList.toggle('on', +t.dataset.m === m));
    $('#seasonList').innerHTML = FLOWERS.map((f) => {
      const on = f.season.includes(m);
      return `<li class="${on ? '' : 'off'}" data-f="${f.id}"><i style="--c:${f.ui}"></i>${f.name}<span>${on ? 'De saison' : 'Hors saison'}</span></li>`;
    }).join('');
  }

  /* ---------- Panier & commande ---------- */
  const SLOTS = ['9h–11h', '11h–13h', '14h–16h', '16h–18h', '18h–20h'];
  const SLOT_START = [9, 11, 14, 16, 18];
  function cartKey(it) { return it.kind === 'preset' ? 'p-' + it.pid : 'c-' + JSON.stringify([it.comp, it.wrap, it.msg]); }
  function addToCart(it) {
    const key = cartKey(it);
    const ex = state.cart.find((c) => c.key === key);
    if (ex) ex.qty++; else state.cart.push(Object.assign({ key, qty: 1 }, it));
    store.set('cart2', state.cart);
    renderCart();
    const b = $('#cartCount');
    b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
    toast(`${it.name} ajouté au panier`);
  }
  function cartTotals() {
    const sub = state.cart.reduce((s, c) => s + c.unit * c.qty, 0);
    const ship = sub === 0 || sub >= 80 ? 0 : 7;
    return { sub, ship, total: sub + ship };
  }
  function renderCart() {
    const n = state.cart.reduce((s, c) => s + c.qty, 0);
    $('#cartCount').textContent = n;
    $('#cartList').innerHTML = state.cart.map((c, i) => `
      <li class="citem" data-i="${i}">
        ${c.img ? `<img class="citem__img" src="${c.img}" alt="">` : staticBouquet(c.comp, c.wrap, c.seed || 3)}
        <div><b>${esc(c.name)}</b><small>${plural(compStems(c.comp), 'tige')} · ${(WS[c.wrap.style] || WS.kraft).name.toLowerCase()}</small>${c.msg ? `<small>« ${esc(c.msg)} »</small>` : ''}
          <div class="qtyc"><button type="button" data-q="-1" aria-label="Retirer un exemplaire">−</button><span>${c.qty}</span><button type="button" data-q="1" aria-label="Ajouter un exemplaire">+</button></div></div>
        <div class="citem__price">${dt(c.unit * c.qty)}<button type="button" data-del aria-label="Supprimer ${esc(c.name)} du panier">Retirer</button></div>
      </li>`).join('');
    $('#cartEmpty').hidden = n > 0;
    $('#checkout').hidden = n === 0;
    const t = cartTotals();
    $('#subTotal').textContent = dt(t.sub);
    $('#shipFee').textContent = t.ship ? dt(t.ship) : 'Offerte';
    $('#grandTotal').textContent = dt(t.total);
    $('#shipHint').textContent = t.sub >= 80 ? 'Livraison offerte 🎁' : `Plus que ${dt(80 - t.sub)} pour la livraison offerte`;
  }
  function dayList() {
    const out = [], d0 = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i);
      const wd = d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
      out.push({ i, label: i === 0 ? "Aujourd'hui" : i === 1 ? 'Demain' : wd.charAt(0).toUpperCase() + wd.slice(1), num: d.getDate(), full: d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) });
    }
    return out;
  }
  const slotFull = (di, si) => (di * 3 + si) % 7 === 2;
  const slotPast = (di, si) => di === 0 && SLOT_START[si] <= new Date().getHours() + 1;
  function renderDelivery() {
    const days = dayList(), dsel = state.delivery.day;
    $('#days').innerHTML = days.map((d) => `<button type="button" class="day" role="radio" aria-checked="${dsel === d.i}" data-day="${d.i}">${d.label}<b>${d.num}</b></button>`).join('');
    $('#slots').innerHTML = dsel === null ? '<p class="muted small">Choisissez d\'abord un jour.</p>' : SLOTS.map((s, si) => {
      const full = slotFull(dsel, si), past = slotPast(dsel, si);
      return `<button type="button" class="slot" role="radio" aria-checked="${state.delivery.slot === si}" data-slot="${si}" ${full || past ? 'disabled' : ''} title="${full ? 'Complet' : past ? 'Trop tard pour ce créneau' : 'Disponible'}">${s}${full ? ' · complet' : ''}</button>`;
    }).join('');
  }
  function initCart() {
    renderCart();
    renderDelivery();
    $('#cartBtn').addEventListener('click', () => openLayer($('#cart'), $('#cartBtn')));
    $('#cartList').addEventListener('click', (e) => {
      const li = e.target.closest('.citem'); if (!li) return;
      const c = state.cart[+li.dataset.i];
      const q = e.target.closest('[data-q]');
      if (q) { c.qty += +q.dataset.q; if (c.qty <= 0) state.cart.splice(+li.dataset.i, 1); }
      else if (e.target.closest('[data-del]')) { state.cart.splice(+li.dataset.i, 1); toast(`${c.name} retiré du panier`); }
      else return;
      store.set('cart2', state.cart);
      renderCart();
      if (!state.cart.length) $('#cart [data-close].icon-btn').focus();
    });
    $('#days').addEventListener('click', (e) => {
      const b = e.target.closest('[data-day]'); if (!b) return;
      state.delivery.day = +b.dataset.day; state.delivery.slot = null; renderDelivery();
    });
    $('#slots').addEventListener('click', (e) => {
      const b = e.target.closest('[data-slot]'); if (!b || b.disabled) return;
      state.delivery.slot = +b.dataset.slot; renderDelivery(); $('#slotErr').textContent = '';
    });
    const form = $('#checkout');
    const rules = {
      name: (v) => v.trim().length >= 3 ? '' : 'Indiquez votre nom complet.',
      phone: (v) => /^[2-9]\d{7}$/.test(v.replace(/[\s.-]/g, '').replace(/^\+?216/, '')) ? '' : 'Numéro à 8 chiffres attendu (ex. 22 345 678).',
      address: (v) => v.trim().length >= 8 ? '' : 'Adresse trop courte pour le livreur.'
    };
    const check = (inp) => {
      const msg = rules[inp.name](inp.value);
      const f = inp.closest('.field');
      f.classList.toggle('has-err', !!msg);
      f.querySelector('.err').textContent = msg;
      inp.setAttribute('aria-invalid', !!msg);
      return !msg;
    };
    $$('input', form).forEach((inp) => inp.addEventListener('blur', () => { if (inp.value) check(inp); }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let ok = true, first = null;
      if (state.delivery.day === null || state.delivery.slot === null) { $('#slotErr').textContent = 'Choisissez un jour et un créneau de livraison.'; ok = false; first = $('#days button'); }
      $$('input', form).forEach((inp) => { if (!check(inp)) { ok = false; first = first || inp; } });
      if (!ok) { if (first) first.focus(); return; }
      placeOrder({ name: form.name.value.trim(), phone: form.phone.value, address: form.address.value.trim() });
      form.reset();
      $$('.field', form).forEach((f) => f.classList.remove('has-err'));
    });
  }
  function placeOrder(info) {
    const t = cartTotals();
    const num = Math.max(...state.orders.map((o) => +o.id.slice(2)), 1047) + 1;
    const days = dayList(), d = days[state.delivery.day];
    const what = state.cart.map((c) => (c.kind === 'custom' ? `Bouquet sur mesure · ${compStems(c.comp)} tiges` : c.name) + (c.qty > 1 ? ' ×' + c.qty : '')).join(' + ');
    const slotLabel = SLOTS[state.delivery.slot];
    const order = { id: 'C-' + num, client: info.name, what, total: Math.round(t.total * 10) / 10, slot: `${d.label} · ${SLOTS[state.delivery.slot]}`, status: 'prep', fresh: true };
    state.orders.unshift(order);
    state.cart.forEach((c) => c.comp.forEach(([id, , n]) => {
      state.stock[id].qty = Math.max(0, state.stock[id].qty - n * c.qty);
      state.stats.sold[id] = (state.stats.sold[id] || 0) + n * c.qty;
    }));
    state.stats.weeks[state.stats.weeks.length - 1] += t.total;
    state.stats.orders += 1;
    state.cart = [];
    state.delivery = { day: null, slot: null };
    ['orders', 'stock', 'stats'].forEach((k) => store.set(k, state[k]));
    store.set('cart2', state.cart);
    renderCart(); renderDelivery(); renderKanban(); renderStock(); renderStats(); updatePaletteCounts();
    closeLayer($('#cart'));
    $('#confirmText').textContent = `Merci ${info.name.split(' ')[0]} ! Votre commande ${order.id} (${dt(order.total)}) sera livrée ${d.i < 2 ? d.label.toLowerCase() : d.full}, entre ${slotLabel.replace('–', ' et ')}.`;
    openLayer($('#confirm'), $('#cartBtn'));
  }

  /* ---------- Fenêtres (panier, confirmation) ---------- */
  let opener = null;
  function openLayer(el, from) {
    opener = from || document.activeElement;
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    const f = el.querySelector('input, button:not([disabled]), [href]');
    setTimeout(() => (el.querySelector('.modal__box .btn') || el.querySelector('.drawer__head .icon-btn') || f).focus(), 30);
  }
  function closeLayer(el) {
    if (el.hidden) return;
    el.hidden = true;
    if (!$$('.drawer:not([hidden]), .modal:not([hidden])').length) document.body.style.overflow = '';
    if (opener && document.contains(opener)) opener.focus();
  }
  function initLayers() {
    $$('.drawer, .modal').forEach((el) => {
      el.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeLayer(el); });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
          const f = $$('button:not([disabled]), input, select, [href]', el).filter((x) => x.offsetParent !== null);
          if (!f.length) return;
          const first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      });
    });
  }

  /* ---------- Commandes (kanban) ---------- */
  let orderQ = '';
  function renderKanban() {
    const q = orderQ;
    const match = (o) => !q || norm(o.id + ' ' + o.client + ' ' + o.what).includes(norm(q));
    $('#kanban').innerHTML = STATUSES.map((s, si) => {
      const list = state.orders.filter((o) => o.status === s.id && match(o));
      return `<div class="col" data-status="${s.id}" aria-label="${s.name}">
        <div class="col__head"><i style="--c:${s.c}"></i>${s.name}<span>${list.length}</span></div>
        <div class="col__list">${list.map((o) => `
          <article class="order${o.fresh ? ' flash' : ''}" data-id="${o.id}" tabindex="0" aria-label="Commande ${o.id}, ${esc(o.client)}, ${s.name}">
            <div class="order__top"><span class="grip" aria-hidden="true">⠿</span><b>${highlight(o.id, q)}</b><span>${dt(o.total)}</span></div>
            <h4>${highlight(o.client, q)}</h4>
            <p>${highlight(o.what, q)}</p>
            <div class="order__foot"><span class="slot">${esc(o.slot)}</span>${si < 3 ? `<button type="button" data-next aria-label="Passer ${o.id} à l'étape « ${STATUSES[si + 1].name} »">→</button>` : ''}</div>
          </article>`).join('')}</div></div>`;
    }).join('');
    state.orders.forEach((o) => { delete o.fresh; });
    const prep = state.orders.filter((o) => o.status === 'prep').length;
    const today = state.orders.filter((o) => /^Aujourd/.test(o.slot)).reduce((s, o) => s + o.total, 0);
    $('#orderSummary').textContent = `${plural(state.orders.length, 'commande')} · ${prep} à préparer · ${dt(today)} à livrer aujourd'hui`;
  }
  function moveOrder(id, status) {
    const o = state.orders.find((x) => x.id === id);
    if (!o || o.status === status) return;
    o.status = status; o.fresh = true;
    store.set('orders', state.orders);
    renderKanban();
    toast(`${o.id} → ${STATUSES.find((s) => s.id === status).name}`);
  }
  function initKanban() {
    renderKanban();
    $('#orderSearch').addEventListener('input', (e) => { orderQ = e.target.value.trim(); renderKanban(); });
    const kb = $('#kanban');
    kb.addEventListener('click', (e) => {
      const b = e.target.closest('[data-next]'); if (!b) return;
      const card = b.closest('.order'), o = state.orders.find((x) => x.id === card.dataset.id);
      const i = STATUSES.findIndex((s) => s.id === o.status);
      moveOrder(o.id, STATUSES[i + 1].id);
      const nc = $(`.order[data-id="${o.id}"] [data-next]`) || $(`.order[data-id="${o.id}"]`);
      if (nc) nc.focus();
    });
    kb.addEventListener('keydown', (e) => {
      const card = e.target.closest('.order');
      if (!card || e.target !== card || !['ArrowRight', 'ArrowLeft'].includes(e.key)) return;
      const o = state.orders.find((x) => x.id === card.dataset.id), i = STATUSES.findIndex((s) => s.id === o.status);
      const ni = i + (e.key === 'ArrowRight' ? 1 : -1);
      if (ni < 0 || ni > 3) return;
      e.preventDefault();
      moveOrder(o.id, STATUSES[ni].id);
      const nc = $(`.order[data-id="${o.id}"]`); if (nc) nc.focus();
    });
    let d = null;
    kb.addEventListener('pointerdown', (e) => {
      const card = e.target.closest('.order');
      if (!card || e.target.closest('button') || e.button > 0) return;
      if (e.pointerType === 'touch' && !e.target.closest('.grip')) return;
      d = { card, id: card.dataset.id, x: e.clientX, y: e.clientY, on: false };
    });
    window.addEventListener('pointermove', (e) => {
      if (!d) return;
      if (!d.on) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
        d.on = true;
        const r = d.card.getBoundingClientRect();
        d.ox = e.clientX - r.left; d.oy = e.clientY - r.top;
        d.ghost = d.card.cloneNode(true);
        d.ghost.classList.add('order-ghost');
        d.ghost.style.width = r.width + 'px';
        document.body.appendChild(d.ghost);
        d.card.classList.add('is-lifted');
        document.body.classList.add('is-dragging');
      }
      e.preventDefault();
      d.ghost.style.left = (e.clientX - d.ox) + 'px';
      d.ghost.style.top = (e.clientY - d.oy) + 'px';
      const col = document.elementFromPoint(e.clientX, e.clientY);
      const c = col && col.closest('.col');
      $$('.col').forEach((x) => x.classList.toggle('is-over', x === c));
    }, { passive: false });
    const end = (e) => {
      if (!d) return;
      if (d.on) {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const c = el && el.closest('.col');
        d.ghost.remove();
        d.card.classList.remove('is-lifted');
        document.body.classList.remove('is-dragging');
        $$('.col').forEach((x) => x.classList.remove('is-over'));
        if (c && e.type === 'pointerup') moveOrder(d.id, c.dataset.status);
      }
      d = null;
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  /* ---------- Stock ---------- */
  function stockInfo(id) {
    const s = state.stock[id], fresh = Math.max(0, 1 - s.age / s.life);
    const status = fresh < .2 ? { t: 'Critique', c: 'var(--bad)' } : fresh < .5 ? { t: 'À écouler', c: 'var(--warn)' } : { t: 'Frais', c: 'var(--sage)' };
    return { s, fresh, status, low: s.qty < 20 };
  }
  function renderStock() {
    const all = FLOWERS.map((f) => ({ f, ...stockInfo(f.id) }));
    const crit = all.filter((x) => x.status.t !== 'Frais').length, low = all.filter((x) => x.low).length;
    $('#stockAlerts').innerHTML = `<span class="alert"><i style="--c:var(--warn)"></i>${plural(crit, 'variété')} à écouler</span><span class="alert"><i style="--c:var(--bad)"></i>${low} en stock bas</span><span class="alert"><i style="--c:var(--sage)"></i>${nf.format(all.reduce((s, x) => s + x.s.qty, 0))} tiges en chambre froide</span>`;
    const filt = state.stockFilter;
    const list = all.filter((x) => filt === 'all' || (filt === 'alert' && (x.status.t !== 'Frais' || x.low)) || (filt === 'focal' && x.f.kind === 'focal') || (filt === 'green' && x.f.kind !== 'focal'));
    $('#stockGrid').innerHTML = list.map((x, i) => {
      const C = 2 * Math.PI * 30;
      return `<article class="card sitem" data-id="${x.f.id}" style="--d:${i * .04}s">
        <div class="sitem__top">${iconSVG(x.f.id, x.f.color)}<div><b>${x.f.name}</b><small>${dt(x.f.price)} la tige</small></div></div>
        <div class="ring" style="--c:${x.status.c}"><svg viewBox="0 0 74 74"><circle class="bg" cx="37" cy="37" r="30"/><circle class="fg" cx="37" cy="37" r="30" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" data-off="${(C * (1 - x.fresh)).toFixed(1)}"/></svg><span>${Math.round(x.fresh * 100)} %</span></div>
        <span class="status" style="--c:${x.status.c}">${x.status.t}</span>
        <div class="sitem__meta"><span>Stock</span><b class="qtyv">${x.s.qty} tiges</b></div>
        <div class="bar" style="--c:${x.low ? 'var(--bad)' : 'var(--sage)'}"><i style="--w:${Math.min(100, x.s.qty / 1.5).toFixed(0)}%"></i></div>
        <div class="sitem__meta"><span>Arrivage</span><span>il y a ${plural(x.s.age, 'jour')}</span></div>
        <button type="button" data-restock="${x.f.id}">Réapprovisionner +60</button>
      </article>`;
    }).join('') || '<p class="empty">Aucune alerte, tout est frais !</p>';
    requestAnimationFrame(() => requestAnimationFrame(() => $$('#stockGrid .fg').forEach((c) => { c.style.strokeDashoffset = c.dataset.off; })));
  }
  function initStock() {
    $('#stockFilters').innerHTML = [['all', 'Tout'], ['alert', 'Alertes'], ['focal', 'Fleurs'], ['green', 'Feuillage & légères']].map(([k, t]) => `<button role="tab" aria-selected="${k === state.stockFilter}" data-sf="${k}">${t}</button>`).join('');
    $('#stockFilters').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sf]'); if (!b) return;
      state.stockFilter = b.dataset.sf;
      $$('#stockFilters button').forEach((x) => x.setAttribute('aria-selected', x === b));
      renderStock();
    });
    $('#stockGrid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-restock]'); if (!b) return;
      const s = state.stock[b.dataset.restock];
      s.qty += 60; s.age = 0;
      store.set('stock', state.stock);
      renderStock(); updatePaletteCounts();
      toast(`${F[b.dataset.restock].name} : +60 tiges fraîches`);
    });
    renderStock();
  }

  /* ---------- Chiffres ---------- */
  function renderStats() {
    const st = state.stats, wk = st.weeks;
    const cur = wk[wk.length - 1], prev = wk[wk.length - 2];
    const avg = cur / Math.max(1, st.orders);
    const kpis = [
      { t: "CA de la semaine", v: cur, f: (v) => nf.format(Math.round(v)) + ' DT', d: 'semaine en cours' },
      { t: 'Commandes', v: st.orders, f: (v) => nf.format(Math.round(v)), d: 'cette semaine' },
      { t: 'Panier moyen', v: avg, f: (v) => nf.format(Math.round(v)) + ' DT', d: 'par commande' },
      { t: "Livrées à l'heure", v: 97, f: (v) => Math.round(v) + ' %', d: 'sur 30 jours' }
    ];
    const box = $('#kpis');
    if (!box.children.length) box.innerHTML = kpis.map((k) => `<div class="card kpi"><span>${k.t}</span><b>0</b><small></small></div>`).join('');
    kpis.forEach((k, i) => {
      const el = box.children[i];
      el.querySelector('small').textContent = k.d;
      countUp(el.querySelector('b'), k.v, 1200, k.f);
    });
    renderRevenue();
    renderDonut();
  }
  function renderRevenue() {
    const svg = $('#revChart'), box = $('#revBox');
    const Wd = Math.max(280, box.clientWidth || 600), H = box.clientHeight || 260;
    svg.setAttribute('viewBox', `0 0 ${Wd} ${H}`);
    const data = state.stats.weeks.slice(-state.range);
    const startW = 51 - state.stats.weeks.length + (state.stats.weeks.length - data.length);
    const max = Math.ceil(Math.max(...data) * 1.12 / 1000) * 1000;
    const L = 46, Rr = 14, T = 14, B = 28;
    const x = (i) => L + (Wd - L - Rr) * (data.length === 1 ? .5 : i / (data.length - 1));
    const y = (v) => T + (H - T - B) * (1 - v / max);
    let s = `<defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--rose);stop-opacity:.35"/><stop offset="1" style="stop-color:var(--rose);stop-opacity:0"/></linearGradient></defs>`;
    for (let v = 0; v <= max; v += 1000) { s += `<line class="grid" x1="${L}" x2="${Wd - Rr}" y1="${y(v)}" y2="${y(v)}"/><text class="lbl" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v >= 1000 ? nf.format(v / 1000) + ' k' : v}</text>`; }
    const pts = data.map((v, i) => [x(i), y(v)]);
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], cx = (x0 + x1) / 2; d += ` C${cx} ${y0} ${cx} ${y1} ${x1} ${y1}`; }
    s += `<path d="${d} L${pts[pts.length - 1][0]} ${H - B} L${pts[0][0]} ${H - B}Z" fill="url(#ag)"/>`;
    s += `<path class="line" id="revLine" d="${d}"/>`;
    data.forEach((v, i) => {
      const step = (Wd - L - Rr) / Math.max(1, data.length - 1);
      s += `<text class="lbl" x="${x(i)}" y="${H - 8}" text-anchor="middle">S${startW + i}</text>`;
      s += `<circle class="pt" data-i="${i}" cx="${x(i)}" cy="${y(v)}" r="4.5"/>`;
      s += `<rect class="hit" data-i="${i}" x="${x(i) - step / 2}" y="0" width="${step}" height="${H}"/>`;
    });
    svg.innerHTML = s;
    const line = $('#revLine'), len = line.getTotalLength();
    line.style.strokeDasharray = len; line.style.strokeDashoffset = len;
    line.getBoundingClientRect();
    line.style.transition = 'stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1)';
    line.style.strokeDashoffset = 0;
    const tip = $('#revTip');
    const show = (i) => {
      $$('#revChart .pt').forEach((p) => p.classList.toggle('on', +p.dataset.i === i));
      const prev = i > 0 ? data[i - 1] : null;
      tip.innerHTML = `S${startW + i}${i === data.length - 1 ? ' (en cours)' : ''}<b>${dt(data[i])}</b>${prev ? `${data[i] >= prev ? '▲' : '▼'} ${Math.abs(Math.round((data[i] - prev) / prev * 100))} %` : ''}`;
      tip.style.left = (x(i) / Wd * 100) + '%';
      tip.style.top = (y(data[i]) / H * 100) + '%';
      tip.hidden = false;
    };
    svg.onpointermove = (e) => { const r = e.target.closest('.hit'); if (r) show(+r.dataset.i); };
    svg.onpointerleave = () => { tip.hidden = true; $$('#revChart .pt').forEach((p) => p.classList.remove('on')); };
  }
  function renderDonut() {
    const sold = state.stats.sold;
    const arr = FLOWERS.map((f) => ({ f, v: sold[f.id] || 0 })).sort((a, b) => b.v - a.v);
    const top = arr.slice(0, 6), rest = arr.slice(6).reduce((s, x) => s + x.v, 0);
    const segs = top.map((x) => ({ name: x.f.name, v: x.v, c: x.f.ui })).concat(rest ? [{ name: 'Autres', v: rest, c: '#B8AEA9' }] : []);
    const total = segs.reduce((s, x) => s + x.v, 0), C = 2 * Math.PI * 80;
    let acc = 0;
    $('#donut').innerHTML = segs.map((sg, i) => {
      const len = sg.v / total * C, gap = 2.5;
      const out = `<circle data-i="${i}" cx="100" cy="100" r="80" stroke="${sg.c}" stroke-dasharray="${Math.max(0, len - gap).toFixed(2)} ${(C - len + gap).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}"/>`;
      acc += len; return out;
    }).join('');
    $('#legend').innerHTML = segs.map((sg, i) => `<li data-i="${i}"><i style="--c:${sg.c}"></i>${sg.name}<span>${nf.format(sg.v)}</span></li>`).join('');
    const reset = () => { $('#donutVal').textContent = nf.format(total); $('#donutLbl').textContent = 'tiges vendues'; $$('#donut circle, #legend li').forEach((x) => x.classList.remove('on')); };
    const on = (i) => {
      $$('#donut circle').forEach((c) => c.classList.toggle('on', +c.dataset.i === i));
      $$('#legend li').forEach((c) => c.classList.toggle('on', +c.dataset.i === i));
      $('#donutVal').textContent = Math.round(segs[i].v / total * 100) + ' %';
      $('#donutLbl').textContent = segs[i].name;
    };
    [$('#donut'), $('#legend')].forEach((el) => {
      el.onpointerover = (e) => { const t = e.target.closest('[data-i]'); if (t) on(+t.dataset.i); };
      el.onpointerleave = reset;
    });
    reset();
  }
  function initStats() {
    $$('.seg button').forEach((b) => b.addEventListener('click', () => {
      state.range = +b.dataset.range;
      $$('.seg button').forEach((x) => x.setAttribute('aria-selected', x === b));
      renderRevenue();
    }));
    let started = false;
    const io = new IntersectionObserver((en) => { if (en[0].isIntersecting && !started) { started = true; renderStats(); } }, { threshold: .15 });
    io.observe($('#chiffres'));
    let rt;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (started) renderRevenue(); }, 150); });
  }

  /* ---------- Thème, navigation, apparitions ---------- */
  function initChrome() {
    const root = document.documentElement;
    const meta = $('meta[name="theme-color"]');
    const setMeta = () => { meta.content = root.dataset.theme === 'dark' ? '#120E10' : '#FBF6F0'; };
    setMeta();
    $('#themeBtn').addEventListener('click', () => {
      const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = t;
      try { localStorage.setItem('corolle-theme', t); } catch (e) { /* ignoré */ }
      setMeta();
      toast(t === 'dark' ? 'Mode sombre' : 'Mode clair');
    });
    const nav = $('#nav'), mb = $('#menuBtn');
    mb.addEventListener('click', () => {
      const open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open);
      mb.setAttribute('aria-expanded', open);
      mb.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    });
    nav.addEventListener('click', (e) => {
      if (e.target.closest('a')) { nav.classList.remove('is-open'); mb.setAttribute('aria-expanded', false); mb.setAttribute('aria-label', 'Ouvrir le menu'); }
    });
    const tb = $('#topbar');
    const onScroll = () => tb.classList.toggle('is-scrolled', window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

    const rio = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('is-in'); rio.unobserve(x.target); } }), { threshold: .12 });
    $$('.reveal').forEach((el) => rio.observe(el));
    const links = $$('#nav a');
    const sio = new IntersectionObserver((en) => en.forEach((x) => {
      if (x.isIntersecting) links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + x.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach((s) => sio.observe(s));
    let counted = false;
    const cio = new IntersectionObserver((en) => { if (en[0].isIntersecting && !counted) { counted = true; $$('.hero .count').forEach((c) => countUp(c, +c.dataset.to, 1800)); } });
    cio.observe($('.hero__stats'));
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const open = $$('.drawer:not([hidden]), .modal:not([hidden])');
      if (open.length) { closeLayer(open[open.length - 1]); return; }
      nav.classList.remove('is-open'); mb.setAttribute('aria-expanded', false);
    });
  }

  /* ---------- Démarrage ---------- */
  initHero();
  initChrome();
  initAtelier();
  initShop();
  initSeasons();
  initCart();
  initLayers();
  initKanban();
  initStock();
  initStats();
  window.Corolle = { state, engine: () => eng };
})();
