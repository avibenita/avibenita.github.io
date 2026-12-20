const desc = require('./dependent-descriptives');
const fs = require('fs');
const path = require('path');

describe('Paired Descriptives', () => {
  const rows = [
    ['id', 'Before', 'After'],
    ['S1', 2, 5],
    ['S2', 4, 7],
    ['S3', 6, ''],
    ['S4', 5, 8]
  ];

  test('matches by subject row and keeps missing pairs separate', () => {
    const pack = desc.collectPairs({
      analysisRows: rows,
      setup: { groupA: 'Before', groupB: 'After' }
    });
    expect(pack.rawAvailable).toBe(true);
    expect(pack.subjectCount).toBe(4);
    expect(pack.completePairs).toBe(3);
    expect(pack.missingPairs).toBe(1);
    expect(pack.idColumn).toBe('id');
  });

  test('change is after minus before from complete pairs only', () => {
    const pack = desc.collectPairs({
      analysisRows: rows,
      setup: { selectedColumns: ['Before', 'After'] }
    });
    const change = desc.changeValues(pack, 0, 1);
    expect(change.map((c) => c.y)).toEqual([3, 3, 3]);
    expect(change).toHaveLength(3);
  });

  test('more than two conditions do not invent a default change', () => {
    const pack = desc.collectPairs({
      analysisRows: [
        ['id', 'T1', 'T2', 'T3'],
        ['S1', 1, 2, 4],
        ['S2', 2, 3, 5]
      ],
      setup: { selectedColumns: ['T1', 'T2', 'T3'] }
    });
    expect(pack.conditions).toEqual(['T1', 'T2', 'T3']);
    expect(pack.completePairs).toBe(2);
    const explicit = desc.changeValues(pack, 0, 2);
    expect(explicit.map((c) => c.y)).toEqual([3, 3]);
  });

  test('results pages load the paired workspace', () => {
    const html = fs.readFileSync(path.join(__dirname, 'dependent-results.html'), 'utf8');
    const kplus = fs.readFileSync(path.join(__dirname, 'dependent-results-kplus.html'), 'utf8');
    expect(html).toMatch(/id="depDescWorkspace"/);
    expect(html).toMatch(/dependent-descriptives\.js\?v=20261220share/);
    expect(html).toMatch(/function renderDependentDescriptives/);
    expect(kplus).toMatch(/id="depDescWorkspace"/);
    expect(kplus).toMatch(/function renderDependentDescriptives/);
  });
});
