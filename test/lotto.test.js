import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compare, describe, drawnRound, generate, isBalanced, parseDraws, parseSix, rankOf, stats } from '../site/lotto.js';

const read = (f) => fs.readFileSync(new URL(`../site/${f}`, import.meta.url), 'utf8');
const draws = parseDraws(JSON.parse(read('data/draws.json')));

test('서로 다른 6개 번호가 고르게 나온다', () => {
  const count = new Array(46).fill(0);
  for (let i = 0; i < 6000; i++) {
    const g = generate('random');
    assert.equal(new Set(g).size, 6);
    g.forEach((n) => count[n]++);
  }
  assert.ok(count.slice(1).every((c) => c > 650 && c < 950), count.join()); // 기대값 800
});
test('균형 조합은 조건을 지킨다', () => {
  for (let i = 0; i < 300; i++) assert.ok(isBalanced(describe(generate('balanced'))));
});
test('등수 판정과 역대 비교', () => {
  const d = { numbers: [1, 2, 3, 4, 5, 6], bonus: 7 };
  assert.deepEqual([[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 7], [1, 2, 3, 4, 5, 8], [1, 2, 3, 4, 7, 8], [1, 2, 3, 7, 8, 9], [1, 2, 7, 8, 9, 10]].map((x) => rankOf(x, d)), [1, 2, 3, 4, 5, null]);
  assert.deepEqual(compare(draws[0].numbers, draws).best, { rank: 1, round: draws[0].round });
});
test('회차는 토요일 21시(KST)에 바뀐다', () => {
  assert.equal(drawnRound(Date.parse('2026-12-19T20:59:00+09:00')), 1254);
  assert.equal(drawnRound(Date.parse('2026-12-19T21:00:00+09:00')), 1255);
});
test('당첨번호 데이터와 통계 합계가 맞다', () => {
  assert.ok(draws.every((d, i) => d.round === draws.length - i));
  const s = stats(draws, 50);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  assert.deepEqual([sum(s.count), sum(s.zones), sum(s.oddEven), sum(s.sums)], [300, 300, 50, 50]);
});
test('번호 입력 검사', () => {
  assert.deepEqual(parseSix('45, 1 2 3 4 5'), [1, 2, 3, 4, 5, 45]);
  for (const bad of ['', '1 2 3 4 5', '1 1 2 3 4 5', '0 1 2 3 4 5', '1 2 3 4 5 46', '1 2 3 4 5 6 7']) assert.equal(parseSix(bad), null);
});
test('하위 경로에서 열리도록 모든 주소가 상대 경로다', () => {
  for (const f of ['index.html', 'app.js', 'manifest.json']) assert.doesNotMatch(read(f), /(?:src|href|fetch\(|register\(|"(?:id|start_url|scope)":)\s*=?\s*["']\//);
});
