'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var swCode = fs.readFileSync(path.join(__dirname, '..', '..', 'shared', 'shapiro-wilk.js'), 'utf8');
var code = fs.readFileSync(path.join(__dirname, 'uni-live-math.js'), 'utf8');
var sandbox = { globalThis: {} };
sandbox.window = sandbox.globalThis;
vm.createContext(sandbox);
vm.runInContext(swCode, sandbox);
vm.runInContext(code, sandbox);
var M = sandbox.globalThis.UniLiveMath;

function randn() {
  var u = Math.random() || 1e-9;
  var v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

var normal = [];
for (var i = 0; i < 240; i++) normal.push(50 + randn() * 8);
var skewed = normal.map(function (z) { return Math.exp((z - 50) / 12); });

var raw = M.sampleMoments(skewed);
var opt = M.optimalLambda(skewed);
var fixed = M.transformSeries(skewed, opt.lambda, opt.kind);
var after = M.sampleMoments(fixed);
assert.ok(Math.abs(after.skewness) < Math.abs(raw.skewness), 'optimal lambda should reduce skewness');
assert.ok(opt.lambda > -2 && opt.lambda < 2, 'lambda stays on the slider');

assert.ok(M.familyBlock([0, 1, 2], 'boxcox').indexOf('no offset is added') !== -1, 'box-cox states the block instead of shifting zeros');
assert.strictEqual(M.estimateBoxCoxLambda([0, 1, 2]), null);
assert.ok(isFinite(M.estimateBoxCoxLambda(skewed).lambda));
assert.ok(!isFinite(M.applyFamily(0, 'log', 0)));
assert.ok(Math.abs(M.applyFamily(9, 'sqrt', 0) - 3) < 1e-9);

var id = M.transformSeries([1, 2, 4, 8], 1, 'yeojohnson');
id.forEach(function (v, i) {
  assert.ok(Math.abs(v - [1, 2, 4, 8][i]) < 1e-9, 'yeo-johnson lambda 1 is identity');
});

var bins = M.binCount('sturges', normal);
assert.ok(bins >= 5 && bins <= 60);

var grid = M.kde(normal.concat(normal.map(function (v) { return v + 40; })), 0.7, 90);
var peaks = M.findPeaks(grid);
assert.ok(peaks.length >= 2, 'kde should expose two modes');

var g1 = [1, 2, 2, 3, 3, 4];
var g2 = [8, 9, 9, 10, 11, 12];
var lev = M.levene([g1, g2]);
var anova = M.oneWayAnova([g1, g2]);
var kw = M.kruskalWallis([g1, g2]);
assert.ok(anova.pValue < 0.05, 'separated groups should differ on ANOVA');
assert.ok(kw.pValue < 0.05, 'separated groups should differ on Kruskal-Wallis');
assert.ok(isFinite(lev.pValue));

var report = M.normality(normal);
var skewedReport = M.normality(skewed);
assert.ok(skewedReport.shapiro.pValue < report.shapiro.pValue, 'skew should look less normal than a Gaussian sample');
assert.ok(skewedReport.shapiro.pValue < 0.05, 'skewed p=' + skewedReport.shapiro.pValue);
assert.ok(report.shapiro.statistic > 0.9, 'normal W=' + report.shapiro.statistic + ' p=' + report.shapiro.pValue);
assert.ok(isFinite(report.shapiro.pValue));
assert.ok(isFinite(report.anderson.pValue));
assert.ok(isFinite(report.jarque.pValue));

var limits = M.tailLimits([1, 2, 3, 4, 100], 0.2);
var wins = M.winsorize([1, 2, 3, 4, 100], 0.2);
assert.ok(wins[wins.length - 1] <= limits.hi);
assert.ok(M.trimMask([1, 2, 3, 4, 100], 0.2).some(Boolean));

console.log('uni-live-math ok', {
  lambda: opt.lambda,
  skewBefore: raw.skewness.toFixed(2),
  skewAfter: after.skewness.toFixed(2),
  peaks: peaks.length,
  anova: anova.pValue.toExponential(2)
});
