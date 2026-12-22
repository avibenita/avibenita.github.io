const desc = require('./meta-descriptives');
const fs = require('fs');
const path = require('path');

describe('Meta-analysis Descriptives', () => {
  test('reads native study intervals and keeps overlapping cohorts unsummed', () => {
    const studies = [
      { name: 'A', yi: 1, se: 0.5, ciLower: 0.02, ciUpper: 1.98, n1: 20, n2: 20, weightPct: 40 },
      { name: 'A', yi: 1.2, se: 0.4, ciLower: 0.416, ciUpper: 1.984, n1: 20, n2: 20, weightPct: 20 },
      { name: 'B', yi: 2, se: 1, ciLower: 0.04, ciUpper: 3.96, n1: 15, n2: 15, weightPct: 40 }
    ];
    expect(desc.studyCi(studies[0])).toEqual({ lo: 0.02, hi: 1.98 });
    expect(desc.participantTotal(studies)).toBe(70);
    expect(studies.filter((s) => isFinite(s.yi))).toHaveLength(3);
  });

  test('uses total participants when sizes exist and SE when they do not', () => {
    expect(desc.xMode([{ n1: 10, n2: 12, se: 0.2 }])).toBe('n');
    expect(desc.xMode([{ se: 0.2 }, { se: 0.3 }])).toBe('se');
    expect(desc.median([0.1, 0.9, 0.3])).toBeCloseTo(0.3, 10);
  });

  test('results page exposes a Descriptives scatter workspace', () => {
    const html = fs.readFileSync(path.join(__dirname, 'meta-results.html'), 'utf8');
    expect(html).toMatch(/id="metaDescWorkspace"/);
    expect(html).toMatch(/meta-descriptives\.js\?v=20261222phase1d/);
    expect(html).toMatch(/function renderMetaDescriptives/);
    expect(html).toMatch(/switchTab\('descriptives'\)/);
    const js = fs.readFileSync(path.join(__dirname, 'meta-descriptives.js'), 'utf8');
    expect(js).toMatch(/Study size versus effect/);
    expect(js).toMatch(/Cohen's d/);
    expect(js).not.toMatch(/Study estimates/);
  });
});
