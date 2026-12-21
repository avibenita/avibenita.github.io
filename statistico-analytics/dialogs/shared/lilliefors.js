/**
 * Fitted-normal Lilliefors p-value.
 * Dallal-Wilkinson approximation with the Stephens modified-statistic branch,
 * matching R nortest::lillie.test. The D statistic is supplied by the caller.
 * Requires n > 4. Continuous data are assumed; ties violate that assumption.
 */
(function (global) {
  'use strict';

  function pValue(D, n) {
    if (!(n > 4) || !Number.isFinite(D) || D < 0) return NaN;
    var Kd = D;
    var nd = n;
    if (n > 100) {
      Kd = D * Math.pow(n / 100, 0.49);
      nd = 100;
    }
    var p = Math.exp(
      -7.01256 * Kd * Kd * (nd + 2.78019)
      + 2.99587 * Kd * Math.sqrt(nd + 2.78019)
      - 0.122119
      + 0.974598 / Math.sqrt(nd)
      + 1.67997 / nd
    );
    if (p > 0.1) {
      var KK = (Math.sqrt(n) - 0.01 + 0.85 / Math.sqrt(n)) * D;
      if (KK <= 0.302) p = 1;
      else if (KK <= 0.5) p = 2.76773 - 19.828315 * KK + 80.709644 * KK * KK - 138.55152 * Math.pow(KK, 3) + 81.218052 * Math.pow(KK, 4);
      else if (KK <= 0.9) p = -4.901232 + 40.662806 * KK - 97.490286 * KK * KK + 94.029866 * Math.pow(KK, 3) - 32.355711 * Math.pow(KK, 4);
      else if (KK <= 1.31) p = 6.198765 - 19.558097 * KK + 23.186922 * KK * KK - 12.234627 * Math.pow(KK, 3) + 2.423045 * Math.pow(KK, 4);
      else p = 0;
    }
    if (!Number.isFinite(p)) return NaN;
    if (p < 0) p = 0;
    if (p > 1) p = 1;
    return p;
  }

  var api = { pValue: pValue };
  global.StatisticoLilliefors = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
}(typeof window !== 'undefined' ? window : globalThis));
