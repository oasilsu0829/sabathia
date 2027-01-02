// WS Task 화면(2026-12-29 사용자 결정: Daily-boxing과 따로). 학원별 숙제 목록 + 위에 흐르는 라벨(장식).
// /api/tasks 를 읽고, 범위 답·여기까지·끝냈다를 바로 저장한다. 시간에 놓는 일은 Daily-boxing(box.js)이 맡는다.
import { isLate, dueLabel, daysTo, subj, byAcademy, parseAdd } from './tasks.js?v=3';
import { openBox } from './week.js?v=85';

const KST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nameOf = (t) => [t.book, t.title].filter(Boolean).join(' ') || '숙제';
const rowHtml = () => '<div class="row"><input name="book" placeholder="교재" aria-label="교재" list="bks" autocomplete="off"><input name="title" placeholder="단원" aria-label="단원이나 내용" autocomplete="off"><input name="from" placeholder="시작 번호" aria-label="시작 번호" inputmode="numeric" autocomplete="off"><input name="to" placeholder="끝 번호" aria-label="끝 번호" inputmode="numeric" autocomplete="off"></div>';
// 여기서 넣은 숙제의 아이디에는 넣은 시각이 들어 있다(t-me-<36진수 ms>-n)
const madeOn = (id) => { const m = /^t-me-([a-z0-9]+)-/.exec(id); return m ? KST.format(parseInt(m[1], 36)) : ''; };
const ERR = '<p class="err" role="alert"></p>';

export function mountTask({ el, nowMs, onNeed }) {
  let TASKS = [], CTX = { academies: [], books: [] }, today = KST.format(nowMs()), seq = 0, tapeKey = '', undoT;
  el.innerHTML = '<div class="tape" aria-hidden="true"><div></div></div><form class="add"><div class="ln"><textarea name="t" rows="1" maxlength="600" autocomplete="off" enterkeyhint="done" aria-label="숙제 추가" placeholder="숙제 추가: 수학 유인물 1-40 금요일까지"></textarea><button class="b" hidden>추가</button></div><div class="rd" role="status"></div></form><div class="list"><p class="none">숙제를 불러오는 중</p></div>';
  const tapeEl = el.querySelector('.tape div'), list = el.querySelector('.list'), sum = document.getElementById('tkSum');
  const msgEl = document.createElement('p'); msgEl.className = 'tk-msg'; msgEl.setAttribute('role', 'status'); document.getElementById('stage').append(msgEl);
  const dday = (t) => { const n = daysTo(today, t.due); return n === 0 ? 'D-DAY' : n > 0 ? 'D-' + n : 'D+' + -n; };

  async function send(body) {
    try {
      const r = await fetch('/api/tasks', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) return j;
      return { ok: false, error: r.status === 401 ? '잠겨 있어요. WS를 다시 연 뒤 눌러 주세요' : j.error || '저장하지 못했어요' };
    } catch { return { ok: false, error: '인터넷 연결을 확인해 주세요' }; }
  }

  // 깔끔하게·둥글게(2026-12-30 사용자 요청). 지금 할 것 하나는 고리(한 만큼 차오름)와 함께 크게, 나머지는 동그라미를 누르면 끝나는 줄.
  // 줄은 모두 같은 틀(동그라미 | 이름 | 범위 | 남은 날)이고 마감 순서. 이름을 누르면 나머지 버튼이 열린다
  const UPTO = '<div class="up"><input name="n" inputmode="numeric" placeholder="번호" aria-label="몇 번까지 했는지" autocomplete="off"><span>번까지 했어요</span><button class="b q">저장</button></div>';
  function actsHtml(t, big) {
    const num = t.from_n != null, late = isLate(t, today);
    if (t.status === 'ask') return `${rowHtml()}<div class="ab"><button class="b">저장</button><button type="button" class="b q" data-k="none">없었다</button><button type="button" class="lk" data-k="more">한 줄 더</button></div>`;
    if (t.status === 'done') return '<div class="ab"><button type="button" class="b q" data-k="reopen">되돌리기</button></div>';
    const no = late ? '<button type="button" class="b q" data-k="zero">아직</button>' : '';
    return big ? `<div class="ab"><button type="button" class="b" data-k="done">끝냈다</button>${no}</div>${num ? UPTO : ''}` : `${no ? `<div class="ab">${no}</div>` : ''}${num ? UPTO : ''}${!no && !num ? '<p class="tip">다 했으면 왼쪽 동그라미를 누르세요.</p>' : ''}`;
  }
  const rangeOf = (t) => (t.from_n == null || t.status === 'ask' ? '' : `${Math.min(t.to_n, Math.max(t.from_n, (t.done_n || 0) + 1))}–${t.to_n}번`);   // 남은 번호만
  const formHtml = (t, big) => `<form data-id="${esc(t.id)}">${actsHtml(t, big)}${ERR}</form>`;
  function taskHtml(t) {
    const ask = t.status === 'ask', fin = t.status === 'done', name = ask ? `${t.academy} ${dueLabel(t.assigned)}` : nameOf(t);
    return `<div class="tk ${subj(t.subject)}${fin ? ' fin' : ''}">${ask ? '<span class="ck q">?</span>' : `<button type="button" class="ck" data-k="${fin ? 'reopen' : 'done'}" aria-label="${esc(name)} ${fin ? '되돌리기' : '끝냈다'}"></button>`}<details data-t="${esc(t.id)}"><summary><b>${esc(name)}</b><em>${fin ? '' : rangeOf(t)}</em><span class="dd${!ask && !fin && daysTo(today, t.due) <= 1 ? ' hot' : ''}">${ask || fin ? '' : dday(t)}</span></summary>${formHtml(t)}</details></div>`;
  }
  function headHtml(t) {
    const p = t.from_n == null ? 0 : Math.max(0, (t.done_n || 0) - t.from_n + 1) / (t.to_n - t.from_n + 1), hot = daysTo(today, t.due) <= 1;
    return `<section class="now ${subj(t.subject)}${hot ? ' hot' : ''}"><div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54"/><circle class="on" cx="60" cy="60" r="54" pathLength="100" stroke-dasharray="${(p * 100).toFixed(1)} 100"${p ? '' : ' opacity="0"'}/></svg><strong>${dday(t)}</strong></div><div class="tx"><p><i class="dot"></i>${esc(t.academy)}</p><h2>${esc(nameOf(t))}</h2><p>${[rangeOf(t), isLate(t, today) ? '마감이 지났어요' : dueLabel(t.due) + '까지'].filter(Boolean).join(' · ')}</p></div>${formHtml(t, true)}</section>`;
  }
  const acHtml = (name, cls, items) => `<section class="ac ${cls}"><h3>${cls ? '<i class="dot"></i>' : ''}${esc(name)}</h3>${items.map(taskHtml).join('')}</section>`;

  function draw() {
    const need = TASKS.filter((t) => t.status === 'ask' || isLate(t, today)).length, left = TASKS.filter((t) => t.status !== 'done').length;
    // 다시 그려도 쓰던 글자와 열어 둔 줄은 남긴다
    const keep = new Map([...list.querySelectorAll('form')].map((f) => [f.dataset.id, [...f.querySelectorAll('input')].map((i) => i.value)]));
    const open = new Set([...list.querySelectorAll('details[open]')].map((d) => d.dataset.t));
    const act = document.activeElement, af = list.contains(act) && act.closest('form'), ai = af && act.tagName === 'INPUT' ? [af.dataset.id, [...af.querySelectorAll('input')].indexOf(act)] : null;
    const byDue = (a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id);
    const live = TASKS.filter((t) => t.status === 'open').sort(byDue), asks = TASKS.filter((t) => t.status === 'ask').sort(byDue), fin = TASKS.filter((t) => t.status === 'done');
    const first = live[0], rest = new Map();
    for (const t of live.slice(1)) rest.set(t.academy, [...(rest.get(t.academy) || []), t]);   // 마감 순서라 학원도 가까운 마감 순으로 놓인다
    list.innerHTML = `<datalist id="bks">${[...new Set(TASKS.map((t) => t.book).filter(Boolean))].map((b) => `<option value="${esc(b)}">`).join('')}</datalist>`
      + '<div class="board">' + (first ? headHtml(first) : asks.length ? '' : '<p class="none">남은 숙제가 없어요.</p>')
      + `<div class="cols">${[...rest].map(([n, l]) => acHtml(n, subj(l[0].subject), l)).join('')}${asks.length ? acHtml('숙제 있었나요?', '', asks) : ''}${fin.length ? `<details class="old" data-t="old"><summary>끝낸 숙제 ${fin.length}</summary>${fin.map(taskHtml).join('')}</details>` : ''}</div></div>`;
    for (const f of list.querySelectorAll('form')) {
      const v = keep.get(f.dataset.id); if (!v) continue;
      while (f.querySelector('.row') && f.querySelectorAll('input').length < v.length) f.querySelector('.ab').insertAdjacentHTML('beforebegin', rowHtml());
      f.querySelectorAll('input').forEach((i, n) => { i.value = v[n] || ''; if (ai && ai[0] === f.dataset.id && ai[1] === n) setTimeout(() => i.focus({ preventScroll: true })); });
    }
    for (const d of list.querySelectorAll('details')) if (open.has(d.dataset.t)) d.open = true;
    sum.textContent = left ? `${left}개 남음` : '';
    onNeed(need, TASKS.filter((t) => t.source === 'me' && madeOn(t.id) === today).length); tape(byAcademy(TASKS.filter((t) => t.status === 'open'), today));
  }
  // 한 벌이 화면보다 짧으면 되풀이해 채우고, 똑같은 두 벌을 이어 끊김 없이 돈다. 초당 50px
  function tape(g) {
    const key = JSON.stringify(g.map((x) => [x.name, x.left, x.items.map((t) => [nameOf(t), t.status, dday(t)])])) + innerWidth;
    if (key === tapeKey) return; tapeKey = key;
    const unit = g.map((x) => `<span class="l ${subj(x.subject)}"><i class="dot"></i>${esc(x.name)}<em>${x.left}</em></span>` + x.items.filter((t) => t.status !== 'done').map((t) => `<span>${esc(t.status === 'ask' ? dueLabel(t.assigned) + ' 확인' : nameOf(t))}<em>${dday(t)}</em></span>`).join('')).join('') || '<span class="l s-etc"><i class="dot"></i>TASK<em>0</em></span><span>남은 숙제 없음</span>';
    tapeEl.innerHTML = `<p>${unit}</p>`;
    const n = Math.max(1, Math.ceil(innerWidth / Math.max(1, tapeEl.firstElementChild.offsetWidth))), p = `<p>${unit.repeat(n)}</p>`;
    tapeEl.innerHTML = p + p; tapeEl.style.setProperty('--d', Math.round(tapeEl.firstElementChild.offsetWidth / 50) + 's');
  }

  async function load() {
    const my = ++seq; today = KST.format(nowMs());
    try {
      const r = await fetch('/api/tasks?date=' + today, { cache: 'no-store', credentials: 'same-origin' });
      if (!r.ok) throw r.status;
      const j = await r.json(); if (my !== seq) return;
      TASKS = j.items || []; CTX = { academies: j.academies || [], books: j.books || [] }; draw();
    } catch (e) {
      if (my !== seq || TASKS.length) return;
      list.innerHTML = `<p class="none">${e === 401 || e === 503 ? '잠겨 있어요. WS를 다시 열어 주세요.' : '숙제를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'}</p>`;
    }
  }
  function msg(t, id) {
    clearTimeout(undoT); msgEl.textContent = t || ''; if (!t) return;
    if (id) { const b = document.createElement('button'); b.type = 'button'; b.textContent = '되돌리기'; b.onclick = async () => { const j = await send(typeof id === 'string' ? { op: 'reopen', id } : id); msg(j.ok ? '' : j.error); if (j.ok) load(); }; msgEl.append(' ', b); }
    undoT = setTimeout(() => msg(''), 8000);
  }
  async function answer(f, body) {
    if (f.dataset.busy) return; f.dataset.busy = 1; const id = f.dataset.id;
    const er = f.querySelector('.err'); er.textContent = '';
    const j = await send({ id: f.dataset.id, ...body }); delete f.dataset.busy;
    if (!j.ok) { er.textContent = j.error; return; }
    f.querySelectorAll('input').forEach((i) => { i.value = ''; });
    // 끝낸 것이 줄이 그어진 채 잠깐 보인 뒤 다음 숙제로 바뀐다(바로 바뀌면 안 눌린 것처럼 보이고, 두 번 누르면 다음 숙제까지 끝난다)
    const box = f.closest('.now,.tk');
    if (body.op === 'done' && box) { box.classList.add('did'); const n = box.querySelector('strong,.dd'); if (n) n.textContent = '완료'; await new Promise((ok) => setTimeout(ok, 900)); }
    await load();
    if (body.op === 'none' || body.op === 'done') msg(body.op === 'none' ? '숙제 없음으로 저장했어요.' : '끝낸 숙제로 저장했어요.', id);
  }
  list.addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target;
    if (!f.querySelector('.row')) {
      const n = f.elements.n ? f.elements.n.value.trim() : '';
      if (!n) { f.querySelector('.err').textContent = '몇 번까지 했는지 넣어 주세요'; return; }
      return answer(f, { op: 'upto', n });
    }
    answer(f, { op: 'fill', items: [...f.querySelectorAll('.row')].map((r) => Object.fromEntries([...r.querySelectorAll('input')].map((i) => [i.name, i.value.trim()]))) });
  });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    const f = b.closest('form') || b.closest('.tk').querySelector('form'), k = b.dataset.k;
    if (k === 'more') { f.querySelector('.ab').insertAdjacentHTML('beforebegin', rowHtml()); return; }
    answer(f, k === 'zero' ? { op: 'upto', n: 0 } : { op: k });
  });
  document.querySelector('[data-tk="box"]').addEventListener('click', () => openBox(today, load));
  // 한 줄로 숙제 추가. 치는 동안 어떻게 읽었는지 아래에 보이고, 학원을 못 읽었을 때만 고르게 한다
  const addF = el.querySelector('.add'), addI = addF.elements.t, rd = addF.querySelector('.rd'); let pick = '', addErr = '', many = false;
  function readAdd() {
    // 줄마다 따로 읽는다: 다른 학원의 마감이 옮겨 붙지 않게. 학원을 안 쓴 줄은 바로 윗줄 학원
    const l = [];
    for (const ln of addI.value.split('\n')) for (const x of parseAdd(ln, { today, academies: CTX.academies, books: CTX.books })) {
      const p = l[l.length - 1]; if (!x.academy && p && p.academy) { x.academy = p.academy; x.subject = p.subject; x.due = x.due || p.due; }
      l.push(x);
    }
    for (const x of l) {
      if (!x.academy && pick) { const a = CTX.academies.find((a) => a.name === pick); x.academy = pick; x.subject = a ? a.subject : ''; }
      // 이 학원에 '숙제 있었나요?'가 하나뿐이면 그 답으로 채운다. 마감을 안 썼으면 그 수업의 다음 수업 날, 없으면 일주일 뒤
      const as = TASKS.filter((t) => t.status === 'ask' && t.academy === x.academy); x.ask = as.length === 1 ? as[0] : null;
      if (!x.due) x.due = x.ask ? x.ask.due : new Date(Date.parse(today + 'T00:00:00Z') + 7 * 864e5).toISOString().slice(0, 10);
    }
    return l;
  }
  function showAdd() {
    const l = readAdd(), bt = addF.querySelector('.b'); bt.hidden = many ? !l.length : !addI.value.trim(); bt.textContent = l.length > 1 ? `${l.length}개 추가` : '추가';
    addF.classList.toggle('many', many); addI.enterKeyHint = many ? 'enter' : 'done'; addI.style.height = ''; if (many || addI.value.includes('\n')) addI.style.height = Math.max(addI.scrollHeight, many ? 128 : 0) + 'px';
    rd.innerHTML = l.map((x) => `<p class="${subj(x.subject)}">${x.academy ? `<i class="dot"></i>${esc(x.academy)} · ` : ''}<b>${esc(nameOf(x))}</b>${x.from == null ? '' : ` ${x.from}–${x.to}번`} · ${dueLabel(x.due)}까지${x.ask ? ` · ${dueLabel(x.ask.assigned)} 수업 숙제` : ''}</p>`).join('')
      + (l.some((x) => !x.academy) || pick ? `<div class="pk">${[...CTX.academies.map((a) => a.name), '그 밖'].map((n) => `<button type="button" data-ac="${esc(n)}" aria-pressed="${pick === n}">${esc(n)}</button>`).join('')}</div>` : '') + (addErr ? `<p class="err" role="alert">${esc(addErr)}</p>` : '');
  }
  // 여러 줄로 넣는 동안은 Enter가 줄바꿈, 한 줄이면 바로 추가
  addI.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && (many ? e.ctrlKey || e.metaKey : !e.shiftKey)) { e.preventDefault(); addF.requestSubmit(); } });
  // 저녁 오늘 화면에서 온다: 오늘 수업한 학원을 한 줄씩 써 두고 첫 줄 끝에서 시작. 비워 둔 줄은 들어가지 않는다
  async function openMany(titles) {
    many = true; showAdd(); addI.focus({ preventScroll: true });
    if (!CTX.academies.length) await load();
    if (!addI.value.trim()) {
      const ns = [...new Set(titles.map((t) => { const a = CTX.academies.find((a) => t.includes(a.name) || (a.match_title || '').split('|').some((w) => w && t.includes(w))); return a && a.name; }).filter(Boolean))];
      addI.value = ns.map((n) => n + ' ').join('\n'); const p = ns.length ? ns[0].length + 1 : 0; addI.setSelectionRange(p, p); showAdd();
    }
  }
  addI.addEventListener('input', () => { addErr = ''; if (!addI.value.trim()) pick = ''; showAdd(); });
  addI.addEventListener('blur', () => { if (many && !addI.value.trim()) { many = false; showAdd(); } });
  rd.addEventListener('click', (e) => { const b = e.target.closest('[data-ac]'); if (b) { pick = pick === b.dataset.ac ? '' : b.dataset.ac; addErr = ''; showAdd(); addI.focus(); } });
  addF.addEventListener('submit', async (e) => {
    e.preventDefault(); const l = readAdd(); if (!l.length || addF.dataset.busy) return;
    if (l.some((x) => !x.academy)) { addErr = '어느 학원 숙제인지 골라 주세요'; return showAdd(); }
    if (l.length > 8) { addErr = '한 번에 8개까지 넣을 수 있어요'; return showAdd(); }
    addF.dataset.busy = 1;
    const j = await send({ op: 'add', items: l.map((x) => ({ academy: x.academy, subject: x.subject, book: x.book, title: x.title, from: x.from, to: x.to, due: x.due, ask: x.ask ? x.ask.id : '' })) });
    delete addF.dataset.busy;
    if (!j.ok) { addErr = j.error; return showAdd(); }
    addI.value = ''; pick = ''; many = false; showAdd(); await load();
    msg(j.ids.length > 1 ? `숙제 ${j.ids.length}개를 추가했어요.` : '숙제를 추가했어요.', { op: 'unadd', ids: j.ids, asks: j.asks });
  });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (TASKS.length) draw(); }, 150); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  load();
  return { load, many: openMany };
}
