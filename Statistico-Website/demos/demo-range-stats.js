(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.StatisticoRangeStats = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function percentileInc(sortedArray, percentile) {
    var index = (percentile / 100) * (sortedArray.length - 1);
    var lower = Math.floor(index);
    var upper = Math.ceil(index);
    var weight = index % 1;
    if (upper >= sortedArray.length) return sortedArray[sortedArray.length - 1];
    return sortedArray[lower] * (1 - weight) + sortedArray[upper] * weight;
  }

  function summarize(values) {
    var data = Array.isArray(values) ? values : [];
    var n = data.length;
    if (n === 0) return { n: 0, mean: null, median: null, sd: null };
    var mean = data.reduce(function (sum, value) { return sum + value; }, 0) / n;
    var sorted = data.slice().sort(function (a, b) { return a - b; });
    var median = percentileInc(sorted, 50);
    var sd = null;
    if (n >= 2) {
      var variance = data.reduce(function (sum, value) {
        return sum + Math.pow(value - mean, 2);
      }, 0) / n;
      sd = Math.sqrt(variance);
    }
    return { n: n, mean: mean, median: median, sd: sd };
  }

  function filterInclusive(values, lower, upper) {
    return (values || []).filter(function (value) {
      return value >= lower && value <= upper;
    });
  }

  function shiftVerdict(baseline, current) {
    if (!current || current.n === 0 || current.mean === null || current.median === null) {
      return { key: 'empty', text: 'No observations in this range.' };
    }
    if (!baseline || baseline.mean === null || baseline.median === null) {
      return { key: 'pending', text: '' };
    }
    var meanShift = Math.abs(baseline.mean - current.mean);
    var medianShift = Math.abs(baseline.median - current.median);
    if (meanShift < 1e-10 && medianShift < 1e-10) {
      return { key: 'full', text: 'Move the upper limit and watch the mean and the median.', meanShift: meanShift, medianShift: medianShift };
    }
    if (Math.abs(meanShift - medianShift) < 1e-10) {
      return { key: 'tie', text: 'Both moved equally.', meanShift: meanShift, medianShift: medianShift };
    }
    if (meanShift > medianShift) {
      return { key: 'mean', text: 'The mean moved more.', meanShift: meanShift, medianShift: medianShift };
    }
    return { key: 'median', text: 'The median moved more.', meanShift: meanShift, medianShift: medianShift };
  }

  function displayDigits(baseline, current) {
    if (!baseline || !current || current.mean === null || current.median === null) return 2;
    var pairs = [
      [baseline.mean, current.mean],
      [baseline.median, current.median],
      [Math.abs(baseline.mean - current.mean), Math.abs(baseline.median - current.median)]
    ];
    for (var i = 0; i < pairs.length; i++) {
      var a = pairs[i][0];
      var b = pairs[i][1];
      if (a === null || b === null || !isFinite(a) || !isFinite(b)) continue;
      if (a.toFixed(2) === b.toFixed(2) && Math.abs(a - b) > 1e-9) return 4;
    }
    return 2;
  }

  function formatStat(value, digits) {
    if (value === null || typeof value !== 'number' || !isFinite(value)) return '\u2014';
    return value.toFixed(digits);
  }

  return {
    percentileInc: percentileInc,
    summarize: summarize,
    filterInclusive: filterInclusive,
    shiftVerdict: shiftVerdict,
    displayDigits: displayDigits,
    formatStat: formatStat
  };
});
