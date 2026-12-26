/**
 * Independent Means numerical contract.
 * Loaded as a classic script by the results page and as an ES module by the
 * video-workflow validator. Welch probability and intervals use the Student t
 * distribution. Mann–Whitney uses the asymptotic normal approximation without
 * a continuity correction. Planning totals are raised to a balanced allocation.
 */
(function (root) {
  function mean(a) {
    if (!a || !a.length) return NaN;
    return a.reduce((x, y) => x + y, 0) / a.length;
  }

  function variance(a) {
    if (!a || a.length < 2) return NaN;
    const m = mean(a);
    let s = 0;
    for (let i = 0; i < a.length; i += 1) s += (a[i] - m) * (a[i] - m);
    return s / (a.length - 1);
  }

  function unavailableTest(diff, reason, df) {
    return {
      t: NaN,
      df: isFinite(df) ? df : NaN,
      se: NaN,
      p: NaN,
      diff: diff,
      ciLow: NaN,
      ciHigh: NaN,
      available: false,
      reason: reason
    };
  }

  function lnGamma(z) {
    const p = [
      0.99999999999980993,
      676.5203681218851,
      -1259.1392167224028,
      771.32342877765313,
      -176.61502916214059,
      12.507343278686905,
      -0.13857109526572012,
      9.9843695780195716e-6,
      1.5056327351493116e-7
    ];
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
    let x = p[0];
    const zz = z - 1;
    for (let i = 1; i < p.length; i += 1) x += p[i] / (zz + i);
    const t = zz + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (zz + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function betacf(a, b, x) {
    const maxIt = 200;
    const eps = 3e-14;
    const fpmin = 1e-300;
    const qab = a + b;
    const qap = a + 1;
    const qam = a - 1;
    let c = 1;
    let d = 1 - (qab * x) / qap;
    if (Math.abs(d) < fpmin) d = fpmin;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= maxIt; m += 1) {
      const m2 = 2 * m;
      let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < fpmin) d = fpmin;
      c = 1 + aa / c;
      if (Math.abs(c) < fpmin) c = fpmin;
      d = 1 / d;
      h *= d * c;
      aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < fpmin) d = fpmin;
      c = 1 + aa / c;
      if (Math.abs(c) < fpmin) c = fpmin;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < eps) break;
    }
    return h;
  }

  function regularizedIncompleteBeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const lnBeta = lnGamma(a) + lnGamma(b) - lnGamma(a + b);
    const front = Math.exp(a * Math.log(x) + b * Math.log(1 - x) - lnBeta);
    if (x < (a + 1) / (a + b + 2)) return (front * betacf(a, b, x)) / a;
    return 1 - (front * betacf(b, a, 1 - x)) / b;
  }

  function studentTTwoSidedP(t, df) {
    if (!isFinite(t) || !isFinite(df) || df <= 0) return NaN;
    const x = df / (df + t * t);
    return Math.max(0, Math.min(1, regularizedIncompleteBeta(x, df / 2, 0.5)));
  }

  function studentTCdf(t, df) {
    const two = studentTTwoSidedP(t, df);
    if (!isFinite(two)) return NaN;
    if (t === 0) return 0.5;
    const tail = two / 2;
    return t > 0 ? 1 - tail : tail;
  }

  function studentTTailP(t, df, alt) {
    const two = studentTTwoSidedP(t, df);
    if (!isFinite(two)) return NaN;
    return tailP(t, alt, two);
  }

  function studentTCritical(df, alpha) {
    const a = alpha > 0 && alpha < 1 ? alpha : 0.05;
    let lo = 0;
    let hi = 1;
    while (studentTTwoSidedP(hi, df) > a) hi *= 2;
    for (let i = 0; i < 80; i += 1) {
      const mid = (lo + hi) / 2;
      if (studentTTwoSidedP(mid, df) > a) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function interval(diff, se, df, alpha) {
    const crit = studentTCritical(df, alpha);
    return { lo: diff - crit * se, hi: diff + crit * se, critical: crit };
  }

  function tailP(stat, alt, twoSided) {
    if (alt === 'greater') return stat >= 0 ? twoSided / 2 : 1 - twoSided / 2;
    if (alt === 'less') return stat <= 0 ? twoSided / 2 : 1 - twoSided / 2;
    return twoSided;
  }

  function computeWelch(x, y, alt, alpha) {
    const n1 = x.length;
    const n2 = y.length;
    const diff = (n1 && n2) ? mean(x) - mean(y) : NaN;
    if (n1 < 2 || n2 < 2) return unavailableTest(diff, 'Each group needs at least two observations.');
    const v1 = variance(x);
    const v2 = variance(y);
    const se = Math.sqrt(v1 / n1 + v2 / n2);
    if (!(se > 0) || !isFinite(se)) return unavailableTest(diff, 'The standard error is zero or unavailable.');
    const num = (v1 / n1 + v2 / n2) ** 2;
    const den = (v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1);
    if (!(den > 0)) return unavailableTest(diff, 'Welch degrees of freedom are unavailable.');
    const df = num / den;
    const t = diff / se;
    const a = alpha > 0 && alpha < 1 ? alpha : 0.05;
    const p = studentTTailP(t, df, alt);
    const span = interval(diff, se, df, a);
    return {
      t,
      df,
      se,
      p: Math.max(0, Math.min(1, p)),
      diff,
      ciLow: span.lo,
      ciHigh: span.hi,
      alpha: a,
      critical: span.critical,
      available: true
    };
  }

  function computeStudent(x, y, alt, alpha) {
    const n1 = x.length;
    const n2 = y.length;
    const diff = (n1 && n2) ? mean(x) - mean(y) : NaN;
    const df = n1 + n2 - 2;
    if (n1 < 2 || n2 < 2) return unavailableTest(diff, 'Each group needs at least two observations.', df > 0 ? df : NaN);
    if (!(df > 0)) return unavailableTest(diff, 'Student degrees of freedom are unavailable.');
    const v1 = variance(x);
    const v2 = variance(y);
    const sp2 = ((n1 - 1) * v1 + (n2 - 1) * v2) / df;
    const se = Math.sqrt(sp2 * (1 / n1 + 1 / n2));
    if (!(se > 0) || !isFinite(se)) return unavailableTest(diff, 'The pooled standard error is zero or unavailable.', df);
    const t = diff / se;
    const a = alpha > 0 && alpha < 1 ? alpha : 0.05;
    const p = studentTTailP(t, df, alt);
    const span = interval(diff, se, df, a);
    return {
      t,
      df,
      se,
      p: Math.max(0, Math.min(1, p)),
      diff,
      ciLow: span.lo,
      ciHigh: span.hi,
      alpha: a,
      pooled: true,
      available: true
    };
  }

  function erfSeries(x) {
    const ax = Math.abs(x);
    let term = ax;
    let sum = ax;
    for (let n = 1; n < 200; n += 1) {
      term *= -ax * ax / n;
      const next = sum + term / (2 * n + 1);
      if (next === sum) break;
      sum = next;
    }
    const value = (2 / Math.sqrt(Math.PI)) * sum;
    return x < 0 ? -value : value;
  }

  function erfcContinued(x) {
    const ax = Math.abs(x);
    let f = ax;
    let c = ax;
    let d = 0;
    for (let n = 1; n < 200; n += 1) {
      const a = n / 2;
      d = ax + a * d;
      if (d === 0) d = 1e-30;
      d = 1 / d;
      c = ax + a / c;
      if (c === 0) c = 1e-30;
      const del = c * d;
      f *= del;
      if (Math.abs(del - 1) < 1e-16) break;
    }
    const value = Math.exp(-ax * ax) / Math.sqrt(Math.PI) / f;
    return x >= 0 ? value : 2 - value;
  }

  function normalCdf(z) {
    if (!isFinite(z)) return NaN;
    if (z === 0) return 0.5;
    const x = z / Math.SQRT2;
    if (Math.abs(x) < 1.5) return 0.5 * (1 + erfSeries(x));
    const upper = 0.5 * erfcContinued(Math.abs(x));
    return z > 0 ? 1 - upper : upper;
  }

  function normalUpper(z) {
    if (!isFinite(z)) return NaN;
    if (z === 0) return 0.5;
    const x = z / Math.SQRT2;
    if (Math.abs(x) < 1.5) return 0.5 * (1 - erfSeries(x));
    return z > 0 ? 0.5 * erfcContinued(x) : 1 - 0.5 * erfcContinued(-x);
  }

  function computeMannWhitney(x, y, alt) {
    const all = [];
    x.forEach((v) => all.push({ v, g: 1 }));
    y.forEach((v) => all.push({ v, g: 2 }));
    all.sort((a, b) => a.v - b.v);
    let i = 0;
    let tieTerm = 0;
    while (i < all.length) {
      let j = i + 1;
      while (j < all.length && all[j].v === all[i].v) j += 1;
      const tie = j - i;
      tieTerm += tie * tie * tie - tie;
      const rank = (i + 1 + j) / 2;
      for (let k = i; k < j; k += 1) all[k].rank = rank;
      i = j;
    }
    const r1 = all.filter((d) => d.g === 1).reduce((s, d) => s + d.rank, 0);
    const n1 = x.length;
    const n2 = y.length;
    const N = n1 + n2;
    const u = r1 - (n1 * (n1 + 1)) / 2;
    const mu = (n1 * n2) / 2;
    const tieAdj = N > 1 ? tieTerm / (N * (N - 1)) : 0;
    const sigma2 = (n1 * n2 / 12) * ((N + 1) - tieAdj);
    if (!(sigma2 > 0)) {
      return {
        u,
        z: NaN,
        p: NaN,
        continuity: 'none',
        method: 'asymptotic-normal',
        tieCorrection: true,
        available: false,
        reason: 'All observations are tied, so the rank variance is zero.'
      };
    }
    const sigma = Math.sqrt(sigma2);
    const z = (u - mu) / sigma;
    let p = 2 * normalUpper(Math.abs(z));
    if (alt === 'greater') p = normalUpper(z);
    if (alt === 'less') p = normalCdf(z);
    return {
      u,
      z,
      p: Math.max(0, Math.min(1, p)),
      continuity: 'none',
      method: 'asymptotic-normal',
      tieCorrection: true,
      available: true
    };
  }

  function etaSquared(x, y) {
    const n1 = x.length;
    const n2 = y.length;
    const m1 = mean(x);
    const m2 = mean(y);
    const grand = (n1 * m1 + n2 * m2) / Math.max(1, n1 + n2);
    const ssBetween = n1 * (m1 - grand) ** 2 + n2 * (m2 - grand) ** 2;
    const ssWithin = (n1 - 1) * variance(x) + (n2 - 1) * variance(y);
    const total = ssBetween + ssWithin;
    return total > 0 ? ssBetween / total : NaN;
  }

  function balanceGroupTotal(n, k) {
    const total = Number(n);
    const groups = Number(k);
    if (!isFinite(total) || total <= 0 || !isFinite(groups) || groups < 2) return total;
    const rem = total % groups;
    return rem === 0 ? total : total + (groups - rem);
  }

  function parseNum(v) {
    if (v === null || v === undefined || v === '') return NaN;
    const n = Number(String(v).trim().replace(',', '.'));
    return isFinite(n) ? n : NaN;
  }

  function groupsFromFixture(fixture) {
    const headers = fixture.headers;
    const aIdx = headers.indexOf(fixture.spec.groupA);
    const bIdx = headers.indexOf(fixture.spec.groupB);
    const a = [];
    const b = [];
    for (const row of fixture.rows) {
      const av = parseNum(row[aIdx]);
      const bv = parseNum(row[bIdx]);
      if (isFinite(av)) a.push(av);
      if (isFinite(bv)) b.push(bv);
    }
    return { a, b };
  }

  root.StatisticoIndependentContract = {
    mean,
    variance,
    studentTTwoSidedP,
    studentTCdf,
    studentTTailP,
    studentTCritical,
    interval,
    computeWelch,
    computeStudent,
    computeMannWhitney,
    etaSquared,
    balanceGroupTotal,
    groupsFromFixture
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
