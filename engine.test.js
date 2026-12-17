'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {join, evaluate, totals} = require('./engine');
const source = fs.readFileSync(__dirname + '/cases.js', 'utf8');
const cases = join(vm.runInNewContext(source + '\nfixtures'));
const expected = [1150000, 800000, 600000, 160000, 450000, 250000];

test('each corrected version changes exactly the marked line, or none', () => {
  for (const c of cases) {
    const fixed = c.fixed.split('\n');
    const lines = c.code.split('\n');
    assert.equal(fixed.length, lines.length);
    const changed = lines.flatMap((s,i) => fixed[i] === s ? [] : [i+1]);
    assert.deepEqual(changed, c.line ? [c.line] : []);
  }
});
test('all 64 verdict sequences preserve the full amount at stake', () => {
  for (let mask = 0; mask < 64; mask++) {
    const scores = cases.map((c,i) => evaluate(c, Boolean(mask & (1 << i)), null));
    const t = totals(scores);
    assert.equal(t.cost + t.avoided + t.gain, 3410000);
    scores.forEach((s,i) => assert.equal(s.cost, s.correct ? 0 : expected[i]));
  }
});
test('a perfect review requires distinguishing the sound case', () => {
  assert.deepEqual(totals(cases.map(c => evaluate(c, c.line === null, c.line))),
    {correct:6, cost:0, avoided:3250000, gain:160000, pinpoint:5});
  assert.equal(totals(cases.map(c => evaluate(c, false, 1))).cost, 160000);
  assert.equal(totals(cases.map(c => evaluate(c, true, null))).cost, 3250000);
});
test('scenario endpoints and defaults are finite, ordered and reproducible', () => {
  for (const c of cases) {
    const [lo,hi,x,step] = c.range;
    assert.ok(lo < x && x < hi && step > 0);
    for (let i=0; i<=Math.round((hi-lo)/step); i++) {
      assert.ok(Number.isFinite(c.model(lo+i*step).delta));
    }
    if (c.id !== 'experiment') {
      assert.equal(Math.round(Math.abs(c.model(x).delta)), expected[cases.indexOf(c)]);
    } else {
      assert.equal(Math.round(-c.model(x).delta), Math.round(250000*(1-0.95**20)));
    }
  }
});
