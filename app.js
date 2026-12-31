// Reads the list of work (Google Sheet or work.csv), looks up each video's title,
// thumbnail and length from Vimeo/TikTok/YouTube, and builds one section per category.
{
const S = window.SITE || {};
const PV = window.PREVIEW || null; // set only in the offline preview build
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug = s => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Short names people might type in the list, mapped to the real section names.
const ALIAS = {ai:'AI work','ai work':'AI work',commercial:'Commercial & branded',branded:'Commercial & branded',brand:'Commercial & branded',
  trailer:'Trailers & edits',trailers:'Trailers & edits',edit:'Trailers & edits',edits:'Trailers & edits',
  narrative:'Narrative films',film:'Narrative films',films:'Narrative films',short:'Narrative films',
  social:'Social & TikTok',tiktok:'Social & TikTok',tiktoks:'Social & TikTok'};
let ORDER = S.categories || [];
let HIDE = []; // sections set to "no" in the sections tab's show column
let AUTO = [];  // sections whose cards play their own clips (sections tab: autoplay)
let SIZE = {};  // section -> row-size multiplier for mixed and vertical layouts (sections tab: size)
let LAYOUT = {}; // section -> "v" (tall cards), "w" (wide cards) or "" (decide from the videos), from the sections tab's layout column
const canon = c => {
  const k = c.trim().toLowerCase();
  return ORDER.find(o => o.toLowerCase() === k) || ALIAS[k] || c.trim();
};

function parseCSV(t) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i+1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i+1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

function toItems(rows) {
  const h = (rows.shift() || []).map(x => x.trim().toLowerCase());
  const col = n => h.indexOf(n);
  return rows.map(r => {
    const g = n => (r[col(n)] || '').trim();
    const link = g('link');
    if (!link || link.startsWith('#')) return null;
    return { link, cats: (g('category') || 'Other').split(/[,;|\/]/).map(canon).filter(Boolean),
      title: g('title'), role: g('role'), note: g('note'), clips: g('clips'), max: parseInt(g('max clips'), 10) || 0, weight: weightOf(g('weight')), brk: /^(y|yes|x|true|1|on)$/i.test(g('new row')), ap: /^(y|yes|x|true|1|on)$/i.test(g('autoplay')) ? true : /^(n|no|off|false|0)$/i.test(g('autoplay')) ? false : null, src: source(link) };
  }).filter(Boolean);
}

// The weight column: how often a video comes up behind your name compared with the others.
// Empty means 1. 2 = about twice as often, 0.5 = half, 0 = never.
function weightOf(x) { const n = parseFloat(String(x).replace(',', '.')); return isFinite(n) && n >= 0 ? n : null; }

function source(link) {
  let m;
  if ((m = link.match(/vimeo\.com\/(?:.*\/)?(\d{6,})(?:\/([0-9a-f]{6,}))?/i))) return {kind:'vimeo', id:m[1], h:m[2] || ''};
  // a custom Vimeo link (vimeo.com/yourname/some-name): Vimeo tells us its number when the page loads
  if (/vimeo\.com\/(?!\d)[\w-]+\/(?!\d+(?:[/?#]|$))[\w-]+/i.test(link)) return {kind:'vimeo', id:'', vanity:true};
  if ((m = link.match(/tiktok\.com\/.*\/video\/(\d+)/i))) return {kind:'tiktok', id:m[1], v:true};
  if ((m = link.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/))) return {kind:'youtube', id:m[1], v:/shorts\//.test(link)};
  return {kind:'link'};
}

const lookupOnce = it => it._lk || (it._lk = lookup(it));
async function lookup(it) {
  if (PV) { Object.assign(it, PV[it.link] || {}); return; }
  const key = 'm:' + it.link;
  try { const c = JSON.parse(localStorage.getItem(key)); if (c && Date.now() - c.at < 864e5 && !(it.src.vanity && !c.d.vid)) { Object.assign(it, c.d); return; } } catch {}
  let d = {};
  try {
    if (it.src.kind === 'vimeo') {
      const j = await (await fetch('https://vimeo.com/api/oembed.json?width=1280&url=' + encodeURIComponent(it.link))).json();
      const h = (j.html || '').match(/[?&]h=([0-9a-f]+)/);
      d = {autoTitle: j.title, thumb: j.thumbnail_url, dur: j.duration, h: h ? h[1] : '', vert: j.height > j.width, ar: j.width && j.height ? j.width / j.height : 0, vid: j.video_id ? String(j.video_id) : ''};
    } else if (it.src.kind === 'tiktok') {
      const j = await (await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(it.link))).json();
      d = {autoTitle: j.title, thumb: j.thumbnail_url};
    } else if (it.src.kind === 'youtube') {
      d = {thumb: `https://i.ytimg.com/vi/${it.src.id}/hqdefault.jpg`};
    }
  } catch {}
  Object.assign(it, d);
  try { localStorage.setItem(key, JSON.stringify({at: Date.now(), d})); } catch {}
}

const name = it => it.title || it.autoTitle || 'Untitled';
const time = s => s ? Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0') : '';
// A video whose shape doesn't match its card (vertical in a wide card, or wide in a tall card) shows
// whole, on a blurred copy of itself, so nothing is cropped or black.
const odd = (it, wide) => wide ? !!(it.vert || it.src.v) : !(it.vert || it.src.v);
const img = (it, wide) => !it.thumb ? `<span class="t">${esc(name(it))}</span>`
  : odd(it, wide) ? `<img class="bg" src="${esc(it.thumb)}" alt="" loading="lazy"><img class="fg" src="${esc(it.thumb)}" alt="" loading="lazy">`
  : `<img src="${esc(it.thumb)}" alt="" loading="lazy">`;

// A video's own shape (width / height): from Vimeo when known, otherwise 9:16 for vertical, 16:9 for wide.
const arOf = it => Math.min(2.4, Math.max(0.5, it.ar || (it.vert || it.src.v ? 9 / 16 : 16 / 9)));

// wide: true for 16:9 cards, false for 9:16 cards, 'm' for mixed (each card takes its video's own shape).
function card(it, i, big, wide = true, ap = false) {
  const m = wide === 'm';
  return `<button class="card${big ? ' big' : ''}${ap ? ' ap' : ''}" data-i="${i}"${m ? ` style="--ar:${arOf(it).toFixed(4)}"` : ''}>
    <div class="thumb${!m && odd(it, wide) && it.thumb ? ' vt' : ''}">${m ? (it.thumb ? `<img src="${esc(it.thumb)}" alt="" loading="lazy">` : `<span class="t">${esc(name(it))}</span>`) : img(it, wide)}${it.dur ? `<span class="d">${time(it.dur)}</span>` : ''}</div>
    <div class="txt"><h3>${esc(name(it))}</h3>${it.role ? `<div class="r pills">${pills(it)}</div>` : ''}${it.note ? `<p>${esc(it.note)}</p>` : ''}${big ? '<span class="watch">Watch</span>' : ''}</div>
  </button>`;
}

let ITEMS = [];
// Roles: the role column, split at commas, each one a colored pill. Clicking one shows only the videos
// with that role (ROLE is its key: lowercase). Each role keeps the same color everywhere.
let ROLE = '';
const roleKey = r => r.trim().toLowerCase();
const rolesOf = it => (it.role || '').split(',').map(r => r.trim()).filter(Boolean).map(r => ({key: roleKey(r), label: r[0].toUpperCase() + r.slice(1)}));
const HUES = [4, 28, 50, 95, 150, 185, 210, 245, 280, 320];
// Every role gets its own color: the roles in alphabetical order take the palette in turn (so adding a
// new role can shift some colors; they never clash). Past 10 roles, colors repeat.
let HUEMAP = new Map();
const setHues = () => { HUEMAP = new Map([...new Set(ITEMS.flatMap(it => rolesOf(it).map(r => r.key)))].sort().map((k, i) => [k, HUES[(i * 3) % HUES.length]])); };
const hueOf = k => HUEMAP.get(k) ?? 30;
const pills = it => rolesOf(it).map(r => `<span class="pill${r.key === ROLE ? ' on' : ''}" data-role="${esc(r.key)}" style="--h:${hueOf(r.key)}" title="Show all ${esc(r.label)} work">${esc(r.label)}</span>`).join('');
let TOP = null;   // the backup film behind your name if the clips can't play: the first video in the top section
function render() {
  setHues();
  const cats = [...ORDER];
  ITEMS.forEach(it => it.cats.forEach(c => cats.includes(c) || cats.push(c)));
  const all = cats.filter(c => !HIDE.includes(c) && (ITEMS.some(it => it.cats.includes(c)) || (PV && PV.__showEmpty)));
  const keep = it => !ROLE || rolesOf(it).some(r => r.key === ROLE);
  const used = ROLE ? all.filter(c => ITEMS.some(it => it.cats.includes(c) && keep(it))) : all;
  $('nav').innerHTML = used.map(c => `<a href="#${slug(c)}">${esc(c)}</a>`).join('') + '<a href="#about">About</a><a href="#contact">Contact</a>';
  $('sections').innerHTML = used.map(c => {
    const list = ITEMS.map((it, i) => [it, i]).filter(([it]) => it.cats.includes(c) && keep(it));
    const isV = it => it.src.v || it.vert;
    // Layout: vertical / wide as set; mixed = rows where each card keeps its video's shape;
    // auto (or empty) = vertical if every video is vertical, wide if none are, mixed if both.
    const lay = LAYOUT[c] || (list.every(([it]) => isV(it)) ? 'v' : list.some(([it]) => isV(it)) ? 'm' : 'w');
    const vert = lay === 'v', secAp = AUTO.includes(c), apOf = it => it.ap ?? secAp;   // a video's own autoplay setting wins over its section's
    const cards = lay === 'm'
      ? list.map(([it, i], k) => (k && it.brk ? '<i class="rb"></i>' : '') + card(it, i, false, 'm', apOf(it))).join('')
      : list.map(([it, i], k) => card(it, i, !vert && list.length >= 3 && k === list.findIndex(([x]) => !isV(x)), !vert, apOf(it))).join('');
    return `<section class="band sec" id="${slug(c)}"><div class="wrap">
      <div class="head"><h2>${esc(c)}</h2><span>${list.length ? list.length + (list.length === 1 ? ' piece' : ' pieces') : ''}</span></div>
      ${list.length ? `<div class="grid${vert ? ' v' : lay === 'm' ? ' m' : ''}"${SIZE[c] ? ` style="--s:${SIZE[c]}"` : ''}>${cards}</div>`
        : `<div class="empty">${esc(PV ? PV.__emptyText : 'Nothing here yet.')}</div>`}
    </div></section>`;
  }).join('');
  roleBar(keep);
  TOP = (all.length && ITEMS.find(it => it.cats.includes(all[0]))) || ITEMS[0];
  fitRows();
  buildRail();
  spy();
  cardReels();
}

// The top of the page: your clips playing silently behind your name, in a random order, cut one after another.
// Until the first clip is playing the background stays dark. Where video can't play
// (preview page, reduced motion, or Vimeo fails), one still frame of the first video in the top section shows instead.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const MOTION = S.motion !== false && !PV;
let heroKey = '', heroRun = 0;
const TALL = matchMedia('(max-aspect-ratio: 1/1)');
TALL.addEventListener?.('change', () => ITEMS.length && hero());
function hero() {
  const f = TOP || ITEMS[0];
  if (!f) return;
  const clips = allClips();
  const tall = TALL.matches;   // phones and other tall screens: every clip plays full-screen; wide screens: vertical clips in triptychs
  const key = f.link + '|' + tall + '|' + clips.map(c => c.it.link + c.a + '-' + c.b + (c.first ? 'f' : '') + (c.it.max || '') + '/' + c.it.weight + (c.it.vert ? 'v' : '')).join();
  if (key === heroKey) return;
  heroKey = key; heroRun++;
  document.querySelectorAll('.clipdbg').forEach(d => d.remove());
  const box = $('slides');
  const showStill = () => { if (f.thumb && !box.querySelector('.s')) box.insertAdjacentHTML('afterbegin', `<div class="s"><img src="${esc(f.thumb)}" alt=""></div>`); };
  box.innerHTML = '';
  if (!MOTION || still) return showStill();
  const loopFeatured = () => { if (f.src.kind === 'vimeo') box.append(bgv(f, true)); else showStill(); };
  const play = arrange(clips, {tri: !tall});
  if (play.length) reel(play, box, loopFeatured, CLIPINFO, {single: tall || matchMedia('(pointer: coarse)').matches});
  else loopFeatured();
}

// How far to zoom a video behind your name (crops black bars built into the frame).
const zoomOf = it => +(S.zoom || {})[it.src.id] || 1;

// A silent background-player iframe for a Vimeo video.
function bgv(it, loop, at) {
  const h = it.h || it.src.h, v = document.createElement('iframe');
  v.className = 'bgv'; v.title = ''; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true'); v.allow = 'autoplay';
  v.style.setProperty('--z', zoomOf(it));
  v.style.setProperty('--ar', arOf(it).toFixed(4));
  v.src = `https://player.vimeo.com/video/${it.src.id}?${h ? 'h=' + h + '&' : ''}background=1&muted=1&loop=${loop ? 1 : 0}&autopause=0&dnt=1${at ? '#t=' + at + 's' : ''}`;
  if (loop) v.onload = () => setTimeout(() => v.classList.add('on'), 800);
  return v;
}

// Where each video's clips come from, in this order of preference:
//   1. The sheet's "clips" tab (config.js: clipsTab), one row per clip: video, start, end, snap, show, first.
//   2. Otherwise the "clips" column of the work tab: time ranges like 0:12-0:18, 1:05-1:10,
//      or single times like 0:40 (plays the whole shot that 0:40 falls in).
// Where cuts.json knows a video's cuts, each clip starts and ends on the nearest real cut
// (unless the clips tab says snap = exact).
let CUTS = {};
let CLIPTAB = null;   // rows of the clips tab, or null when it isn't set up (or can't be read)
let CLIPINFO = '';    // one line about what was read, shown with ?clips
const secs = t => t.split(':').reduce((a, b) => a * 60 + (parseFloat(b) || 0), 0);
const TIME = /^\d[\d:.]*$/;

// Moves a start-end range, or a single time, onto the real cuts of a video. Only a cut within SNAP
// seconds of the typed time counts, so a typed time far from any cut is played as typed.
const SNAP = 1;
// A detected cut can be a frame or two early, so a clip that starts on one would flash the end of the
// previous shot. Clips that start on a cut start this much after it.
const CUT_PAD = 0.1;
const pad = (a, marks) => a > 0 && marks.includes(a) ? a + CUT_PAD : a;
const marksOf = it => { const k = CUTS[it.src.id]; return k ? [0, ...k.cuts, k.length] : null; };
function snapRange(it, a, b) {
  const marks = marksOf(it);
  if (!marks) return {it, a, b};
  const len = marks[marks.length - 1];
  const near = (t, lo, hi) => { let best = null; for (const m of marks) if (m > lo && m < hi && Math.abs(m - t) <= SNAP && (best === null || Math.abs(m - t) < Math.abs(best - t))) best = m; return best ?? t; };
  a = near(a, -1, b - 1); b = near(b, a + 1, len + 1);
  const endCut = b < len && marks.includes(b);
  return {it, a: pad(a, marks), b: endCut ? b - 0.08 : b, cut: true, endCut};   // end a couple of frames before a cut
}
function snapShot(it, t) {
  const marks = marksOf(it);
  if (!marks) return {it, a: t, b: t + 4};
  let i = marks.findIndex(v => v > t); if (i < 1) i = marks.length - 1;
  let a = marks[i - 1], b = marks[i];
  if (b - a < 1.5 && marks[i + 1] !== undefined) b = marks[i + 1];   // too short: take the next shot too
  if (b - a > 6) { a = Math.max(a, t - 2.5); b = Math.min(b, a + 5); } // long shot: about 5 seconds around the time
  const endCut = b < marks[marks.length - 1] && marks.includes(b);
  return {it, a: pad(a, marks), b: endCut ? b - 0.08 : b, cut: true, endCut};
}
const usable = c => c && c.b - c.a >= 1;
const settle = c => (c.cut && (c.a += 0.05), trim(c));   // a hair past the cut, so the last frame of the shot before it never shows

// Skips frozen moments and ease-outs at the edges of a clip, so the reel never seems to stop.
// cuts.json keeps how much the picture moves in 0.1-second steps ('0' still, up to 'z'). Near the end
// of a clip, a stretch of at least 0.3s that moves far less than the rest of the clip (a settle, a hold,
// a slow-down before a cut) ends the clip just before it. A frozen opening is skipped the same way.
// A clip is never trimmed below TRIM_MIN seconds, and an exact clip (clips tab, snap = exact) never is.
const TRIM_MIN = 1.2, TRIM_LOOK = 1.5;
let TRIMS = new Set();   // what was trimmed, shown with ?clips
function quietAt(c) {
  const m = CUTS[c.it.src.id] && CUTS[c.it.src.id].motion;
  if (!m || window.SITE.trimHolds === false) return null;
  const i0 = Math.ceil(c.a * 10), i1 = Math.min(m.length, Math.floor(c.b * 10)) - 1;
  if (i1 - i0 < 8) return null;
  const lv = []; for (let i = i0; i <= i1; i++) lv.push(parseInt(m[i], 36));
  const ref = [...lv].sort((x, y) => x - y)[lv.length >> 1];
  const quiet = v => v === 0 || v <= ref - 5;
  return {i0, i1, lv, quiet};
}
function trim(c) {
  if (!c.cut) return c;
  const q = quietAt(c); if (!q) return c;
  const {i0, i1, lv, quiet} = q, a0 = c.a, b0 = c.b;
  // the opening: 0.3s or more of stillness right at the start
  let k = 0; while (k < lv.length && quiet(lv[k])) k++;
  if (k >= 3 && c.b - (i0 + k) / 10 >= TRIM_MIN) c.a = (i0 + k) / 10;
  // the ending: the first quiet stretch of 0.3s or more inside the last TRIM_LOOK seconds
  const from = Math.max(Math.ceil(c.a * 10), Math.floor((c.b - TRIM_LOOK) * 10)) - i0;
  for (let j = Math.max(0, from); j < lv.length; j++) {
    if (!quiet(lv[j])) continue;
    let e = j; while (e < lv.length && quiet(lv[e])) e++;
    if (e - j >= 3 || e === lv.length && e - j >= 2) {
      const nb = (i0 + j) / 10;
      if (nb - c.a >= TRIM_MIN) { c.b = nb; c.endCut = false; }
      break;
    }
    j = e;
  }
  if (c.a !== a0 || c.b !== b0) TRIMS.add(`${c.it.title}: ${a0.toFixed(1)}-${b0.toFixed(1)} → ${c.a.toFixed(1)}-${c.b.toFixed(1)}`);
  return c;
}

function clipsOf(it) {
  return (it.clips || '').split(/[,;]/).map(x => x.trim()).filter(Boolean).map(x => {
    let m = x.match(/^(\d[\d:.]*)\s*(?:-|\u2013|\u2014|to)\s*(\d[\d:.]*)$/i);
    if (m) return snapRange(it, secs(m[1]), secs(m[2]));
    if (!(m = x.match(/^(\d[\d:.]*)$/))) return null;
    return snapShot(it, secs(m[1]));
  }).filter(usable).map(settle);
}

// A time from a clips-tab cell: 0:14, 1:05.5 or just seconds. Google Sheets sometimes turns a typed
// 0:14 into a clock value and publishes it as 0:14:00 or 12:14:00 AM, so those are read as 0:14 too.
function clock(x) {
  const m = String(x).trim().toLowerCase().match(/^(\d+(?::\d+){0,2}(?:\.\d+)?)\s*([ap]m)?$/);
  if (!m) return NaN;
  const p = m[1].split(':');
  if (m[2] === 'am' && p.length > 1 && +p[0] === 12) p[0] = '0';
  if (p.length === 3 && +p[2] === 0) p.pop();
  return secs(p.join(':'));
}

// The clips tab. Columns (headings in row 1, any order):
//   video  a Vimeo link or number; the video must also be in the work tab
//   start  where the clip begins        end  where it stops (leave empty for "the whole shot at start")
//   snap   "exact" plays start-end as typed; empty snaps to the nearest real cuts
//   show   "no" skips the clip           first  "yes" opens the page with this clip
function tabClips(vim) {
  const h = CLIPTAB[0].map(x => x.trim().toLowerCase()), col = n => h.indexOf(n);
  const byId = new Map(vim.map(it => [it.src.id, it]));
  const out = []; let hidden = 0, bad = 0;
  for (const r of CLIPTAB.slice(1)) {
    const g = n => col(n) < 0 ? '' : (r[col(n)] || '').trim();
    const v = g('video');
    if (!v || v.startsWith('#')) continue;
    if (/^(n|no|off|hide|hidden|false|0)$/i.test(g('show'))) { hidden++; continue; }
    const src = /^\d{6,}$/.test(v) ? {kind: 'vimeo', id: v} : source(v);
    const it = src.kind === 'vimeo' && byId.get(src.id);
    const a = clock(g('start')), b = g('end') ? clock(g('end')) : null;
    if (!it || isNaN(a) || (b !== null && isNaN(b))) { bad++; continue; }
    let c;
    if (/^(exact|no|off|none|false)$/i.test(g('snap'))) c = {it, a, b: b ?? a + 4};
    else c = b === null ? snapShot(it, a) : snapRange(it, a, b);
    if (!(c.cut ? usable(c) : c.b - c.a >= 0.5)) { bad++; continue; }
    c.first = /^(y|yes|x|true|1)$/i.test(g('first'));
    out.push(settle(c));
  }
  const open = out.filter(c => c.first).length;
  CLIPINFO = `clips tab: ${out.length} clips from ${new Set(out.map(c => c.it.src.id)).size} videos`
    + (open ? `, ${open} marked first` : '') + (hidden ? `, ${hidden} hidden` : '') + (bad ? `, ${bad} rows not understood` : '');
  return out;
}

function allClips() {
  const vim = ITEMS.filter(it => it.src.kind === 'vimeo');
  CLIPINFO = '';
  return CLIPTAB ? tabClips(vim) : vim.flatMap(clipsOf);
}

// The order the clips play in, fresh on every visit. Like a deck of cards: every clip plays once, in a
// shuffled order, before any clip plays again; then the deck is reshuffled. The same video never plays
// twice in a row (when there's another one to play). On wide screens, vertical clips play three at a time
// as triptychs, each clip still once per round.
//   weight     work tab column. Empty = 1. 2 = each clip twice per round, 0.5 = in about half the rounds, 0 = left out.
//   max clips  work tab column. Limits how many of a video's clips are used (which ones is random).
//   first      clips tab. A clip marked "first" opens the page (one at random if several are).
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function arrange(clips, opt = {}) {
  shuffle(clips);
  const firsts = clips.filter(c => c.first);
  let open = firsts.length ? firsts[Math.floor(Math.random() * firsts.length)] : null;
  const vids = new Map();
  for (const c of clips) {
    const id = c.it.src.id;
    if (!vids.has(id)) vids.set(id, {w: c.it.weight ?? 1, all: []});
    const v = vids.get(id);
    if (c === open || v.all.length < (c.it.max || Infinity)) v.all.push(c);
  }
  const isVc = c => !!(c.it.vert || c.it.src.v);
  const live = [...vids.values()].filter(v => v.w > 0 && v.all.length);
  const allVert = live.flatMap(v => v.all).filter(isVc);
  const tri = !!opt.tri && allVert.length >= 3 && (S.verticalMix ?? 1) > 0;   // too few vertical clips: wide screens leave them out
  const leaveOut = c => opt.tri && isVc(c) && !tri;
  if (open && (leaveOut(open) || (tri && isVc(open)))) open = null;
  // One round of the deck: every clip (weight-many copies), vertical ones grouped into triptychs.
  const round = () => {
    const items = [];
    for (const v of live) {
      const n = v.w >= 1 ? Math.round(v.w) : (Math.random() < v.w ? 1 : 0);
      for (const c of v.all) if (!leaveOut(c)) for (let i = 0; i < n; i++) items.push(c);
    }
    if (!tri) return items;
    const vert = shuffle(items.filter(isVc)), groups = [];
    while (vert.length) {
      const g = [vert.shift()];
      while (g.length < 3) {
        let i = vert.findIndex(c => !g.some(x => x.it.src.id === c.it.src.id));   // three different videos where possible
        if (i < 0 && vert.length) i = 0;
        if (i >= 0) { g.push(vert.splice(i, 1)[0]); continue; }
        const extra = shuffle(allVert.filter(c => !g.includes(c)))[0];   // the round's last one or two: borrow to make three
        if (!extra) break;
        g.push(extra);
      }
      if (g.length === 3) groups.push({tri: g, it: g[0].it, a: 0, b: Math.min(...g.map(c => c.b - c.a))});
    }
    return items.filter(c => !isVc(c)).concat(groups);
  };
  // Never the same video twice in a row (with a single video, never the same clip twice in a row).
  const one = live.length === 1 && !tri;
  const key = x => x.tri ? '__tri' : one ? x : x.it.src.id;
  const out = [];
  let last = null;
  if (open) { out.push(open); last = key(open); }
  const total = round().length || 1;
  const n = Math.max(120, total * 3);   // a few rounds; after these the whole list repeats
  for (let r = 0; out.length < n && r < 100; r++) {
    const deck = shuffle(round());
    if (r === 0 && open) { const i = deck.indexOf(open); if (i >= 0) deck.splice(i, 1); }
    if (!deck.length) break;
    if (deck.length === 1 && !out.length) return deck;
    while (deck.length) {
      // pick a video at random, the ones with the most clips left in this round more likely, so a video
      // with many clips is spread through the round rather than left bunched up at its end
      const left = new Map(); deck.forEach(x => left.set(key(x), (left.get(key(x)) || 0) + 1));
      const ids = [...left.keys()].filter(id => id !== last), pool = ids.length ? ids : [...left.keys()];
      const wt = id => left.get(id) ** 2;
      let r = Math.random() * pool.reduce((t, id) => t + wt(id), 0), id = pool[pool.length - 1];
      for (const x of pool) if ((r -= wt(x)) < 0) { id = x; break; }
      const x = deck.splice(deck.findIndex(y => key(y) === id), 1)[0];
      out.push(x); last = key(x);
    }
  }
  out.unique = new Set(out.flatMap(x => x.tri || [x])).size;
  return out;
}

// Plays the clips in order as hard cuts, one after another, then starts over.
// Two players take turns: the next clip loads and waits while the current one plays.
// A clip that won't load within 8 seconds is skipped, so one stuck video can never
// leave another playing straight through. Add ?clips to the address to see each clip's name.
function reel(clips, box, fallback, info, opt = {}) {
  const api = window.Vimeo ? Promise.resolve(window.Vimeo) : new Promise(r => {
    const sc = document.createElement('script');
    sc.src = 'https://player.vimeo.com/api/player.js';
    sc.onload = () => r(window.Vimeo); sc.onerror = () => r(null);
    document.head.append(sc);
  });
  const dbg = !opt.quiet && /[?&]clips\b/.test(location.search) ? Object.assign(document.createElement('div'), {className: 'clipdbg'}) : null;
  if (dbg) { dbg.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;font:12px/1.4 monospace;background:rgba(0,0,0,.75);color:#fff;padding:6px 8px;max-width:90vw;white-space:pre'; document.body.append(dbg); }
  const log = t => { if (!dbg) return; const l = (dbg.textContent ? dbg.textContent.split('\n') : []).concat(new Date().toLocaleTimeString() + ' ' + t); dbg.textContent = l.slice(-8).join('\n'); };
  if (info) log(info);
  if (TRIMS.size) log(TRIMS.size + ' clips trimmed to skip holds: ' + [...TRIMS].slice(0, 3).join('; ') + (TRIMS.size > 3 ? ' …' : ''));
  const one = c => `${c.it.title || c.it.autoTitle || c.it.src.id} ${c.a.toFixed(1)}-${c.b.toFixed(1)}`;
  const name = c => c.tri ? 'triptych: ' + c.tri.map(one).join(' | ') : one(c);
  const within = (pr, ms) => Promise.race([pr, new Promise(r => setTimeout(() => r(false), ms))]);
  const run = heroRun, stale = opt.stale || (() => run !== heroRun);
  api.then(V => {
    if (stale()) return;
    if (!V) return fallback();
    if (opt.single) return single(V);
    let k = 0, cur = null, nxt = null, failed = 0;
    let LEAD = 0.1, switchAt = 0, switchEnd = 0, switchFrom = null;   // LEAD: how early (seconds) to start switching; learned from each switch
    const bad = new Set();   // clips that wouldn't load: skipped from then on
    const adv = () => { for (let i = 0; i < clips.length; i++) { k = (k + 1) % clips.length; if (!bad.has(clips[k])) return clips[k]; } return null; };
    // A slot is one clip, or a triptych: three vertical clips side by side. A triptych runs as long as its
    // shortest clip; that clip's player (the lead) decides when it ends.
    const prep = c => {
      const parts = c.tri || [c];
      let v;
      const ps = parts.map(x => { const f = bgv(x.it, false, x.a); return {x, f, p: new V.Player(f)}; });
      if (c.tri) {
        v = Object.assign(document.createElement('div'), {className: 'tri'});
        ps.forEach(q => { const d = document.createElement('div'); d.append(q.f); v.append(d); });
      } else v = ps[0].f;
      box.append(v);
      const lead = ps.reduce((m, q) => q.x.b - q.x.a < m.x.b - m.x.a ? q : m);
      const slot = {c: {...c, a: lead.x.a, b: lead.x.b}, orig: c, v, p: lead.p, ps, done: false};
      slot.ready = within(Promise.all(ps.map(q => q.p.ready().then(() => q.p.setCurrentTime(q.x.a)).then(() => q.p.pause()))).then(() => true, () => false), 8000);
      slot.ready.then(() => { slot.settled = true; });
      return slot;
    };
    const drop = slot => { clearInterval(slot.watch); slot.v.remove(); slot.ps.forEach(q => q.p.destroy().catch(() => {})); };
    const go = async slot => {
      if (stale()) { [slot, cur, nxt].forEach(x => x && drop(x)); return; }
      if (!slot) { const c = adv(); if (!c) return stale() || fallback(); slot = prep(c); }
      const ok = await slot.ready;
      if (stale()) { [slot, cur, nxt].forEach(x => x && drop(x)); return; }
      if (!ok) {
        log('skipped ' + name(slot.c)); bad.add(slot.orig); drop(slot);
        if (nxt === slot) nxt = null;
        if (++failed >= (clips.unique || clips.length)) return stale() || fallback();
        const c = adv(); if (!c) return stale() || fallback();
        return go(prep(c));
      }
      failed = 0;
      const old = cur; cur = slot;
      let last = Date.now();
      let timer = 0;
      const next = () => {
        clearTimeout(timer); timer = 0;
        if (slot.done || cur !== slot) return;
        if (clips.length === 1) { slot.p.setCurrentTime(slot.c.a).catch(() => {}); return; }
        slot.done = true; clearInterval(slot.watch);
        // Keep this clip playing until the next one appears (the switch is started early enough for that);
        // only if the next one isn't loaded yet, hold this one's last frame rather than run on into the next shot.
        if (!nxt || !nxt.settled) {
          // The next clip isn't loaded yet (usually after a very short clip). If this clip ends on a cut,
          // hold its last frame rather than show the next shot; if it ends mid-shot, let it run on (for at
          // most half a second) — a few more frames of the same shot don't show.
          const endsOnCut = slot.c.endCut || (slot.c.tri || []).some(x => x.endCut);
          log('next clip not loaded yet: ' + (endsOnCut ? 'holding the last frame' : 'running on'));
          const hold = () => { if (cur === slot) slot.ps.forEach(q => q.p.pause().catch(() => {})); };
          if (endsOnCut) hold(); else setTimeout(hold, 500);
        }
        switchAt = performance.now(); switchEnd = slot.c.b; switchFrom = slot.p;
        go(nxt);
      };
      // The player reports its time only a few times a second, so near the end of the clip a timer is set
      // for the exact moment, a little early to allow for the next clip taking a moment to appear.
      slot.p.on('timeupdate', d => {
        last = Date.now();
        const left = slot.c.b - d.seconds;
        if (left <= 0.03) return next();
        if (left < 1.5 && !timer) timer = setTimeout(next, Math.max(0, (left - LEAD) * 1000));
      });
      slot.p.on('ended', next);
      // diagnostics for ?clips: buffering, and the picture not moving while it should be playing
      if (dbg) {
        slot.ps.forEach(q => { q.p.on('bufferstart', () => cur === slot && log('BUFFERING ' + one(q.x))); q.p.on('bufferend', () => cur === slot && log('buffer ok ' + one(q.x))); });
        let lastT = -1, since = 0, reported = false;
        const poll = setInterval(async () => {
          if (stale() || slot.done || !slot.v.isConnected) return clearInterval(poll);
          if (cur !== slot) return;
          const t = await slot.p.getCurrentTime().catch(() => null), now = performance.now();
          if (t === null) return;
          if (Math.abs(t - lastT) > 0.01) { if (reported) log(`moving again after ${Math.round(now - since)}ms`); lastT = t; since = now; reported = false; }
          else if (since && now - since > 300 && !reported) { log(`STALL at ${t.toFixed(2)}s in ${one(slot.c)}`); reported = true; }
        }, 100);
      }
      // If the clip stops moving or runs well past its end, move on anyway.
      const t0 = Date.now(), span = (slot.c.b - slot.c.a) * 1000;
      slot.watch = setInterval(() => { if (stale()) return [slot, nxt].forEach(x => x && drop(x)); if (Date.now() - last > 6000 || Date.now() - t0 > span + 8000) next(); }, 1000);
      if (!slot.settled) await Promise.all(slot.ps.map(q => q.p.setCurrentTime(q.x.a).catch(() => {})));   // a clip loaded ahead is already parked on its first frame
      await Promise.all(slot.ps.map(q => q.p.play().catch(() => {})));
      if (stale()) return [slot, old].forEach(x => x && drop(x));
      slot.v.classList.add('on');
      if (switchAt) {   // how long the switch took: next time, start that much before the clip's end
        const took = (performance.now() - switchAt) / 1000;
        const over = switchFrom ? await within(switchFrom.getCurrentTime(), 300).catch(() => null) : null;
        LEAD = Math.min(0.9, Math.max(0.03, LEAD * 0.6 + took * 0.4));
        log(`switch took ${Math.round(took * 1000)}ms${typeof over === 'number' ? `, old clip ended ${over - switchEnd >= 0 ? Math.round((over - switchEnd) * 1000) + 'ms late' : Math.round((switchEnd - over) * 1000) + 'ms early'}` : ''}; lead now ${Math.round(LEAD * 1000)}ms`);
        switchAt = 0;
      }
      log('playing ' + name(slot.c));
      if (old) requestAnimationFrame(() => drop(old));
      if (clips.length > 1) { const c = adv(); nxt = c && c !== slot.orig ? prep(c) : null; }
    };
    go(prep(clips[0]));
  });
  // Phones: one player, each clip loaded into it in turn. Phones often won't get a second video ready
  // while one is playing, so nothing is loaded ahead; there can be a short beat between clips.
  function single(V) {
    let k = 0, failed = 0, id = clips[0].it.src.id;
    const f = bgv(clips[0].it, false, clips[0].a), p = new V.Player(f);
    box.append(f);
    let shown = false, c = null, t0 = 0, last = 0;
    let timer = 0;
    p.on('timeupdate', d => {
      last = Date.now(); if (!c || busy) return;
      const left = c.b - d.seconds;
      if (left <= 0.06) return step();
      if (left < 1 && !timer) timer = setTimeout(() => { timer = 0; step(); }, Math.max(0, (left - 0.12) * 1000));
    });
    p.on('ended', () => step());
    const watch = setInterval(() => {
      if (stale()) { clearInterval(watch); f.remove(); p.destroy().catch(() => {}); return; }
      if (c && (Date.now() - last > 6000 || Date.now() - t0 > (c.b - c.a) * 1000 + 8000)) step();
    }, 1000);
    let busy = false;
    const step = async () => {
      if (busy || stale()) return;
      busy = true; clearTimeout(timer); timer = 0;
      if (c) p.pause().catch(() => {});   // hold the last frame while the next clip loads
      const n = c ? clips[k = (k + 1) % clips.length] : clips[0];
      const ok = await within((async () => {
        if (n.it.src.id !== id) {
          const h = n.it.h || n.it.src.h;
          await p.loadVideo(`https://player.vimeo.com/video/${n.it.src.id}${h ? '?h=' + h : ''}`);
          id = n.it.src.id;
          f.style.setProperty('--z', zoomOf(n.it)); f.style.setProperty('--ar', arOf(n.it).toFixed(4));
        }
        await p.setCurrentTime(n.a);
        await p.play();
        return true;
      })().catch(() => false), 10000);
      busy = false;
      if (stale()) return;
      if (!ok) { log('skipped ' + name(n)); c = n; if (++failed >= (clips.unique || clips.length)) { clearInterval(watch); f.remove(); return fallback(); } return step(); }
      failed = 0; c = n; t0 = last = Date.now();
      if (!shown) { f.classList.add('on'); shown = true; }
      log('playing ' + name(n));
    };
    p.ready().then(step, () => fallback());
  }
}

// Silent preview when the pointer rests on a card (live site, mouse only).
// The role bar above the sections: every role as a pill (most-used first), the chosen one lit, and a way back.
function roleBar(keep) {
  const n = new Map();
  ITEMS.forEach(it => rolesOf(it).forEach(r => n.set(r.key, {label: (n.get(r.key) || r).label, c: (n.get(r.key)?.c || 0) + 1})));
  const list = [...n.entries()].sort((a, b) => b[1].c - a[1].c);
  let bar = $('rolebar');
  if (!bar) { bar = Object.assign(document.createElement('div'), {id: 'rolebar', className: 'rolebar'}); $('sections').before(bar); }
  if (list.length < 2) { bar.innerHTML = ''; return; }
  const shown = ROLE ? ITEMS.filter(keep).length : 0;
  bar.innerHTML = `<div class="wrap"><span class="lab">${ROLE ? `Showing ${shown} ${shown === 1 ? 'piece' : 'pieces'}` : 'Filter by role'}</span>
    ${list.map(([k, v]) => `<button class="pill${k === ROLE ? ' on' : ''}" data-role="${esc(k)}" style="--h:${hueOf(k)}" aria-pressed="${k === ROLE}">${esc(v.label)} <i>${v.c}</i></button>`).join('')}
    ${ROLE ? '<button class="pill all" data-role="">Show all ×</button>' : ''}</div>`;
}
// Choose a role (or '' for everything). It's a step in the browser history, so Back undoes it.
function setRole(key, push = true) {
  if (key === ROLE) key = push ? '' : key;   // clicking the lit pill again turns the filter off
  ROLE = key;
  render();
  if (push) history.pushState(ROLE ? {role: ROLE} : null, '', ROLE ? '#role/' + encodeURIComponent(ROLE) : location.pathname + location.search);
  const top = $('rolebar').getBoundingClientRect().top + scrollY - (document.querySelector('header')?.offsetHeight || 0) - 10;
  if (scrollY > top) scrollTo({top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
}

// Mixed layout: a wide video that ends up alone on its row (after a "new row", or because nothing else
// fit beside it) spans the full width. Rows are only known once the page is laid out, so this measures
// them, and again whenever the window changes size.
function fitRows() {
  // Mixed layout: a wide video alone on its row spans the full width.
  document.querySelectorAll('.grid.m').forEach(g => {
    const cards = [...g.querySelectorAll(':scope > .card')];
    cards.forEach(c => c.classList.remove('solo'));
    rowsOf(cards).forEach(r => { if (r.length === 1 && parseFloat(r[0].style.getPropertyValue('--ar')) >= 1) r[0].classList.add('solo'); });
  });
  // Wide grid: a short last row stretches its cards to fill the row (one card alone goes full width).
  document.querySelectorAll('.grid:not(.m):not(.v)').forEach(g => {
    const cards = [...g.querySelectorAll(':scope > .card:not(.big)')];
    cards.forEach(c => { c.style.gridColumn = ''; c.classList.remove('solo'); });
    const rows = rowsOf(cards), last = rows[rows.length - 1];
    if (!last) return;
    const span = parseInt(getComputedStyle(last[0]).gridColumnStart.replace('span', '')) || 2, per = Math.round(6 / span);
    if (last.length >= per) return;
    last.forEach(c => c.style.gridColumn = 'span ' + Math.floor(6 / last.length));
    if (last.length === 1) last[0].classList.add('solo');
  });
}
const rowsOf = cards => { const m = new Map(); cards.forEach(c => { const t = c.offsetTop; m.set(t, [...(m.get(t) || []), c]); }); return [...m.values()]; };
let fitT;
addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => { fitRows(); spy(); }, 150); });

// The name at the top: frosted glass in the shape of its letters, behind the white outline. A browser
// can't blur only inside text, so the letters are drawn onto a canvas (in the page's own font, at their
// exact positions) and that picture cuts a blurred layer to their shape.
function frostName() {
  const h = document.querySelector('.hero h1');
  if (!h || !(CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'))) return;
  let f = h.querySelector('.frost');
  if (!f) { f = Object.assign(document.createElement('span'), {className: 'frost'}); f.setAttribute('aria-hidden', 'true'); h.append(f); }
  const box = h.getBoundingClientRect(), cs = getComputedStyle(h), dpr = Math.min(devicePixelRatio || 1, 2);
  const texts = [...h.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
  if (!texts.length || !box.width) return;
  const pad = 20, c = document.createElement('canvas');
  c.width = Math.ceil((box.width + pad * 2) * dpr); c.height = Math.ceil((box.height + pad * 2) * dpr);
  const x = c.getContext('2d');
  x.scale(dpr, dpr);
  x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  if ('letterSpacing' in x) x.letterSpacing = cs.letterSpacing;
  x.fillStyle = '#fff';
  for (const t of texts) {
    const r = document.createRange(); r.selectNodeContents(t);
    const rect = r.getBoundingClientRect(), word = cs.textTransform === 'uppercase' ? t.textContent.trim().toUpperCase() : t.textContent.trim();
    const m = x.measureText(word), asc = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent, desc = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent;
    const base = rect.top - box.top + pad + (rect.height - (asc + desc)) / 2 + asc;
    x.fillText(word, rect.left - box.left + pad, base);
  }
  const url = `url(${c.toDataURL()})`;
  Object.assign(f.style, {left: -pad + 'px', top: -pad + 'px', width: box.width + pad * 2 + 'px', height: box.height + pad * 2 + 'px', webkitMaskImage: url, maskImage: url});
  h.classList.add('frosted');
}
document.fonts?.ready.then(frostName);
let frostT;
addEventListener('resize', () => { clearTimeout(frostT); frostT = setTimeout(frostName, 200); });
frostName();

// Where am I: the section you're in lights up in the header menu and in the side rail (wide screens).
// The rail is a copy of the menu down the left edge; it appears once you scroll past the top of the page.
function buildRail() {
  let rail = document.querySelector('.rail');
  if (!rail) { rail = Object.assign(document.createElement('nav'), {className: 'rail'}); rail.setAttribute('aria-label', 'Sections'); document.body.append(rail); }
  rail.innerHTML = [...$('nav').querySelectorAll('a')].map(a => `<a href="${a.getAttribute('href')}"><span class="t">${a.innerHTML}</span></a>`).join('');
}
let spyId = null, spyF = 0;
function spy() {
  const links = [...$('nav').querySelectorAll('a')], rail = document.querySelector('.rail');
  const head = document.querySelector('header')?.offsetHeight || 0, line = scrollY + head + innerHeight * 0.3;
  let id = '';
  for (const a of links) { const el = document.getElementById(a.getAttribute('href').slice(1)); if (el && el.getBoundingClientRect().top + scrollY <= line) id = el.id; }
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && links.length) id = links[links.length - 1].getAttribute('href').slice(1);   // at the very bottom: the last one
  const first = $('sections').getBoundingClientRect().top + scrollY;
  if (rail) {
    rail.classList.toggle('show', scrollY + innerHeight * 0.6 > first);
    // room for the current section's name: the empty margin between the rail and the page's content
    const w = document.querySelector('#sections .wrap'), gut = w ? w.getBoundingClientRect().left - rail.getBoundingClientRect().left - 12 : 0;
    rail.style.setProperty('--gut', Math.max(0, Math.round(gut)) + 'px');
    rail.classList.toggle('tight', gut < 70);   // too little room for a name: a red line instead
  }
  [...links, ...(rail ? rail.querySelectorAll('a') : [])].forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
  if (id !== spyId) {
    spyId = id;
    const a = links.find(x => x.classList.contains('on'));   // narrow screens: keep the lit menu item in view
    if (a && $('nav').scrollWidth > $('nav').clientWidth) $('nav').scrollTo({left: a.offsetLeft - $('nav').clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth'});
  }
}
addEventListener('scroll', () => { if (!spyF) spyF = requestAnimationFrame(() => { spyF = 0; spy(); }); }, {passive: true});

// Cards in an autoplay section play their own video's clips, muted, in a shuffled loop, while they're
// on screen. A video with no clips keeps its still thumbnail.
let cardObs = null;
function cardReels() {
  if (cardObs) cardObs.disconnect();
  if (!MOTION || still || !window.IntersectionObserver) return;
  const cards = [...document.querySelectorAll('.card.ap')];
  if (!cards.length) return;
  const clips = allClips();
  cardObs = new IntersectionObserver(es => es.forEach(e => {
    const c = e.target, it = ITEMS[+c.dataset.i];
    const own = it ? clips.filter(x => x.it === it) : [];
    if (!own.length) return;
    let box = c.querySelector('.apbox');
    if (!e.isIntersecting) { if (box) { box.dataset.run = ''; setTimeout(() => box.dataset.run || box.replaceChildren(), 1500); } return; }
    if (!box) { box = Object.assign(document.createElement('div'), {className: 'apbox'}); c.querySelector('.thumb').append(box); }
    if (box.dataset.run) return;
    const run = box.dataset.run = String(Math.random());
    box.replaceChildren();
    reel(arrange(own.map(x => ({...x}))), box, () => {}, '', {quiet: true, single: matchMedia('(pointer: coarse)').matches, stale: () => !box.isConnected || box.dataset.run !== run});
  }), {rootMargin: '150px 0px'});
  cards.forEach(c => cardObs.observe(c));
}

let hoverT;
document.addEventListener('pointerover', e => {
  const c = e.target.closest('.card');
  if (!c || !MOTION || still || !fine || c.classList.contains('ap') || c.querySelector('.hv')) return;
  const it = ITEMS[+c.dataset.i];
  if (!it || it.src.kind !== 'vimeo') return;
  clearTimeout(hoverT);
  hoverT = setTimeout(() => {
    const h = it.h || it.src.h, v = document.createElement('iframe');
    v.className = 'hv'; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true'); v.allow = 'autoplay';
    v.src = `https://player.vimeo.com/video/${it.src.id}?${h ? 'h=' + h + '&' : ''}background=1&muted=1&loop=1&dnt=1`;
    v.onload = () => setTimeout(() => v.classList.add('on'), 700);
    c.querySelector('.thumb').append(v);
  }, 450);
});
document.addEventListener('pointerout', e => {
  const c = e.target.closest('.card');
  if (!c || c.contains(e.relatedTarget)) return;
  clearTimeout(hoverT);
  c.querySelectorAll('.hv').forEach(v => v.remove());
});

// The red PLAY bubble that follows the pointer over your work.
if (fine) {
  const cur = $('cur');
  addEventListener('pointermove', e => {
    cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    cur.classList.toggle('on', !!e.target.closest('.card .thumb'));   // only over the picture: the text and pills keep a normal pointer
  }, {passive: true});
  document.addEventListener('pointerleave', () => cur.classList.remove('on'));
}

// Header turns solid once you scroll past the top.
const hdr = $('hdr');
const solid = () => hdr.classList.toggle('solid', scrollY > 40);
addEventListener('scroll', solid, {passive: true}); solid();

// Running camera timecode in the corner of the top frame.
{
  const t0 = performance.now(), tc = $('tc'), p = n => String(n).padStart(2, '0');
  const tick = () => {
    const fr = Math.floor((performance.now() - t0) / 1000 * 24);
    tc.textContent = `${p(Math.floor(fr / 86400))}:${p(Math.floor(fr / 1440) % 60)}:${p(Math.floor(fr / 24) % 60)}:${p(fr % 24)}`;
  };
  if (!still) setInterval(tick, 1000 / 24);
}

// Scrolling strip of clients, from the clients list (a tab in your Google Sheet, or clients.csv).
// Each client shows as its logo when there's a logo file for it, and as its name otherwise.
// Logo files go in the logos folder, named after the client: "General Mills" -> logos/general-mills.svg
// (or .png). Send the normal full-color file: the site redraws every logo in the strip's grays,
// keeping the light and dark parts, so they all match. A "logo" column in the clients list can
// point to a different file or a full image link.
const DARK = [44, 41, 38], LIGHT = [226, 220, 210];
function toGray(im) {
  const k = Math.min(1, 600 / im.naturalHeight, 1200 / im.naturalWidth);
  const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, w, h);
  let d; try { d = cx.getImageData(0, 0, w, h); } catch { return null; }
  if (!grayPixels(d.data, w, h)) return null;
  cx.putImageData(d, 0, 0);
  // Trim empty space around the logo, so a logo saved with lots of padding isn't shrunk.
  const p = d.data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3] > 40) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const tw = x1 - x0 + 1, th = y1 - y0 + 1, out = document.createElement('canvas');
  out.width = tw; out.height = th; out.getContext('2d').drawImage(cv, x0, y0, tw, th, 0, 0, tw, th);
  return {src: out.toDataURL('image/png'), ratio: tw / th};
}
// Redraws one logo's pixels (RGBA, in place) into the strip's grays.
function grayPixels(p, w, h) {
  const n = w * h, lum = i => (0.2126 * p[i] + 0.7152 * p[i+1] + 0.0722 * p[i+2]) / 255;
  let bg = -1; // the cleared background's brightness, if there was one
  // A logo saved on a solid background (a JPG, say): clear that background so it blends into the strip.
  if (p[3] > 200 && p[(w-1)*4+3] > 200 && p[(n-w)*4+3] > 200 && p[(n-1)*4+3] > 200) {
    const r = p[0], g = p[1], bl = p[2], bgL = lum(0);
    const near = i => p[i+3] > 0 && Math.abs(p[i]-r) + Math.abs(p[i+1]-g) + Math.abs(p[i+2]-bl) < 60;
    const seen = new Uint8Array(n);
    const fill = (seed, clear) => { // collects one patch of background-colored pixels
      const st = [seed], got = []; seen[seed] = 1;
      while (st.length) { const q = st.pop(); got.push(q); const x = q % w;
        for (const m of [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w])
          if (m >= 0 && m < n && !seen[m] && near(m * 4)) { seen[m] = 1; st.push(m); } }
      if (clear) for (const q of got) p[q*4+3] = 0;
      return got;
    };
    for (let x = 0; x < w; x++) for (const q of [x, n - w + x]) if (!seen[q] && near(q*4)) fill(q, true);
    for (let y = 0; y < h; y++) for (const q of [y * w, y * w + w - 1]) if (!seen[q] && near(q*4)) fill(q, true);
    // Small enclosed patches of the same color are holes in letters (the inside of an O): clear those too.
    // Big ones are part of the design (the white quarters of BMW's roundel), so they stay.
    for (let q = 0; q < n; q++) if (!seen[q] && near(q*4)) {
      const got = fill(q, false);
      if (got.length < n * 0.02) for (const m of got) p[m*4+3] = 0;
    }
    bg = bgL;
  }
  const L = []; for (let i = 0; i < p.length; i += 4) if (p[i+3] > 40) L.push(lum(i));
  if (!L.length) return false;
  L.sort((a, b) => a - b);
  const lo = L[Math.floor(L.length * .02)], hi = L[Math.floor(L.length * .98)], one = hi - lo < .15;
  for (let i = 0; i < p.length; i += 4) {
    // With a cleared background, shade each part by how far it is from that background,
    // so ink made for a white page comes out light on the dark strip.
    const far = bg < 0 ? lo : bg > 0.5 ? lo : hi, near0 = bg < 0 ? hi : bg;
    let t = one ? 1 : Math.min(1, Math.max(0, bg < 0 ? (lum(i) - lo) / (hi - lo) : (lum(i) - near0) / (far - near0 || 1)));
    for (let j = 0; j < 3; j++) p[i+j] = DARK[j] + (LIGHT[j] - DARK[j]) * t;
  }
  return true;
}
function strip(list) {
  const one = list.map(c => {
    const name = typeof c === 'string' ? c : c.name, logo = typeof c === 'string' ? '' : c.logo;
    const pv = PV && (PV.__logos || {})[slug(name)];
    const srcs = logo ? [logo] : PV ? (pv ? [pv] : []) : ['.svg', '.png', '.jpg'].map(x => `logos/${slug(name)}${x}`);
    return `<span data-src="${esc(srcs.join(' '))}"><b>${esc(name)}</b></span>`;
  }).join('');
  const box = $('mq');
  box.innerHTML = one + one + one + one;
  box.querySelectorAll('span[data-src]').forEach(sp => {
    const srcs = sp.dataset.src.split(' ').filter(Boolean);
    const next = () => {
      const u = srcs.shift(); if (!u) return;
      const im = new Image();
      im.alt = sp.textContent;
      im.onload = () => {
        const g = toGray(im), out = new Image();
        out.alt = im.alt;
        if (g) out.src = g.src; else { out.src = u; out.className = 'raw'; }
        if ((g ? g.ratio : im.naturalWidth / im.naturalHeight) < 1.5) out.classList.add('sq');
        sp.classList.add('logo'); sp.replaceChildren(out);
      };
      im.onerror = next;
      im.src = u;
    };
    next();
  });
}
async function clients() {
  let text = '';
  const get = sheetText;
  try { text = PV ? PV.__clients : await get(S.clients || 'clients.csv'); } catch { try { text = await get('clients.csv'); } catch {} }
  const rows = parseCSV(text || '');
  const h = (rows[0] || []).map(x => x.trim().toLowerCase());
  const c = Math.max(0, h.indexOf('client')), l = h.indexOf('logo');
  const list = rows.slice(1).map(r => ({name: (r[c] || '').trim(), logo: l < 0 ? '' : (r[l] || '').trim()})).filter(x => x.name);
  if (list.length) strip(list);
}
strip(S.marquee || []);

function player(it) {
  const s = it.src, h = it.h || s.h;
  if (PV) return `<div class="pv">${it.thumb ? `<img src="${esc(it.thumb)}" alt="">` : ''}<div class="note">${esc(PV.__playerText)}</div></div>`;
  if (s.kind === 'vimeo') return `<iframe src="https://player.vimeo.com/video/${s.id}?${h ? 'h=' + h + '&' : ''}autoplay=1&title=0&byline=0&portrait=0&dnt=1" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
  if (s.kind === 'tiktok') return `<iframe src="https://www.tiktok.com/player/v1/${s.id}?autoplay=1&rel=0" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
  if (s.kind === 'youtube') return `<iframe src="https://www.youtube-nocookie.com/embed/${s.id}?autoplay=1&rel=0" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
  return img(it);
}

function open(i, fromHistory = false) {
  const it = ITEMS[i], d = $('dlg');
  if (!it) return;
  if (it.src.kind === 'link' && !PV) { window.open(it.link, '_blank', 'noopener'); return; }
  d.className = it.src.v || it.vert ? 'v' : '';
  d.style.setProperty('--ar', arOf(it).toFixed(4));   // the player takes the video's own shape, so there are no empty sides
  const site = {vimeo:'Vimeo', tiktok:'TikTok', youtube:'YouTube'}[it.src.kind] || 'site';
  d.innerHTML = `<div class="player">${player(it)}</div>
    <div class="meta"><div><h3>${esc(name(it))}</h3>${it.role ? `<div class="r pills">${pills(it)}</div>` : ''}${it.note ? `<p>${esc(it.note)}</p>` : ''}</div>
    <div class="x"><a class="btn" href="${esc(it.link)}" target="_blank" rel="noopener">Watch on ${site}</a><button class="btn" id="close">Close</button></div></div>`;
  d.showModal();
  $('cur').classList.remove('on');
  $('close').onclick = () => shut();
  d.dataset.live = '1';
  // Opening a video is a step in the browser's history: Back closes it, and the address can be shared.
  const hash = '#watch/' + slug(name(it));
  if (!fromHistory) history[history.state?.watch ? 'replaceState' : 'pushState']({watch: true}, '', hash);
}

// Closing a video (Close, Esc, a click outside, or Back). Safe to run twice.
function shut(fromHistory = false) {
  const d = $('dlg');
  if (d.open) d.close();
  if (!d.dataset.live) return;
  delete d.dataset.live;
  d.innerHTML = '';
  if (fromHistory) return;
  if (history.state?.watch) history.back();   // take the video's step back off the history
  else if (location.hash.startsWith('#watch/')) history.replaceState(null, '', location.pathname + location.search);   // arrived on a shared video link
}
$('dlg').addEventListener('close', () => shut());
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) shut(); });
// Back / Forward: close the video, or open the one in the address.
// A link to a section (chris-a.media/#tiktoks). The sections are only drawn once the list has loaded,
// after the browser has looked for them, so the page jumps there itself, and keeps the section in place
// for a few seconds while thumbnails above it load and change the page's height. Any scrolling by the
// visitor stops it. Matching ignores case and spacing, so #TikToks, #tik-toks and #tiktok all work.
function jumpToHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h || h.includes('/')) return;
  const want = slug(h).replace(/-/g, '');
  const ids = [...document.querySelectorAll('section[id]')].map(e => e.id);
  const id = ids.find(i => i.replace(/-/g, '') === want) || ids.find(i => i.replace(/-/g, '').replace(/s$/, '') === want.replace(/s$/, ''));
  const el = id && document.getElementById(id);
  if (!el) return;
  if (id !== h) history.replaceState(history.state, '', '#' + id);
  const go = () => { const e = document.getElementById(id); if (!e) return; const t = e.getBoundingClientRect().top + scrollY - 72; if (Math.abs(scrollY - t) > 2) scrollTo({top: t, behavior: 'auto'}); };
  go();
  let left = 40;   // about 4 seconds
  const stop = () => { left = 0; ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(e => removeEventListener(e, stop)); };
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(e => addEventListener(e, stop, {passive: true}));
  const tick = () => { if (left-- <= 0) return stop(); go(); setTimeout(tick, 100); };
  setTimeout(tick, 100);
}

const fromHash = () => {
  const m = location.hash.match(/^#watch\/(.+)$/), d = $('dlg');
  const i = m ? ITEMS.findIndex(it => slug(name(it)) === decodeURIComponent(m[1])) : -1;
  if (i >= 0) { if (!d.open) open(i, true); return; }
  if (d.open) shut(true);
  const r = location.hash.match(/^#role\/(.+)$/), want = r ? decodeURIComponent(r[1]) : (history.state?.role || '');
  if (want !== ROLE) { ROLE = want; render(); }
};
addEventListener('popstate', fromHash);
document.addEventListener('click', e => {
  const p = e.target.closest('[data-role]');
  if (p) {
    e.preventDefault(); e.stopPropagation();
    if ($('dlg').contains(p)) {   // from the video popup: swap the video's history step for the filter
      history.replaceState(p.dataset.role ? {role: p.dataset.role} : null, '', '#role/' + encodeURIComponent(p.dataset.role));
      shut(true); ROLE = ''; setRole(p.dataset.role, false);
      return;
    }
    return setRole(p.dataset.role);
  }
  const a = e.target.closest('a[href^="#"]');
  if (a && a.getAttribute('href').length > 1 && !a.closest('dialog')) {   // menu links: scroll there without adding history steps
    const t = document.getElementById(a.getAttribute('href').slice(1));
    if (t) { e.preventDefault(); t.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); if (!ROLE) history.replaceState(history.state, '', a.getAttribute('href')); }
    return;
  }
  const b = e.target.closest('[data-i]'); if (b) open(+b.dataset.i);
});
$('yr').textContent = new Date().getFullYear();
$('links').innerHTML = (S.email ? `<li><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></li>` : (PV ? `<li class="blank">Your email goes here</li>` : ''))
  + (S.links || []).map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('');

// Section order from the sheet's sections tab: one section name per row, top to bottom.
// An optional "show" column set to "no" hides that section. Sections not listed go at the end.
// Reading the sheet. Google's "Publish to web" links can run up to about 5 minutes behind your
// edits, so the site reads the sheet itself first (config.js: sheetId; needs the sheet shared as
// "Anyone with the link: Viewer"). A refresh then shows your changes within seconds. If that
// can't be read, the published link is used, then the .csv files in this folder.
async function getText(u) { const r = await fetch(u, {cache: 'no-store'}); if (!r.ok) throw 0; const t = await r.text(); if (!t.trim() || /^\s*</.test(t)) throw 0; return t; }
const LIVE = {[S.sheet]: 'work', [S.clients]: 'clients', [S.clipsTab]: 'clips', [S.sections]: 'sections'};
const live = tab => !!(tab && S.sheetId && !PV);
async function sheetText(u, tab) {
  tab = tab || (u && LIVE[u]);
  if (live(tab)) {
    try { return await getText(`https://docs.google.com/spreadsheets/d/${S.sheetId}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab)}&t=${Date.now()}`); } catch {}
  }
  if (!u) throw 0;
  return getText(u);
}

// The sections tab: one section per row, top to bottom, under the heading "section".
//   autoplay "yes": each card plays its own clips (from the clips column), muted, while it's on screen
//   show    "no" hides the section
//   layout  "vertical" (tall 9:16 cards), "wide" (16:9), "mixed" (each card keeps its video's shape),
//           or empty / "auto" to decide from the videos
//   size    "small", "large" or "x-large": how big the cards are in mixed and vertical layouts
async function sections(get) {
  if ((!S.sections && !live('sections')) || PV) return;
  try {
    const rows = parseCSV(await get(S.sections, 'sections'));
    const h = (rows[0] || []).map(x => x.trim().toLowerCase());
    if (!h.includes('section')) return;
    const c = h.indexOf('section'), sh = h.indexOf('show'), ly = h.indexOf('layout'), ap = h.indexOf('autoplay'), sz = h.indexOf('size');
    const list = rows.slice(1).map(r => ({n: (r[c] || '').trim(), show: sh < 0 ? '' : (r[sh] || '').trim().toLowerCase(), lay: ly < 0 ? '' : (r[ly] || '').trim().toLowerCase(), ap: ap < 0 ? '' : (r[ap] || '').trim().toLowerCase(), sz: sz < 0 ? '' : (r[sz] || '').trim().toLowerCase()})).filter(x => x.n);
    if (!list.length) return;
    const real = n => n.trim();   // the sections tab's spelling is the one shown on the site
    ORDER = list.map(x => real(x.n));
    HIDE = list.filter(x => /^(no|n|hide|hidden|false|0)$/.test(x.show)).map(x => real(x.n));
    AUTO = list.filter(x => /^(y|yes|x|true|1|on)$/.test(x.ap)).map(x => real(x.n));
    LAYOUT = Object.fromEntries(list.map(x => [real(x.n), /^(v|vert|vertical|tall|portrait|9:16)/.test(x.lay) ? 'v' : /^(w|wide|horizontal|landscape|16:9)/.test(x.lay) ? 'w' : /^(m|mix|mixed|masonry|free|each)/.test(x.lay) ? 'm' : '']));
    SIZE = Object.fromEntries(list.map(x => [real(x.n), /^(s|small)/.test(x.sz) ? 0.75 : /^(l|large|big)/.test(x.sz) ? 1.35 : /^(xl|x-large|huge)/.test(x.sz) ? 1.8 : 0]));
  } catch {}
}

(async () => {
  let text = '';
  const get = sheetText;
  const order = sections(get);
  const tab = (!S.clipsTab && !live('clips')) || PV ? Promise.resolve(null) : get(S.clipsTab, 'clips').then(t => {
    const rows = parseCSV(t);
    return rows.length > 1 && rows[0].some(x => x.trim().toLowerCase() === 'video') ? rows : null;
  }).catch(() => null);
  const cuts = PV ? Promise.resolve({}) : fetch('cuts.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  try { text = PV ? PV.__csv : await get(S.sheet || 'work.csv'); } catch { try { text = await get('work.csv'); } catch {} }
  await order;
  clients();
  ITEMS = toItems(parseCSV(text));
  // Custom Vimeo links: find out which video each one is before showing anything (at most 4 seconds).
  const named = ITEMS.filter(it => it.src.vanity);
  if (named.length) {
    await Promise.race([Promise.all(named.map(lookupOnce)), new Promise(r => setTimeout(r, 4000))]);
    named.forEach(it => { if (it.vid) it.src.id = it.vid; else it.src = {kind: 'link'}; });   // not found: the card links to Vimeo instead
  }
  const r0 = location.hash.match(/^#role\/(.+)$/);
  if (r0) ROLE = decodeURIComponent(r0[1]);   // a shared link to one role
  render();
  if (location.hash.startsWith('#watch/')) fromHash();   // a shared link to one video opens it
  else jumpToHash();                                     // a shared link to one section scrolls to it
  // Start the clips behind your name right away; they only need the links, not each video's details.
  CUTS = await cuts;
  CLIPTAB = await tab;
  // The reel needs to know which clip videos are vertical (from Vimeo) before it starts. Usually this is
  // already saved in the browser from an earlier visit; otherwise wait at most 2.5 seconds for it.
  const clipVids = [...new Set(allClips().map(c => c.it))];
  await Promise.race([Promise.all(clipVids.map(lookupOnce)), new Promise(r => setTimeout(r, 2500))]);
  hero();
  await Promise.all(ITEMS.map(lookupOnce));
  render();
  hero();
})();
}
