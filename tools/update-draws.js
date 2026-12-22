// 새 회차가 있으면 동행복권에서 받아 site/data/draws.json 을 갱신한다.
import fs from 'node:fs';
import { drawnRound } from '../site/lotto.js';

const FILE = new URL('../site/data/draws.json', import.meta.url);
const API = 'https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do?srchLtEpsd=all';

const old = JSON.parse(fs.readFileSync(FILE, 'utf8'));
if (old.at(-1).round >= drawnRound()) {
  console.log(`이미 최신입니다 (제 ${old.at(-1).round}회)`);
  process.exit(0);
}

function parse(item) {
  const n = [1, 2, 3, 4, 5, 6].map((i) => Number(item[`tm${i}WnNo`])).sort((a, b) => a - b);
  return {
    round: Number(item.ltEpsd),
    draw_date: String(item.ltRflYmd).replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'),
    n1: n[0], n2: n[1], n3: n[2], n4: n[3], n5: n[4], n6: n[5], bonus: Number(item.bnsWnNo),
    first_prize_amount: Number(item.rnk1WnAmt || 0), first_winners: Number(item.rnk1WnNope || 0),
  };
}
function valid(d, i) {
  const nums = [d.n1, d.n2, d.n3, d.n4, d.n5, d.n6, d.bonus];
  return d.round === i + 1 && /^\d{4}-\d{2}-\d{2}$/.test(d.draw_date) && new Set(nums).size === 7 &&
    nums.every((x) => Number.isInteger(x) && x >= 1 && x <= 45);
}

try {
  const res = await fetch(API, {
    signal: AbortSignal.timeout(20000),
    headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://www.dhlottery.co.kr/', Accept: 'application/json' },
  });
  const list = (await res.json()).data.list.map(parse).sort((a, b) => a.round - b.round);
  if (list.length < old.length || !list.every(valid)) throw new Error('받은 데이터 형식이 올바르지 않습니다.');
  fs.writeFileSync(FILE, `[${list.map((d) => JSON.stringify(d)).join(',\n')}]\n`);
  console.log(`제 ${list.at(-1).round}회까지 갱신했습니다.`);
} catch (err) {
  // 갱신에 실패해도 기존 데이터로 배포는 계속한다.
  console.log(`::warning::당첨번호를 갱신하지 못했습니다: ${err.message}`);
}
