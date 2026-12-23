'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var swCode = fs.readFileSync(path.join(__dirname, '..', '..', 'shared', 'shapiro-wilk.js'), 'utf8');
var mathCode = fs.readFileSync(path.join(__dirname, 'uni-live-math.js'), 'utf8');
var liveCode = fs.readFileSync(path.join(__dirname, 'uni-live.js'), 'utf8');
var html = fs.readFileSync(path.join(__dirname, 'transformations.html'), 'utf8');

var sandbox = {
  console: console,
  sessionStorage: {
    removeItem: function () {},
    getItem: function () { return null; },
    setItem: function () {}
  },
  document: {
    addEventListener: function () {},
    getElementById: function () { return null; },
    createElement: function () { return { style: {}, classList: { add: function () {}, remove: function () {} } }; },
    body: { appendChild: function () {} }
  }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(swCode, sandbox);
vm.runInContext(mathCode, sandbox);
vm.runInContext(liveCode, sandbox);

var UniLive = sandbox.UniLive;
var MathLive = sandbox.UniLiveMath;

UniLive.bind({
  column: 'ad_spend_kusd',
  columnIndex: 0,
  sourceHeaders: ['ad_spend_kusd'],
  sourceRows: [[10], [20], [40]],
  values: [10, 20, 40],
  dataSource: 'Demo sample (local browser test)'
});

var original = UniLive.transformedColumnText({ mode: 'original', lambda: 1 });
assert.strictEqual(original.ok, false);

var logCopy = UniLive.transformedColumnText({ mode: 'log', lambda: 1 });
assert.strictEqual(logCopy.ok, true);
assert.strictEqual(logCopy.header, 'ad_spend_kusd (ln)');
var logLines = logCopy.text.split('\r\n');
assert.strictEqual(logLines[0], 'ad_spend_kusd (ln)');
assert.strictEqual(logLines.length, 4);
assert.strictEqual(Number(logLines[1]), MathLive.applyFamily(10, 'log', 1));
assert.ok(logLines[1].indexOf('.') >= 0);

var box = UniLive.transformedColumnText({ mode: 'boxcox', lambda: 1.25 });
assert.strictEqual(box.header, 'ad_spend_kusd (Box-Cox λ=1.25)');
assert.strictEqual(Number(box.text.split('\r\n')[2]), MathLive.applyFamily(20, 'boxcox', 1.25));

assert.ok(html.indexOf('Export as new Excel column') < 0);
assert.ok(html.indexOf('id="exportTransformed"') < 0);
assert.ok(html.indexOf('id="copyTransformed"') >= 0);
assert.ok(html.indexOf('Copy column') >= 0);
assert.ok(html.indexOf('uni-section-transformed') < html.indexOf('id="copyTransformed"'));

console.log('uni-live-copy.test.cjs passed');
