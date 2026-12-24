/* Small page engine: fills the prepared HTML, keeps season and time in sync on all pages. No libraries. */
// opening the site afresh, or reloading it, starts at the real season and time with game mode off
(() => {
  try { localStorage.removeItem('ak-choice'); } catch (e) {}
  try {
    const nav = performance.getEntriesByType('navigation')[0];
    if ((nav && nav.type === 'reload') || Date.now() - (+sessionStorage.getItem('ak-seen') || 0) > 60000) { sessionStorage.removeItem('ak-choice'); sessionStorage.removeItem('ak-door'); if (window.name.startsWith('ak:')) window.name = ''; }
  } catch (e) {}
  // noted on the way to another page, so the choice comes along
  ['pagehide', 'click', 'auxclick', 'keydown'].forEach((n) => window.addEventListener(n, () => { try { sessionStorage.setItem('ak-seen', Date.now()); } catch (e) {} }, true));
})();
class Page {
  constructor() { this.state = this.pick(); }
  setState(o) { Object.assign(this.state, o); if (this.due) return; this.due = true; queueMicrotask(() => { this.due = false; this.draw(); if (this.componentDidUpdate) this.componentDidUpdate(); }); }
  local() {
    // the visitor's own date and clock; south of the equator the seasons run the other way round
    const now = new Date(); let mo = now.getMonth(), tz = ''; const h = now.getHours();
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    if (/^(Australia|Antarctica)\/|^Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Apia|Noumea|Port_Moresby|Efate|Guadalcanal|Norfolk|Rarotonga|Tahiti)$|^America\/(Argentina\/|Buenos_Aires|Cordoba|Mendoza|Catamarca|Jujuy|Sao_Paulo|Bahia|Recife|Fortaleza|Maceio|Araguaina|Campo_Grande|Cuiaba|Porto_Velho|Rio_Branco|Santiago|Punta_Arenas|Montevideo|Asuncion|La_Paz|Lima)|^Africa\/(Johannesburg|Maseru|Mbabane|Windhoek|Gaborone|Harare|Maputo|Lusaka|Blantyre|Luanda|Lubumbashi)$|^Atlantic\/Stanley$|^Indian\/(Mauritius|Reunion|Antananarivo)$/.test(tz)) mo = (mo + 6) % 12;
    const season = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][mo], light = { winter: [8, 17], spring: [6, 20], summer: [5, 22], autumn: [7, 18] }[season];
    return { season, theme: h >= light[0] && h < light[1] ? 'day' : 'night' };
  }
  // one season and one time for the whole website: a choice follows you from page to page and is sent to every open page
  pick() {
    const n = this.local(), c = this.saved(); return { season: c.season || n.season, theme: c.theme || n.theme, game: !!c.game };
  }
  saved() {
    let c = window.__akChoice || null; [() => sessionStorage, () => ({ getItem: () => (window.name.startsWith('ak:') ? window.name.slice(3) : null) })].forEach((f) => { try { const q = JSON.parse(f().getItem('ak-choice')); if (q && (!c || q.at > c.at)) c = q; } catch (e) {} });
    if (!c || Date.now() - c.at > 432e5) return {}; return { season: ['winter', 'spring', 'summer', 'autumn'].includes(c.season) ? c.season : null, theme: c.theme === 'day' || c.theme === 'night' ? c.theme : null, game: c.game === true, at: c.at };
  }
  choose(o) {
    const c = { ...this.saved(), ...o, at: Date.now() }; window.__akChoice = c; let kept = false; [() => sessionStorage].forEach((f) => { try { f().setItem('ak-choice', JSON.stringify(c)); kept = true; } catch (e) {} }); if (!kept) try { window.name = 'ak:' + JSON.stringify(c); } catch (e) {}
    this.setState(o); try { window.dispatchEvent(new CustomEvent('ak-choice', { detail: c })); } catch (e) {} try { if (this.bc) this.bc.postMessage(c); } catch (e) {}
  }
  listen() {
    this.follow = () => { const c = this.pick(), s = this.state; if (c.season !== s.season || c.theme !== s.theme || c.game !== s.game) this.setState({ season: c.season, theme: c.theme, game: c.game, ...(c.game !== s.game && this.isTown ? { room: '' } : {}) }); };
    this.heard = (e) => { if (e && e.data && e.data.at) window.__akChoice = e.data; this.follow(); };
    ['ak-choice', 'storage', 'pageshow', 'focus'].forEach((n) => window.addEventListener(n, this.follow)); document.addEventListener('visibilitychange', this.follow);
    try { this.bc = new BroadcastChannel('ak-choice'); this.bc.onmessage = this.heard; } catch (e) {} this.clock = setInterval(this.follow, 60000); this.follow();
  }
  unlisten() { ['ak-choice', 'storage', 'pageshow', 'focus'].forEach((n) => window.removeEventListener(n, this.follow)); document.removeEventListener('visibilitychange', this.follow); if (this.bc) this.bc.close(); clearInterval(this.clock); }
  toggleGame() {
    const on = !this.state.game; if (this.isTown) this.leaveRoom(); if (on && this.isTown && this.shrinkIn()) return; this.choose({ game: on });
    if (on && !this.isTown) { const home = document.querySelector('.nav a'); if (home) home.click(); }
  }
  slide(e, d) { const s = e.currentTarget.closest('.gal').querySelector('.strip'), w = s.querySelector('.shot').offsetWidth + 24, m = s.scrollWidth - s.clientWidth; let x = s.scrollLeft + d * w; if (d > 0 && s.scrollLeft > m - 12) x = 0; if (d < 0 && s.scrollLeft < 12) x = m; s.scrollTo({ left: x, behavior: 'smooth' }); }
  themeVals() {
    const day = this.state.theme === 'day', L = ['winter', 'spring', 'summer', 'autumn'], N = L[(L.indexOf(this.state.season) + 1) % 4];
    return { shut: (e) => { const d = e.currentTarget.closest('details'); if (d) d.open = false; }, galPrev: (e) => this.slide(e, -1), galNext: (e) => this.slide(e, 1), theme: this.state.theme, season: this.state.season, themeLabel: day ? 'Day' : 'Night', themeAria: day ? 'It is day. Switch to night' : 'It is night. Switch to day', icoPos: day ? '0%' : '100%', seasonLabel: this.state.season[0].toUpperCase() + this.state.season.slice(1), seasonAria: 'It is ' + this.state.season + '. Switch to ' + N,
      gameAttr: this.state.game ? 'on' : 'off', room: this.state.room || 'none', gameOn: this.state.game ? 'true' : 'false', gameLabel: this.state.game ? 'On' : 'Off', toggleGame: (e) => { if (e) e.stopPropagation(); this.toggleGame(); },
      toggle: () => { const t = day ? 'night' : 'day'; this.choose({ theme: t }); }, nextSeason: () => { this.choose({ season: N }); } };
  }
  renderVals() { return this.themeVals(); }
  draw() {
    const v = (this.vals = this.renderVals());
    this.binds.forEach((b) => { const x = v[b.key], n = b.pre + x + b.post; if (b.last === n) return; b.last = n; if (b.kind === 'text') b.el.textContent = x; else if (b.kind === 'style') b.el.style.setProperty(b.name, n); else b.el.setAttribute(b.name, n); });
    this.lists.forEach((l) => { const x = v[l.key], n = x.join('|'); if (l.last === n) return; l.last = n; l.el.replaceChildren(...x.map((t) => Object.assign(document.createElement('span'), { className: 'tag', textContent: t }))); });
  }
  mount() {
    this.binds = []; this.lists = []; const all = (q) => document.querySelectorAll(q);
    all('[data-bind]').forEach((el) => JSON.parse(el.dataset.bind).forEach((b) => this.binds.push({ el, kind: b[0], name: b[1], pre: b[2], key: b[3], post: b[4] })));
    all('[data-text]').forEach((el) => this.binds.push({ el, kind: 'text', key: el.dataset.text, pre: '', post: '' })); all('[data-list]').forEach((el) => this.lists.push({ el, key: el.dataset.list }));
    this.draw();
    if (!this.componentDidMount) all('.dio').forEach((el) => el.setAttribute('data-seen', ''));   // the town page marks them as they come near
    all('[data-ref]').forEach((el) => { const r = this.vals[el.dataset.ref]; if (typeof r === 'function') r(el); else if (r) r.current = el; });
    all('[data-on]').forEach((el) => JSON.parse(el.dataset.on).forEach(([type, key]) => el.addEventListener(type, (e) => this.vals[key](e))));
    if (this.componentDidMount) this.componentDidMount(); else this.listen();
  }
}
