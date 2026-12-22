// 추첨과 통계 계산. 화면과 무관하며 Node 테스트에서도 그대로 불러 쓴다.

const FIRST_DRAW = Date.UTC(2002, 11, 7, 12, 0); // 1회: 2002-12-07(토) 21:00 KST
const WEEK = 7 * 24 * 60 * 60 * 1000;
const ALL = Array.from({ length: 45 }, (_, i) => i + 1);

/** 이미 추첨 시각이 지난 마지막 회차 */
export const drawnRound = (now = Date.now()) => Math.floor((now - FIRST_DRAW) / WEEK) + 1;

/** 0 이상 max 미만의 치우침 없는 암호학적 난수 */
function randomInt(max) {
  const limit = Math.floor(2 ** 32 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return buf[0] % max;
}

export function describe(numbers) {
  const odd = numbers.filter((n) => n % 2).length;
  const low = numbers.filter((n) => n <= 22).length;
  return { sum: numbers.reduce((a, b) => a + b, 0), odd, even: 6 - odd, low, high: 6 - low };
}
export const isBalanced = (m) => m.sum >= 100 && m.sum <= 175 && m.odd >= 2 && m.odd <= 4 && m.low >= 2 && m.low <= 4;

/** 모든 번호가 같은 확률인 추첨. balanced 는 조건에 맞는 조합이 나올 때까지 다시 뽑는다. */
export function generate(strategy) {
  for (;;) {
    const pool = [...ALL];
    const numbers = Array.from({ length: 6 }, () => pool.splice(randomInt(pool.length), 1)[0]).sort((a, b) => a - b);
    if (strategy !== 'balanced' || isBalanced(describe(numbers))) return numbers;
  }
}

/** 저장된 원본을 화면용으로 바꾸고 최신 회차부터 정렬한다. */
export const parseDraws = (raw) => raw.map((d) => ({
  round: d.round, date: d.draw_date, bonus: d.bonus, firstPrize: d.first_prize_amount,
  numbers: [d.n1, d.n2, d.n3, d.n4, d.n5, d.n6],
})).sort((a, b) => b.round - a.round);

export function rankOf(numbers, draw) {
  const match = draw.numbers.filter((n) => numbers.includes(n)).length;
  if (match === 6) return 1;
  if (match === 5) return numbers.includes(draw.bonus) ? 2 : 3;
  return match === 4 ? 4 : match === 3 ? 5 : null;
}

export function compare(numbers, draws) {
  const counts = [0, 0, 0, 0, 0];
  let best = null;
  for (const d of draws) {
    const rank = rankOf(numbers, d);
    if (!rank) continue;
    counts[rank - 1]++;
    if (!best || rank < best.rank) best = { rank, round: d.round };
  }
  return { tested: draws.length, best, counts };
}

export function stats(draws, recent) {
  const target = recent ? draws.slice(0, recent) : draws;
  const count = new Array(46).fill(0);
  const last20 = new Array(46).fill(0);
  const gap = new Array(46).fill(draws.length);
  const [oddEven, zones, sums] = [new Array(7).fill(0), new Array(5).fill(0), new Array(5).fill(0)];
  draws.forEach((d, i) => d.numbers.forEach((n) => {
    if (gap[n] === draws.length) gap[n] = i;
    if (i < 20) last20[n]++;
  }));
  for (const d of target) {
    const { sum, odd } = describe(d.numbers);
    d.numbers.forEach((n) => { count[n]++; zones[Math.min(4, Math.floor((n - 1) / 10))]++; });
    oddEven[odd]++;
    sums[sum < 100 ? 0 : sum < 125 ? 1 : sum < 150 ? 2 : sum < 175 ? 3 : 4]++;
  }
  const top = (values) => ALL.map((n) => ({ number: n, value: values[n] })).sort((a, b) => b.value - a.value || a.number - b.number).slice(0, 5);
  return { count: count.slice(1), mostSeen: top(count), longestGap: top(gap), oddEven, zones, sums };
}

/** 입력한 글에서 서로 다른 1~45 번호 6개를 읽는다. 아니면 null. */
export function parseSix(text) {
  const list = (text.match(/\d+/g) || []).map(Number).sort((a, b) => a - b);
  return list.length === 6 && new Set(list).size === 6 && list[0] >= 1 && list[5] <= 45 ? list : null;
}
