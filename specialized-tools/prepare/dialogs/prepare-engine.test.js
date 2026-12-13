const Prep = require('./prepare-engine.js');

const HEADERS = ['ID', 'Q1', 'Q2', 'Q3', 'Sex', 'Income', 'Time1', 'Time2'];

function rows() {
  return [
    [1, 1, 2, 5, 'Male', 40000, 3, 4],
    [2, 99, 4, 5, 'male', 0, 2, 3],
    [3, 3, 4, '', 'Male ', 55000, 5, 6],
    [4, 2, 2, 1, 'Female', 99, 1, 1],
    [5, 5, 5, 5, 'Female', 72000, 4, 5],
    ['', '', '', '', '', '', '', ''],
    [1, 1, 2, 5, 'Male', 40000, 3, 4]
  ];
}

describe('Statistico Prepare Data engine', () => {
  test('uniqueSheetName proposes an alternative when Prepared_Data exists', () => {
    expect(Prep.uniqueSheetName([], 'Prepared_Data')).toBe('Prepared_Data');
    expect(Prep.uniqueSheetName(['Prepared_Data'], 'Prepared_Data')).toBe('Prepared_Data_2');
    expect(Prep.uniqueSheetName(['Prepared_Data', 'Prepared_Data_2'], 'Prepared_Data')).toBe('Prepared_Data_3');
  });

  test('scan reports columns with no header', () => {
    const out = Prep.scanQuality(['ID', '', 'Score'], [[1, 2, 3]]);
    expect(out.issues.some((i) => i.kind === 'blank_headers')).toBe(true);
  });

  test('scan reports empty rows, duplicates, missing, mixed types, and category variants', () => {
    const scan = Prep.scanQuality(HEADERS, rows(), { missingCodes: [99] });
    expect(scan.rowsScanned).toBe(7);
    expect(scan.variablesScanned).toBe(8);
    const kinds = scan.issues.map((i) => i.kind);
    expect(kinds).toContain('empty_rows');
    expect(kinds).toContain('duplicate_rows');
    expect(kinds).toContain('inconsistent_categories');
    expect(kinds).toContain('missing_codes');
    expect(scan.issues.find((i) => i.kind === 'inconsistent_categories').variants.length).toBeGreaterThanOrEqual(2);
  });

  test('trailing blank rows are empty, not duplicate observations', () => {
    const headers = ['Study_ID', 'Year'];
    const data = [
      ['B01', 2018],
      ['B08', 2022],
      ['', ''],
      ['', ''],
      ['', '']
    ];
    const scan = Prep.scanQuality(headers, data);
    expect(scan.issues.some((i) => i.kind === 'empty_rows')).toBe(true);
    expect(scan.issues.some((i) => i.kind === 'duplicate_rows')).toBe(false);
    expect(scan.issues.find((i) => i.kind === 'empty_rows').affected).toBe(3);
  });

  test('text ID column with unique values is one identifier finding, not one row per value', () => {
    const headers = ['ID', 'Group'];
    const data = [];
    for (let i = 1; i <= 40; i++) data.push(['ID' + i, i <= 38 ? 'A' : 'B']);
    const scan = Prep.scanQuality(headers, data);
    const idSmall = scan.issues.filter((i) => i.variable === 'ID' && i.kind === 'small_category');
    const ident = scan.issues.filter((i) => i.kind === 'identifier' && i.variable === 'ID');
    expect(idSmall.length).toBe(0);
    expect(ident.length).toBe(1);
    expect(ident[0].affected).toBe(40);
    expect(ident[0].inspect[0].value).toMatch(/40 unique values out of 40/);
  });

  test('genuine rare categories emit one aggregated finding per variable', () => {
    const headers = ['Sex'];
    const data = [];
    for (let i = 0; i < 95; i++) data.push(['Male']);
    data.push(['Other']);
    data.push(['Other']);
    data.push(['Female']);
    data.push(['Female']);
    data.push(['Female']);
    const scan = Prep.scanQuality(headers, data);
    const small = scan.issues.filter((i) => i.kind === 'small_category');
    expect(small.length).toBe(1);
    expect(small[0].inspect.length).toBe(2);
    expect(small[0].fixOp).toBe('recode');
  });

  test('blank trailing columns are reported as information', () => {
    const headers = ['A', 'B', ''];
    const data = [
      [1, 2, ''],
      [3, 4, '']
    ];
    const scan = Prep.scanQuality(headers, data);
    expect(scan.emptyColumns).toBeGreaterThanOrEqual(1);
    expect(scan.issues.some((i) => i.kind === 'empty_cols')).toBe(true);
  });

  test('drop selected variables omits them from the prepared worksheet only', () => {
    const headers = ['A', 'Comments', 'B'];
    const data = [[1, '', 2], [3, '', 4]];
    const snapshot = JSON.parse(JSON.stringify(data));
    const out = Prep.applyRecipe(headers, data, [{
      type: 'dropVariables',
      variables: ['Comments'],
      enabled: true
    }]);
    expect(data).toEqual(snapshot);
    expect(out.headers).toEqual(['A', 'B']);
    expect(out.rows).toEqual([[1, 2], [3, 4]]);
    expect(out.steps[0].status).toBe('applied');
  });

  test('empty-column quality issue can drop those variables', () => {
    const scan = Prep.scanQuality(['A', 'Comments'], [[1, ''], [2, '']]);
    const issue = scan.issues.find((i) => i.kind === 'empty_cols');
    expect(issue.recipeType).toBe('dropVariables');
    const step = Prep.issueToRecipeStep(issue);
    expect(step.type).toBe('dropVariables');
    expect(step.variables).toContain('Comments');
    const blocked = Prep.validateStep({ type: 'dropVariables', variables: ['A'] }, ['A']);
    expect(blocked.ok).toBe(false);
  });

  test('define missing-value codes in the prepared output only', () => {
    const source = rows();
    const snapshot = JSON.parse(JSON.stringify(source));
    const out = Prep.applyRecipe(HEADERS, source, [{
      type: 'defineMissing',
      variables: ['Q1', 'Income'],
      codes: [99],
      enabled: true
    }]);
    expect(source).toEqual(snapshot);
    expect(out.rows[1][1]).toBe(null);
    expect(out.rows[3][5]).toBe(null);
    expect(out.rows[0][1]).toBe(1);
    expect(out.steps[0].casesAffected).toBe(2);
  });

  test('recode unmatched values follow the otherwise rule', () => {
    const keep = Prep.applyRecipe(['G'], [['A'], ['B'], ['C']], [{
      type: 'recode',
      source: 'G',
      outputName: 'G2',
      mapping: { A: 1, B: 2 },
      otherwise: 'keep',
      enabled: true
    }]);
    expect(keep.rows[2][1]).toBe('C');
    expect(keep.steps[0].unmatched).toBe(1);

    const miss = Prep.applyRecipe(['G'], [['A'], ['C']], [{
      type: 'recode',
      source: 'G',
      outputName: 'G2',
      mapping: { A: 1 },
      otherwise: 'missing',
      enabled: true
    }]);
    expect(miss.rows[1][1]).toBe(null);
  });

  test('invalid computed-variable formula is rejected', () => {
    const bad = Prep.validateFormula('mean(Q1', ['Q1']);
    expect(bad.ok).toBe(false);
    const unknown = Prep.validateFormula('Q99 + 1', ['Q1']);
    expect(unknown.ok).toBe(false);
    const ok = Prep.validateFormula('mean(Q1, Q2) + abs(Q3)', ['Q1', 'Q2', 'Q3']);
    expect(ok.ok).toBe(true);

    const applied = Prep.applyRecipe(['Q1'], [[1]], [{
      type: 'compute',
      outputName: 'X',
      formula: 'not a formula !!!',
      enabled: true
    }]);
    expect(applied.steps[0].status).toBe('error');
    expect(applied.headers).toEqual(['Q1']);
  });

  test('reverse scoring uses min + max − original', () => {
    const out = Prep.applyRecipe(['Q1', 'Q2'], [[1, 5], [2, 4]], [{
      type: 'reverseScore',
      variables: ['Q1', 'Q2'],
      min: 1,
      max: 5,
      pattern: '{name}_r',
      enabled: true
    }]);
    expect(out.rows[0][2]).toBe(5);
    expect(out.rows[0][3]).toBe(1);
    expect(out.rows[1][2]).toBe(4);
    expect(out.headers).toEqual(['Q1', 'Q2', 'Q1_r', 'Q2_r']);
  });

  test('composite mean respects minimum valid items', () => {
    const headers = ['Q1', 'Q2', 'Q3'];
    const data = [[5, '', 3], [4, 4, 4]];
    const out = Prep.applyRecipe(headers, data, [{
      type: 'composite',
      variables: ['Q1', 'Q2', 'Q3'],
      method: 'mean',
      minValid: 2,
      outputName: 'Engage',
      enabled: true
    }]);
    expect(out.rows[0][3]).toBe(4);
    expect(out.rows[1][3]).toBe(4);

    const strict = Prep.applyRecipe(headers, data, [{
      type: 'composite',
      variables: ['Q1', 'Q2', 'Q3'],
      method: 'mean',
      minValid: 3,
      outputName: 'Engage',
      enabled: true
    }]);
    expect(strict.rows[0][3]).toBe(null);
    expect(strict.rows[1][3]).toBe(4);
  });

  test('harmonize maps capitalization and spacing variants after approval', () => {
    const data = [['Male'], ['male'], ['Male '], ['Female']];
    const groups = Prep.detectHarmonizeGroups(['Sex'], data, 'Sex');
    expect(groups.length).toBeGreaterThanOrEqual(1);
    const mapping = groups[0].mapping;
    const out = Prep.applyRecipe(['Sex'], data, [{
      type: 'harmonize',
      variables: ['Sex'],
      mapping: mapping,
      enabled: true
    }]);
    const sex = out.rows.map((r) => r[0]);
    expect(new Set(sex.filter((v) => String(v).toLowerCase().replace(/\s+/g, ' ').trim() === 'male')).size).toBe(1);
    expect(sex).toContain('Female');
  });

  test('filter retaining zero cases warns and yields an empty result', () => {
    const out = Prep.applyRecipe(['Y'], [[1], [2]], [{
      type: 'filter',
      logic: 'and',
      conditions: [{ variable: 'Y', op: 'gt', value: 9 }],
      enabled: true
    }]);
    expect(out.nRows).toBe(0);
    expect(out.steps[0].retained).toBe(0);
    expect(out.warnings.some((w) => /0 cases/.test(w))).toBe(true);
    const preview = Prep.previewRecipe(['Y'], [[1], [2]], [{
      type: 'filter',
      logic: 'and',
      conditions: [{ variable: 'Y', op: 'gt', value: 9 }],
      enabled: true
    }]);
    expect(preview.emptyResult).toBe(true);
  });

  test('flagDuplicates marks later copies without deleting rows', () => {
    const data = [[1, 'A'], [2, 'B'], [1, 'A']];
    const out = Prep.applyRecipe(['ID', 'G'], data, [{
      type: 'flagDuplicates',
      flagName: 'duplicate_flag',
      enabled: true
    }]);
    expect(out.nRows).toBe(3);
    expect(out.rows[0][2]).toBe(0);
    expect(out.rows[2][2]).toBe(1);
    expect(out.headers).toContain('duplicate_flag');
  });

  test('wide-to-long conversion preserves id and stacks occasions', () => {
    const headers = ['ID', 'T1', 'T2', 'Age'];
    const data = [[10, 3, 4, 22], [11, 5, 6, 30]];
    const out = Prep.applyRecipe(headers, data, [{
      type: 'wideToLong',
      idVar: 'ID',
      measureVars: ['T1', 'T2'],
      timeName: 'Occasion',
      valueName: 'Score',
      enabled: true
    }]);
    expect(out.nRows).toBe(4);
    expect(out.headers).toEqual(['ID', 'Age', 'Occasion', 'Score']);
    expect(out.rows[0]).toEqual([10, 22, 'T1', 3]);
    expect(out.rows[1]).toEqual([10, 22, 'T2', 4]);
  });

  test('long-to-wide conversion pivots occasion into columns', () => {
    const headers = ['ID', 'Age', 'Occasion', 'Score'];
    const data = [[10, 22, 'T1', 3], [10, 22, 'T2', 4], [11, 30, 'T1', 5], [11, 30, 'T2', 6]];
    const out = Prep.applyRecipe(headers, data, [{
      type: 'longToWide',
      idVar: 'ID',
      timeVar: 'Occasion',
      valueVar: 'Score',
      enabled: true
    }]);
    expect(out.nRows).toBe(2);
    expect(out.headers).toEqual(['ID', 'Age', 'T1', 'T2']);
    expect(out.rows[0]).toEqual([10, 22, 3, 4]);
    expect(out.rows[1]).toEqual([11, 30, 5, 6]);
  });

  test('split by group stacks values into one column per group', () => {
    const headers = ['ID', 'Group', 'Days'];
    const data = [
      ['K1', 'A', 34.3],
      ['K2', 'B', 13.8],
      ['K3', 'C', 30.1],
      ['K4', 'A', 8.7],
      ['K5', 'B', 15.3]
    ];
    const out = Prep.applyRecipe(headers, data, [{
      type: 'splitByGroup',
      groupVar: 'Group',
      valueVar: 'Days',
      enabled: true
    }]);
    expect(out.headers).toEqual(['A', 'B', 'C']);
    expect(out.rows).toEqual([
      [34.3, 13.8, 30.1],
      [8.7, 15.3, null]
    ]);
    expect(out.structural).toBe(true);
    expect(out.nRows).toBe(2);
    expect(out.nVars).toBe(3);
    expect(out.steps[0].status).toBe('applied');
    expect(out.steps[0].description).toBe('Split Days into columns by Group');
  });

  test('split by group rejects the same column for group and value', () => {
    const valid = Prep.validateStep({
      type: 'splitByGroup',
      groupVar: 'Group',
      valueVar: 'Group'
    }, ['ID', 'Group', 'Days']);
    expect(valid.ok).toBe(false);
  });

  test('split by group folds capitalization and keeps a blank value in order', () => {
    const out = Prep.applyRecipe(['G', 'V'], [['A', 1], ['a', null], ['A', 3], ['B', 9]], [{
      type: 'splitByGroup',
      groupVar: 'G',
      valueVar: 'V',
      enabled: true
    }]);
    expect(out.headers).toEqual(['A', 'B']);
    expect(out.rows).toEqual([[1, 9], [null, null], [3, null]]);
  });

  test('split by group makes a safe column name and skips empty rows', () => {
    const out = Prep.applyRecipe(['G', 'V'], [['A/B', 1], ['', ''], ['A/B', 2]], [{
      type: 'splitByGroup',
      groupVar: 'G',
      valueVar: 'V',
      enabled: true
    }]);
    expect(out.headers).toEqual(['A_B']);
    expect(out.rows).toEqual([[1], [2]]);
  });

  test('split by group reports an error when the group column is empty', () => {
    const out = Prep.applyRecipe(['G', 'V'], [], [{
      type: 'splitByGroup',
      groupVar: 'G',
      valueVar: 'V',
      enabled: true
    }]);
    expect(out.steps[0].status).toBe('error');
  });

  test('transpose uses the first column as the new headers', () => {
    const out = Prep.applyRecipe(['ID', 'Age', 'Score'], [['A', 22, 3], ['B', 30, 4]], [{
      type: 'transpose',
      enabled: true
    }]);
    expect(out.headers).toEqual(['ID', 'A', 'B']);
    expect(out.rows).toEqual([['Age', 22, 30], ['Score', 3, 4]]);
  });

  test('disabled and deleted recipe steps are skipped; later steps recalculate', () => {
    const headers = ['Q1', 'Q2'];
    const data = [[1, 2], [3, 4]];
    const steps = [
      { type: 'compute', outputName: 'S', formula: 'Q1 + Q2', enabled: true },
      { type: 'filter', logic: 'and', conditions: [{ variable: 'S', op: 'gt', value: 3 }], enabled: true }
    ];
    const full = Prep.applyRecipe(headers, data, steps);
    expect(full.nRows).toBe(1);

    const disabled = Prep.applyRecipe(headers, data, [
      Object.assign({}, steps[0], { enabled: false }),
      steps[1]
    ]);
    expect(disabled.steps[0].status).toBe('disabled');
    expect(disabled.steps[1].status).toBe('error');

    const deletedFirst = Prep.applyRecipe(headers, data, [steps[1]]);
    expect(deletedFirst.steps[0].status).toBe('error');

    const onlyCompute = Prep.applyRecipe(headers, data, [steps[0]]);
    expect(onlyCompute.nRows).toBe(2);
    expect(onlyCompute.rows[0][2]).toBe(3);
  });

  test('empty columns are one finding and are not also missing or constant', () => {
    const headers = ['ID', 'Item_9', 'Item_10', 'Column 12'];
    const data = [];
    for (let i = 0; i < 180; i++) {
      data.push(['F' + String(i + 1).padStart(3, '0'), i === 0 ? '' : 1, i === 0 ? 1 : '', '']);
    }
    const scan = Prep.scanQuality(headers, data);
    const empty = scan.issues.filter((i) => i.kind === 'empty_cols');
    expect(empty).toHaveLength(1);
    expect(empty[0].affected).toBe(1);
    expect(scan.issues.some((i) => i.variable === 'Column 12' && i.kind === 'missing')).toBe(false);
    const item10 = scan.issues.find((i) => i.variable === 'Item_10' && i.kind === 'missing');
    const item9 = scan.issues.find((i) => i.variable === 'Item_9' && i.kind === 'missing');
    expect(item10.affected).toBe(179);
    expect(item10.missingPercent).toBe(99.4);
    expect(item9.affected).toBe(1);
    expect(item9.missingPercent).toBe(0.6);
    expect(scan.issues.some((i) => i.variable === 'Item_10' && i.kind === 'constant')).toBe(false);
    expect(scan.issues.some((i) => i.variable === 'Item_10' && i.kind === 'insufficient_observed')).toBe(true);
  });

  test('a blank filter condition is incomplete and cannot exclude every row', () => {
    const step = {
      type: 'filter',
      logic: 'and',
      conditions: [{ variable: 'ID', op: 'equals', value: '' }]
    };
    const check = Prep.validateStep(step, ['ID', 'Score']);
    expect(check.ok).toBe(false);
    expect(check.error).toMatch(/Complete the condition/);
  });

  test('wide-to-long keeps only the columns named in the step', () => {
    const headers = ['ID', 'Item_1', 'Empty'];
    const data = [['F001', 3, ''], ['F002', 5, '']];
    const out = Prep.applyRecipe(headers, data, [{
      type: 'wideToLong',
      idVar: 'ID',
      measureVars: ['Item_1'],
      timeName: 'Item',
      valueName: 'Value',
      enabled: true
    }]);
    expect(out.nRows).toBe(2);
    expect(out.rows.map((row) => row[row.length - 2])).toEqual(['Item_1', 'Item_1']);
    expect(out.headers).toContain('Empty');
  });

  test('possible missing codes are reported and not applied', () => {
    const scan = Prep.scanQuality(['Score'], [[1], [99], [0], ['NA']]);
    const cand = scan.issues.find((i) => i.kind === 'missing_code_candidate');
    expect(cand).toBeTruthy();
    expect(cand.candidates.map((c) => c.label)).toEqual(expect.arrayContaining(['99', 'NA']));
    expect(scan.summary.readiness).toBe('unassessed');
    const out = Prep.applyRecipe(['Score'], [[1], [99]], []);
    expect(out.rows[1][0]).toBe(99);
  });

  test('duplicate headers are one finding', () => {
    const scan = Prep.scanQuality(['Age', 'age'], [[1, 2]]);
    expect(scan.issues.some((i) => i.kind === 'duplicate_headers')).toBe(true);
  });

  test('overlapping recode ranges are rejected and a taken name is rejected', () => {
    const overlap = Prep.validateStep({
      type: 'recode', source: 'Q', outputName: 'Q2', ranges: [{ min: 1, max: 5, to: 'A' }, { min: 5, max: 9, to: 'B' }]
    }, ['Q']);
    expect(overlap.ok).toBe(false);
    const taken = Prep.validateStep({
      type: 'recode', source: 'Q', outputName: 'Q', mapping: { '1': 'A' }
    }, ['Q']);
    expect(taken.ok).toBe(false);
  });

  test('a zero-match filter stays blocked until an explicit empty export', () => {
    const step = { type: 'filter', logic: 'and', conditions: [{ variable: 'Y', op: 'gt', value: 9 }], enabled: true };
    const blocked = Prep.previewRecipe(['Y'], [[1], [2]], [step]);
    expect(blocked.emptyResult).toBe(true);
    expect(blocked.emptyBlocked).toBe(true);
    const allowed = Prep.previewRecipe(['Y'], [[1], [2]], [step], { allowEmptyExport: true });
    expect(allowed.emptyBlocked).toBe(false);
  });

  test('wide-to-long counts selected measures and can drop blanks', () => {
    const headers = ['ID'].concat(Array.from({ length: 8 }, (_, i) => 'Item_' + (i + 1)));
    const data = [];
    for (let r = 0; r < 180; r++) data.push([r].concat(Array.from({ length: 8 }, () => 1)));
    const measures = headers.slice(1);
    const plan = Prep.widePlan(headers, data, { idVar: 'ID', measureVars: measures });
    expect(plan.outputRows).toBe(1440);
    const twenty = ['ID'].concat(Array.from({ length: 20 }, (_, i) => 'M' + i));
    const wide = [];
    for (let r = 0; r < 180; r++) wide.push([r].concat(Array.from({ length: 20 }, () => (r === 0 ? '' : 1))));
    const kept = Prep.widePlan(twenty, wide, { idVar: 'ID', measureVars: twenty.slice(1) });
    expect(kept.outputRows).toBe(3600);
    const dropped = Prep.applyRecipe(['ID', 'A'], [['F', ''], ['G', 2]], [{
      type: 'wideToLong', idVar: 'ID', measureVars: ['A'], timeName: 'Item', valueName: 'Value', dropMissing: true, enabled: true
    }]);
    expect(dropped.nRows).toBe(1);
    expect(dropped.rows[0][0]).toBe('G');
  });

  test('long-to-wide reports collisions and does not aggregate unless asked', () => {
    const headers = ['ID', 'Time', 'Score'];
    const data = [[1, 'T1', 3], [1, 'T1', 9]];
    const blocked = Prep.applyRecipe(headers, data, [{
      type: 'longToWide', idVar: 'ID', timeVar: 'Time', valueVar: 'Score', enabled: true
    }]);
    expect(blocked.steps[0].status).toBe('error');
    expect(blocked.nRows).toBe(2);
    const mean = Prep.applyRecipe(headers, data, [{
      type: 'longToWide', idVar: 'ID', timeVar: 'Time', valueVar: 'Score', aggregate: 'mean', enabled: true
    }]);
    expect(mean.rows[0][1]).toBe(6);
  });

  test('divide by zero stays missing and is counted', () => {
    const out = Prep.applyRecipe(['A', 'B'], [[4, 0]], [{
      type: 'compute', outputName: 'Q', formula: 'A / B', enabled: true
    }]);
    expect(out.rows[0][2]).toBe(null);
    expect(out.warnings.some((w) => /divisor was zero/.test(w))).toBe(true);
  });

  test('a changed source stamp rejects the preview', () => {
    const stamp = Prep.sourceStamp(['A'], [[1]]);
    const preview = Prep.previewRecipe(['A'], [[2]], [], { expectedStamp: stamp });
    expect(preview.stale).toBe(true);
    expect(preview.values).toBe(null);
  });

  test('drop empty columns then stack uses the reduced table', () => {
    const headers = ['ID', 'Item', 'Empty'];
    const data = [['F1', 3, ''], ['F2', 4, '']];
    const out = Prep.applyRecipe(headers, data, [
      { type: 'dropVariables', variables: ['Empty'], enabled: true },
      { type: 'wideToLong', idVar: 'ID', measureVars: ['Item'], timeName: 'ItemName', valueName: 'Value', enabled: true }
    ]);
    expect(out.steps.every((s) => s.status === 'applied')).toBe(true);
    expect(out.nRows).toBe(2);
    expect(out.headers).toEqual(['ID', 'ItemName', 'Value']);
  });

  test('mixed type blocks numeric analysis only when the column is clearly numeric', () => {
    const comments = [['ok']];
    for (let i = 0; i < 108; i++) comments.push(['see the note']);
    comments[0] = [10];
    const commentScan = Prep.scanQuality(['Comment10'], comments);
    expect(commentScan.issues.some((i) => i.kind === 'mixed_type')).toBe(false);
    expect(Prep.profileVariable(['Comment10'], comments, 0).numericIntent).toBe(false);

    const half = Prep.scanQuality(['Score'], [[1], [2], [3], ['a'], ['b']]);
    expect(half.issues.some((i) => i.kind === 'mixed_type')).toBe(false);

    const oneEach = Prep.scanQuality(['Score'], [[1], ['note']]);
    expect(oneEach.issues.some((i) => i.kind === 'mixed_type')).toBe(false);

    const numeric = [];
    for (let i = 0; i < 9; i++) numeric.push([i + 1]);
    numeric.push(['unknown']);
    const numericScan = Prep.scanQuality(['Score'], numeric);
    const mixed = numericScan.issues.filter((i) => i.kind === 'mixed_type');
    expect(mixed.length).toBe(1);
    expect(mixed[0].severity).toBe('required');
    expect(mixed[0].affected).toBe(1);
    expect(mixed[0].numeric).toBe(9);
    expect(numericScan.errors).toBe(1);

    const exact = Prep.scanQuality(['Score'], [[1], [2], [3], [4], ['x']]);
    expect(exact.issues.filter((i) => i.kind === 'mixed_type').length).toBe(1);

    const below = Prep.scanQuality(['Score'], [[1], [2], [3], ['x']]);
    expect(below.issues.some((i) => i.kind === 'mixed_type')).toBe(false);

    const blanks = [[''], [''], [1], [2], [3], [4], ['n/a']];
    const blankScan = Prep.scanQuality(['Score'], blanks);
    expect(blankScan.issues.filter((i) => i.kind === 'mixed_type').length).toBe(1);

    const coded = Prep.scanQuality(['Score'], [[1], [2], [3], [99], ['note'], ['see note']], { missingCodes: [99] });
    expect(coded.issues.some((i) => i.kind === 'mixed_type')).toBe(false);
    expect(coded.issues.some((i) => i.kind === 'missing_codes')).toBe(true);
  });

  test('compute supports mean, if, and arithmetic', () => {
    const out = Prep.applyRecipe(['Q1', 'Q2'], [[2, 4], [10, 0]], [{
      type: 'compute',
      outputName: 'M',
      formula: 'if(Q2 = 0, Q1, mean(Q1, Q2))',
      enabled: true
    }]);
    expect(out.rows[0][2]).toBe(3);
    expect(out.rows[1][2]).toBe(10);
  });
});
