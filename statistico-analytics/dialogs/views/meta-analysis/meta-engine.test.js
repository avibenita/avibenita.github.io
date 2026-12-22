/** @jest-environment node */
const Meta = require('./meta-engine.js');

function holtSpec(overrides) {
  return Object.assign({
    effectType: 'direct',
    effectMeasure: 'logor',
    numeratorLabel: 'Stronger social relationships',
    referenceLabel: 'Weaker social relationships',
    eventLabel: 'Survival',
    outcomeBetter: 'higher'
  }, overrides);
}

describe('parseNumber Unicode / whitespace', () => {
  test('reads Unicode minus and thin/nbsp so Holt-Lunstad lnOR cells stay numeric', () => {
    const values = [
      0.12, -0.04, '\u22120.318', ' 0.55 ', '\u00A0\u22120.091\u00A0',
      '\u20130.220', '1,25'
    ];
    const parsed = values.map(Meta.parseNumber);
    expect(parsed.every(isFinite)).toBe(true);
    expect(parsed[2]).toBeCloseTo(-0.318, 10);
    expect(parsed[4]).toBeCloseTo(-0.091, 10);
    expect(parsed[5]).toBeCloseTo(-0.220, 10);
    expect(parsed[6]).toBeCloseTo(1.25, 10);
  });

  test('does not treat age-band text as a number', () => {
    expect(Number.isFinite(Meta.parseNumber('35–49'))).toBe(false);
    expect(Number.isFinite(Meta.parseNumber('65+'))).toBe(false);
  });
});

describe('precomputed ratio defaults', () => {
  test('log OR defaults to Group A / Group B / Event / not specified', () => {
    const d = Meta.defaultDirectionLabels({ effectType: 'direct', effectMeasure: 'logor' });
    expect(d.numeratorLabel).toBe('Group A');
    expect(d.referenceLabel).toBe('Group B');
    expect(d.eventLabel).toBe('Event');
    expect(d.outcomeBetter).toBe('none');
  });

  test('binary keeps Treatment / Control and adverse-by-default event meaning', () => {
    const d = Meta.defaultDirectionLabels({ effectType: 'binary', effectMeasure: 'or' });
    expect(d.numeratorLabel).toBe('Treatment');
    expect(d.referenceLabel).toBe('Control');
    expect(d.outcomeBetter).toBe('lower');
  });

  test('generic effect does not assume Treatment / Control', () => {
    const spec = { effectType: 'direct', effectMeasure: 'generic' };
    expect(Meta.comparisonLabel(spec)).toBe('Negative effect / Positive effect');
    expect(Meta.forestFavorLabels(spec)).toEqual({
      left: 'Negative effect',
      right: 'Positive effect'
    });
  });
});

describe('direction logic for ratios', () => {
  const or = { effectType: 'direct', effectMeasure: 'logor' };

  test('OR > 1 with beneficial event favours numerator', () => {
    const spec = Object.assign({}, or, {
      numeratorLabel: 'Group A',
      referenceLabel: 'Group B',
      eventLabel: 'Recovery',
      outcomeBetter: 'higher'
    });
    expect(Meta.favoredGroup(1.55, spec)).toBe('Group A');
    expect(Meta.forestFavorLabels(spec)).toEqual({
      left: 'Favours Group B',
      right: 'Favours Group A'
    });
    const text = Meta.interpretRatio(spec, 1.55, 1.46, 1.64).lead;
    expect(text).toMatch(/greater odds of Recovery/);
    expect(text).not.toMatch(/risk/i);
  });

  test('OR > 1 with adverse event favours reference', () => {
    const spec = Object.assign({}, or, {
      numeratorLabel: 'Treatment',
      referenceLabel: 'Control',
      eventLabel: 'Death',
      outcomeBetter: 'lower'
    });
    expect(Meta.favoredGroup(1.55, spec)).toBe('Control');
    expect(Meta.forestFavorLabels(spec)).toEqual({
      left: 'Favours Treatment',
      right: 'Favours Control'
    });
    const text = Meta.interpretRatio(spec, 1.55, 1.46, 1.64).lead;
    expect(text).toMatch(/greater odds of Death/);
    expect(text).not.toMatch(/risk/i);
  });

  test('OR < 1 with beneficial event favours reference', () => {
    const spec = Object.assign({}, or, {
      numeratorLabel: 'Group A',
      referenceLabel: 'Group B',
      eventLabel: 'Survival',
      outcomeBetter: 'higher'
    });
    expect(Meta.favoredGroup(0.70, spec)).toBe('Group B');
    const text = Meta.interpretRatio(spec, 0.70, 0.55, 0.88).lead;
    expect(text).toMatch(/lower odds of Survival/);
    expect(text).not.toMatch(/risk/i);
  });

  test('OR < 1 with adverse event favours numerator', () => {
    const spec = Object.assign({}, or, {
      numeratorLabel: 'Treatment',
      referenceLabel: 'Control',
      eventLabel: 'Relapse',
      outcomeBetter: 'lower'
    });
    expect(Meta.favoredGroup(0.70, spec)).toBe('Treatment');
    const text = Meta.interpretRatio(spec, 0.70, 0.55, 0.88).lead;
    expect(text).toMatch(/lower odds of Relapse/);
    expect(text).not.toMatch(/risk/i);
  });

  test('unspecified event meaning hides favours and uses lower/higher ratio labels', () => {
    const spec = Object.assign({}, or, { outcomeBetter: 'none' });
    expect(Meta.favoredGroup(1.55, spec)).toBe(null);
    expect(Meta.forestFavorLabels(spec)).toEqual({
      left: 'Lower ratio',
      right: 'Higher ratio'
    });
    const interp = Meta.interpretRatio(spec, 1.55, 1.46, 1.64);
    expect(interp.favored).toBe(null);
    expect(interp.lead).not.toMatch(/favour/i);
    expect(interp.change).toBe('55% higher odds');
    expect(interp.lead).not.toMatch(/risk/i);
  });

  test('custom observational group labels appear in the header', () => {
    const spec = holtSpec({ outcomeBetter: 'higher' });
    const header = Meta.resultsHeader(spec);
    expect(header.comparison).toBe('Stronger social relationships / Weaker social relationships');
    expect(header.outcomeLine).toBe('Outcome: Survival · Beneficial');
  });
});

describe('binary raw-count labels stay editable defaults', () => {
  test('Treatment / Control remain the binary defaults and OR still says odds', () => {
    const spec = {
      effectType: 'binary',
      effectMeasure: 'or',
      numeratorLabel: 'Drug',
      referenceLabel: 'Placebo',
      eventLabel: 'Relapse',
      outcomeBetter: 'lower'
    };
    expect(Meta.defaultDirectionLabels({ effectType: 'binary', effectMeasure: 'or' }).numeratorLabel).toBe('Treatment');
    expect(Meta.favoredGroup(0.70, spec)).toBe('Drug');
    expect(Meta.interpretRatio(spec, 0.70, 0.55, 0.88).lead).toMatch(/lower odds of Relapse/);
    expect(Meta.interpretRatio(spec, 0.70, 0.55, 0.88).lead).not.toMatch(/risk/i);
  });
});

describe('OR vs RR wording', () => {
  test('OR wording uses odds, never risk', () => {
    const spec = { effectType: 'direct', effectMeasure: 'logor', outcomeBetter: 'none' };
    expect(Meta.ratioQuantityWord(spec)).toBe('odds');
    expect(Meta.describeRatioChange(spec, 1.55)).toBe('55% higher odds');
    expect(Meta.interpretRatio(spec, 1.55, 1.46, 1.64).lead).not.toMatch(/risk/i);
  });

  test('RR wording uses risk', () => {
    const spec = { effectType: 'direct', effectMeasure: 'logrr', outcomeBetter: 'none' };
    expect(Meta.ratioQuantityWord(spec)).toBe('risk');
    expect(Meta.describeRatioChange(spec, 1.55)).toBe('55% higher risk');
    expect(Meta.interpretRatio(spec, 1.55, 1.46, 1.64).lead).toMatch(/risk/);
  });
});

describe('Holt-Lunstad beneficial OR', () => {
  test('association sentence uses custom labels and odds', () => {
    const spec = holtSpec({ outcomeBetter: 'higher' });
    const interp = Meta.interpretRatio(spec, 1.55, 1.46, 1.64);
    expect(interp.lead).toBe(
      'Stronger social relationships were associated with greater odds of Survival, OR = 1.550, 95% CI [1.460, 1.640]'
    );
    expect(interp.favored).toBe('Stronger social relationships');
    expect(interp.forest).toEqual({
      left: 'Favours Weaker social relationships',
      right: 'Favours Stronger social relationships'
    });
    expect(interp.lead).not.toMatch(/risk/i);
    expect(interp.lead).not.toMatch(/Treatment|Control/);
  });
});

describe('Holt-Lunstad sized import', () => {
  test('all 148 lnOR values parse when 9 use Unicode minus / nbsp', () => {
    const headers = ['Study', 'lnOR', 'SE'];
    const rows = [];
    for (let i = 0; i < 148; i++) {
      const yi = (i % 11 === 0) ? -0.12 - i / 400 : 0.08 + i / 500;
      const raw = (i % 16 === 0)
        ? ('\u2212' + Math.abs(yi).toFixed(4))
        : (i % 19 === 0)
          ? ('\u00A0' + yi.toFixed(4) + '\u00A0')
          : yi;
      rows.push(['Study ' + (i + 1), raw, 0.12 + (i % 7) * 0.01]);
    }
    const spec = {
      effectType: 'direct',
      effectMeasure: 'logor',
      studyCol: 0,
      effectCol: 1,
      seCol: 2,
      uncertaintyType: 'se',
      model: 'random',
      tauEstimator: 'dl',
      hartungKnapp: false,
      outcomeBetter: 'none'
    };
    const bundle = Meta.buildMetaBundle(headers, rows, spec);
    expect(bundle.error).toBeFalsy();
    expect(bundle.k).toBe(148);
    expect(bundle.studies).toHaveLength(148);
  });
});

describe('extractStudyEffect numeric import', () => {
  test('accepts Unicode minus in precomputed log OR + SE', () => {
    const spec = {
      effectType: 'direct',
      effectMeasure: 'logor',
      effectCol: 0,
      seCol: 1,
      uncertaintyType: 'se'
    };
    const ok = Meta.extractStudyEffect(['\u22120.437', '0.11'], spec);
    expect(ok).not.toBe(null);
    expect(ok.yi).toBeCloseTo(-0.437, 10);
    const dropped = Meta.extractStudyEffect(['35–49', '0.11'], spec);
    expect(dropped).toBe(null);
  });
});

describe('leave-one-out refits the same model', () => {
  const headers = ['Study', 'yi', 'se'];
  const rows = [
    ['S01', 0.10, 0.20],
    ['S02', 0.20, 0.20],
    ['S03', 0.30, 0.20],
    ['S04', 0.40, 0.20],
    ['S05', 0.50, 0.20],
    ['S06', 0.90, 0.20]
  ];
  const spec = {
    effectType: 'direct',
    effectMeasure: 'generic',
    studyCol: 0,
    effectCol: 1,
    seCol: 2,
    uncertaintyType: 'se',
    model: 'random',
    tauEstimator: 'reml',
    hartungKnapp: true
  };

  test('each preview matches an independent rebuild of the identical subset', () => {
    const full = Meta.buildMetaBundle(headers, rows, spec);
    const loo = Meta.leaveOneOut(headers, rows, spec);
    expect(loo.error).toBeFalsy();
    expect(loo.rows).toHaveLength(6);
    loo.rows.forEach((row) => {
      const subset = rows.filter((_, idx) => idx !== row.omittedRowIndex);
      const fresh = Meta.buildMetaBundle(headers, subset, spec);
      expect(row.error).toBeFalsy();
      expect(row.k).toBe(fresh.k);
      expect(row.effect).toBeCloseTo(fresh.pooled.effect, 12);
      expect(row.ciLower).toBeCloseTo(fresh.pooled.ciLower, 12);
      expect(row.ciUpper).toBeCloseTo(fresh.pooled.ciUpper, 12);
      expect(row.I2).toBeCloseTo(fresh.heterogeneity.I2, 12);
      expect(row.tau2).toBeCloseTo(fresh.heterogeneity.tau2, 12);
      expect(row.piLower).toBeCloseTo(fresh.pooled.piLower, 12);
      expect(row.piUpper).toBeCloseTo(fresh.pooled.piUpper, 12);
      expect(row.df).toBe(fresh.pooled.df != null ? fresh.pooled.df : fresh.heterogeneity.df);
      expect(row.delta).toBeCloseTo(fresh.pooled.effect - full.pooled.effect, 12);
    });
  });

  test('does not replace a failed subset with zero', () => {
    const tiny = {
      effectType: 'direct',
      effectMeasure: 'generic',
      studyCol: 0,
      effectCol: 1,
      seCol: 2,
      uncertaintyType: 'se',
      model: 'random',
      tauEstimator: 'reml',
      hartungKnapp: true
    };
    const loo = Meta.leaveOneOut(headers, rows.slice(0, 2), tiny);
    expect(loo.disabled).toBe(true);
    expect(loo.rows).toEqual([]);
  });

  test('recording fixture Cohen d REML HK stays on the production engine', () => {
    const demoHeaders = ['study_id', 'study_setting', 'intervention_n', 'intervention_mean', 'intervention_sd', 'control_n', 'control_mean', 'control_sd'];
    const demoRows = [
      ['S01', 'Community', 234, 54.875, 12.2, 110, 48.601, 8.58],
      ['S02', 'Specialist clinic', 153, 63.008, 8.042, 87, 56.15, 8.792],
      ['S03', 'Community', 88, 53.825, 11.805, 181, 45.036, 12.45],
      ['S04', 'Specialist clinic', 171, 49.623, 7.975, 71, 49.578, 8.037],
      ['S05', 'Community', 113, 56.963, 8.288, 158, 51.646, 8.266],
      ['S06', 'Specialist clinic', 123, 48.514, 10.685, 178, 45.764, 9.667],
      ['S07', 'Community', 220, 51.357, 10.706, 200, 48.34, 8.769],
      ['S08', 'Specialist clinic', 97, 49.492, 8.782, 156, 42.078, 11.116],
      ['S09', 'Community', 229, 56.46, 7.909, 80, 48.74, 9.182],
      ['S10', 'Specialist clinic', 202, 46.624, 10.935, 189, 42.58, 11.349],
      ['S11', 'Community', 226, 46.726, 8.799, 137, 47.791, 10.68],
      ['S12', 'Specialist clinic', 162, 50.893, 9.835, 73, 47.129, 9.825],
      ['S13', 'Community', 147, 46.885, 7.63, 112, 44.881, 7.905],
      ['S14', 'Specialist clinic', 173, 54.52, 8.525, 219, 48.465, 8.977],
      ['S15', 'Community', 97, 51.456, 8.255, 165, 51.447, 11.985],
      ['S16', 'Specialist clinic', 93, 63.432, 9.103, 148, 54.944, 10.028],
      ['S17', 'Community', 61, 58.21, 10.537, 176, 55.602, 8.622],
      ['S18', 'Specialist clinic', 102, 44.815, 10.777, 217, 43.365, 10.453]
    ];
    const demoSpec = {
      effectType: 'continuous',
      effectMeasure: 'cohend',
      model: 'random',
      tauEstimator: 'reml',
      hartungKnapp: true,
      outcomeBetter: 'lower',
      studyCol: 0,
      n1Col: 2,
      mean1Col: 3,
      sd1Col: 4,
      n2Col: 5,
      mean2Col: 6,
      sd2Col: 7
    };
    const bundle = Meta.buildMetaBundle(demoHeaders, demoRows, demoSpec);
    expect(bundle.k).toBe(18);
    expect(bundle.pooled.effect).toBeCloseTo(0.4345725827497005, 10);
    expect(bundle.pooled.ciLower).toBeCloseTo(0.27567410691117794, 10);
    expect(bundle.pooled.ciUpper).toBeCloseTo(0.593471058588223, 10);
    expect(bundle.pooled.piLower).toBeCloseTo(-0.2033742282963346, 10);
    expect(bundle.pooled.piUpper).toBeCloseTo(1.0725193937957356, 10);
    expect(bundle.heterogeneity.I2).toBeCloseTo(84.51232482592808, 8);
    expect(Meta.favoredGroup(bundle.pooled.effect, demoSpec)).toBe('Control');
    expect(bundle.studies[10].sourceId).toBe('r10');
    expect(bundle.bias.available).toBe(false);
    expect(bundle.bias.reason).toMatch(/standardized mean differences/);
  });

  test('18-study MD preview without S05 matches the independent rebuild', () => {
    const demoHeaders = ['study_id', 'study_setting', 'intervention_n', 'intervention_mean', 'intervention_sd', 'control_n', 'control_mean', 'control_sd'];
    const demoRows = [
      ['S01', 'Community', 234, 54.875, 12.2, 110, 48.601, 8.58],
      ['S02', 'Specialist clinic', 153, 63.008, 8.042, 87, 56.15, 8.792],
      ['S03', 'Community', 88, 53.825, 11.805, 181, 45.036, 12.45],
      ['S04', 'Specialist clinic', 171, 49.623, 7.975, 71, 49.578, 8.037],
      ['S05', 'Community', 113, 56.963, 8.288, 158, 51.646, 8.266],
      ['S06', 'Specialist clinic', 123, 48.514, 10.685, 178, 45.764, 9.667],
      ['S07', 'Community', 220, 51.357, 10.706, 200, 48.34, 8.769],
      ['S08', 'Specialist clinic', 97, 49.492, 8.782, 156, 42.078, 11.116],
      ['S09', 'Community', 229, 56.46, 7.909, 80, 48.74, 9.182],
      ['S10', 'Specialist clinic', 202, 46.624, 10.935, 189, 42.58, 11.349],
      ['S11', 'Community', 226, 46.726, 8.799, 137, 47.791, 10.68],
      ['S12', 'Specialist clinic', 162, 50.893, 9.835, 73, 47.129, 9.825],
      ['S13', 'Community', 147, 46.885, 7.63, 112, 44.881, 7.905],
      ['S14', 'Specialist clinic', 173, 54.52, 8.525, 219, 48.465, 8.977],
      ['S15', 'Community', 97, 51.456, 8.255, 165, 51.447, 11.985],
      ['S16', 'Specialist clinic', 93, 63.432, 9.103, 148, 54.944, 10.028],
      ['S17', 'Community', 61, 58.21, 10.537, 176, 55.602, 8.622],
      ['S18', 'Specialist clinic', 102, 44.815, 10.777, 217, 43.365, 10.453]
    ];
    const spec = {
      effectType: 'continuous',
      effectMeasure: 'md',
      model: 'random',
      tauEstimator: 'reml',
      hartungKnapp: true,
      outcomeBetter: 'lower',
      studyCol: 0,
      n1Col: 2,
      mean1Col: 3,
      sd1Col: 4,
      n2Col: 5,
      mean2Col: 6,
      sd2Col: 7
    };
    const current = Meta.buildMetaBundle(demoHeaders, demoRows, spec);
    const preview = Meta.previewExclusion(demoHeaders, demoRows, spec, [4]);
    const fresh = Meta.buildMetaBundle(demoHeaders, demoRows.filter((_, idx) => idx !== 4), spec);
    expect(current.k).toBe(18);
    expect(current.pooled.effect).toBeCloseTo(4.17398093246888, 10);
    expect(current.pooled.ciLower).toBeCloseTo(2.6585, 3);
    expect(current.pooled.ciUpper).toBeCloseTo(5.6894, 3);
    expect(current.heterogeneity.I2).toBeCloseTo(84.87757311186513, 8);
    expect(preview.prospective.k).toBe(17);
    expect(preview.prospective.effect).toBeCloseTo(4.105057151394965, 10);
    expect(preview.prospective.effect).toBeCloseTo(fresh.pooled.effect, 12);
    expect(preview.prospective.ciLower).toBeCloseTo(fresh.pooled.ciLower, 12);
    expect(preview.prospective.ciUpper).toBeCloseTo(fresh.pooled.ciUpper, 12);
    expect(fresh.pooled.effect - current.pooled.effect).toBeCloseTo(-0.068923781073915, 10);
  });
});

describe('exclusion preview and asymmetry eligibility', () => {
  const headers = ['Study', 'yi', 'se'];
  const rows = [
    ['S01', 0.10, 0.20],
    ['S02', 0.20, 0.20],
    ['S03', 0.30, 0.20],
    ['S04', 0.40, 0.20],
    ['S05', 0.50, 0.20],
    ['S06', 0.90, 0.20]
  ];
  const spec = {
    effectType: 'direct',
    effectMeasure: 'generic',
    studyCol: 0,
    effectCol: 1,
    seCol: 2,
    uncertaintyType: 'se',
    model: 'random',
    tauEstimator: 'reml',
    hartungKnapp: true
  };

  test('preview exclusion matches an independent rebuild and keeps original source IDs', () => {
    const current = Meta.buildMetaBundle(headers, rows, spec);
    const preview = Meta.previewExclusion(headers, rows, spec, [5]);
    const fresh = Meta.buildMetaBundle(headers, rows.filter((_, idx) => idx !== 5), spec);
    expect(preview.error).toBeFalsy();
    expect(preview.prospective.k).toBe(fresh.k);
    expect(preview.prospective.effect).toBeCloseTo(fresh.pooled.effect, 12);
    expect(preview.prospective.ciLower).toBeCloseTo(fresh.pooled.ciLower, 12);
    expect(preview.prospective.ciUpper).toBeCloseTo(fresh.pooled.ciUpper, 12);
    expect(preview.prospective.piLower).toBeCloseTo(fresh.pooled.piLower, 12);
    expect(preview.prospective.piUpper).toBeCloseTo(fresh.pooled.piUpper, 12);
    expect(preview.prospective.I2).toBeCloseTo(fresh.heterogeneity.I2, 12);
    expect(preview.prospective.tau2).toBeCloseTo(fresh.heterogeneity.tau2, 12);
    expect(preview.prospective.df).toBe(fresh.pooled.df);
    expect(preview.bundle.studies.map((s) => s.sourceId)).toEqual(['r0', 'r1', 'r2', 'r3', 'r4']);
    expect(current.k).toBe(6);
    expect(preview.prospective.k).toBe(5);
  });

  test('Egger remains available for a generic continuous measure with k ≥ 3', () => {
    const varied = [
      ['S01', 0.10, 0.18],
      ['S02', 0.20, 0.22],
      ['S03', 0.30, 0.16],
      ['S04', 0.40, 0.25],
      ['S05', 0.50, 0.19],
      ['S06', 0.90, 0.28]
    ];
    const bundle = Meta.buildMetaBundle(headers, varied, spec);
    expect(bundle.bias.available).toBe(true);
    expect(bundle.bias.df).toBe(4);
  });

  test('SMD, Cohen d, and Hedges g suppress Egger', () => {
    ['smd', 'cohend', 'hedges'].forEach((measure) => {
      const elig = Meta.asymmetryEligibility({ effectMeasure: measure }, 18);
      expect(elig.eligible).toBe(false);
      expect(elig.reason).toMatch(/standardized mean differences/);
    });
  });

  test('after excluding down to two studies, pooling remains eligible and Egger does not', () => {
    const preview = Meta.previewExclusion(headers, rows, spec, [2, 3, 4, 5]);
    expect(preview.error).toBeFalsy();
    expect(preview.prospective.k).toBe(2);
    expect(preview.eligibility.canPool).toBe(true);
    expect(preview.eligibility.asymmetry.eligible).toBe(false);
    expect(preview.bundle.bias.available).toBe(false);
    expect(preview.prospective.df).toBe(1);
  });
});
