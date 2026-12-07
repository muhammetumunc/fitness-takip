'use strict';

/* Fitness Takip — tüm veriler bu cihazda (localStorage) saklanır. */

const KEY = 'fitness-takip-v1';

/* Antrenman ekranında yalnızca bu hareketler seçilebilir. */
const EXERCISES = [
  'Bench Press', 'Dumbbell Press', 'Cable Cross', 'Overhead Press', 'Lateral Raise', 'Rear Delt',
  'Triceps Pushdown', 'Lat Pulldown', 'Barbell Row', 'Cable Row', 'Pull Up', 'Barbell Curl',
  'Dumbbell Curl', 'Leg Press', 'Leg Extension', 'Leg Curl', 'Calf Raise',
];
const DEFAULT_CARDIO = ['Bisiklet', 'Koşu bandı', 'Yürüyüş', 'Eliptik', 'Kürek', 'Merdiven', 'Yüzme', 'İp atlama'];

const CHEV = '<svg class="chev" viewBox="0 0 8 14" aria-hidden="true"><path d="M1 1l6 6-6 6"/></svg>';
const ICON_PULSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l2.5-6 4 12 2.5-6H21"/></svg>';
const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

/* ---------- Yardımcılar ---------- */

const $ = (s, root = document) => root.querySelector(s);
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const norm = (s) => String(s).trim().toLocaleLowerCase('tr-TR');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* Giriş alanları için: binlik ayırıcı olmadan, virgüllü ondalık. */
const inputNum = (n) => String(n).replace('.', ',');
const fmtNum = (n, min = 0) => Number(n).toLocaleString('tr-TR', { minimumFractionDigits: min, maximumFractionDigits: 2 });

function fmtDate(s) {
  const d = parseISO(s);
  const opt = { day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) opt.year = 'numeric';
  return d.toLocaleDateString('tr-TR', opt);
}

/* "82,5" ve "82.5" ikisini de kabul eder; geçersizse NaN döner. */
function parseNum(s) {
  s = String(s ?? '').trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
}

/* ---------- Veri ---------- */

function sanitize(d) {
  const out = { weights: {}, workouts: [], cardio: [], water: {}, foods: [], recipes: [] };
  if (!d || typeof d !== 'object') return out;
  const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  const name = (v) => (typeof v === 'string' ? v.trim().slice(0, 60) : '');

  if (d.weights && typeof d.weights === 'object' && !Array.isArray(d.weights)) {
    for (const [k, v] of Object.entries(d.weights)) if (isDate(k) && num(v) && v > 0) out.weights[k] = v;
  }
  if (Array.isArray(d.workouts)) {
    for (const x of d.workouts) {
      if (!x || !isDate(x.date) || !name(x.exercise) || !num(x.sets) || !num(x.reps)) continue;
      out.workouts.push({
        id: String(x.id || uid()), date: x.date, exercise: name(x.exercise),
        weight: num(x.weight) && x.weight > 0 ? x.weight : null, sets: x.sets, reps: x.reps,
      });
    }
  }
  if (Array.isArray(d.cardio)) {
    for (const x of d.cardio) {
      if (!x || !isDate(x.date) || !name(x.type) || !num(x.minutes)) continue;
      out.cardio.push({
        id: String(x.id || uid()), date: x.date, type: name(x.type),
        minutes: x.minutes, level: num(x.level) ? x.level : null,
      });
    }
  }
  if (d.water && typeof d.water === 'object' && !Array.isArray(d.water)) {
    for (const [k, v] of Object.entries(d.water)) if (isDate(k) && num(v) && v > 0) out.water[k] = Math.round(v);
  }
  if (Array.isArray(d.foods)) {
    for (const x of d.foods) {
      if (!x || !isDate(x.date) || !name(x.name) || !num(x.kcal) || x.kcal < 0) continue;
      out.foods.push({
        id: String(x.id || uid()), date: x.date, name: name(x.name), kcal: x.kcal,
        protein: num(x.protein) ? x.protein : null,
        recipeId: typeof x.recipeId === 'string' ? x.recipeId : null,
        portions: num(x.portions) ? x.portions : null,
      });
    }
  }
  if (Array.isArray(d.recipes)) {
    for (const x of d.recipes) {
      if (!x || !name(x.name) || !num(x.kcal) || !num(x.portions) || x.portions <= 0) continue;
      const items = (Array.isArray(x.items) ? x.items : []).filter((i) => i && typeof i === 'object').map((i) => ({
        ing: typeof i.ing === 'string' ? i.ing.slice(0, 40) : '', name: name(i.name),
        qty: num(i.qty) ? i.qty : null, unit: typeof i.unit === 'string' ? i.unit.slice(0, 8) : 'g',
        kcal: num(i.kcal) ? i.kcal : 0, protein: num(i.protein) ? i.protein : 0,
      }));
      out.recipes.push({
        id: String(x.id || uid()), name: name(x.name), portions: x.portions,
        kcal: x.kcal, protein: num(x.protein) ? x.protein : 0, items,
      });
    }
  }
  return out;
}

function load() {
  try { return sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { return sanitize(null); }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
    return true;
  } catch {
    return false;
  }
}

let db = load();
let lastToday = today();
/* Her yayında artırılır; Yedek sekmesinin altında görünür. */
const APP_VERSION = '6';

const state = { tab: 'gunluk', date: today(), range: '30', exercise: null, backupMsg: null, pendingImport: null };
let sheetCtx = null;

const weightDates = () => Object.keys(db.weights).sort();

function prevWeight(date) {
  const ds = weightDates().filter((d) => d < date);
  const d = ds[ds.length - 1];
  return d ? { date: d, kg: db.weights[d] } : null;
}

/* En son kullanılanlar önce, ardından hazır öneriler. */
function knownNames(list, key, defaults) {
  const seen = new Map();
  for (let i = list.length - 1; i >= 0; i--) {
    const k = norm(list[i][key]);
    if (!seen.has(k)) seen.set(k, list[i][key]);
  }
  for (const n of defaults) if (!seen.has(norm(n))) seen.set(norm(n), n);
  return [...seen.values()];
}

function lastEntry(list, key, name, excludeId) {
  const k = norm(name);
  let best = null;
  for (const x of list) {
    if (x.id === excludeId || norm(x[key]) !== k) continue;
    if (!best || x.date >= best.date) best = x;
  }
  return best;
}

/* Bir hareketin kayıt satırlarını tek tek setlere açar. */
function expandSets(rows) {
  const out = [];
  for (const x of rows) for (let i = 0; i < x.sets; i++) out.push({ weight: x.weight, reps: x.reps });
  return out;
}

const uniform = (sets) => sets.every((x) => x.weight === sets[0].weight && x.reps === sets[0].reps);

/* Setler aynıysa "3 set · 60 kg × 10", farklıysa tek tek "20×6 · 20×6 · 17,5×8". */
function setsText(sets) {
  const one = (x) => (x.weight ? `${fmtNum(x.weight)}×${fmtNum(x.reps)}` : `${fmtNum(x.reps)} tekrar`);
  if (!uniform(sets)) return sets.map(one).join(' · ');
  const f = sets[0];
  return `${sets.length} set · ${f.weight ? `${fmtNum(f.weight)} kg × ${fmtNum(f.reps)}` : `${fmtNum(f.reps)} tekrar`}`;
}

/* En ağır set ve toplam hacim (kilo × tekrar toplamı). */
function setsSummary(sets) {
  const loaded = sets.filter((x) => x.weight);
  if (!loaded.length) return `Toplam ${fmtNum(sets.reduce((a, x) => a + x.reps, 0))} tekrar`;
  const volume = `Hacim ${fmtNum(loaded.reduce((a, x) => a + x.weight * x.reps, 0))} kg`;
  if (uniform(sets)) return volume;
  const top = loaded.reduce((b, x) => (x.weight > b.weight || (x.weight === b.weight && x.reps > b.reps) ? x : b));
  return `En ağır ${fmtNum(top.weight)} kg × ${fmtNum(top.reps)} · ${volume}`;
}

const sameExercise = (x, name) => norm(x.exercise) === norm(name);

/* Verilen günden önceki en son antrenmanda bu hareketin setleri. */
function previousSession(name, before) {
  let date = null;
  for (const x of db.workouts) {
    if (sameExercise(x, name) && x.date < before && (!date || x.date > date)) date = x.date;
  }
  return date ? { date, sets: expandSets(db.workouts.filter((x) => x.date === date && sameExercise(x, name))) } : null;
}

const initials = (name) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase('tr-TR')).join('');

/* Seçili güne kadarki son tartıların küçük çizgisi (süs amaçlı; değerler İlerleme'de). */
function sparkline(date) {
  const ds = weightDates().filter((d) => d <= date).slice(-12);
  if (ds.length < 2) return '';
  const W = 116;
  const H = 48;
  const p = 5;
  const vs = ds.map((d) => db.weights[d]);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const t0 = parseISO(ds[0]).getTime();
  const t1 = parseISO(ds[ds.length - 1]).getTime();
  const pts = ds.map((d, i) => [
    p + ((parseISO(d).getTime() - t0) / (t1 - t0)) * (W - 2 * p),
    hi === lo ? H / 2 : p + (1 - (vs[i] - lo) / (hi - lo)) * (H - 2 * p),
  ]);
  const last = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
    <polyline points="${pts.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ')}"/>
    <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.5"/></svg>`;
}

const cardioText = (x) => `${fmtNum(x.minutes)} dk${x.level != null ? ` · Zorluk ${fmtNum(x.level)}` : ''}`;

/* ---------- Çizim ---------- */

function render() {
  const t = today();
  if (state.date > t) state.date = t;
  document.querySelectorAll('#tabbar button').forEach((b) => {
    if (b.dataset.tab === state.tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (state.tab === 'gunluk') renderDay();
  else if (state.tab === 'beslenme') renderNutrition();
  else if (state.tab === 'ilerleme') renderProgress();
  else renderBackup();
}

/* Günlük ve Beslenme sekmelerinin ortak başlığı: tarih, gün gezinme ve 7 günlük şerit. */
function renderDateHeader() {
  const d = state.date;
  const t = today();
  const dt = parseISO(d);
  const title = d === t ? 'Bugün' : d === addDays(t, -1) ? 'Dün' : dt.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
  const sub = dt.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  /* Gün şeridi: seçili günün çevresindeki 7 gün (bugünden ileri gitmez), kayıt olan günlerde nokta. */
  const stripEnd = addDays(d, 3) < t ? addDays(d, 3) : t;
  const stripStart = addDays(stripEnd, -6);
  const marked = new Set([
    ...Object.keys(db.weights), ...db.workouts.map((x) => x.date), ...db.cardio.map((x) => x.date), ...db.foods.map((x) => x.date),
  ]);
  let week = '';
  for (let i = 0; i < 7; i++) {
    const day = addDays(stripStart, i);
    const label = parseISO(day).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })
      + (marked.has(day) ? ', kayıt var' : '');
    week += `<button type="button" class="day${day === d ? ' sel' : ''}${day === t ? ' now' : ''}" data-action="pick-day" data-date="${day}"
      aria-label="${esc(label)}"${day === d ? ' aria-current="date"' : ''}>
      <span class="wd">${WEEKDAYS[(parseISO(day).getDay() + 6) % 7]}</span><span class="dn">${parseISO(day).getDate()}</span><span class="dot${marked.has(day) ? ' on' : ''}"></span></button>`;
  }

  $('#header').innerHTML = `
    <div class="top">
      <div class="datepick">
        <div class="d1">${esc(title)}<svg class="caret" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5 5-5"/></svg></div>
        <div class="d2">${esc(sub)}</div>
        <input type="date" id="datepick" aria-label="Tarih seç" value="${d}" max="${t}">
      </div>
      <div class="nav">
        ${d !== t ? '<button type="button" class="pill" data-action="today">Bugün</button>' : ''}
        <button type="button" class="iconbtn" data-action="prev-day" aria-label="Önceki gün">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
        </button>
        <button type="button" class="iconbtn" data-action="next-day" aria-label="Sonraki gün" ${d >= t ? 'disabled' : ''}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
        </button>
      </div>
    </div>
    <div class="week">${week}</div>`;
}

function renderDay() {
  renderDateHeader();
  const d = state.date;

  /* Kilo */
  const w = db.weights[d];
  const prev = prevWeight(d);
  let kilo;
  if (w == null) {
    kilo = `
      <form class="inline" data-form="weight-inline" novalidate>
        <label class="sr" for="w-inline">Kilo (kg)</label>
        <div class="unit">
          <input id="w-inline" name="kg" type="text" inputmode="decimal" autocomplete="off" placeholder="Kilon">
          <span>kg</span>
        </div>
        <button class="btn primary" type="submit">Kaydet</button>
      </form>
      <p class="err" id="w-inline-err" role="alert" hidden></p>
      ${prev ? `<p class="hero-note">Son tartı: ${fmtNum(prev.kg)} kg · ${fmtDate(prev.date)}</p>` : ''}`;
  } else {
    let delta = '';
    if (prev) {
      const diff = Math.round((w - prev.kg) * 100) / 100;
      delta = diff === 0
        ? `<p class="hero-note">${fmtDate(prev.date)} tartısıyla aynı</p>`
        : `<p class="hero-note"><span class="delta">${diff > 0 ? '↑' : '↓'} ${fmtNum(Math.abs(diff))} kg</span> ${fmtDate(prev.date)} tartısına göre</p>`;
    }
    kilo = `
      <div class="hero-main">
        <div>
          <div class="hero-num">${fmtNum(w)}<small>kg</small></div>
          ${delta}
        </div>
        ${sparkline(d)}
      </div>`;
  }

  /* Antrenman */
  const groups = new Map();
  for (const x of db.workouts) {
    if (x.date !== d) continue;
    const k = norm(x.exercise);
    if (!groups.has(k)) groups.set(k, { name: x.exercise, rows: [] });
    groups.get(k).rows.push(x);
  }
  let workout = '';
  let setCount = 0;
  for (const g of groups.values()) {
    const sets = expandSets(g.rows);
    setCount += sets.length;
    workout += `<li><button type="button" class="ex" data-action="edit-workout" data-name="${esc(g.name)}">
      <span class="badge" aria-hidden="true">${esc(initials(g.name))}</span>
      <span class="ex-body">
        <span class="ex-name">${esc(g.name)}</span>
        <span class="sets">${setsText(sets)}</span>
        <span class="r">${setsSummary(sets)}</span>
      </span>${CHEV}</button></li>`;
  }

  /* Kardiyo */
  const cardioRows = db.cardio.filter((x) => x.date === d);
  const cardio = cardioRows.map((x) => `
    <li><button type="button" class="ex" data-action="edit-cardio" data-id="${esc(x.id)}">
      <span class="badge" aria-hidden="true">${ICON_PULSE}</span>
      <span class="ex-body"><span class="ex-name">${esc(x.type)}</span><span class="r">${cardioText(x)}</span></span>${CHEV}</button></li>`).join('');
  const cardioMin = cardioRows.reduce((a, x) => a + x.minutes, 0);

  $('#view').innerHTML = `
    <section class="hero" aria-labelledby="h-kilo">
      <div class="hero-top">
        <h2 id="h-kilo">Kilo</h2>
        ${w != null ? '<button type="button" class="pill" data-action="edit-weight">Düzenle</button>' : ''}
      </div>
      ${kilo}
    </section>
    <section class="card" aria-labelledby="h-ant">
      <div class="card-h"><h2 id="h-ant">Antrenman</h2>${groups.size ? `<span class="meta">${groups.size} hareket · ${fmtNum(setCount)} set</span>` : ''}</div>
      ${workout ? `<ul class="ex-list">${workout}</ul>` : '<p class="empty">Bu güne hareket eklenmedi.</p>'}
      <button type="button" class="addbtn" data-action="add-workout">+ Hareket ekle</button>
    </section>
    <section class="card" aria-labelledby="h-kar">
      <div class="card-h"><h2 id="h-kar">Kardiyo</h2>${cardioRows.length ? `<span class="meta">${fmtNum(cardioMin)} dk</span>` : ''}</div>
      ${cardio ? `<ul class="ex-list">${cardio}</ul>` : '<p class="empty">Bu güne kardiyo eklenmedi.</p>'}
      <button type="button" class="addbtn" data-action="add-cardio">+ Kardiyo ekle</button>
    </section>`;
}

/* ---------- İlerleme ---------- */

function chartPoints() {
  let ds = weightDates();
  if (state.range !== 'all') {
    const from = addDays(today(), -(Number(state.range) - 1));
    ds = ds.filter((d) => d >= from);
  }
  return ds.map((d) => ({ date: d, t: parseISO(d).getTime(), kg: db.weights[d] }));
}

function renderProgress() {
  $('#header').innerHTML = '<h1>İlerleme</h1>';
  const t = today();
  const from7 = addDays(t, -6);
  const in7 = (x) => x.date >= from7 && x.date <= t;
  const workoutDays = new Set(db.workouts.filter(in7).map((x) => x.date)).size;
  const cardioMin = db.cardio.filter(in7).reduce((a, x) => a + x.minutes, 0);
  const allDates = weightDates();
  const lastDate = allDates[allDates.length - 1];

  /* Kilo */
  const pts = chartPoints();
  const ranges = [['30', '30 gün'], ['90', '90 gün'], ['365', '1 yıl'], ['all', 'Tümü']];
  let head = '';
  if (pts.length) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    const diff = Math.round((last.kg - first.kg) * 100) / 100;
    const change = pts.length < 2 ? fmtDate(last.date)
      : `${diff === 0 ? 'Değişim yok' : `${diff > 0 ? '+' : '−'}${fmtNum(Math.abs(diff))} kg`} · ${fmtDate(first.date)} – ${fmtDate(last.date)}`;
    head = `<div><span class="big">${fmtNum(last.kg)}<small> kg</small></span><p class="note" style="margin-top:2px">${change}</p></div>`;
  }
  const weightRows = pts.slice().reverse().map((p) => `
    <li><button type="button" class="row" data-action="goto-day" data-date="${p.date}">
      <span class="main">${fmtDate(p.date)}</span><span class="sub">${fmtNum(p.kg)} kg</span>${CHEV}</button></li>`).join('');

  /* Hareket geçmişi */
  const names = knownNames(db.workouts, 'exercise', []).sort((a, b) => a.localeCompare(b, 'tr'));
  if (!names.some((n) => norm(n) === norm(state.exercise || ''))) {
    const latest = db.workouts.reduce((best, x) => (!best || x.date >= best.date ? x : best), null);
    state.exercise = latest ? latest.exercise : null;
  }
  let exercise = '<p class="empty">Hareket ekledikçe geçmişi burada görünür.</p>';
  if (state.exercise) {
    const byDate = new Map();
    for (const x of db.workouts) {
      if (!sameExercise(x, state.exercise)) continue;
      if (!byDate.has(x.date)) byDate.set(x.date, []);
      byDate.get(x.date).push(x);
    }
    const sessions = [...byDate.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([date, rows]) => ({ date, sets: expandSets(rows) }));
    const max = Math.max(0, ...sessions.flatMap((x) => x.sets.map((y) => y.weight || 0)));
    exercise = `
      <label class="sr" for="ex-sel">Hareket</label>
      <select id="ex-sel">${names.map((n) => `<option${norm(n) === norm(state.exercise) ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <p class="note">${max ? `En yüksek: ${fmtNum(max)} kg · ` : ''}${sessions.length} antrenman</p>
      <ul class="list" style="margin-top:6px">${sessions.slice(0, 30).map((x) => `
        <li><button type="button" class="row" data-action="goto-day" data-date="${x.date}">
          <span class="main"><span class="sets">${setsText(x.sets)}</span><span class="r">${setsSummary(x.sets)}</span></span>
          <span class="sub">${fmtDate(x.date)}</span>${CHEV}</button></li>`).join('')}</ul>`;
  }

  /* Kardiyo geçmişi */
  const cardioRows = db.cardio.map((x, i) => ({ x, i }))
    .sort((a, b) => (a.x.date < b.x.date ? 1 : a.x.date > b.x.date ? -1 : a.i - b.i)).slice(0, 15);
  const cardio = cardioRows.length
    ? `<ul class="list">${cardioRows.map(({ x }) => `
        <li><button type="button" class="row" data-action="goto-day" data-date="${x.date}">
          <span class="main"><b>${esc(x.type)}</b> · ${cardioText(x)}</span><span class="sub">${fmtDate(x.date)}</span>${CHEV}</button></li>`).join('')}</ul>`
    : '<p class="empty">Kardiyo ekledikçe burada listelenir.</p>';

  $('#view').innerHTML = `
    <div class="tiles">
      <div class="tile"><div class="k">Son tartı</div><div class="v">${lastDate ? `${fmtNum(db.weights[lastDate])} <small>kg</small>` : '—'}</div></div>
      <div class="tile"><div class="k">Antrenman · son 7 gün</div><div class="v">${workoutDays} <small>gün</small></div></div>
      <div class="tile"><div class="k">Kardiyo · son 7 gün</div><div class="v">${fmtNum(cardioMin)} <small>dk</small></div></div>
    </div>
    <section class="card" aria-labelledby="h-pk">
      <div class="card-h"><h2 id="h-pk">Kilo değişimi</h2></div>
      <div class="seg" role="group" aria-label="Zaman aralığı">
        ${ranges.map(([v, l]) => `<button type="button" data-action="range" data-range="${v}" aria-pressed="${state.range === v}">${l}</button>`).join('')}
      </div>
      ${head}
      <div class="chart" id="chart"></div>
      ${pts.length ? `<details><summary>Tartı listesi (${pts.length})</summary><ul class="list">${weightRows}</ul></details>` : ''}
    </section>
    <section class="card" aria-labelledby="h-ph">
      <div class="card-h"><h2 id="h-ph">Hareket geçmişi</h2></div>
      ${exercise}
    </section>
    <section class="card" aria-labelledby="h-pc">
      <div class="card-h"><h2 id="h-pc">Son kardiyolar</h2></div>
      ${cardio}
    </section>`;
  drawChart();
}

function niceStep(raw) {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return Math.max(0.1, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p);
}

function drawChart() {
  const el = $('#chart');
  if (!el) return;
  const pts = chartPoints();
  if (pts.length < 2) {
    el.innerHTML = `<p class="empty">${pts.length
      ? 'Grafik için bu aralıkta en az iki tartı gerekiyor.'
      : 'Bu aralıkta tartı yok. Günlük ekranından kilonu girebilirsin.'}</p>`;
    return;
  }

  const W = Math.max(260, el.clientWidth);
  const H = 190;
  const m = { l: 42, r: 12, t: 10, b: 26 };
  const iw = W - m.l - m.r;
  const ih = H - m.t - m.b;

  let lo = Math.min(...pts.map((p) => p.kg));
  let hi = Math.max(...pts.map((p) => p.kg));
  if (lo === hi) { lo -= 1; hi += 1; }
  const step = niceStep((hi - lo) / 3);
  const y0 = Math.floor(lo / step + 1e-9) * step;
  const y1 = Math.ceil(hi / step - 1e-9) * step;
  const n = Math.round((y1 - y0) / step);
  const t0 = pts[0].t;
  const t1 = pts[pts.length - 1].t;
  const X = (t) => m.l + ((t - t0) / (t1 - t0)) * iw;
  const Y = (v) => m.t + (1 - (v - y0) / (y1 - y0)) * ih;
  const dec = step < 1 ? 1 : 0;

  let grid = '';
  for (let i = 0; i <= n; i++) {
    const v = Math.round((y0 + i * step) * 100) / 100;
    const y = Y(v).toFixed(1);
    grid += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}"/>
      <text class="axis" x="${m.l - 8}" y="${y}" dy="0.32em" text-anchor="end">${fmtNum(v, dec)}</text>`;
  }
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)} ${Y(p.kg).toFixed(1)}`).join(' ');
  const dots = pts.length <= 40
    ? pts.map((p) => `<circle class="dot" cx="${X(p.t).toFixed(1)}" cy="${Y(p.kg).toFixed(1)}" r="4"/>`).join('')
    : '';
  const first = pts[0];
  const last = pts[pts.length - 1];

  el.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" height="${H}" role="img"
      aria-label="Kilo grafiği: ${fmtDate(first.date)} ${fmtNum(first.kg)} kg, ${fmtDate(last.date)} ${fmtNum(last.kg)} kg. Tüm değerler aşağıdaki tartı listesinde.">
      ${grid}
      <text class="axis" x="${m.l}" y="${H - 6}">${fmtDate(first.date)}</text>
      <text class="axis" x="${W - m.r}" y="${H - 6}" text-anchor="end">${fmtDate(last.date)}</text>
      <line class="cross" y1="${m.t}" y2="${m.t + ih}" visibility="hidden"/>
      <path class="line" d="${path}"/>
      ${dots}
      <circle class="dot focus" r="5.5" visibility="hidden"/>
      <rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>
    </svg>
    <div class="tip" hidden></div>`;

  const svg = $('svg', el);
  const cross = $('.cross', el);
  const focus = $('.focus', el);
  const tip = $('.tip', el);

  const show = (e) => {
    const rect = svg.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (W / rect.width);
    let best = pts[0];
    for (const p of pts) if (Math.abs(X(p.t) - x) < Math.abs(X(best.t) - x)) best = p;
    const px = X(best.t);
    const py = Y(best.kg);
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
    focus.setAttribute('cx', px); focus.setAttribute('cy', py); focus.setAttribute('visibility', 'visible');
    tip.textContent = `${fmtDate(best.date)} · ${fmtNum(best.kg)} kg`;
    tip.hidden = false;
    const scale = rect.width / W;
    const left = Math.min(Math.max(px * scale - tip.offsetWidth / 2, 0), rect.width - tip.offsetWidth);
    const above = py * scale - tip.offsetHeight - 12;
    tip.style.transform = `translate(${left.toFixed(1)}px, ${(above < 0 ? py * scale + 12 : above).toFixed(1)}px)`;
  };
  const hide = () => {
    cross.setAttribute('visibility', 'hidden');
    focus.setAttribute('visibility', 'hidden');
    tip.hidden = true;
  };
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
}

/* ---------- Yedek ---------- */

function renderBackup() {
  $('#header').innerHTML = '<h1>Yedek</h1>';
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const counts = (d) => `${Object.keys(d.weights).length} tartı, ${d.workouts.length} hareket kaydı, ${d.cardio.length} kardiyo kaydı, `
    + `${d.foods.length} yemek kaydı, ${d.recipes.length} tarif, ${Object.keys(d.water).length} günlük su kaydı`;
  const imp = state.pendingImport;

  $('#view').innerHTML = `
    <section class="card" aria-labelledby="h-y1">
      <div class="card-h"><h2 id="h-y1">Verilerin</h2></div>
      <p>${counts(db)}</p>
      <p class="note">Kayıtların yalnızca bu telefonda durur; hiçbir sunucuya gönderilmez. Telefon değiştirmeden ya da uygulamayı silmeden önce yedek al.</p>
      <div class="stack" style="margin-top:14px">
        <button type="button" class="btn primary block" data-action="export">Yedeği dışa aktar</button>
        <label class="btn block filebtn">Yedekten geri yükle
          <input type="file" id="import-file" accept=".json,application/json">
        </label>
      </div>
      ${imp ? `
        <p class="ok" role="status">Yedekte ${counts(imp)} var. Şu anki kayıtların yerine yüklensin mi?</p>
        <div class="cols c2" style="margin-top:10px">
          <button type="button" class="btn" data-action="import-cancel">Vazgeç</button>
          <button type="button" class="btn primary" data-action="import-apply">Yükle</button>
        </div>` : ''}
      ${state.backupMsg ? `<p class="${state.backupMsg.error ? 'err' : 'ok'}" role="status">${esc(state.backupMsg.text)}</p>` : ''}
    </section>
    ${standalone ? '' : `
    <section class="card" aria-labelledby="h-y2">
      <div class="card-h"><h2 id="h-y2">Ana ekrana ekle</h2></div>
      <p>Safari'de Paylaş düğmesine, ardından “Ana Ekrana Ekle”ye dokun. Uygulama kendi simgesiyle tam ekran açılır.</p>
    </section>`}
    <section class="card" aria-labelledby="h-y3">
      <div class="card-h"><h2 id="h-y3">Sıfırla</h2></div>
      <p class="note" style="margin-top:0">Tüm kayıtların ve yemek tariflerin kalıcı olarak silinir.</p>
      <button type="button" class="btn danger block" data-action="wipe" style="margin-top:10px">Tüm verileri sil</button>
    </section>
    <p class="note version">Sürüm ${APP_VERSION}</p>`;
}

async function exportData() {
  const json = JSON.stringify({ app: 'fitness-takip', version: 1, exportedAt: new Date().toISOString(), data: db }, null, 2);
  const name = `fitness-yedek-${today()}.json`;
  const file = new File([json], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function readImport(file) {
  state.backupMsg = null;
  state.pendingImport = null;
  try {
    const raw = JSON.parse(await file.text());
    const data = sanitize(raw && raw.data ? raw.data : raw);
    const empty = !Object.keys(data.weights).length && !data.workouts.length && !data.cardio.length
      && !data.foods.length && !data.recipes.length && !Object.keys(data.water).length;
    if (empty) {
      state.backupMsg = { error: true, text: 'Bu dosyada yüklenebilecek kayıt bulunamadı.' };
    } else {
      state.pendingImport = data;
    }
  } catch {
    state.backupMsg = { error: true, text: 'Dosya okunamadı. Bu uygulamadan alınmış bir .json yedeği seç.' };
  }
  render();
}

/* ---------- Kayıt formu (tam ekran) ---------- */

function openSheet(kind, id, preset) {
  const editing = id != null;
  sheetCtx = { kind, id: editing ? id : null, existing: false, dirty: false };
  let title;
  let body;

  if (kind === 'weight') {
    title = 'Kilo';
    body = `
      <div class="card">
        <label class="lbl" for="f-kg">Kilo</label>
        <div class="unit"><input id="f-kg" name="kg" type="text" inputmode="decimal" autocomplete="off" value="${inputNum(db.weights[state.date])}"><span>kg</span></div>
      </div>`;
  } else if (kind === 'workout') {
    title = 'Hareket ekle';
    const current = preset || '';
    const options = !current || EXERCISES.some((n) => norm(n) === norm(current)) ? EXERCISES : [...EXERCISES, current];
    body = `
      <div class="card">
        <div class="lbl" id="pick-lbl">Hareket</div>
        <input type="hidden" id="f-name" name="name" value="">
        <div class="picked" id="picked" hidden>
          <span class="badge" id="picked-badge" aria-hidden="true"></span>
          <span class="picked-name" id="picked-name"></span>
          <button type="button" class="linkbtn" id="repick" data-action="repick">Değiştir</button>
        </div>
        <div class="picker" id="picker" role="group" aria-labelledby="pick-lbl">
          ${options.map((n) => `<button type="button" class="pick" data-action="pick" data-name="${esc(n)}">${esc(n)}</button>`).join('')}
        </div>
        <p class="note" id="hint" hidden></p>
      </div>
      <div class="card" id="fields" hidden>
        <div class="set-edit set-head" aria-hidden="true"><span></span><span>Kilo (kg)</span><span></span><span>Tekrar</span><span></span></div>
        <div id="sets"></div>
        <button type="button" class="btn block" data-action="add-set">+ Set ekle</button>
        <p class="note">Her seti ayrı satıra yaz. Ağırlıksız yaptıysan kiloyu boş bırak.</p>
      </div>`;
  } else {
    const x = editing ? db.cardio.find((c) => c.id === id) : null;
    title = editing ? 'Kardiyoyu düzenle' : 'Kardiyo ekle';
    body = `
      <div class="card">
        <label class="lbl" for="f-name">Tür</label>
        <input id="f-name" name="name" type="text" autocomplete="off" autocapitalize="sentences" autocorrect="off" maxlength="60" placeholder="Örn. Bisiklet" value="${x ? esc(x.type) : ''}">
        <div class="chips" id="chips"></div>
        <p class="note" id="hint" hidden></p>
      </div>
      <div class="card">
        <div class="cols c2">
          <div><label class="lbl" for="f-min">Süre (dk)</label><input id="f-min" name="minutes" type="text" inputmode="decimal" autocomplete="off" placeholder="30" value="${x ? inputNum(x.minutes) : ''}"></div>
          <div><label class="lbl" for="f-lvl">Zorluk</label><input id="f-lvl" name="level" type="text" inputmode="decimal" autocomplete="off" placeholder="İsteğe bağlı" value="${x && x.level != null ? inputNum(x.level) : ''}"></div>
        </div>
      </div>`;
  }

  const sheet = $('#sheet');
  sheet.innerHTML = `
    <form data-form="sheet" novalidate>
      <div class="sheet-h">
        <button type="button" class="linkbtn" data-action="sheet-cancel">Vazgeç</button>
        <h2 id="sheet-title">${title}</h2>
        <button type="submit" class="linkbtn strong">Kaydet</button>
      </div>
      <div class="sheet-b">
        ${body}
        <p class="err" id="sheet-err" role="alert" hidden></p>
        ${editing || kind === 'weight' ? '<button type="button" class="btn danger block" data-action="sheet-delete">Bu kaydı sil</button>' : ''}
        ${kind === 'workout' ? '<button type="button" class="btn danger block" id="sheet-del" data-action="sheet-delete" hidden>Bu hareketi sil</button>' : ''}
      </div>
    </form>`;
  sheet.hidden = false;
  sheet.scrollTop = 0;
  document.body.style.overflow = 'hidden';
  setBackgroundInert(true);
  if (kind === 'workout') {
    if (preset) pickExercise(preset, false);
    return;
  }
  if (kind === 'cardio') { updateChips(); updateHint(); }
  if (!editing || kind === 'weight') $('input', sheet).focus();
}

/* Hareket seçilince liste kapanır ve set satırları açılır. O gün bu hareket zaten girilmişse setleri yüklenir. */
function pickExercise(name, focus = true) {
  const typed = sheetCtx.dirty ? readSets().filter((x) => x.w || x.r) : [];
  const current = db.workouts.filter((x) => x.date === state.date && sameExercise(x, name));
  const prev = previousSession(name, state.date);
  const toRow = (x) => ({ w: x.weight ? inputNum(x.weight) : '', r: String(x.reps) });
  let sets;
  if (current.length) sets = [...expandSets(current).map(toRow), ...typed];
  else if (typed.length) sets = typed;
  else sets = [prev ? toRow(prev.sets[0]) : { w: '', r: '' }];

  sheetCtx.existing = current.length > 0;
  $('#f-name').value = name;
  $('#picked-name').textContent = name;
  $('#picked-badge').textContent = initials(name);
  $('#picked').hidden = false;
  $('#picker').hidden = true;
  $('#fields').hidden = false;
  $('#sheet-err').hidden = true;
  $('#sheet-title').textContent = sheetCtx.existing ? 'Hareketi düzenle' : 'Hareket ekle';
  $('#sheet-del').hidden = !sheetCtx.existing;
  $('#repick').hidden = sheetCtx.existing;
  const hint = $('#hint');
  hint.hidden = !prev;
  if (prev) hint.textContent = `Önceki antrenman (${fmtDate(prev.date)}): ${setsText(prev.sets)}`;
  renderSets(sets);
  if (focus) {
    const input = $('#sets input');
    input.focus();
    input.select();
  }
}

function repick() {
  $('#picked').hidden = true;
  $('#picker').hidden = false;
}

function renderSets(sets) {
  $('#sets').innerHTML = sets.map((x, i) => `
    <div class="set-edit">
      <span class="set-n" aria-hidden="true">${i + 1}</span>
      <input type="text" inputmode="decimal" autocomplete="off" data-f="w" aria-label="${i + 1}. set kilo" placeholder="kg" value="${esc(x.w)}">
      <span class="x" aria-hidden="true">×</span>
      <input type="text" inputmode="numeric" autocomplete="off" data-f="r" aria-label="${i + 1}. set tekrar" placeholder="tekrar" value="${esc(x.r)}">
      <button type="button" class="mini" data-action="remove-set" data-i="${i}" aria-label="${i + 1}. seti sil"${sets.length < 2 ? ' disabled' : ''}>−</button>
    </div>`).join('');
}

function readSets() {
  return [...document.querySelectorAll('#sets .set-edit')].map((row) => ({
    w: $('[data-f="w"]', row).value.trim(),
    r: $('[data-f="r"]', row).value.trim(),
  }));
}

/* Yeni set, bir önceki setin değerleriyle dolu gelir. */
function addSet() {
  const sets = readSets();
  sets.push({ ...(sets[sets.length - 1] || { w: '', r: '' }) });
  sheetCtx.dirty = true;
  renderSets(sets);
  const input = $('#sets .set-edit:last-child input');
  input.focus();
  input.select();
}

function removeSet(i) {
  const sets = readSets();
  sets.splice(i, 1);
  sheetCtx.dirty = true;
  renderSets(sets);
}

function closeSheet() {
  const sheet = $('#sheet');
  sheet.hidden = true;
  sheet.innerHTML = '';
  sheetCtx = null;
  document.body.style.overflow = '';
  setBackgroundInert(false);
}

/* Form açıkken arkadaki ekran dokunmaya ve ekran okuyucuya kapalı olur. */
function setBackgroundInert(on) {
  for (const sel of ['#header', '#view', '#tabbar']) $(sel).inert = on;
}

function updateChips() {
  const q = norm($('#f-name').value);
  const names = knownNames(db.cardio, 'type', DEFAULT_CARDIO).filter((n) => norm(n).includes(q) && norm(n) !== q).slice(0, 8);
  $('#chips').innerHTML = names
    .map((n) => `<button type="button" class="chip" data-action="fill" data-name="${esc(n)}">${esc(n)}</button>`).join('');
}

function updateHint() {
  const last = lastEntry(db.cardio, 'type', $('#f-name').value, sheetCtx.id);
  const hint = $('#hint');
  hint.hidden = !last;
  if (last) hint.textContent = `Son sefer: ${cardioText(last)} (${fmtDate(last.date)})`;
}

/* Kardiyo türü önerisine dokununca adı doldurur, boşsa son değerleri getirir. */
function fillName(name) {
  $('#f-name').value = name;
  const rest = [$('#f-min'), $('#f-lvl')];
  if (!sheetCtx.id && rest.every((i) => !i.value)) {
    const last = lastEntry(db.cardio, 'type', name, null);
    if (last) {
      $('#f-min').value = inputNum(last.minutes);
      $('#f-lvl').value = last.level != null ? inputNum(last.level) : '';
    }
  }
  updateChips();
  updateHint();
  (rest.find((i) => !i.value) || rest[0]).focus();
}

function fail(el, msg, field) {
  el.textContent = msg;
  el.hidden = false;
  if (field) field.focus();
  return false;
}

function checkWeight(raw) {
  const kg = parseNum(raw);
  return Number.isFinite(kg) && kg >= 20 && kg <= 400 ? kg : null;
}

function commit() {
  if (save()) return true;
  db = load();
  return false;
}

function submitSheet(form) {
  const err = $('#sheet-err');
  err.hidden = true;
  const f = form.elements;
  const { kind, id } = sheetCtx;

  if (kind === 'weight') {
    const kg = checkWeight(f.kg.value);
    if (kg == null) return fail(err, 'Kilonu 20 ile 400 kg arasında bir sayı olarak gir. Örn. 82,5', f.kg);
    db.weights[state.date] = kg;
  } else if (kind === 'workout') {
    const name = f.name.value.trim();
    if (!name) return fail(err, 'Önce listeden bir hareket seç.');
    const parsed = [];
    const rowEls = [...document.querySelectorAll('#sets .set-edit')];
    for (let i = 0; i < rowEls.length; i++) {
      const wEl = $('[data-f="w"]', rowEls[i]);
      const rEl = $('[data-f="r"]', rowEls[i]);
      const w = wEl.value.trim();
      const r = rEl.value.trim();
      if (!w && !r) continue;
      const weight = w === '' ? null : parseNum(w);
      const reps = parseNum(r);
      if (weight !== null && !(weight >= 0 && weight <= 1000)) return fail(err, `${i + 1}. sette kilo 0 ile 1000 arasında bir sayı olmalı. Örn. 17,5`, wEl);
      if (!(Number.isInteger(reps) && reps >= 1 && reps <= 999)) return fail(err, `${i + 1}. sette tekrar sayısını 1 ile 999 arasında tam sayı olarak gir.`, rEl);
      parsed.push({ weight: weight || null, reps });
    }
    if (!parsed.length) return fail(err, 'En az bir set gir: kilo ve tekrar.', $('#sets input'));
    const known = lastEntry(db.workouts, 'exercise', name, null);
    const exercise = known ? known.exercise : name;
    /* Art arda aynı olan setler tek satırda saklanır (ör. 2 set 20 kg × 6). */
    const rows = [];
    for (const x of parsed) {
      const last = rows[rows.length - 1];
      if (last && last.weight === x.weight && last.reps === x.reps) last.sets += 1;
      else rows.push({ id: uid(), date: state.date, exercise, weight: x.weight, sets: 1, reps: x.reps });
    }
    /* O günün bu harekete ait eski satırları yenileriyle, aynı sırada değiştirilir. */
    const mine = (x) => x.date === state.date && sameExercise(x, name);
    const at = db.workouts.findIndex(mine);
    const rest = db.workouts.filter((x) => !mine(x));
    rest.splice(at === -1 ? rest.length : at, 0, ...rows);
    db.workouts = rest;
    state.exercise = exercise;
  } else {
    const name = f.name.value.trim();
    const minutes = parseNum(f.minutes.value);
    const level = f.level.value.trim() === '' ? null : parseNum(f.level.value);
    if (!name) return fail(err, 'Kardiyo türünü yaz ya da önerilerden birini seç.', f.name);
    if (!(minutes > 0 && minutes <= 1440)) return fail(err, 'Süreyi dakika olarak gir. Örn. 30', f.minutes);
    if (level !== null && !(level >= 0 && level <= 100)) return fail(err, 'Zorluk 0 ile 100 arasında bir sayı olmalı ya da boş bırakılmalı.', f.level);
    const known = lastEntry(db.cardio, 'type', name, id);
    const rec = { type: known ? known.type : name, minutes, level };
    const old = id ? db.cardio.find((x) => x.id === id) : null;
    if (old) Object.assign(old, rec);
    else db.cardio.push({ id: uid(), date: state.date, ...rec });
  }

  if (!commit()) return fail(err, 'Kaydedilemedi: telefonun depolama alanı dolu olabilir.');
  closeSheet();
  render();
  return true;
}

function deleteFromSheet() {
  const { kind, id } = sheetCtx;
  if (kind === 'weight') delete db.weights[state.date];
  else if (kind === 'workout') {
    const name = $('#f-name').value;
    db.workouts = db.workouts.filter((x) => !(x.date === state.date && sameExercise(x, name)));
  }
  else db.cardio = db.cardio.filter((x) => x.id !== id);
  commit();
  closeSheet();
  render();
}

/* İlk dokunuşta onay ister, ikincisinde işlemi yapar. */
function armed(btn, label) {
  if (btn.classList.contains('armed')) return true;
  btn.classList.add('armed');
  btn.dataset.label = btn.textContent;
  btn.textContent = label;
  setTimeout(() => {
    if (!btn.isConnected) return;
    btn.classList.remove('armed');
    btn.textContent = btn.dataset.label;
  }, 4000);
  return false;
}

/* ---------- Olaylar ---------- */

const actions = {
  'tab': (b) => { state.tab = b.dataset.tab; state.backupMsg = null; state.pendingImport = null; render(); window.scrollTo(0, 0); },
  'prev-day': () => { state.date = addDays(state.date, -1); render(); },
  'next-day': () => { if (state.date < today()) { state.date = addDays(state.date, 1); render(); } },
  'today': () => { state.date = today(); render(); },
  'pick-day': (b) => { state.date = b.dataset.date; render(); },
  'goto-day': (b) => { state.date = b.dataset.date; state.tab = 'gunluk'; render(); window.scrollTo(0, 0); },
  'edit-weight': () => openSheet('weight'),
  'add-workout': () => openSheet('workout'),
  'add-set': addSet,
  'remove-set': (b) => removeSet(Number(b.dataset.i)),
  'pick': (b) => pickExercise(b.dataset.name),
  'repick': repick,
  'edit-workout': (b) => openSheet('workout', null, b.dataset.name),
  'add-cardio': () => openSheet('cardio'),
  'edit-cardio': (b) => openSheet('cardio', b.dataset.id),
  'sheet-cancel': () => { if (sheetCtx && sheetCtx.kind === 'recipe') openFoodSheet(sheetCtx.backId); else closeSheet(); },
  'sheet-delete': (b) => {
    if (!armed(b, 'Silmek için tekrar dokun')) return;
    if (sheetCtx.kind === 'food' || sheetCtx.kind === 'recipe') deleteNutrition();
    else deleteFromSheet();
  },
  ...nutritionActions,
  'fill': (b) => fillName(b.dataset.name),
  'range': (b) => { state.range = b.dataset.range; render(); },
  'export': exportData,
  'import-cancel': () => { state.pendingImport = null; render(); },
  'import-apply': () => {
    const backup = db;
    db = state.pendingImport;
    state.pendingImport = null;
    if (save()) {
      state.backupMsg = { text: 'Yedek yüklendi.' };
    } else {
      db = backup;
      state.backupMsg = { error: true, text: 'Yedek yüklenemedi: telefonun depolama alanı dolu olabilir. Kayıtların değişmedi.' };
    }
    render();
  },
  'wipe': (b) => {
    if (!armed(b, 'Kalıcı olarak silmek için tekrar dokun')) return;
    db = sanitize(null);
    save();
    state.exercise = null;
    state.backupMsg = { text: 'Tüm veriler silindi.' };
    render();
  },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (b && !b.disabled && actions[b.dataset.action]) actions[b.dataset.action](b);
  else if (e.target.id === 'datepick' && e.target.showPicker) {
    try { e.target.showPicker(); } catch { /* tarayıcı kendi seçicisini açar */ }
  }
});

document.addEventListener('submit', (e) => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  if (form.dataset.form === 'sheet') { submitSheet(form); return; }
  if (form.dataset.form === 'nsheet') { submitNutrition(); return; }
  const err = $('#w-inline-err');
  const input = form.elements.kg;
  const kg = checkWeight(input.value);
  if (kg == null) { fail(err, 'Kilonu 20 ile 400 kg arasında bir sayı olarak gir. Örn. 82,5', input); return; }
  db.weights[state.date] = kg;
  if (!commit()) { fail(err, 'Kaydedilemedi: telefonun depolama alanı dolu olabilir.'); return; }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render();
});

document.addEventListener('input', (e) => {
  if (!sheetCtx) return;
  if (sheetCtx.kind === 'food' || sheetCtx.kind === 'recipe') { nutritionInput(e); return; }
  if (e.target.id === 'f-name') { updateChips(); updateHint(); }
  else if (sheetCtx.kind === 'workout') sheetCtx.dirty = true;
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (sheetCtx && (sheetCtx.kind === 'food' || sheetCtx.kind === 'recipe')) { nutritionInput(e); return; }
  if (el.id === 'datepick' && /^\d{4}-\d{2}-\d{2}$/.test(el.value)) { state.date = el.value; render(); }
  else if (el.id === 'ex-sel') { state.exercise = el.value; render(); }
  else if (el.id === 'import-file' && el.files[0]) readImport(el.files[0]);
});

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetCtx) closeSheet(); });

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (state.tab === 'ilerleme') drawChart(); }, 150);
});

/* Uygulama açık kalıp gün değiştiyse yeni güne geç. */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const t = today();
  if (t !== lastToday) {
    if (state.date === lastToday) state.date = t;
    lastToday = t;
    if (!sheetCtx) render();
  }
  checkForUpdate();
});

/* ---------- Güncelleme ----------
   Uygulama arka plandan her döndüğünde sitedeki dosyaların değişip değişmediğine bakar;
   değiştiyse (ve açık form yoksa) sayfayı yenileyip yeni sürümü yükler. */

const APP_FILES = ['index.html', 'app.js', 'nutrition.js', 'style.css'];
const RESUME_KEY = 'fitness-takip-resume';
let loadedSig = null;
let lastUpdateCheck = 0;

async function assetSignature() {
  const tags = await Promise.all(APP_FILES.map(async (f) => {
    const res = await fetch(f, { method: 'HEAD', cache: 'no-store' });
    if (!res.ok) throw new Error(f);
    return res.headers.get('etag') || res.headers.get('last-modified') || '';
  }));
  return tags.join('|');
}

async function checkForUpdate() {
  if (sheetCtx || Date.now() - lastUpdateCheck < 10000) return;
  lastUpdateCheck = Date.now();
  let sig;
  try { sig = await assetSignature(); } catch { return; /* çevrimdışı */ }
  if (!loadedSig) { loadedSig = sig; return; }
  if (sig === loadedSig || sheetCtx) return;
  let resume = {};
  try { resume = JSON.parse(sessionStorage.getItem(RESUME_KEY)) || {}; } catch { /* yok say */ }
  if (Date.now() - (resume.at || 0) < 60000) return; /* art arda yenileme döngüsüne girmesin */
  try {
    sessionStorage.setItem(RESUME_KEY, JSON.stringify({ at: Date.now(), tab: state.tab, date: state.date }));
  } catch { /* yok say */ }
  location.reload();
}

/* Otomatik yenilemeden sonra kalınan sekmeye ve güne dön. */
function restoreAfterReload() {
  try {
    const r = JSON.parse(sessionStorage.getItem(RESUME_KEY));
    if (!r || !r.tab) return;
    sessionStorage.setItem(RESUME_KEY, JSON.stringify({ at: r.at })); /* yalnızca bir kez uygulanır */
    if (Date.now() - r.at > 15000) return;
    if (['gunluk', 'beslenme', 'ilerleme', 'yedek'].includes(r.tab)) state.tab = r.tab;
    if (/^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.date <= today()) state.date = r.date;
  } catch { /* yok say */ }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}

restoreAfterReload();
render();
checkForUpdate();
