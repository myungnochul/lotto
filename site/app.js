import { BALL_COLORS, ballColor, createDrum } from './drum.js';
import { compare, describe, drawnRound, generate, parseDraws, parseSix, stats } from './lotto.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ball = (n) => `<span class="ball" style="--c:${ballColor(n)}">${n}</span>`;
const balls = (list) => `<div class="balls">${list.map(ball).join('')}</div>`;
const drawBalls = (d) => `<div class="balls">${d.numbers.map(ball).join('')}<span class="muted">+</span>${ball(d.bonus)}</div>`;

const PICKS_KEY = 'lotto-free-picks';
const MAX_PICKS = 10;
const PER_PAGE = 12;

let draws = [];
let strategy = 'random';
let page = 1;
const drum = createDrum($('drum'));

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 3500);
}

// ---------- 보관함 (이 브라우저에만 저장) ----------
function readPicks() {
  try {
    const list = JSON.parse(localStorage.getItem(PICKS_KEY));
    // 저장 공간은 사용자가 바꿀 수 있으므로 형식이 맞는 것만 쓴다.
    return Array.isArray(list) ? list.filter((p) => Number.isInteger(p?.round) && Array.isArray(p.numbers) && parseSix(p.numbers.join(' '))) : [];
  } catch {
    return [];
  }
}
function writePicks(list) {
  try {
    localStorage.setItem(PICKS_KEY, JSON.stringify(list));
    return true;
  } catch {
    toast('이 브라우저에서는 저장할 수 없습니다. 비공개 창인지 확인해 주세요.');
    return false;
  }
}
function renderPicks() {
  const picks = readPicks();
  $('pickList').innerHTML = picks.length
    ? `<div class="card"><p class="muted">${picks.length}개 저장됨 (최대 ${MAX_PICKS}개)</p><div>${picks.map((p, i) => `
      <div class="line"><div class="between"><b>제 ${p.round}회</b><span class="muted">${p.round <= drawnRound() ? '추첨 완료' : '추첨 전'}</span></div>
      <div class="between">${balls(p.numbers)}<button class="btn small" data-delete="${i}">삭제</button></div></div>`).join('')}</div></div>`
    : '<div class="card empty"><p>아직 저장한 번호가 없습니다.</p><a href="#draw" class="btn gold">번호 추첨하러 가기</a></div>';
}
$('pickList').onclick = (e) => {
  if (!e.target.dataset.delete) return;
  const picks = readPicks();
  picks.splice(Number(e.target.dataset.delete), 1);
  if (writePicks(picks)) renderPicks();
};

// ---------- 추첨 ----------
const emptyTray = () => { $('tray').innerHTML = '<span class="slot"></span>'.repeat(6); };
const historyText = (h) => h.best
  ? `역대 ${h.tested.toLocaleString()}회와 비교하면 최고 ${h.best.rank}등 (제 ${h.best.round}회)`
  : `역대 ${h.tested.toLocaleString()}회 중 5등 이상에 든 적 없는 조합`;

$('drawBtn').onclick = async () => {
  const btn = $('drawBtn');
  const round = drawnRound() + 1;
  const numbers = generate(strategy);
  btn.disabled = true;
  btn.textContent = '추첨 중';
  $('results').innerHTML = '';
  emptyTray();
  drum.refill();
  drum.mix(true);
  if (!drum.still) await wait(900);
  const slots = [...$('tray').children];
  for (const [i, n] of numbers.entries()) {
    drum.take(n);
    slots[i].outerHTML = ball(n);
    if (!drum.still) await wait(450);
  }
  drum.mix(false);
  const m = describe(numbers);
  $('results').innerHTML = `<div class="card"><h2>제 ${round}회 추첨 결과</h2>
    <div class="between">${balls(numbers)}<button class="btn small" id="save">저장</button></div>
    <p class="muted">합계 ${m.sum}, 홀짝 ${m.odd}:${m.even}, 저고 ${m.low}:${m.high}. ${historyText(compare(numbers, draws))}</p></div>`;
  $('save').onclick = () => {
    const picks = readPicks();
    if (picks.length >= MAX_PICKS) return toast(`번호는 ${MAX_PICKS}개까지 저장할 수 있습니다. 보관함에서 지난 번호를 지워 주세요.`);
    if (!writePicks([{ round, numbers }, ...picks])) return;
    $('save').textContent = '저장됨';
    $('save').disabled = true;
  };
  btn.disabled = false;
  btn.textContent = '번호 추첨하기';
};
$('strategies').onclick = (e) => {
  const option = e.target.closest('[data-strategy]');
  if (!option) return;
  strategy = option.dataset.strategy;
  for (const el of $('strategies').children) el.setAttribute('aria-checked', el === option);
};

// ---------- 통계 ----------
function bars(id, labels, values, unit, colors) {
  const max = Math.max(...values, 1);
  $(id).innerHTML = labels.map((label, i) =>
    `<div class="bar"><span>${label}</span><i style="width:${(values[i] / max) * 100}%;${colors ? `--c:${colors[i]}` : ''}"></i><span>${values[i].toLocaleString()}${unit}</span></div>`).join('');
}
function renderStats() {
  const s = stats(draws, Number($('period').value));
  const max = Math.max(...s.count);
  const items = (list, text) => list.map((x) => `<div class="item">${ball(x.number)}<span>${text(x.value)}</span></div>`).join('');
  $('freq').innerHTML = s.count.map((c, i) => `<div>${ball(i + 1)}<i style="--p:${(c / max) * 100}%"></i>${c}회</div>`).join('');
  $('mostSeen').innerHTML = items(s.mostSeen, (v) => `${v}회 출현`);
  $('longestGap').innerHTML = items(s.longestGap, (v) => `${v}회 연속 미출현`);
  bars('zones', ['1~10', '11~20', '21~30', '31~40', '41~45'], s.zones, '개', BALL_COLORS);
  bars('oddEven', s.oddEven.map((_, i) => `${i} : ${6 - i}`), s.oddEven, '회');
  bars('sums', ['99 이하', '100~124', '125~149', '150~174', '175 이상'], s.sums, '회');
}
$('period').onchange = renderStats;

// ---------- 당첨번호 ----------
function renderHistory() {
  const { round, contains } = $('search').elements;
  const n = Number(contains.value);
  const list = draws.filter((d) => (!round.value || d.round === Number(round.value)) && (!n || d.numbers.includes(n) || d.bonus === n));
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  page = Math.min(page, pages);
  $('draws').innerHTML = list.length
    ? `<div class="card"><div>${list.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((x) => `<div class="line"><div class="between"><b>제 ${x.round}회</b><span class="muted">${x.date}${x.firstPrize ? `, 1등 ${(x.firstPrize / 1e8).toFixed(1)}억 원` : ''}</span></div>${drawBalls(x)}</div>`).join('')}</div></div>`
    : '<div class="card empty">조건에 맞는 회차가 없습니다.</div>';
  $('pager').innerHTML = `<button class="btn small" data-move="-1" ${page <= 1 ? 'disabled' : ''}>이전</button><span>${page} / ${pages}</span><button class="btn small" data-move="1" ${page >= pages ? 'disabled' : ''}>다음</button>`;
}
$('search').onsubmit = (e) => { e.preventDefault(); page = 1; renderHistory(); };
$('pager').onclick = (e) => {
  if (!e.target.dataset.move) return;
  page += Number(e.target.dataset.move);
  renderHistory();
  scrollTo(0, 0);
};
$('check').onsubmit = (e) => {
  e.preventDefault();
  const numbers = parseSix($('checkInput').value);
  if (!numbers) return ($('checkResult').textContent = '1~45 사이의 서로 다른 번호 6개를 입력해 주세요.');
  const r = compare(numbers, draws);
  $('checkResult').textContent = historyText(r) + (r.best ? `. ${r.counts.map((c, i) => c && `${i + 1}등 ${c}회`).filter(Boolean).join(', ')}` : '');
};

// ---------- 화면 전환 ----------
const views = { draw: () => {}, stats: renderStats, history: renderHistory, picks: renderPicks };
function show() {
  const id = Object.hasOwn(views, location.hash.slice(1)) ? location.hash.slice(1) : 'draw';
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== id; });
  document.querySelectorAll('.tabs a').forEach((a) => {
    if (a.hash === `#${id}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (draws.length || id === 'draw' || id === 'picks') views[id]();
}
addEventListener('hashchange', () => { scrollTo(0, 0); show(); });

let installPrompt;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; $('install').hidden = false; });
addEventListener('appinstalled', () => { $('install').hidden = true; });
$('install').onclick = () => { $('install').hidden = true; installPrompt.prompt(); };

emptyTray();
$('drawTitle').textContent = `제 ${drawnRound() + 1}회 추첨 방식`;
show();
try {
  const res = await fetch('data/draws.json');
  if (!res.ok) throw new Error(res.status);
  draws = parseDraws(await res.json());
  const d = draws[0];
  $('latest').innerHTML = `<div class="between"><h2>제 ${d.round}회 당첨번호</h2><span class="muted">${d.date} 추첨</span></div>${drawBalls(d)}`;
  $('drawBtn').disabled = false;
  show();
} catch {
  $('latest').textContent = '당첨번호를 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.';
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
