/* Label agreement for two K-means solutions on shared row ids.
   Adjusted Rand is permutation-invariant. Reassignment counts use an explicit
   label match and are omitted when the two solutions have different k. */
var StatisticoClusterStability = (function () {
  function comb2(n) {
    n = Number(n) || 0;
    return n < 2 ? 0 : (n * (n - 1)) / 2;
  }

  function contingency(a, b) {
    var rowIndex = new Map();
    var colIndex = new Map();
    var rowKeys = [];
    var colKeys = [];
    var table = [];
    function col(map, keys, lab) {
      if (!map.has(lab)) {
        map.set(lab, keys.length);
        keys.push(lab);
      }
      return map.get(lab);
    }
    for (var i = 0; i < a.length; i++) {
      var r = col(rowIndex, rowKeys, a[i]);
      var c = col(colIndex, colKeys, b[i]);
      if (!table[r]) table[r] = [];
      table[r][c] = (table[r][c] || 0) + 1;
    }
    return { table: table, rowKeys: rowKeys, colKeys: colKeys };
  }

  function adjustedRand(a, b) {
    if (!a || !b || a.length !== b.length || a.length < 2) return null;
    var ct = contingency(a, b);
    var pair = 0;
    var rowComb = 0;
    var colComb = 0;
    var colSums = [];
    for (var r = 0; r < ct.rowKeys.length; r++) {
      var row = ct.table[r] || [];
      var rowSum = 0;
      for (var c = 0; c < ct.colKeys.length; c++) {
        var n = row[c] || 0;
        rowSum += n;
        pair += comb2(n);
        colSums[c] = (colSums[c] || 0) + n;
      }
      rowComb += comb2(rowSum);
    }
    for (var j = 0; j < colSums.length; j++) colComb += comb2(colSums[j]);
    var total = comb2(a.length);
    if (!(total > 0)) return null;
    var expected = (rowComb * colComb) / total;
    var denom = 0.5 * (rowComb + colComb) - expected;
    if (Math.abs(denom) < 1e-12) return null;
    return (pair - expected) / denom;
  }

  function matchLabels(table, rowKeys, colKeys) {
    var k = rowKeys.length;
    if (!k || k !== colKeys.length) return null;
    if (k > 7) return greedyMatch(table, rowKeys, colKeys);
    var cols = colKeys.map(function (_, i) { return i; });
    var bestScore = -1;
    var best = null;
    function walk(start) {
      if (start === k) {
        var score = 0;
        for (var i = 0; i < k; i++) score += (table[i] && table[i][cols[i]]) || 0;
        if (score > bestScore) {
          bestScore = score;
          best = cols.slice();
        }
        return;
      }
      for (var s = start; s < k; s++) {
        var tmp = cols[start];
        cols[start] = cols[s];
        cols[s] = tmp;
        walk(start + 1);
        cols[s] = cols[start];
        cols[start] = tmp;
      }
    }
    walk(0);
    var map = {};
    for (var i = 0; i < k; i++) map[rowKeys[i]] = colKeys[best[i]];
    return { map: map, unchanged: bestScore };
  }

  function greedyMatch(table, rowKeys, colKeys) {
    var cells = [];
    for (var r = 0; r < rowKeys.length; r++) {
      for (var c = 0; c < colKeys.length; c++) {
        cells.push({ r: r, c: c, n: (table[r] && table[r][c]) || 0 });
      }
    }
    cells.sort(function (a, b) { return b.n - a.n; });
    var usedR = {};
    var usedC = {};
    var map = {};
    var unchanged = 0;
    cells.forEach(function (cell) {
      if (usedR[cell.r] || usedC[cell.c]) return;
      usedR[cell.r] = true;
      usedC[cell.c] = true;
      map[rowKeys[cell.r]] = colKeys[cell.c];
      unchanged += cell.n;
    });
    return { map: map, unchanged: unchanged };
  }

  function splitsAndMerges(table, rowKeys, colKeys) {
    var splits = [];
    var majority = [];
    for (var r = 0; r < rowKeys.length; r++) {
      var row = table[r] || [];
      var total = 0;
      var bestJ = -1;
      var bestN = -1;
      var parts = [];
      for (var c = 0; c < colKeys.length; c++) {
        var n = row[c] || 0;
        total += n;
        if (n > bestN) {
          bestN = n;
          bestJ = c;
        }
        if (n > 0) parts.push({ label: colKeys[c], n: n });
      }
      majority.push(bestJ);
      var keep = parts.filter(function (p) {
        return p.n >= 2 || (total > 0 && p.n >= 1 && p.n / total >= 0.2);
      });
      if (keep.length >= 2) splits.push({ from: rowKeys[r], to: keep });
    }
    var byCol = {};
    majority.forEach(function (j, i) {
      if (j < 0) return;
      var key = String(colKeys[j]);
      if (!byCol[key]) byCol[key] = [];
      byCol[key].push(rowKeys[i]);
    });
    var merges = [];
    Object.keys(byCol).forEach(function (key) {
      if (byCol[key].length >= 2) merges.push({ into: Number(key), from: byCol[key] });
    });
    return { splits: splits, merges: merges };
  }

  function compareSolutions(ref, cur) {
    var curMap = new Map();
    var curIds = (cur && cur.ids) || [];
    var curLabels = (cur && cur.labels) || [];
    for (var i = 0; i < curIds.length; i++) {
      if (curIds[i] == null || curLabels[i] == null) continue;
      curMap.set(curIds[i], curLabels[i]);
    }
    var a = [];
    var b = [];
    var sharedIds = [];
    var refIds = (ref && ref.ids) || [];
    var refLabels = (ref && ref.labels) || [];
    for (var r = 0; r < refIds.length; r++) {
      if (refIds[r] == null || refLabels[r] == null || !curMap.has(refIds[r])) continue;
      a.push(refLabels[r]);
      b.push(curMap.get(refIds[r]));
      sharedIds.push(refIds[r]);
    }
    var empty = {
      nCommon: a.length,
      ari: null,
      sameK: false,
      unchanged: null,
      reassigned: null,
      flows: [],
      splits: [],
      merges: [],
      labelMatched: false
    };
    if (a.length < 2) return empty;
    var ct = contingency(a, b);
    var sameK = ct.rowKeys.length > 0 && ct.rowKeys.length === ct.colKeys.length;
    var matched = sameK ? matchLabels(ct.table, ct.rowKeys, ct.colKeys) : null;
    var flows = [];
    if (matched) {
      var inverse = {};
      Object.keys(matched.map).forEach(function (from) { inverse[matched.map[from]] = Number(from); });
      var buckets = {};
      for (var p = 0; p < a.length; p++) {
        var dest = inverse[b[p]];
        var key = a[p] + ">" + dest;
        if (!buckets[key]) buckets[key] = [];
        buckets[key].push(sharedIds[p]);
      }
      Object.keys(buckets).forEach(function (key) {
        var bits = key.split(">");
        flows.push({ from: Number(bits[0]), to: Number(bits[1]), n: buckets[key].length, ids: buckets[key] });
      });
    } else {
      var raw = {};
      for (var p2 = 0; p2 < a.length; p2++) {
        var rawKey = a[p2] + ">" + b[p2];
        if (!raw[rawKey]) raw[rawKey] = [];
        raw[rawKey].push(sharedIds[p2]);
      }
      Object.keys(raw).forEach(function (key) {
        var bits = key.split(">");
        flows.push({ from: Number(bits[0]), to: Number(bits[1]), n: raw[key].length, ids: raw[key] });
      });
    }
    var movement = splitsAndMerges(ct.table, ct.rowKeys, ct.colKeys);
    return {
      nCommon: a.length,
      ari: adjustedRand(a, b),
      sameK: sameK,
      unchanged: matched ? matched.unchanged : null,
      reassigned: matched ? a.length - matched.unchanged : null,
      flows: flows,
      splits: movement.splits,
      merges: movement.merges,
      labelMatched: !!matched
    };
  }

  function mulberry32(seed) {
    var a = (Number(seed) || 1) >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function sampleIds(ids, keepFraction, seed) {
    var copy = (ids || []).slice();
    var rng = mulberry32(seed);
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    var keepN = copy.length ? Math.max(1, Math.min(copy.length, Math.round(copy.length * keepFraction))) : 0;
    return { keep: copy.slice(0, keepN), drop: copy.slice(keepN) };
  }

  return {
    adjustedRand: adjustedRand,
    compareSolutions: compareSolutions,
    sampleIds: sampleIds
  };
})();
if (typeof module === "object" && module && module.exports) module.exports = StatisticoClusterStability;
