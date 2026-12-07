'use strict';

/* Beslenme: su sayacı, yemek kayıtları ve tarifler ("Yemeklerim").
   app.js'ten önce yüklenir; buradaki işlevler app.js'teki yardımcıları çalışma anında kullanır. */

/* Besin değerleri 100 g içindir: [kimlik, ad, kcal, protein (g), ölçüler [etiket, gram], varsayılan ölçü].
   Kaynak: USDA FoodData Central (SR Legacy). Bardak ve kaşık ölçüleri yaklaşıktır
   (su bardağı 200 ml, yemek kaşığı 15 ml kabul edildi). */
const INGREDIENT_GROUPS = [
  ['Et ve yumurta', [
    ['tavuk-gogsu', 'Tavuk göğsü (derisiz, çiğ)', 120, 22.5, [], 'kg'],
    ['tavuk-but', 'Tavuk but (derisiz, kemiksiz, çiğ)', 121, 19.7, [], 'kg'],
    ['tavuk-karisik', 'Tavuk eti (karışık, derisiz, çiğ)', 119, 21.4, [], 'kg'],
    ['kiyma-yagli', 'Dana kıyma (%20 yağlı, çiğ)', 254, 17.2, [], 'g'],
    ['kiyma-yagsiz', 'Dana kıyma (%10 yağlı, çiğ)', 176, 20.0, [], 'g'],
    ['yumurta', 'Yumurta', 143, 12.6, [['adet', 50]], 'u0'],
  ]],
  ['Tahıl ve ekmek', [
    ['pirinc', 'Pirinç (çiğ)', 365, 7.1, [['su bardağı', 160]], 'u0'],
    ['bulgur', 'Bulgur (çiğ)', 342, 12.3, [['su bardağı', 120]], 'u0'],
    ['makarna', 'Makarna (çiğ)', 371, 13.0, [['paket', 500]], 'g'],
    ['lavas', 'Lavaş / dürüm ekmeği', 287, 8.7, [['adet', 70]], 'u0'],
    ['ekmek', 'Beyaz ekmek', 266, 8.9, [['dilim', 25]], 'u0'],
    ['un', 'Un', 364, 10.3, [['su bardağı', 105], ['yemek kaşığı', 8]], 'u1'],
  ]],
  ['Yağ', [
    ['zeytinyagi', 'Zeytinyağı', 884, 0, [['yemek kaşığı', 14], ['çay bardağı', 90]], 'u0'],
    ['aycicek-yagi', 'Ayçiçek yağı', 884, 0, [['yemek kaşığı', 14], ['çay bardağı', 90]], 'u0'],
    ['tereyagi', 'Tereyağı', 717, 0.9, [['yemek kaşığı', 14]], 'u0'],
  ]],
  ['Sebze', [
    ['sogan', 'Soğan', 40, 1.1, [['adet', 110]], 'u0'],
    ['domates', 'Domates', 18, 0.9, [['adet', 120]], 'u0'],
    ['biber', 'Yeşil biber', 20, 0.9, [['adet (sivri)', 25]], 'u0'],
    ['sarimsak', 'Sarımsak', 149, 6.4, [['diş', 3]], 'u0'],
    ['patates', 'Patates', 77, 2.1, [['adet', 170]], 'u0'],
    ['havuc', 'Havuç', 41, 0.9, [['adet', 60]], 'u0'],
    ['mantar', 'Mantar', 21, 3.1, [], 'g'],
    ['salatalik', 'Salatalık', 15, 0.7, [], 'g'],
    ['marul', 'Marul', 17, 1.2, [], 'g'],
  ]],
  ['Süt ürünleri', [
    ['yogurt', 'Yoğurt (tam yağlı)', 61, 3.5, [['su bardağı', 205]], 'u0'],
    ['sut', 'Süt (tam yağlı)', 61, 3.2, [['su bardağı', 205]], 'u0'],
    ['beyaz-peynir', 'Beyaz peynir', 265, 14.2, [], 'g'],
  ]],
  ['Diğer', [
    ['salca', 'Domates salçası', 82, 4.3, [['yemek kaşığı', 16]], 'u0'],
    ['nohut', 'Nohut (haşlanmış)', 164, 8.9, [['su bardağı', 140]], 'u0'],
    ['mercimek', 'Mercimek (kuru)', 352, 24.6, [['su bardağı', 160]], 'u0'],
    ['mayonez', 'Mayonez', 681, 0.9, [['yemek kaşığı', 14]], 'u0'],
    ['ketcap', 'Ketçap', 100, 1.1, [['yemek kaşığı', 17]], 'u0'],
  ]],
];

const INGREDIENTS = {};
for (const [, list] of INGREDIENT_GROUPS) {
  for (const [id, name, kcal, protein, units, def] of list) INGREDIENTS[id] = { id, name, kcal, protein, units, def };
}

const CUSTOM = '__custom';
const GLASS_ML = 200;
const ICON_FOOD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M16.5 21V3c-2 1-3 3.500-3 6.500 0 2 1 3.500 3 3.500"/></svg>';

const round1 = (n) => Math.round(n * 10) / 10;

function unitOptions(ing) {
  return [
    { v: 'g', label: 'gram', g: 1 },
    { v: 'kg', label: 'kilo', g: 1000 },
    ...ing.units.map(([label, g], i) => ({ v: `u${i}`, label, g, approx: true })),
  ];
}

/* ---------- Beslenme sekmesi ---------- */

function renderNutrition() {
  renderDateHeader();
  const d = state.date;
  const foods = db.foods.filter((x) => x.date === d);
  const kcal = foods.reduce((a, x) => a + x.kcal, 0);
  const protein = foods.reduce((a, x) => a + (x.protein || 0), 0);
  const ml = db.water[d] || 0;

  const rows = foods.map((x) => {
    const sub = [
      x.portions ? `${fmtNum(x.portions)} porsiyon` : '',
      x.protein ? `${fmtNum(Math.round(x.protein))} g protein` : '',
    ].filter(Boolean).join(' · ');
    return `<li><button type="button" class="ex" data-action="edit-food" data-id="${esc(x.id)}">
      <span class="badge" aria-hidden="true">${ICON_FOOD}</span>
      <span class="ex-body"><span class="ex-name">${esc(x.name)}</span>${sub ? `<span class="r">${sub}</span>` : ''}</span>
      <span class="kcal">${fmtNum(x.kcal)} kcal</span>${CHEV}</button></li>`;
  }).join('');

  let note = 'Bu güne yemek girilmedi';
  if (foods.length) {
    note = `${foods.length} kayıt${protein ? ` · <span class="delta">${fmtNum(Math.round(protein))} g</span> protein` : ''}`;
  }

  $('#view').innerHTML = `
    <section class="hero" aria-labelledby="h-kal">
      <div class="hero-top"><h2 id="h-kal">Kalori</h2></div>
      <div class="hero-main"><div>
        <div class="hero-num">${fmtNum(kcal)}<small>kcal</small></div>
        <p class="hero-note">${note}</p>
      </div></div>
    </section>
    <section class="card" aria-labelledby="h-yem">
      <div class="card-h"><h2 id="h-yem">Yemekler</h2></div>
      ${rows ? `<ul class="ex-list">${rows}</ul>` : '<p class="empty">Okul yemeğinin kalorisini ya da evde pişirdiğin yemeği ekle.</p>'}
      <button type="button" class="addbtn" data-action="add-food">+ Yemek ekle</button>
    </section>
    <section class="card" aria-labelledby="h-su">
      <div class="card-h"><h2 id="h-su">Su</h2><span class="meta">${fmtNum(ml)} ml</span></div>
      <div class="water">
        <div class="big">${fmtNum(ml / 1000)}<small> litre</small></div>
        <button type="button" class="mini" data-action="water" data-ml="-${GLASS_ML}" aria-label="Bir bardak azalt" ${ml ? '' : 'disabled'}>−</button>
      </div>
      <div class="cols c2" style="margin-top:14px">
        <button type="button" class="btn primary" data-action="water" data-ml="${GLASS_ML}">+ 1 bardak</button>
        <button type="button" class="btn" data-action="water" data-ml="500">+ 500 ml</button>
      </div>
      <p class="note">1 bardak ${GLASS_ML} ml sayılır.</p>
    </section>`;
}

function addWater(ml) {
  const d = state.date;
  const next = Math.max(0, (db.water[d] || 0) + ml);
  if (next) db.water[d] = next;
  else delete db.water[d];
  commit();
  render();
}

/* ---------- Ortak form iskeleti ---------- */

function showNutritionSheet(title, body, deleteLabel) {
  const sheet = $('#sheet');
  sheet.innerHTML = `
    <form data-form="nsheet" novalidate>
      <div class="sheet-h">
        <button type="button" class="linkbtn" data-action="sheet-cancel">Vazgeç</button>
        <h2 id="sheet-title">${title}</h2>
        <button type="submit" class="linkbtn strong">Kaydet</button>
      </div>
      <div class="sheet-b">
        ${body}
        <p class="err" id="sheet-err" role="alert" hidden></p>
        ${deleteLabel ? `<button type="button" class="btn danger block" data-action="sheet-delete">${deleteLabel}</button>` : ''}
      </div>
    </form>`;
  sheet.hidden = false;
  sheet.scrollTop = 0;
  document.body.style.overflow = 'hidden';
  setBackgroundInert(true);
}

/* ---------- Yemek ekleme ---------- */

function openFoodSheet(id, recipeId) {
  const entry = id ? db.foods.find((x) => x.id === id) : null;
  /* Tariften eklenmiş bir kayıt porsiyonuyla düzenlenir; tarifi silinmişse kalorisi elle düzenlenir. */
  const linked = recipeId || (entry && entry.recipeId) || null;
  const recipe = linked ? db.recipes.find((r) => r.id === linked) : null;
  sheetCtx = { kind: 'food', id: entry ? entry.id : null, mode: entry && !recipe ? 'manual' : 'recipes', recipeId: recipe ? recipe.id : null };
  const seg = entry ? '' : `
    <div class="seg" role="group" aria-label="Giriş türü">
      <button type="button" data-action="food-mode" data-mode="recipes">Yemeklerim</button>
      <button type="button" data-action="food-mode" data-mode="manual">Kalori gir</button>
    </div>`;
  showNutritionSheet(entry ? 'Yemeği düzenle' : 'Yemek ekle', `${seg}<div id="food-pane"></div>`, entry ? 'Bu kaydı sil' : '');
  renderFoodPane(entry);
}

function renderFoodPane(entry) {
  document.querySelectorAll('[data-action="food-mode"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === sheetCtx.mode)));
  $('#sheet-err').hidden = true;
  const pane = $('#food-pane');

  if (sheetCtx.mode === 'manual') {
    pane.innerHTML = `
      <div class="card">
        <label class="lbl" for="f-fname">Ne yedin?</label>
        <input id="f-fname" type="text" autocomplete="off" maxlength="60" placeholder="Örn. Okul yemeği" value="${entry ? esc(entry.name) : ''}">
        <div class="chips" id="fchips"></div>
      </div>
      <div class="card">
        <div class="cols c2">
          <div><label class="lbl" for="f-kcal">Kalori (kcal)</label><input id="f-kcal" type="text" inputmode="numeric" autocomplete="off" placeholder="Örn. 850" value="${entry ? inputNum(entry.kcal) : ''}"></div>
          <div><label class="lbl" for="f-prot">Protein (g)</label><input id="f-prot" type="text" inputmode="decimal" autocomplete="off" placeholder="İsteğe bağlı" value="${entry && entry.protein != null ? inputNum(entry.protein) : ''}"></div>
        </div>
        <p class="note">Okul yemek listesindeki toplam kaloriyi buraya yaz.</p>
      </div>`;
    renderFoodChips();
    return;
  }

  const list = db.recipes.map((r) => `
    <li class="recipe-row">
      <button type="button" class="ex" data-action="pick-recipe" data-id="${esc(r.id)}" aria-pressed="${r.id === sheetCtx.recipeId}">
        <span class="badge" aria-hidden="true">${esc(initials(r.name))}</span>
        <span class="ex-body"><span class="ex-name">${esc(r.name)}</span>
          <span class="r">${fmtNum(Math.round(r.kcal / r.portions))} kcal / porsiyon</span></span>
      </button>
      <button type="button" class="linkbtn" data-action="edit-recipe" data-id="${esc(r.id)}">Düzenle</button>
    </li>`).join('');
  const picked = db.recipes.find((r) => r.id === sheetCtx.recipeId);

  pane.innerHTML = `
    <div class="card">
      ${list ? `<ul class="ex-list">${list}</ul>` : '<p class="empty">Evde pişirdiğin yemeği malzemeleriyle bir kez kaydet; sonraki günlerde tek dokunuşla eklersin.</p>'}
      <button type="button" class="btn block" data-action="new-recipe" style="margin-top:12px">+ Yeni yemek tarifi</button>
    </div>
    ${picked ? `
    <div class="card">
      <label class="lbl" for="f-portions">Kaç porsiyon yedin?</label>
      <div class="stepper">
        <button type="button" class="mini" data-action="portion" data-step="-0.5" aria-label="Yarım porsiyon azalt">−</button>
        <input id="f-portions" type="text" inputmode="decimal" autocomplete="off" value="${entry && entry.portions ? inputNum(entry.portions) : '1'}">
        <button type="button" class="mini" data-action="portion" data-step="0.5" aria-label="Yarım porsiyon artır">+</button>
      </div>
      <p class="note" id="portion-sum"></p>
    </div>` : ''}`;
  if (picked) updatePortionSum();
}

function renderFoodChips() {
  const q = norm($('#f-fname').value);
  const names = knownNames(db.foods.filter((x) => !x.recipeId), 'name', ['Okul yemeği'])
    .filter((n) => norm(n).includes(q) && norm(n) !== q).slice(0, 6);
  $('#fchips').innerHTML = names
    .map((n) => `<button type="button" class="chip" data-action="food-fill" data-name="${esc(n)}">${esc(n)}</button>`).join('');
}

function portionTotals() {
  const r = db.recipes.find((x) => x.id === sheetCtx.recipeId);
  const n = parseNum($('#f-portions').value);
  if (!r || !(n > 0 && n <= 20)) return null;
  return { recipe: r, n, kcal: Math.round((r.kcal / r.portions) * n), protein: round1((r.protein / r.portions) * n) };
}

function updatePortionSum() {
  const t = portionTotals();
  $('#portion-sum').textContent = t
    ? `= ${fmtNum(t.kcal)} kcal${t.protein ? ` · ${fmtNum(Math.round(t.protein))} g protein` : ''}`
    : 'Porsiyonu sayı olarak gir. Örn. 1 ya da 1,5';
}

function stepPortion(step) {
  const input = $('#f-portions');
  const cur = parseNum(input.value);
  input.value = inputNum(Math.max(0.5, (cur > 0 ? cur : 1) + step));
  updatePortionSum();
}

function submitFood(err) {
  let rec;
  if (sheetCtx.mode === 'manual') {
    const nameEl = $('#f-fname');
    const kcalEl = $('#f-kcal');
    const protEl = $('#f-prot');
    const name = nameEl.value.trim();
    const kcal = parseNum(kcalEl.value);
    const protein = protEl.value.trim() === '' ? null : parseNum(protEl.value);
    if (!name) return fail(err, 'Ne yediğini yaz. Örn. Okul yemeği', nameEl);
    if (!(kcal > 0 && kcal <= 20000)) return fail(err, 'Kaloriyi sayı olarak gir. Örn. 850', kcalEl);
    if (protein !== null && !(protein >= 0 && protein <= 1000)) return fail(err, 'Protein 0 ile 1000 gram arasında olmalı ya da boş bırakılmalı.', protEl);
    rec = { name, kcal: Math.round(kcal), protein, recipeId: null, portions: null };
  } else {
    if (!sheetCtx.recipeId) return fail(err, 'Listeden bir yemek seç ya da "Yeni yemek tarifi" ile ekle.');
    const t = portionTotals();
    if (!t) return fail(err, 'Porsiyonu 0,5 ile 20 arasında bir sayı olarak gir.', $('#f-portions'));
    rec = { name: t.recipe.name, kcal: t.kcal, protein: t.protein, recipeId: t.recipe.id, portions: t.n };
  }
  const old = sheetCtx.id ? db.foods.find((x) => x.id === sheetCtx.id) : null;
  if (old) Object.assign(old, rec);
  else db.foods.push({ id: uid(), date: state.date, ...rec });
  return true;
}

/* ---------- Tarif (Yemeklerim) ---------- */

function openRecipeSheet(id) {
  const r = id ? db.recipes.find((x) => x.id === id) : null;
  /* backId: tarif ekranından dönünce düzenlenmekte olan yemek kaydı kaybolmasın. */
  sheetCtx = { kind: 'recipe', id: r ? r.id : null, backId: sheetCtx && sheetCtx.kind === 'food' ? sheetCtx.id : null };
  const body = `
    <div class="card">
      <label class="lbl" for="f-rname">Yemeğin adı</label>
      <input id="f-rname" type="text" autocomplete="off" maxlength="60" placeholder="Örn. Tavuk pilav" value="${r ? esc(r.name) : ''}">
    </div>
    <div class="card">
      <div class="card-h"><h2>Malzemeler</h2><span class="meta">çiğ ağırlık</span></div>
      <div id="ings"></div>
      <button type="button" class="btn block" data-action="add-ing" style="margin-top:10px">+ Malzeme ekle</button>
      <p class="note">Tencereye giren her şeyi yaz, yağı unutma. Bardak ve kaşık ölçüleri yaklaşıktır; tartabiliyorsan gram gir.</p>
    </div>
    <div class="card">
      <label class="lbl" for="f-rport">Bu yemek kaç porsiyon?</label>
      <input id="f-rport" type="text" inputmode="decimal" autocomplete="off" placeholder="Örn. 3" value="${r ? inputNum(r.portions) : ''}">
      <p class="note">3 gün birer öğün yiyeceksen 3 yaz.</p>
    </div>
    <div class="card" id="recipe-sum" aria-live="polite"></div>`;
  showNutritionSheet(r ? 'Tarifi düzenle' : 'Yeni yemek tarifi', body, r ? 'Bu tarifi sil' : '');
  const rows = r && r.items.length
    ? r.items.map((x) => ({ ing: x.ing || CUSTOM, qty: x.qty != null ? inputNum(x.qty) : '', unit: x.unit, name: x.name, kcal: x.ing ? '' : inputNum(x.kcal) }))
    : [{ ing: '' }];
  ingOpen = null;
  showIngs(rows);
  if (!r) $('#f-rname').focus();
}

/* Malzeme, telefonun kendi seçim menüsü yerine uygulamanın listesinden seçilir
   (iPhone'da menü yanlış seçeneği işaretleyebiliyordu). ingOpen: listesi açık olan satır. */
let ingOpen = null;
const ICON_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

function ingPicker(i, current) {
  const item = (id, name) => `<button type="button" class="pick" data-action="pick-ing" data-i="${i}" data-ing="${id}" aria-pressed="${id === current}">${name}</button>`;
  return `<div class="ing-list">
    <input type="text" data-f="search" autocomplete="off" placeholder="Malzeme ara" aria-label="Malzeme ara">
    <div class="ing-scroll">
      ${INGREDIENT_GROUPS.map(([group, list]) => `<div class="ing-group">${group}</div>${list.map(([id, name]) => item(id, name)).join('')}`).join('')}
      <div class="ing-group">Listede yoksa</div>
      ${item(CUSTOM, 'Kalorisini ben yazacağım')}
    </div>
  </div>`;
}

function renderIngs(rows) {
  $('#ings').innerHTML = rows.map((x, i) => {
    const ing = INGREDIENTS[x.ing];
    const open = ingOpen === i;
    const title = ing ? ing.name : x.ing === CUSTOM ? 'Listede yok' : 'Malzeme seç';
    let bottom = '';
    if (x.ing === CUSTOM) {
      bottom = `<div class="ing-bot custom">
        <input type="text" data-f="name" autocomplete="off" maxlength="40" placeholder="Malzeme adı" aria-label="${i + 1}. malzemenin adı" value="${esc(x.name || '')}">
        <input type="text" data-f="kcal" inputmode="numeric" autocomplete="off" placeholder="kcal" aria-label="${i + 1}. malzemenin toplam kalorisi" value="${esc(x.kcal || '')}">
      </div>`;
    } else if (ing) {
      bottom = `<div class="ing-bot">
        <input type="text" data-f="qty" inputmode="decimal" autocomplete="off" placeholder="Miktar" aria-label="${i + 1}. malzemenin miktarı" value="${esc(x.qty || '')}">
        <select data-f="unit" aria-label="${i + 1}. malzemenin ölçüsü">${unitOptions(ing).map((u) => `<option value="${u.v}"${u.v === x.unit ? ' selected' : ''}>${u.label}</option>`).join('')}</select>
        <span class="ing-kcal" data-f="out"></span>
      </div>`;
    }
    return `<div class="ing" data-i="${i}" data-ing="${esc(x.ing || '')}">
      <div class="ing-top">
        <button type="button" class="ing-pick${x.ing ? '' : ' placeholder'}" data-action="open-ing" data-i="${i}" aria-expanded="${open}" aria-label="${i + 1}. malzeme: ${esc(title)}">
          <span>${esc(title)}</span>${ICON_DOWN}
        </button>
        <button type="button" class="mini" data-action="remove-ing" data-i="${i}" aria-label="${i + 1}. malzemeyi sil"${rows.length < 2 ? ' disabled' : ''}>−</button>
      </div>${open ? ingPicker(i, x.ing) : ''}${bottom}</div>`;
  }).join('');
}

function showIngs(rows, focusRow) {
  renderIngs(rows);
  updateRecipeSum();
  const row = focusRow != null ? $(`#ings .ing[data-i="${focusRow}"]`) : null;
  if (row && ingOpen === focusRow) row.scrollIntoView({ block: 'nearest' });
  else if (row) { const field = $('.ing-bot input', row); if (field) field.focus(); }
}

function filterIngs(input) {
  const q = norm(input.value);
  let group = null;
  let shown = 0;
  const close = () => { if (group) group.hidden = !shown; };
  for (const el of input.closest('.ing-list').querySelectorAll('.ing-scroll > *')) {
    if (el.classList.contains('ing-group')) { close(); group = el; shown = 0; continue; }
    el.hidden = el.dataset.ing !== CUSTOM && !norm(el.textContent).includes(q);
    if (!el.hidden) shown += 1;
  }
  close();
}

function readIngs() {
  return [...document.querySelectorAll('#ings .ing')].map((row) => {
    const val = (f) => { const el = $(`[data-f="${f}"]`, row); return el ? el.value.trim() : ''; };
    return { ing: row.dataset.ing, qty: val('qty'), unit: val('unit'), name: val('name'), kcal: val('kcal') };
  });
}

/* Bir malzeme satırının gramını, kalorisini ve proteinini hesaplar; eksik ya da hatalıysa null döner. */
function calcIng(x) {
  if (x.ing === CUSTOM) {
    const kcal = parseNum(x.kcal);
    return x.name && kcal >= 0 && kcal <= 50000 ? { grams: null, kcal, protein: 0 } : null;
  }
  const ing = INGREDIENTS[x.ing];
  const qty = parseNum(x.qty);
  if (!ing || !(qty > 0)) return null;
  const unit = unitOptions(ing).find((u) => u.v === x.unit) || unitOptions(ing)[0];
  const grams = qty * unit.g;
  if (grams > 100000) return null;
  return { grams, approx: !!unit.approx, kcal: (grams * ing.kcal) / 100, protein: (grams * ing.protein) / 100 };
}

function updateRecipeSum() {
  const rows = readIngs();
  let kcal = 0;
  let protein = 0;
  document.querySelectorAll('#ings .ing').forEach((el, i) => {
    const c = calcIng(rows[i]);
    if (c) { kcal += c.kcal; protein += c.protein; }
    const out = $('[data-f="out"]', el);
    if (out) out.textContent = c ? `${c.approx ? `≈ ${fmtNum(Math.round(c.grams))} g · ` : ''}${fmtNum(Math.round(c.kcal))} kcal` : '';
  });
  const portions = parseNum($('#f-rport').value);
  const sum = $('#recipe-sum');
  if (!kcal) {
    sum.innerHTML = '<p class="empty">Malzemeleri girdikçe kalori burada hesaplanır.</p>';
  } else if (portions > 0) {
    sum.innerHTML = `
      <div class="lbl">Porsiyon başına</div>
      <div class="big">${fmtNum(Math.round(kcal / portions))}<small> kcal</small></div>
      <p class="note">${fmtNum(Math.round(protein / portions))} g protein · Tencerenin tamamı ${fmtNum(Math.round(kcal))} kcal</p>`;
  } else {
    sum.innerHTML = `
      <div class="lbl">Tencerenin tamamı</div>
      <div class="big">${fmtNum(Math.round(kcal))}<small> kcal</small></div>
      <p class="note">Porsiyon sayısını yazınca porsiyon başına kalori hesaplanır.</p>`;
  }
}

function submitRecipe(err) {
  const nameEl = $('#f-rname');
  const portEl = $('#f-rport');
  const name = nameEl.value.trim();
  if (!name) return fail(err, 'Yemeğin adını yaz. Örn. Tavuk pilav', nameEl);
  const rows = readIngs();
  const els = [...document.querySelectorAll('#ings .ing')];
  const items = [];
  for (let i = 0; i < rows.length; i++) {
    const x = rows[i];
    if (!x.ing) continue;
    const c = calcIng(x);
    if (!c) {
      const field = $(x.ing === CUSTOM ? (x.name ? '[data-f="kcal"]' : '[data-f="name"]') : '[data-f="qty"]', els[i]);
      return fail(err, x.ing === CUSTOM
        ? `${i + 1}. malzemenin adını ve toplam kalorisini yaz.`
        : `${i + 1}. malzemenin miktarını sayı olarak gir. Örn. 1,5`, field);
    }
    items.push({
      ing: x.ing === CUSTOM ? '' : x.ing,
      name: x.ing === CUSTOM ? x.name : INGREDIENTS[x.ing].name,
      qty: x.ing === CUSTOM ? null : parseNum(x.qty),
      unit: x.ing === CUSTOM ? 'g' : x.unit,
      kcal: round1(c.kcal), protein: round1(c.protein),
    });
  }
  if (!items.length) return fail(err, 'En az bir malzeme seç ve miktarını gir.');
  const portions = parseNum(portEl.value);
  if (!(portions > 0 && portions <= 100)) return fail(err, 'Yemeğin kaç porsiyon olduğunu yaz. Örn. 3', portEl);
  const rec = {
    name, portions, items,
    kcal: Math.round(items.reduce((a, x) => a + x.kcal, 0)),
    protein: round1(items.reduce((a, x) => a + x.protein, 0)),
  };
  if (!(rec.kcal > 0)) return fail(err, 'Bu malzemelerle toplam kalori sıfır çıkıyor; miktarları kontrol et.');
  const old = sheetCtx.id ? db.recipes.find((x) => x.id === sheetCtx.id) : null;
  if (old) Object.assign(old, rec);
  else db.recipes.push({ id: uid(), ...rec });
  return old ? old.id : db.recipes[db.recipes.length - 1].id;
}

/* ---------- Kaydetme, silme, olaylar ---------- */

function submitNutrition() {
  const err = $('#sheet-err');
  err.hidden = true;
  if (sheetCtx.kind === 'recipe') {
    const recipeId = submitRecipe(err);
    if (!recipeId) return;
    if (!commit()) { fail(err, 'Kaydedilemedi: telefonun depolama alanı dolu olabilir.'); return; }
    openFoodSheet(sheetCtx.backId, recipeId);
    return;
  }
  if (!submitFood(err)) return;
  if (!commit()) { fail(err, 'Kaydedilemedi: telefonun depolama alanı dolu olabilir.'); return; }
  closeSheet();
  render();
}

function deleteNutrition() {
  if (sheetCtx.kind === 'recipe') {
    db.recipes = db.recipes.filter((x) => x.id !== sheetCtx.id);
    commit();
    openFoodSheet(sheetCtx.backId);
    return;
  }
  db.foods = db.foods.filter((x) => x.id !== sheetCtx.id);
  commit();
  closeSheet();
  render();
}

/* Metin alanları "input", seçim kutuları "change" olayında işlenir. */
function nutritionInput(e) {
  const el = e.target;
  if ((e.type === 'input') === (el.tagName === 'SELECT')) return;
  if (sheetCtx.kind === 'recipe') {
    if (el.dataset.f === 'search') filterIngs(el);
    else updateRecipeSum();
  } else if (el.id === 'f-portions') updatePortionSum();
  else if (el.id === 'f-fname') renderFoodChips();
}

const nutritionActions = {
  'water': (b) => addWater(Number(b.dataset.ml)),
  'add-food': () => openFoodSheet(),
  'edit-food': (b) => openFoodSheet(b.dataset.id),
  'food-mode': (b) => { sheetCtx.mode = b.dataset.mode; renderFoodPane(); },
  'food-fill': (b) => { $('#f-fname').value = b.dataset.name; renderFoodChips(); $('#f-kcal').focus(); },
  'pick-recipe': (b) => { sheetCtx.recipeId = b.dataset.id; renderFoodPane(); },
  'portion': (b) => stepPortion(Number(b.dataset.step)),
  'new-recipe': () => openRecipeSheet(),
  'edit-recipe': (b) => openRecipeSheet(b.dataset.id),
  'open-ing': (b) => { const i = Number(b.dataset.i); ingOpen = ingOpen === i ? null : i; showIngs(readIngs(), ingOpen); },
  'pick-ing': (b) => {
    const i = Number(b.dataset.i);
    const rows = readIngs();
    const id = b.dataset.ing;
    if (rows[i].ing !== id) rows[i] = { ...rows[i], ing: id, unit: INGREDIENTS[id] ? INGREDIENTS[id].def : '' };
    ingOpen = null;
    showIngs(rows, i);
  },
  'add-ing': () => { const rows = readIngs(); rows.push({ ing: '' }); ingOpen = rows.length - 1; showIngs(rows, ingOpen); },
  'remove-ing': (b) => { const rows = readIngs(); rows.splice(Number(b.dataset.i), 1); ingOpen = null; showIngs(rows); },
};
