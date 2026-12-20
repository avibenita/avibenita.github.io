const desc = require('./independent-descriptives');
const shared = require('../shared/group-descriptives');

describe('Independent Means descriptives', () => {
  test('two wide groups keep their own included observations', () => {
    const pack = desc.collectCases({
      analysisRows: [
        ['Control', 'Treatment'],
        [4, 6],
        [5, 7],
        ['', 8],
        [3, '']
      ],
      setup: { groupA: 'Control', groupB: 'Treatment', compareMode: 'two-vars' }
    });
    expect(pack.rawAvailable).toBe(true);
    expect(pack.cases.filter((c) => c.a === 'Control').map((c) => c.y)).toEqual([4, 5, 3]);
    expect(pack.cases.filter((c) => c.a === 'Treatment').map((c) => c.y)).toEqual([6, 7, 8]);
    const groups = desc.groupCases(pack.cases, { kind: 'factor', factor: 'a' });
    expect(groups.map((g) => g.cases.length)).toEqual([3, 3]);
    expect(shared.describe(groups[0].cases.map((c) => c.y)).mean).toBe(4);
  });

  test('long format groups by the grouping column', () => {
    const pack = desc.collectCases({
      analysisRows: [
        ['id', 'arm', 'score'],
        ['A1', 'Low', 10],
        ['A2', 'High', 12],
        ['A3', 'Low', '']
      ],
      setup: { groupColumn: 'arm', valueColumn: 'score' }
    });
    expect(pack.cases).toHaveLength(2);
    expect(pack.missingResponse).toBe(1);
    expect(pack.idColumn).toBe('id');
  });

  test('summary-only results do not invent observations', () => {
    const pack = desc.collectCases({
      setup: { groupA: 'A', groupB: 'B' },
      bundle: {
        setup: { groupA: 'A', groupB: 'B' },
        explore: { n1: 5, mean1: 4, sd1: 1, med1: 4, n2: 5, mean2: 6, sd2: 1, med2: 6 }
      }
    });
    expect(pack.rawAvailable).toBe(false);
    expect(pack.cases).toEqual([]);
    expect(pack.summaryGroups).toHaveLength(2);
    expect(pack.summaryGroups[0].cases).toEqual([]);
    expect(pack.summaryGroups[0].summary.n).toBe(5);
    expect(pack.summaryGroups[0].summary.mean).toBe(4);
  });

  test('group comparison is the default scope', () => {
    expect(desc.defaultScopeId()).toBe('groups');
    expect(desc.scopesFor().map((s) => s.id)).toEqual(['groups', 'overall']);
  });
});
