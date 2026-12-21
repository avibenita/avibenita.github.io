/**
 * Shapiro-Wilk normality test.
 * Royston AS R94, Applied Statistics 44(4), 1995.
 * One implementation for the dedicated, shared, and live result paths.
 */
(function (global) {
  'use strict';

  function poly(cc, x) {
    var ret = cc[0];
    if (cc.length > 1) {
      var p = x * cc[cc.length - 1];
      for (var j = cc.length - 2; j > 0; j--) p = (p + cc[j]) * x;
      ret += p;
    }
    return ret;
  }

  function normalInv(p) {
    if (global.jStat && global.jStat.normal && typeof global.jStat.normal.inv === 'function') {
      return global.jStat.normal.inv(p, 0, 1);
    }
    if (global.UniLiveMath && typeof global.UniLiveMath.normalInv === 'function') {
      return global.UniLiveMath.normalInv(p);
    }
    return NaN;
  }

  // Direct erfc keeps the far upper tail. jStat 1.9.4 and UniLiveMath both
  // underflow 1 - CDF, and the matching lower-tail CDF, to 0 near z = 9.6.
  function erfc(x) {
    if (x === 0) return 1;
    var ax = Math.abs(x);
    if (ax < 0.5) {
      var sum = ax;
      var term = ax;
      for (var n = 1; n < 80; n++) {
        term *= -ax * ax / n;
        var add = term / (2 * n + 1);
        sum += add;
        if (Math.abs(add) < 1e-20 * Math.abs(sum)) break;
      }
      var erf = (2 / Math.sqrt(Math.PI)) * sum;
      return x >= 0 ? 1 - erf : 1 + erf;
    }
    var z = ax;
    var f = z;
    var C = f;
    var D = 0;
    for (var i = 1; i <= 200; i++) {
      var a = i / 2;
      D = z + a * D;
      if (D === 0) D = 1e-300;
      C = z + a / C;
      if (C === 0) C = 1e-300;
      D = 1 / D;
      var delta = C * D;
      f *= delta;
      if (Math.abs(delta - 1) < 1e-16) break;
    }
    var erfcPos = Math.exp(-z * z) / (Math.sqrt(Math.PI) * f);
    return x >= 0 ? erfcPos : 2 - erfcPos;
  }

  function normalUpper(z) {
    if (!Number.isFinite(z)) return NaN;
    if (z < 0) return 1 - 0.5 * erfc((-z) / Math.SQRT2);
    return 0.5 * erfc(z / Math.SQRT2);
  }

  function unavailable(reason, n) {
    return {
      statistic: NaN,
      pValue: NaN,
      available: false,
      reason: reason,
      n: n,
      tied: false,
      unreliable: false
    };
  }

  function finiteNumbers(data) {
    if (!Array.isArray(data)) return null;
    var out = [];
    for (var i = 0; i < data.length; i++) {
      var v = Number(data[i]);
      if (!Number.isFinite(v)) return null;
      out.push(v);
    }
    return out;
  }

  function hasTies(values) {
    var seen = {};
    for (var i = 0; i < values.length; i++) {
      var key = String(values[i]);
      if (seen[key]) return true;
      seen[key] = true;
    }
    return false;
  }

  function test(data, opts) {
    var options = opts || {};
    var values = finiteNumbers(data);
    if (!values) return unavailable('nonfinite', data && data.length ? data.length : 0);
    var n = values.length;
    if (n < 3 || n > 5000) return unavailable('n', n);

    var x = values.slice().sort(function (a, b) { return a - b; });
    var range = x[n - 1] - x[0];
    if (!(range > 0) || range < 1e-19) return unavailable('constant', n);
    if (range < 1e-10) {
      for (var r = 0; r < n; r++) x[r] /= range;
      range = x[n - 1] - x[0];
    }

    var nn2 = Math.floor(n / 2);
    var a = new Array(nn2 + 1);
    if (n === 3) {
      a[1] = 0.70710678;
    } else {
      var an25 = n + 0.25;
      var summ2 = 0;
      for (var i = 1; i <= nn2; i++) {
        a[i] = normalInv((i - 0.375) / an25);
        if (!Number.isFinite(a[i])) return unavailable('distribution', n);
        summ2 += a[i] * a[i];
      }
      summ2 *= 2;
      var ssumm2 = Math.sqrt(summ2);
      var rsn = 1 / Math.sqrt(n);
      var c1 = [0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056];
      var c2 = [0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633];
      var a1 = poly(c1, rsn) - a[1] / ssumm2;
      var i1;
      var fac;
      if (n > 5) {
        i1 = 3;
        var a2 = -a[2] / ssumm2 + poly(c2, rsn);
        fac = Math.sqrt((summ2 - 2 * a[1] * a[1] - 2 * a[2] * a[2]) / (1 - 2 * a1 * a1 - 2 * a2 * a2));
        a[2] = a2;
      } else {
        i1 = 2;
        fac = Math.sqrt((summ2 - 2 * a[1] * a[1]) / (1 - 2 * a1 * a1));
      }
      a[1] = a1;
      for (var k = i1; k <= nn2; k++) a[k] /= -fac;
    }

    var sa = -a[1];
    var sx = x[0] / range;
    for (var i2 = 2, j2 = n - 1; i2 <= n; i2++, j2--) {
      sx += x[i2 - 1] / range;
      if (i2 !== j2) sa += Math.sign(i2 - j2) * a[Math.min(i2, j2)];
    }
    sa /= n;
    sx /= n;
    var ssa = 0;
    var ssx = 0;
    var sax = 0;
    for (var i3 = 1, j3 = n; i3 <= n; i3++, j3--) {
      var asa = i3 !== j3 ? Math.sign(i3 - j3) * a[Math.min(i3, j3)] - sa : -sa;
      var xsx = x[i3 - 1] / range - sx;
      ssa += asa * asa;
      ssx += xsx * xsx;
      sax += asa * xsx;
    }
    if (!(ssa > 0) || !(ssx > 0)) return unavailable('constant', n);
    var ssassx = Math.sqrt(ssa * ssx);
    var w1 = (ssassx - sax) * (ssassx + sax) / (ssa * ssx);
    var W = 1 - w1;
    if (W > 1) W = 1;
    if (W < 0) W = 0;

    var pValue;
    if (n === 3) {
      pValue = 1.90985931710274 * (Math.asin(Math.sqrt(Math.max(W, 0))) - 1.04719755119660);
      if (pValue < 0) pValue = 0;
    } else {
      var y = Math.log(Math.max(w1, Number.MIN_VALUE));
      var m;
      var s;
      if (n <= 11) {
        var gamma = poly([-2.273, 0.459], n);
        if (y >= gamma) {
          pValue = 1e-99;
        } else {
          y = -Math.log(gamma - y);
          m = poly([0.544, -0.39978, 0.025054, -6.714e-4], n);
          s = Math.exp(poly([1.3822, -0.77857, 0.062767, -0.0020322], n));
          pValue = normalUpper((y - m) / s);
        }
      } else {
        var xx = Math.log(n);
        m = poly([-1.5861, -0.31082, -0.083751, 0.0038915], xx);
        s = Math.exp(poly([-0.4803, -0.082676, 0.0030302], xx));
        pValue = normalUpper((y - m) / s);
      }
    }
    if (!Number.isFinite(pValue)) return unavailable('distribution', n);
    if (pValue < 0) pValue = 0;
    if (pValue > 1) pValue = 1;

    var tied = hasTies(values);
    return {
      statistic: W,
      pValue: pValue,
      available: true,
      reason: null,
      n: n,
      tied: tied,
      unreliable: tied && !options.allowTies
    };
  }

  var api = { test: test };
  global.StatisticoShapiroWilk = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : globalThis));
