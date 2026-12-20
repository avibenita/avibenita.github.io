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

  test('results page exposes a Descriptives tab', () => {
    const html = fs.readFileSync(path.join(__dirname, 'meta-results.html'), 'utf8');
    expect(html).toMatch(/id="metaDescWorkspace"/);
    expect(html).toMatch(/meta-descriptives\.js\?v=20261220share/);
    expect(html).toMatch(/function renderMetaDescriptives/);
    expect(html).toMatch(/switchTab\('descriptives'\)/);
  });
});
