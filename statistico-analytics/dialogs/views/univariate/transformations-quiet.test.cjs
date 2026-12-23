'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var html = fs.readFileSync(path.join(__dirname, 'transformations.html'), 'utf8');

assert.ok(html.indexOf('var CHART_HEIGHT = 156;') >= 0);
assert.ok(html.indexOf('height: 156px') >= 0);
assert.ok(html.indexOf('#22d3ee') < 0);
assert.ok(html.indexOf('rgb(120, 200, 255)') >= 0);
assert.ok(html.indexOf('id="copyTransformed"') >= 0);
assert.ok(html.indexOf('Export as new Excel column') < 0);

console.log('transformations-quiet.test.cjs passed');
