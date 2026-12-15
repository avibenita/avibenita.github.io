const assert = require('assert');
const stats = require('./demo-range-stats.js');

const values = [1, 2, 3, 4, 20];
const baseline = stats.summarize(values);
assert.strictEqual(baseline.n, 5);
assert.strictEqual(baseline.mean, 6);
assert.strictEqual(baseline.median, 3);

const trimmed = stats.summarize(stats.filterInclusive(values, -Infinity, 4));
assert.strictEqual(trimmed.n, 4);
assert.strictEqual(trimmed.mean, 2.5);
assert.strictEqual(trimmed.median, 2.5);
assert.strictEqual(stats.shiftVerdict(baseline, trimmed).key, 'mean');

const restored = stats.summarize(values);
assert.strictEqual(restored.n, 5);
assert.strictEqual(restored.mean, baseline.mean);
assert.strictEqual(restored.median, baseline.median);

const empty = stats.summarize([]);
assert.strictEqual(empty.n, 0);
assert.strictEqual(empty.mean, null);
assert.strictEqual(empty.median, null);
assert.strictEqual(empty.sd, null);
assert.strictEqual(stats.shiftVerdict(baseline, empty).key, 'empty');

const single = stats.summarize([7]);
assert.strictEqual(single.n, 1);
assert.strictEqual(single.mean, 7);
assert.strictEqual(single.median, 7);
assert.strictEqual(single.sd, null);

const tieBaseline = stats.summarize([1, 3]);
const tieCurrent = stats.summarize([1, 1]);
assert.strictEqual(stats.shiftVerdict(tieBaseline, tieCurrent).key, 'tie');

const near = stats.summarize([1, 2, 3]);
const nudged = stats.summarize([1, 2, 3.004]);
assert.strictEqual(stats.displayDigits(near, nudged), 4);

assert.strictEqual(stats.shiftVerdict(baseline, baseline).key, 'full');

console.log('demo-range-stats: ok');
