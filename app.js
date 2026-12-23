'use strict';
// ===== Программа. id упражнений не менять: по ним хранится история. =====
// [id, название, варианты снаряда]: b штанга, 1 одна гантель, 2 две гантели, s Смит
const PLAN = {
  1: {name: 'Ноги: база и ягодицы', blocks: [
    ['Соло 1', [['rdl', 'Румынская тяга на двух ногах', '2b1']]],
    ['Соло 2', [['legpress', 'Жим ногами', '']]],
    ['Сет А', [['lunge', 'Выпады с гантелями', '21'], ['hyper', 'Гиперэкстензия на ягодицы', '']]],
    ['Сет Б', [['abd1', 'Разведение ног в тренажёре', ''], ['legcurl', 'Сгибание ног лёжа или сидя', '']]]]},
  2: {name: 'Верх: спина и плечи', blocks: [
    ['Соло 1', [['latpull', 'Тяга верхнего блока к груди', '']]],
    ['Соло 2', [['shpress', 'Жим гантелей сидя на плечи', '21']]],
    ['Сет А', [['row', 'Тяга нижнего блока к поясу', ''], ['lateral', 'Разведение гантелей в стороны', '21']]],
    ['Сет Б', [['facepull', 'Тяга каната к лицу', ''], ['pullover', 'Пуловер с канатом в кроссовере', '']]]]},
  3: {name: 'Ноги: «журавлик» и пампинг', blocks: [
    ['Соло 1', [['slrdl', '«Журавлик», тяга на одной ноге', '12s']]],
    ['Соло 2', [['sumo', 'Присед с гантелью между ног', '12']]],
    ['Сет А', [['stepup', 'Зашагивания на тумбу с гантелями', '21'], ['kickback', 'Отведение ноги назад в кроссовере', '']]],
    ['Сет Б', [['abd3', 'Разведение ног с наклоном вперёд', ''], ['add', 'Сведение ног в тренажёре', '']]]]}
};
const TOOL = {b: 'Штанга', 1: '1 гантель', 2: '2 гантели', s: 'Смит'};
const BODY = [['kg', 'Вес'], ['bust', 'Грудь'], ['under', 'Под грудью'], ['waist', 'Талия'], ['hips', 'Бёдра'], ['thigh', 'Одно бедро'], ['calf', 'Икра']];
const LIMIT = {kg: [30, 250], bust: [50, 180], under: [45, 160], waist: [40, 180], hips: [50, 200], thigh: [25, 110], calf: [18, 70], h: [130, 210]};

const exOf = t => PLAN[t] ? PLAN[t].blocks.flatMap(b => b[1]) : [];
const title = t => t === 'c' ? 'Кардио' : PLAN[t].name;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => iso(new Date());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = (s, o) => parse(s).toLocaleDateString('ru-RU', o);
const nice = s => fmt(s, {day: 'numeric', month: 'long'}), brief = s => fmt(s, {day: 'numeric', month: 'short'}).replace('.', '');
const n1 = n => (Math.round(n * 10) / 10).toLocaleString('ru-RU');
const kg = n => String(Math.round(n * 100) / 100).replace('.', ',');
const num = v => { const s = String(v ?? '').trim().replace(',', '.'); return /^\d{1,3}(\.\d{1,2})?$/.test(s) ? Number(s) : null; };
const signed = d => d > 0 ? '+' + kg(d) : d < 0 ? '−' + kg(-d) : '0';
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const topSet = x => Math.max(...x.s.map(s => s[0]));
const times2 = x => x.q === '2' ? ' ×2' : '';
const setText = x => { const w = x.s.map(s => kg(s[0])), same = w.every(v => v === w[0]); return (same ? w[0] : w.join(' / ')) + times2(x); };
const rangeText = x => { const w = x.s.map(s => s[0]), a = Math.min(...w), b = Math.max(...w); return (a === b ? kg(a) : kg(a) + '–' + kg(b)) + times2(x); };
const span = m => m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ч' + (m % 60 ? ' ' + m % 60 + ' мин' : '');
const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600); return (h ? h + ':' + pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + pad(s % 60); };

// ===== Хранилище: Телеграм, личная папка страницы Claude или этот браузер =====
const local = {get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }};
const tg = window.Telegram && Telegram.WebApp, inTg = !!(tg && tg.initData), tv = v => inTg && tg.isVersionAtLeast(v), cloud = tv('6.9') ? tg.CloudStorage : null;
const lock = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('timeout')), 20000))]);
const call = (m, ...a) => lock(new Promise((ok, no) => cloud[m](...a, (e, r) => e ? no(Error(e)) : ok(r))));
let col = null, docs = {}, ready = false, W = [], B = [], P = {h: null};
const idW = r => 'w-' + r.d.replace(/-/g, '') + '-' + r.t, idB = r => 'm-' + r.d.replace(/-/g, '');
function index() {
  const all = Object.values(docs), by = (a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0;
  W = all.filter(x => x.k === 'w' && x.d).sort(by); B = all.filter(x => x.k === 'm' && x.d).sort(by); P = docs.p || {h: null};
}
async function put(id, v) { if (cloud) await call('setItem', id, JSON.stringify(v)); else if (col) await lock(col.doc(id).set(v)); docs[id] = v; if (!cloud && !col) local.set('fd_docs', docs); index(); }
async function drop(id) { if (cloud) await call('removeItem', id); else if (col) await lock(col.doc(id).delete()); delete docs[id]; if (!cloud && !col) local.set('fd_docs', docs); index(); }
async function open() {
  if (cloud) {
    const keys = (await call('getKeys')).filter(k => /^(w-|m-|p$)/.test(k)), got = {};
    for (let i = 0; i < keys.length; i += 100) Object.assign(got, await call('getItems', keys.slice(i, i + 100)));
    docs = {}; for (const k in got) if (got[k]) docs[k] = JSON.parse(got[k]); index(); return loaded();
  }
  if (!window.claude || !window.claude.use) { docs = local.get('fd_docs') || {}; index(); return loaded(); }
  const slow = setTimeout(() => { if (!ready) trouble(); }, 15000);
  const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = user && await user.id();
  if (!db || !id) { clearTimeout(slow); return trouble(); }
  col = db.collection('data/users/' + id);
  col.onSnapshot(s => {
    if (s.metadata.fromCache && s.empty) return;
    clearTimeout(slow); docs = {}; s.docs.forEach(d => docs[d.id] = d.data()); index();
    if (!ready) loaded(); else if (!form && !mform) render();
  }, () => { clearTimeout(slow); if (!ready) trouble(); else toast('Связь с дневником пропала. Открой его заново'); });
}
function trouble() { document.body.classList.remove('splash'); $('#view').innerHTML = '<div class="card"><h2>Дневник не загрузился</h2><p class="mute" style="margin-top:6px">Записи на месте. Проверь интернет и открой дневник ещё раз.</p></div>'; }

// ===== Состояние =====
let tab = 'home', form = null, mform = null, sel = today(), month = new Date(), prog = 1, metric = 'kg', at = null, duo = false, busy = false;
month.setDate(1);
const saveDraft = () => local.set('fd_draft', form);
function toast(s) { const t = $('#toast'); t.textContent = s; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3200); }
function ask(q, yes) {
  const d = $('#dlg'); $('#dq').textContent = q; $('#dyes').textContent = yes; d.showModal();
  return new Promise(r => { $('#dyes').onclick = () => { d.onclose = null; d.close(); r(true); }; $('#dno').onclick = () => d.close(); d.onclose = () => r(false); });
}
function last(id, before) { for (let i = W.length - 1; i >= 0; i--) if (W[i].d < before && W[i].e && W[i].e[id]) return {...W[i].e[id], d: W[i].d}; return null; }

// ===== Apple Watch: «Команды» айфона открывают приложение с меткой go (начало) или end (конец) =====
const fresh = w => w && Date.now() - w.st < 5 * 3600000 ? w : null;
const watch = () => fresh(local.get('fd_watch'));
const tick = f => f.et ? clock(f.et - f.st) : `<span data-clock="${f.st}">${clock(Date.now() - f.st)}</span>`;
function fromWatch() {
  const p = inTg ? tg.initDataUnsafe.start_param : '';
  if (p !== 'go' && p !== 'end' || local.get('fd_seen') === tg.initData) return;
  local.set('fd_seen', tg.initData);
  const now = Date.now(), d = local.get('fd_draft'), go = p === 'go'; tab = 'home';
  if (d && d.st && fresh(d)) { if (go) d.et = null; else d.et = d.et || now; form = d; saveDraft(); return toast(go ? 'Часы считают, время идёт' : 'Часы закончили. Проверь веса и сохрани'); }
  if (d) return toast('Сначала закончи прошлую запись');
  const w = watch();
  if (go) { local.set('fd_watch', w ? {st: w.st} : {st: now}); toast('Часы считают. Выбери тренировку'); }
  else if (w) { local.set('fd_watch', {st: w.st, et: w.et || now}); toast('Часы закончили. Выбери тренировку и впиши веса'); }
  else toast('Начало с часов не пришло. Время впиши сама');
}

// ===== Фигура =====
const NORM = {bust: 90, under: 74, waist: 68, hips: 97, thigh: 56, calf: 36};
function filled(i) { // замер i: пропуски берём из соседних замеров, иначе из средних пропорций
  const g = k => { for (let j = i; j >= 0; j--) if (B[j][k] != null) return B[j][k]; for (let j = i + 1; j < B.length; j++) if (B[j][k] != null) return B[j][k]; return null; };
  const h = P.h || 168, w = B.length ? g('kg') : null, bmi = w ? w / (h / 100) ** 2 : 21.5, o = {h, bmi};
  for (const k in NORM) { const v = B.length ? g(k) : null; o[k] = v != null ? v : NORM[k] * h / 168 * Math.sqrt(bmi / 21.5); }
  return o;
}
const boost = d => d * (1 + 2.2 * Math.exp(-Math.abs(d) / 8)); // небольшую разницу иначе не видно
const rawAt = (i, k) => { for (let j = i; j >= 0; j--) if (B[j][k] != null) return B[j][k]; return null; };
function person(i) { const a = filled(0), b = i > 0 ? filled(i) : a, o = {h: a.h, bmi: Math.max(15, a.bmi + (b.bmi - a.bmi) * 1.6)}; for (const k in NORM) o[k] = Math.max(NORM[k] * .62, a[k] + boost(b[k] - a[k])); return o; }
function figure() {
  const n = B.length, i = at == null ? n - 1 : Math.min(at, n - 1), two = duo && n > 1;
  Figure.show(two ? person(0) : person(i), two ? person(Math.max(1, i)) : null);
  const c = $('#calls'); if (!c) return;
  c.innerHTML = two || !n ? '' : [['kg', 'l', '9%'], ['waist', 'l', '43%'], ['bust', 'r', '26%'], ['hips', 'r', '49%']].map(([k, s, y]) => { const v = rawAt(i, k); return v == null ? '' : `<div class="call ${s}" style="top:${y}"><b>${kg(v)}</b><span>${BODY.find(b => b[0] === k)[1].toLowerCase()}</span></div>`; }).join('');
  $('#when').innerHTML = !n ? '' : two ? `<span>${brief(B[0].d)}</span><span>${brief(B[Math.max(1, i)].d)}</span>` : `<span>${nice(B[i].d)}</span>`;
}

// ===== Экраны =====
const badge = t => `<span class="b k${t}">${t === 'c' ? 'К' : t}</span>`;
const hour = () => { const h = new Date().getHours(); return h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер'; };
function vHome() {
  const now = new Date(), mon = new Date(now); mon.setDate(now.getDate() - (now.getDay() + 6) % 7);
  const l = W.filter(r => r.t !== 'c').pop(), nx = l ? l.t % 3 + 1 : 1, d = local.get('fd_draft'), T = d ? d.t : nx, day = acts.day0, wt = watch();
  const wk = [...Array(7)].map((_, i) => { const x = new Date(mon); x.setDate(mon.getDate() + i); return iso(x); });
  const inW = W.filter(r => r.d >= wk[0] && r.d <= wk[6]), c = inW.filter(r => r.t === 'c').length;
  return `<p class="mute">${now.toLocaleDateString('ru-RU', {weekday: 'long', day: 'numeric', month: 'long'})}</p><h1>${hour()}</h1>
  <section class="hero"><h2>${title(T)}</h2><p class="mute" style="margin-top:8px">${d ? d.st ? (d.et ? 'Закончена, ' : 'Идёт ') + tick(d) : 'Не сохранена, ' + nice(d.d) : day ? 'За ' + nice(day) : wt ? (wt.et ? 'По часам ' : 'Часы считают ') + tick(wt) : 'Сегодня по программе'}</p>
  ${d ? '<button class="gold" data-a="resume">Продолжить</button>' : `<button class="gold" data-a="start" data-v="${nx}">${day || wt ? 'Записать тренировку' : 'Начать тренировку'}</button>`}</section>
  ${d ? '<button class="txt" data-a="dropDraft" style="margin-top:6px">Отменить тренировку</button>' : `<div class="trio">${[1, 2, 3].filter(t => t !== nx).concat('c').map(t => `<button data-a="start" data-v="${t}">${badge(t)}${t === 'c' ? 'Кардио' : PLAN[t].name.replace(/:.*/, '')}</button>`).join('')}</div>`}
  <div class="card"><div class="row"><h3>Неделя</h3><span class="mute">силовые ${inW.length - c}/3, кардио ${c}/2</span></div><div class="wk">${wk.map((x, i) => { const r = inW.filter(r => r.d === x), t = (r.find(r => r.t !== 'c') || r[0] || {}).t; return `<div>${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][i]}<i class="${t ? 'k' + t : ''} ${x === today() ? 'now' : ''}">${t === 'c' ? 'К' : t || ''}</i></div>`; }).join('')}</div></div>`;
}

function setCells(id) {
  const x = form.e[id], p = last(id, form.d);
  return x.s.map((s, i) => { const q = p && p.s[Math.min(i, p.s.length - 1)]; return `<div class="set ${num(s[0]) != null ? 'on' : ''}"><small>${i + 1}</small><input class="w" id="w-${id}-${i}" data-f="w" data-id="${id}" data-i="${i}" inputmode="decimal" maxlength="6" autocomplete="off" aria-label="Вес, подход ${i + 1}" value="${esc(s[0])}" placeholder="${q ? kg(q[0]) : 'вес'}"><input class="r" id="r-${id}-${i}" data-f="r" data-id="${id}" data-i="${i}" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="Повторения, подход ${i + 1}" value="${esc(s[1])}" placeholder="раз"></div>`; }).join('');
}
const fillLabel = id => last(id, form.d) ? 'Как в прошлый раз' : 'Заполнить по первому';
function vForm() {
  const f = form;
  const body = f.t === 'c' ? '' : PLAN[f.t].blocks.map(([b, xs]) => `<div class="card"><p class="mute" style="margin-bottom:12px">${b}</p>${xs.map(([id, n, tools]) => {
    const x = f.e[id], p = last(id, f.d);
    return `<section class="ex"><div class="row"><h3>${n}</h3>${p ? `<span class="pill">${brief(p.d)}: ${rangeText(p)}</span>` : ''}</div>
    ${tools ? `<div class="seg">${[...tools].map(q => `<button data-a="tool" data-v="${q}" data-id="${id}" aria-pressed="${x.q === q}">${TOOL[q]}</button>`).join('')}</div>` : ''}
    <div class="sets" id="s-${id}">${setCells(id)}</div>
    <div style="margin-top:6px"><button class="txt" data-a="fill" data-id="${id}">${fillLabel(id)}</button><button class="txt" data-a="more" data-id="${id}" aria-label="Добавить подход: ${n}">+1</button><button class="txt" data-a="less" data-id="${id}" aria-label="Убрать подход: ${n}">−1</button></div></section>`; }).join('')}</div>`).join('');
  return `<button class="txt" data-a="back">Назад</button><div class="row" style="justify-content:flex-start;gap:14px;margin-top:2px">${badge(f.t)}<h1>${title(f.t)}</h1></div>${body}
  <div class="card"><label class="field">Дата<input type="date" id="f-date" value="${f.d}" max="${today()}"></label>${f.st ? '' : `<label class="field">Время, минут<input id="f-min" inputmode="numeric" maxlength="3" value="${esc(f.m)}"></label>`}${f.t === 'c' ? '' : `<label class="field">Кардио, минут<input id="f-cardio" inputmode="numeric" maxlength="3" value="${esc(f.c)}"></label>`}</div>
  <div class="card"><textarea id="f-note" rows="2" maxlength="300" aria-label="Заметка" placeholder="Заметка">${esc(f.n)}</textarea></div>
  ${f.st ? '<button class="txt" data-a="dropDraft" style="margin-top:8px">Отменить тренировку</button>' : ''}
  <div class="bar">${f.st ? `<span class="clock" role="timer">${tick(f)}</span>` : ''}<button class="gold" data-a="save" id="save">${f.st && !f.et ? 'Закончить тренировку' : 'Сохранить'}</button></div>`;
}

function vCal() {
  const y = month.getFullYear(), m = month.getMonth(), n = new Date(y, m + 1, 0).getDate(), off = (month.getDay() + 6) % 7, pre = y + '-' + pad(m + 1);
  const inM = W.filter(r => r.d.startsWith(pre));
  let g = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(x => `<small>${x}</small>`).join('') + '<span></span>'.repeat(off);
  for (let i = 1; i <= n; i++) {
    const d = pre + '-' + pad(i), rs = inM.filter(r => r.d === d), s = rs.find(r => r.t !== 'c'), c = rs.some(r => r.t === 'c');
    g += `<button class="day ${rs.length ? 'has' : ''} ${s ? 'k' + s.t : c ? 'kc' : ''} ${d === today() ? 'now' : ''} ${d === sel ? 'sel' : ''}" data-a="day" data-v="${d}" aria-label="${nice(d)}${rs.map(r => ', ' + title(r.t)).join('')}">${i}${s && c ? '<u></u>' : ''}</button>`;
  }
  const rs = W.filter(r => r.d === sel), mb = B.find(r => r.d === sel);
  return `<h1>Календарь</h1><div class="card"><div class="row"><button class="txt" data-a="mon" data-v="-1" style="margin:0">Раньше</button><h3>${month.toLocaleDateString('ru-RU', {month: 'long', year: 'numeric'}).replace(' г.', '')}</h3><button class="txt" data-a="mon" data-v="1" style="margin:0">Позже</button></div>
  <div class="cal nums">${g}</div><div class="key">${[1, 2, 3, 'c'].map(t => `<span><i class="k${t}"></i>${['', 'Ноги 1', 'Верх', 'Ноги 3'][t] || 'Кардио'}</span>`).join('')}</div></div>
  <h2 style="margin-top:26px">${nice(sel)}</h2>${rs.map(r => `<div class="card"><div class="row" style="justify-content:flex-start">${badge(r.t)}<div><h3>${title(r.t)}</h3><p class="mute">${[r.m ? span(r.m) : '', r.t !== 'c' && r.c ? 'кардио ' + r.c + ' мин' : ''].filter(Boolean).join(', ')}</p></div></div>
  ${r.t === 'c' ? '' : '<div style="margin-top:10px">' + exOf(r.t).filter(x => r.e[x[0]]).map(x => `<div class="li">${x[1]}<b>${setText(r.e[x[0]])}</b></div>`).join('') + '</div>'}${r.n ? `<p class="mute" style="margin-top:8px">${esc(r.n)}</p>` : ''}
  <button class="txt" data-a="edit" data-v="${idW(r)}">Изменить</button><button class="txt" data-a="del" data-v="${idW(r)}">Удалить</button></div>`).join('')}${mb ? `<div class="card"><h3>Замеры</h3><p class="mute">${BODY.filter(b => mb[b[0]] != null).map(b => b[1].toLowerCase() + ' ' + kg(mb[b[0]])).join(', ')}</p></div>` : ''}${rs.length || mb ? '' : '<p class="mute" style="margin-top:6px">Записей нет.</p>'}${sel <= today() ? `<button class="txt" data-a="pick">Добавить тренировку за этот день</button>` : ''}`;
}

// ===== Динамика: веса по датам рядом, время тренировок =====
const seen = 12, tail = (id = '') => setTimeout(() => $$('.cmp').forEach(x => x.scrollLeft = 1e4));
function bars(v) { const hi = Math.max(...v), lo = Math.min(...v), b = Math.max(0, lo - Math.max((hi - lo) * .9, hi * .18)); return v.map(x => hi === b ? 34 : 14 + (x - b) / (hi - b) * 48); }
function vProg() {
  const R = W.filter(r => r.t === prog), tm = R.filter(r => r.m).slice(-seen), tb = tm.length ? bars(tm.map(r => r.m)) : [];
  const time = tm.length ? `<div class="card"><div class="row"><h3>Время</h3><span class="pill">в среднем ${span(Math.round(tm.reduce((a, r) => a + r.m, 0) / tm.length))}</span></div><div class="cmp">${tm.map((r, i) => `<div class="col ${i === tm.length - 1 ? 'z' : ''}"><div class="v"><b>${r.m < 60 ? r.m : Math.floor(r.m / 60) + ':' + pad(r.m % 60)}</b><i style="height:${tb[i]}px"></i></div><p>${brief(r.d)}</p></div>`).join('')}</div></div>` : '';
  const ex = prog === 'c' ? '' : exOf(prog).map(([id, n]) => {
    const H = R.filter(r => r.e[id]).slice(-seen).map(r => ({d: r.d, ...r.e[id]})); if (!H.length) return '';
    const v = H.map(topSet), b = bars(v), z = H.length - 1, d = z && H[z].q === H[z - 1].q ? v[z] - v[z - 1] : null;
    return `<div class="card"><div class="row"><h3>${n}</h3>${d == null ? '' : `<span class="pill ${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d ? signed(d) : 'без изменений'}</span>`}</div><div class="cmp">${H.map((x, i) => `<div class="col ${i === z ? 'z' : ''}"><div class="v"><b>${kg(v[i])}${times2(x)}</b><i style="height:${b[i]}px"></i></div><p>${brief(x.d)}</p><ol>${x.s.map((s, j) => { const o = i && H[i - 1].q === x.q && H[i - 1].s[j]; return `<li class="${o && s[0] > o[0] ? 'up' : o && s[0] < o[0] ? 'dn' : ''}">${kg(s[0])}</li>`; }).join('')}</ol></div>`).join('')}</div></div>`; }).join('');
  tail();
  return `<h1>Динамика</h1><div class="seg">${[[1, 'Ноги 1'], [2, 'Верх'], [3, 'Ноги 3'], ['c', 'Кардио']].map(p => `<button data-a="prog" data-v="${p[0]}" aria-pressed="${prog === p[0]}">${p[1]}</button>`).join('')}</div>${ex + time || '<div class="card"><h2>Пока пусто</h2><p class="mute" style="margin-top:6px">После первой тренировки здесь появятся веса и время, после второй их можно будет сравнить.</p></div>'}
  ${W.length || B.length ? '<button class="txt" data-a="copy" style="margin-top:12px">Скопировать все записи</button>' : ''}`;
}
function chart(p, name) {
  const Wd = 340, H = 180, L = 40, R = 16, T = 26, Bt = 28, all = p.map(x => x[1]);
  let lo = Math.min(...all), hi = Math.max(...all); const g = Math.max((hi - lo) * .15, 1); lo = Math.max(0, lo - g); hi += g;
  const a = +parse(p[0][0]), b = +parse(p[p.length - 1][0]), X = d => a === b ? (L + Wd - R) / 2 : L + 8 + (parse(d) - a) / (b - a) * (Wd - L - R - 16), Y = k => T + (hi - k) / (hi - lo) * (H - T - Bt);
  const tx = (x, y, s, an, st) => `<text x="${x}" y="${y}" text-anchor="${an}" font-size="13" ${st || 'fill="#6a5f56"'}>${s}</text>`, z = p[p.length - 1], c = p.length > 25 ? 2.5 : 4.5;
  return `<svg viewBox="0 0 ${Wd} ${H}" width="100%" role="img" aria-label="${name}: с ${kg(p[0][1])} до ${kg(z[1])}">${[lo, (lo + hi) / 2, hi].map(k => `<line x1="${L}" x2="${Wd - R}" y1="${Y(k)}" y2="${Y(k)}" stroke="#e2dad0"/>` + tx(L - 8, Y(k) + 4, n1(k), 'end')).join('')}
  <polyline points="${p.map(x => X(x[0]) + ',' + Y(x[1])).join(' ')}" fill="none" stroke="#8b6239" stroke-width="2.5" stroke-linejoin="round"/>${p.map(x => `<circle cx="${X(x[0])}" cy="${Y(x[1])}" r="${c}" fill="#8b6239"><title>${nice(x[0])}: ${kg(x[1])}</title></circle>`).join('')}
  ${tx(Math.min(X(z[0]), Wd - R - 4), Y(z[1]) - 11, kg(z[1]), a === b ? 'middle' : 'end', 'fill="#1e1815" font-weight="600"')}${a === b ? tx(X(z[0]), H - 6, brief(z[0]), 'middle') : tx(L + 8, H - 6, brief(p[0][0]), 'start') + tx(Wd - R, H - 6, brief(z[0]), 'end')}</svg>`;
}

function vBody() {
  const n = B.length, mt = BODY.find(b => b[0] === metric), p = B.filter(r => r[metric] != null).map(r => [r.d, r[metric]]), i = at == null ? n - 1 : at;
  return `<h1>Замеры</h1>${n > 1 ? `<div class="seg"><button data-a="duo" data-v="" aria-pressed="${!duo}">Сейчас</button><button data-a="duo" data-v="1" aria-pressed="${duo}">Было и стало</button></div>` : ''}
  <section id="stage"><div id="load">Девушка собирается<i><u></u></i></div><div id="calls"></div><div class="when" id="when"></div></section>
  ${n > 1 ? `<input type="range" id="srange" min="${duo ? 1 : 0}" max="${n - 1}" value="${Math.max(duo ? 1 : 0, i)}" step="1" aria-label="Дата замера">${duo ? '<p class="mute">Разница на фигуре усилена, чтобы её было видно</p>' : ''}` : ''}
  <button class="gold" data-a="mnew">${n ? 'Записать замеры' : 'Записать первые замеры'}</button>
  ${n ? `<div class="card"><div class="scroll" style="margin-top:0" tabindex="0" role="region" aria-label="Таблица замеров"><table><thead><tr><th>Дата</th>${BODY.map(b => `<th>${b[1]}</th>`).join('')}</tr></thead><tbody>${B.map((r, i) => `<tr><td><button class="txt" data-a="medit" data-v="${idB(r)}" aria-label="Изменить замер ${nice(r.d)}">${brief(r.d)}</button><small>${r.d.slice(0, 4)}</small></td>${BODY.map(([k]) => { const q = i ? rawAt(i - 1, k) : null; return `<td>${r[k] == null ? '—' : kg(r[k])}<small>${r[k] != null && q != null && r[k] !== q ? signed(r[k] - q) : ''}</small></td>`; }).join('')}</tr>`).reverse().join('')}</tbody></table></div></div>
  <div class="card"><div class="row"><h2>${mt[1]}</h2>${p.length > 1 ? `<span class="pill">${signed(p[p.length - 1][1] - p[0][1])} с начала</span>` : ''}</div><div class="chips">${BODY.map(b => `<button data-a="metric" data-v="${b[0]}" aria-pressed="${metric === b[0]}">${b[1]}</button>`).join('')}</div>${p.length ? chart(p, mt[1]) : '<p class="mute">Ещё не записано</p>'}</div>` : ''}`;
}
function vMForm() {
  const f = mform, i = B.filter(r => r.d < f.d && idB(r) !== f.old).pop() || {};
  return `<button class="txt" data-a="back">Назад</button><h1>${f.old ? 'Исправить замеры' : 'Новые замеры'}</h1><div class="card"><label class="field">Дата<input type="date" id="m-date" value="${f.d}" max="${today()}"></label>${BODY.map(b => `<label class="field">${b[1]}<input id="m-${b[0]}" data-m="${b[0]}" inputmode="decimal" maxlength="6" autocomplete="off" value="${esc(f.v[b[0]] ?? '')}" placeholder="${i[b[0]] != null ? kg(i[b[0]]) : ''}"></label>`).join('')}<label class="field">Рост<input id="m-h" data-m="h" inputmode="decimal" maxlength="5" autocomplete="off" value="${esc(f.v.h ?? '')}"></label></div>
  <button class="gold" data-a="msave">Сохранить замеры</button>${f.old ? `<button class="txt" data-a="mdel" data-v="${f.old}">Удалить этот замер</button>` : ''}`;
}

function render(top) {
  document.body.className = form || mform ? 'forming' : '';
  $('#view').innerHTML = form ? vForm() : mform ? vMForm() : {home: vHome, cal: vCal, prog: vProg, body: vBody}[tab]();
  $$('nav button').forEach(b => b.dataset.v === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const st = $('#stage'); if (st) { figure(); Figure.mount(st); }
  if (tv('6.1')) form || mform ? tg.BackButton.show() : tg.BackButton.hide();
  if (top) scrollTo(0, 0);
}
setInterval(() => $$('[data-clock]').forEach(x => x.textContent = clock(Date.now() - x.dataset.clock)), 500);
let born = performance.now();
function loaded() {
  ready = true; setTimeout(() => { const d = resume.data; if (d && (d.form || d.mform)) { form = d.form; mform = d.mform; tab = d.tab; } fromWatch(); render(true); }, Math.max(0, (resume.data ? 0 : 1500) - (performance.now() - born)));
}

// ===== Действия =====
function blank(t, d, tpl) {
  const e = {}; for (const [id, , tools] of exOf(t)) { const p = last(id, d); e[id] = {q: tools ? (p && tools.includes(p.q) ? p.q : tools[0]) : '', s: [...Array(p ? p.s.length : 4)].map((_, i) => ['', String(p ? p.s[i][1] : 15)])}; }
  return {t, d, e, c: t === 'c' ? '' : '20', m: '', st: null, n: '', old: null};
}
const cells = id => { $('#s-' + id).innerHTML = setCells(id); saveDraft(); };
async function guard(fn) { if (busy) return; busy = true; $$('.gold').forEach(b => b.disabled = true); try { await fn(); } catch (e) { console.error(e); toast(e && e.code === 'quota_exceeded' ? 'Место в дневнике закончилось' : 'Не сохранилось. Проверь интернет и нажми ещё раз'); } busy = false; $$('.gold').forEach(b => b.disabled = false); }
const acts = {
  tab(v) { tab = v; at = null; acts.day0 = null; if (tv('6.1')) tg.HapticFeedback.selectionChanged(); render(true); },
  async start(v) {
    const t = v === 'c' ? 'c' : Number(v); if (local.get('fd_draft') && !await ask('Незаконченная тренировка удалится. Начать новую?', 'Начать новую')) return;
    form = blank(t, acts.day0 || today()); if (!acts.day0) { const w = watch(); form.st = w ? w.st : Date.now(); form.et = w && w.et || null; local.set('fd_watch', null); } acts.day0 = null; saveDraft(); render(true);
  },
  resume() { form = local.get('fd_draft'); render(true); },
  async dropDraft() { if (await ask('Отменить тренировку? Записанные веса пропадут.', 'Отменить тренировку')) { form = null; local.set('fd_draft', null); render(true); } },
  back() { if (busy) return; form = mform = null; render(true); },
  tool(v, id) { form.e[id].q = v; saveDraft(); const y = scrollY; render(); scrollTo(0, y); },
  fill(v, id) {
    const x = form.e[id], p = last(id, form.d);
    if (p) { x.s = p.s.map(s => [kg(s[0]), String(s[1])]); if (p.q) x.q = p.q; saveDraft(); const y = scrollY; render(); return scrollTo(0, y); }
    if (num(x.s[0][0]) == null) { $('#w-' + id + '-0').focus(); return toast('Впиши вес первого подхода'); }
    x.s = x.s.map(s => num(s[0]) == null ? [...x.s[0]] : s); cells(id);
  },
  more(v, id) { const s = form.e[id].s; if (s.length < 8) { s.push(['', s[s.length - 1][1]]); cells(id); } },
  less(v, id) { const s = form.e[id].s; if (s.length > 1) { s.pop(); cells(id); } },
  save() {
    const f = form, r = {k: 'w', d: f.d, t: f.t, e: {}, c: 0, m: 0, n: f.n.trim()};
    if (!f.d || f.d > today()) return toast('Проверь дату: она пустая или в будущем');
    for (const [id, n] of exOf(f.t)) {
      const s = []; for (const [i, x] of f.e[id].s.entries()) { if (String(x[0]).trim() === '') continue; const w = num(x[0]), q = num(x[1]); if (w == null || !q || q % 1) { $(`#${w == null ? 'w' : 'r'}-${id}-${i}`).focus(); return toast(`Проверь подход ${i + 1}: ${n}`); } s.push([w, q]); }
      if (s.length) r.e[id] = {q: f.e[id].q, s};
    }
    if (String(f.c).trim()) { const c = num(f.c); if (c == null || c % 1) return toast('Минуты кардио нужны целым числом'); r.c = c; }
    if (f.st) r.m = Math.max(1, Math.round(((f.et || Date.now()) - f.st) / 60000)); else if (String(f.m).trim()) { const m = num(f.m); if (m == null || m % 1) return toast('Время нужно целым числом минут'); r.m = m; }
    if (f.t === 'c') r.c = r.m;
    if (f.t === 'c' ? !r.m : !Object.keys(r.e).length) return toast(f.t === 'c' ? 'Впиши минуты' : 'Впиши вес хотя бы в одном подходе');
    if (f.st && r.m > 300) { f.m = ''; f.st = null; saveDraft(); render(); $('#f-min').focus(); return toast('Таймер шёл больше 5 часов. Впиши время сама'); }
    guard(async () => {
      const id = idW(r); if (id !== f.old && docs[id] && !await ask('За этот день такая тренировка уже есть. Заменить её?', 'Заменить')) return;
      await put(id, r); if (f.old && f.old !== id) await drop(f.old);
      form = null; local.set('fd_draft', null); tab = 'cal'; sel = r.d; month = parse(r.d); month.setDate(1); render(true); if (tv('6.1')) tg.HapticFeedback.notificationOccurred('success'); toast(r.m ? 'Готово. ' + span(r.m) : 'Тренировка сохранена');
    });
  },
  day(v) { sel = v; const y = scrollY; render(); scrollTo(0, y); },
  mon(v) { month.setMonth(month.getMonth() + Number(v)); render(); },
  pick() { acts.day0 = sel === today() ? null : sel; tab = 'home'; render(true);  },
  async edit(v) {
    if (local.get('fd_draft') && !await ask('Незаконченная запись удалится. Продолжить?', 'Продолжить')) return;
    const r = docs[v]; form = blank(r.t, r.d); form.old = v; form.c = String(r.c || ''); form.m = String(r.m || ''); form.n = r.n || '';
    for (const id in form.e) form.e[id] = r.e[id] ? {q: r.e[id].q, s: r.e[id].s.map(s => [kg(s[0]), String(s[1])])} : {...form.e[id], s: form.e[id].s.map(s => ['', s[1]])};
    local.set('fd_draft', null); render(true);
  },
  async del(v) { if (await ask('Удалить тренировку? Вернуть её не получится.', 'Удалить')) guard(async () => { await drop(v); render(); toast('Тренировка удалена'); }); },
  prog(v) { prog = v === 'c' ? 'c' : Number(v); render(true); },
  metric(v) { const x = $('.chips').scrollLeft, y = scrollY; metric = v; render(); $('.chips').scrollLeft = x; scrollTo(0, y); },
  duo(v) { duo = !!v; const y = scrollY; render(); scrollTo(0, y); },
  mnew() { mform = {d: today(), v: {h: P.h ? kg(P.h) : ''}, old: null}; render(true); },
  medit(v) { const r = docs[v]; mform = {d: r.d, v: {h: P.h ? kg(P.h) : ''}, old: v}; BODY.forEach(b => { if (r[b[0]] != null) mform.v[b[0]] = kg(r[b[0]]); }); render(true); },
  msave() {
    const f = mform, r = {k: 'm', d: f.d}; let h = null, n = 0;
    if (!f.d || f.d > today()) return toast('Проверь дату: она пустая или в будущем');
    for (const [k, l] of [...BODY, ['h', 'Рост']]) { const s = String(f.v[k] ?? '').trim(); if (!s) continue; const v = num(s), q = LIMIT[k]; if (v == null || v < q[0] || v > q[1]) { $('#m-' + k).focus(); return toast(`${l}: нужно число от ${q[0]} до ${q[1]}`); } if (k === 'h') h = v; else { r[k] = v; n++; } }
    if (!n) return toast('Впиши хотя бы один замер');
    guard(async () => {
      const id = idB(r); if (id !== f.old && docs[id] && !await ask('Замеры за этот день уже есть. Заменить?', 'Заменить')) return;
      if (h && h !== P.h) await put('p', {k: 'p', h});
      await put(id, r); if (f.old && f.old !== id) await drop(f.old);
      mform = null; tab = 'body'; at = null; render(true); toast('Замеры сохранены');
    });
  },
  async mdel(v) { if (await ask('Удалить этот замер? Вернуть его не получится.', 'Удалить')) guard(async () => { await drop(v); mform = null; at = null; render(true); toast('Замер удалён'); }); },
  async copy() {
    const s = [...W.map(r => `${r.d}\t${title(r.t)}\t${exOf(r.t).filter(x => r.e[x[0]]).map(x => `${x[1]}${r.e[x[0]].q ? ' (' + TOOL[r.e[x[0]].q] + ')' : ''}: ${r.e[x[0]].s.map(s => kg(s[0]) + '×' + s[1]).join(', ')}`).join('; ')}\tвремя ${r.m || 0} мин\tкардио ${r.c || 0} мин\t${r.n || ''}`), ...B.map(r => `${r.d}\tЗамеры\t${BODY.filter(b => r[b[0]] != null).map(b => b[1] + ' ' + kg(r[b[0]])).join('; ')}`)].join('\n');
    try { await navigator.clipboard.writeText(s); toast('Скопировано'); } catch (e) { toast('Браузер не дал скопировать'); }
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) acts[b.dataset.a](b.dataset.v, b.dataset.id); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'srange') { at = Number(t.value); figure(); }
  else if (mform && t.dataset.m) mform.v[t.dataset.m] = t.value;
  else if (form && t.dataset.f) { form.e[t.dataset.id].s[t.dataset.i][t.dataset.f === 'w' ? 0 : 1] = t.value; t.parentNode.classList.toggle('on', num(form.e[t.dataset.id].s[t.dataset.i][0]) != null); saveDraft(); }
  else if (form && t.id === 'f-cardio') { form.c = t.value; saveDraft(); }
  else if (form && t.id === 'f-min') { form.m = t.value; saveDraft(); }
  else if (form && t.id === 'f-note') { form.n = t.value; saveDraft(); }
});
document.addEventListener('change', e => { const t = e.target; if (!t.value) return; if (form && t.id === 'f-date') { form.d = t.value; saveDraft(); render(); } if (mform && t.id === 'm-date') { mform.d = t.value; render(); } });
document.addEventListener('focusin', e => { if (e.target.matches('.set input')) e.target.select(); });

// ===== Запуск =====
const resume = {data: null}, hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({form, mform, tab}));
function boot(d) { resume.data = d && d.tab ? d : null; born = performance.now(); open().catch(e => { console.error(e); trouble(); }); }
if (inTg) {
  tg.ready(); tg.expand(); if (tv('6.1')) { tg.setHeaderColor('#f3eee7'); tg.setBackgroundColor('#e8e2d9'); tg.BackButton.onClick(() => acts.back()); } if (tv('7.7')) tg.disableVerticalSwipes();
}
hot && hot.ready ? hot.ready(boot) : boot(hot && hot.data);
