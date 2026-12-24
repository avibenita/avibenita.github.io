/** @jest-environment node */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Stats = require('./correlation-stats.js');

function loadJStat() {
  const candidates = [
    path.join(__dirname, '../../../node_modules/jstat/dist/jstat.min.js'),
    'C:/Users/benit/AppData/Local/Temp/correlations-validation-evidence/work/correlations-validation/source/jstat-1.9.4.js'
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const sandbox = { module: { exports: {} }, exports: {}, console };
    sandbox.exports = sandbox.module.exports;
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox);
    return sandbox.module.exports.jStat || sandbox.jStat || sandbox.module.exports;
  }
  return null;
}

const jStat = loadJStat();
if (jStat) global.jStat = jStat;

function close(actual, expected, metric) {
  if (metric === 'n' || metric === 'df') return actual === expected;
  const tol = (metric === 'p' && expected > 0 && expected < 1e-8)
    ? Math.max(1e-300, Math.abs(expected) * 1e-4)
    : 5e-8 + 1e-7 * Math.abs(expected);
  return Math.abs(actual - expected) <= tol;
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines.shift().split(',');
  return lines.map((line) => {
    const parts = line.split(',');
    const row = {};
    headers.forEach((header, i) => {
      const value = parts[i];
      row[header] = value === '' || value === 'NA' ? null : (Number.isFinite(Number(value)) ? Number(value) : value);
    });
    return row;
  });
}

const missing24 = parseCsv(`x,y,z,w,group
,,,,A
5.958324052262343,2.572491800372111,4,2.2901201280414965,A
0.7222944898658439,-4.598221273582631,4,0.31240143309613355,A
-1.6290734116386627,-2.9815261294009794,2,-1.6121811466237372,A
6.47056675569304,6.0796166991026395,,-2.1948843273842593,A
8.992435563117452,,-2,-0.9609308625908359,A
2.5006265620322883,4.577687943938542,1,,A
,-1.734051214917784,5,3.7266976355307504,A
12.295809074282479,1.673110198009398,,4.579554756274578,A
10.983702865653068,10.83317437057714,5,3.6250539435967637,A
5.193012540602216,,2,1.5634998985741593,A
10.255004870929007,6.565198944501971,0,-0.23327904218496798,A
16.998964500713345,1.4407566237132912,,,B
12.45681702287962,6.511622152957811,7,0.9170472277183137,B
,15.37446729204346,10,3.4090145914562564,B
16.795291770110843,,9,5.531561876197476,B
20.39636530825362,8.605846719136508,,6.118497697092306,B
14.071813300128511,4.941429283495166,3,4.935111977359442,B
14.35819616084202,11.471334249730702,4,,B
22.866639447831105,19.654737184293367,8,1.1787890509667571,B
22.64541343060012,,,1.127021559029846,B
,10.767965068831952,12,2.8179642377659126,B
20.52664199249871,8.767935267302695,9,5.34723126475773,B
27.928001493953165,16.483895836450124,6,7.3019205171543105,B`);

const weakRows = parseCsv(`x,y,z
0,1,0
0.8632093666488737,0.3901516843082303,0.9802244727880455
-0.8715757724135882,-0.695563326462902,-0.3879509179417303
0.0168139004843506,-0.9329020910333036,-0.8266821782320357
0.8545989080882805,-0.03238331775972473,0.7151332305593578
-0.87969575997167,0.9076332790984132,0.5436484436660883
0.03362304722113847,0.7406126229086206,-0.9302971227216965
0.8457468311429334,-0.32973075460294404,-0.17545765396676502
-0.8875670335815046,-0.9979026414617453,0.999739337036853
0.05042268780681477,-0.44893603808092,-0.22021681068187285
0.8366556385360561,0.6475963386538759,-0.9125824497911845
-0.8951873678196818,0.9542576426362255,0.5813965291263805
0.06720807252547847,0.09701411442317345,0.6824787098578429
0.8273279005953786,-0.8785572023484806,-0.8515063349058279
-0.902554608210187,-0.7825552589379462,-0.345471551364521
0.08397445569174683,0.26792669767067284,0.9882362464672176
0.8177662545264418,0.9916193636726576,-0.04565024736978412
-0.9096666718335282,0.5058372321884097,-0.9701688997899793
0.10071709699250761,-0.5969128674244136,0.4296213944699082
0.8079734036669851,-0.9716103534101923,0.8001343628252524`);

describe('correlation stats validation repairs', () => {
  test('missing values stay missing and pairwise Pearson keeps N=16', () => {
    expect(Stats.finiteNumber(null)).toBeNull();
    expect(Stats.finiteNumber('')).toBeNull();
    const result = Stats.pearson(missing24.map((r) => r.x), missing24.map((r) => r.y));
    expect(result.n).toBe(16);
    expect(close(result.r, 0.779522800029358, 'r')).toBe(true);
  });

  test('partial correlation uses the 12 complete cases for x, y, and z', () => {
    const result = Stats.partialCorrelation(missing24, 'x', 'y', ['z']);
    expect(result.n).toBe(12);
    expect(result.df).toBe(9);
    expect(close(result.r, 0.844764801119121, 'r')).toBe(true);
    expect(close(result.unadjusted.r, 0.885508835722146, 'r')).toBe(true);
    if (jStat) expect(close(result.p, 0.00106522111147711, 'p')).toBe(true);
  });

  test('Kendall uses tau-b and the tie-corrected normal approximation', () => {
    const x = [1, 1, 2, 2, 3, 3, 4, 4];
    const y = [1, 2, 2, 3, 3, 4, 4, 4];
    const result = Stats.kendall(x, y);
    expect(close(result.r, 0.851256530758749, 'r')).toBe(true);
    expect(Stats.kendall(y, x).r).toBeCloseTo(result.r, 12);
    if (jStat) expect(close(result.p, 0.00773167789231659, 'p')).toBe(true);
  });

  test('duplicate controls reduce the effective rank instead of using a ridge', () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      x: i + Math.sin(i) * 3,
      y: i * 0.5 + Math.cos(i) * 4,
      z: i % 5,
      zcopy: i % 5
    }));
    const result = Stats.partialCorrelation(rows, 'x', 'y', ['z', 'zcopy']);
    expect(result.q).toBe(1);
    expect(result.df).toBe(9);
    expect(result.droppedControls).toContain('zcopy');
    expect(close(result.r, 0.456424001543928, 'r')).toBe(true);
    if (jStat) expect(close(result.p, 0.158207202844839, 'p')).toBe(true);
  });

  test('n=3 with one control does not fall back to the ordinary p-value', () => {
    const rows = [{ x: 1, y: 2, z: 4 }, { x: 2, y: 1, z: 2 }, { x: 3, y: 4, z: 5 }];
    const result = Stats.partialCorrelation(rows, 'x', 'y', ['z']);
    expect(result.n).toBe(3);
    expect(result.df).toBe(0);
    expect(result.p).toBeNull();
    expect(result.unadjusted.r).toBeCloseTo(0.6546536707079772, 12);
    expect(result.r).not.toBe(result.unadjusted.r);
  });

  test('large offsets stay translation-stable', () => {
    const rows = Array.from({ length: 24 }, (_, i) => ({
      x: 1e9 + i + Math.sin(i) * 3,
      y: 2e9 + i * 0.4 + Math.cos(i * 1.3) * 4,
      z: Math.sin(i * 0.7)
    }));
    const partial = Stats.partialCorrelation(rows, 'x', 'y', ['z']);
    const raw = Stats.pearson(rows.map((r) => r.x), rows.map((r) => r.y));
    expect(close(partial.r, 0.622064836428894, 'r')).toBe(true);
    expect(close(raw.r, 0.622022516439266, 'r')).toBe(true);
  });

  test('undefined correlations keep the actual N and a reason', () => {
    const constant = Stats.pearson([0, 1, 2, 3], [3, 3, 3, 3]);
    expect(constant.r).toBeNull();
    expect(constant.n).toBe(4);
    expect(constant.reason).toBe('zero-variance');
    const singleton = Stats.pearson([0, 1, 2], [4, null, null]);
    expect(singleton.n).toBe(1);
    expect(singleton.r).toBeNull();
    const emptyDiag = Stats.correlationMatrix([{ x: 1, empty: null }, { x: 2, empty: null }], ['x', 'empty'], 'Pearson');
    expect(emptyDiag[1][1].r).toBeNull();
    expect(emptyDiag[1][1].n).toBe(0);
  });

  test('near-perfect and tiny tails stay finite and positive', () => {
    if (!jStat) return;
    const nearX = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const nearY = nearX.map((x) => x + Math.sin(x) * 0.001);
    const near = Stats.pearson(nearX, nearY);
    expect(near.p).toBeGreaterThan(0);
    expect(near.p).toBeLessThan(1e-20);
    const weak = Stats.pearson(weakRows.map((r) => r.x), weakRows.map((r) => r.y));
    expect(close(weak.p, 0.973178846307805, 'p')).toBe(true);
    expect(Stats.formatExportP(3.59374073179921e-31)).not.toBe('0');
    expect(Stats.formatExportP(3.59374073179921e-31)).not.toBe('0.0000');
    const mpg = [21, 21, 22.8, 21.4, 18.7, 18.1, 14.3, 24.4, 22.8, 19.2, 17.8, 16.4, 17.3, 15.2, 10.4, 10.4, 14.7, 32.4, 30.4, 33.9, 21.5, 15.5, 15.2, 13.3, 19.2, 27.3, 26, 30.4, 15.8, 19.7, 15, 21.4];
    const disp = [160, 160, 108, 258, 360, 225, 360, 146.7, 140.8, 167.6, 167.6, 275.8, 275.8, 275.8, 472, 460, 440, 78.7, 75.7, 71.1, 120.1, 318, 304, 350, 400, 79, 120.3, 95.1, 351, 145, 301, 121];
    const kendall = Stats.kendall(mpg, disp);
    expect(close(kendall.r, -0.768131146377997, 'r')).toBe(true);
    expect(close(kendall.p, 1.0069500648327e-09, 'p')).toBe(true);
    const identical = Stats.pearson([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(identical.r).toBe(1);
    expect(identical.p).toBeGreaterThan(0);
    expect(close(identical.p, 1.0635035875251e-62, 'p')).toBe(true);
    const boundary = [
      { x: 0, near: 0, duplicate: 0 },
      { x: 1, near: 1.000841470984808, duplicate: 1 },
      { x: 2, near: 2.000909297426826, duplicate: 2 },
      { x: 3, near: 3.0001411200080597, duplicate: 3 },
      { x: 4, near: 3.999243197504692, duplicate: 4 },
      { x: 5, near: 4.999041075725337, duplicate: 5 },
      { x: 6, near: 5.999720584501801, duplicate: 6 },
      { x: 7, near: 7.0006569865987185, duplicate: 7 },
      { x: 8, near: 8.000989358246624, duplicate: 8 },
      { x: 9, near: 9.000412118485242, duplicate: 9 }
    ];
    const adjusted = Stats.partialCorrelation(boundary, 'x', 'duplicate', ['near']);
    expect(adjusted.r).toBe(1);
    expect(adjusted.p).toBeGreaterThan(0);
    expect(close(adjusted.p, 5.37128053068058e-55, 'p')).toBe(true);
  });

  test('two nonconstant observations keep r and withhold t inference', () => {
    const pearson = Stats.pearson([0, 1], [0, 1]);
    expect(pearson.n).toBe(2);
    expect(pearson.r).toBe(1);
    expect(pearson.df).toBe(0);
    expect(pearson.p).toBeNull();
    const spearman = Stats.spearman([0, 1], [1, 0]);
    expect(spearman.n).toBe(2);
    expect(spearman.r).toBe(-1);
    expect(spearman.p).toBeNull();
    const singleton = Stats.pearson([0, 1, 2], [4, null, null]);
    expect(singleton.n).toBe(1);
    expect(singleton.r).toBeNull();
    expect(singleton.p).toBeNull();
  });

  test('large-offset moments stay translation-stable after an origin shift', () => {
    const y = [
      2000000004, 2000000001.4699955, 1999999997.3724449, 1999999998.2962708,
      2000000003.4740665, 2000000005.9063506, 2000000002.6158218, 1999999999.0091136,
      2000000000.956063, 2000000006.1903853, 2000000007.6297872, 2000000003.7515423,
      2000000000.8232894, 2000000003.720927, 2000000008.7854097, 2000000009.18326,
      2000000004.9176269, 2000000002.8236737, 2000000006.5550482, 2000000011.2312782,
      2000000010.5876772, 2000000006.153123, 2000000005.0102487, 2000000009.419369
    ];
    const moments = Stats.sampleMoments(y);
    const shifted = Stats.sampleMoments(y.map((value) => value - y[0]));
    expect(close(moments.skew, -0.08413220966963814, 'r')).toBe(true);
    expect(close(moments.sd, 3.8008482827148303, 'r')).toBe(true);
    expect(Math.abs(moments.skew - shifted.skew)).toBeLessThan(1e-12);
    expect(Math.abs(moments.kurt - shifted.kurt)).toBeLessThan(1e-12);
    expect(Stats.sampleMoments([3, 3, 3, 3]).skew).toBeNull();
    expect(Stats.sampleMoments([4]).sd).toBeNull();
  });
});
