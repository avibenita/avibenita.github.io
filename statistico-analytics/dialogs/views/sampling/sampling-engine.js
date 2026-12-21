/**
 * Data Sampling engine (module 906), phase 1.
 *
 * Methods, all without replacement:
 * - Simple random: partial Fisher-Yates on row indices.
 * - Stratified: proportional allocation by the largest-remainder (Hamilton)
 *   method, then a simple random draw inside each stratum.
 * - Systematic: interval k = N / n, start uniform on [0, k), index floor(start + i*k).
 *
 * The generator is a deterministic 32-bit mix (Weyl increment 0x6D2B79F5).
 * It is not a cryptographic RNG. The same ordered rows, options, and seed
 * produce the same row indices. Selected rows are returned in source order.
 * Draws are by row identity, not by cell value, so duplicate values stay
 * distinct rows. Missing stratum cells are their own group, labeled "(Missing)".
 * A stratum may receive zero rows. This engine does not force one row per group.
 *
 * Also implemented, each with its own algorithm version:
 * - Train/test split (sampling-906-split-1): random, class-stratified, or grouped.
 * - Simple random with replacement (sampling-906-replace-1).
 * - One-stage cluster sampling (sampling-906-cluster-1).
 *
 * Legacy simple, stratified, and systematic draws stay on sampling-906-1.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.StatisticoSampling = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SEED_MAX = 4294967295;
  var SHEET_NAME_MAX = 31;
  var MISSING = '(Missing)';
  var MAX_DRAWS = 1048575;
  var EXCEL_MAX_ROWS = 1048576;
  var ALGO_VERSION = {
    legacy: 'sampling-906-1',
    split: 'sampling-906-split-1',
    replacement: 'sampling-906-replace-1',
    cluster: 'sampling-906-cluster-1'
  };

  function createRng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function isIntegerSeed(seed) {
    return typeof seed === 'number' && Number.isInteger(seed) && seed >= 0 && seed <= SEED_MAX;
  }

  function formatSamplePercent(points) {
    var api = (typeof globalThis !== 'undefined' && globalThis.StatisticoNumberFormat) || null;
    if (api && typeof api.formatPercent === 'function') {
      return api.formatPercent(points, { unit: 'percent' });
    }
    if (points == null || !isFinite(points)) return '—';
    return Number(points).toFixed(1) + '%';
  }

  function stratumKey(value) {
    if (value == null) return MISSING;
    if (typeof value === 'number' && !isFinite(value)) return MISSING;
    var text = String(value).replace(/\s+/g, ' ').trim();
    return text === '' ? MISSING : text;
  }

  function defaultSampleSize(rowCount) {
    var N = rowCount;
    if (!Number.isInteger(N) || N < 1) return 1;
    var n = Math.round(0.2 * N);
    if (n < 1) n = 1;
    if (n > N) n = N;
    return n;
  }

  function resolveSampleSize(spec) {
    var N = spec && spec.rowCount;
    if (!Number.isInteger(N) || N < 1) {
      return { ok: false, message: 'The source has no data rows.' };
    }
    var mode = spec.sizeMode === 'percent' ? 'percent' : 'count';
    var n;
    var note = '';
    if (mode === 'percent') {
      var percent = spec.percent;
      if (typeof percent !== 'number' || !isFinite(percent) || percent <= 0 || percent > 100) {
        return { ok: false, message: 'Enter a percentage from just above 0 through 100.' };
      }
      n = Math.round((percent / 100) * N);
      note = percent + '% of N=' + N.toLocaleString() + ' rounds to n=' + n.toLocaleString() + '.';
      if (n < 1 || n > N) {
        return { ok: false, message: note + ' That is outside 1 to ' + N.toLocaleString() + ' rows.' };
      }
    } else {
      n = spec.count;
      if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > N) {
        return { ok: false, message: 'Enter a whole number of rows from 1 to ' + N.toLocaleString() + '.' };
      }
    }
    if (!isIntegerSeed(spec.seed)) {
      return { ok: false, message: 'Enter an integer seed from 0 to 4,294,967,295.' };
    }
    var fraction = (100 * n) / N;
    return {
      ok: true,
      n: n,
      mode: mode,
      note: note,
      fractionText: formatSamplePercent(fraction)
    };
  }

  function requestSignature(request) {
    var strata = request && request.method === 'strat' ? String(request.stratumName || '') : '';
    var base = [
      request.method,
      request.sizeMode || 'count',
      request.n,
      request.seed,
      strata,
      request.rowCount,
      request.sourceKey || ''
    ].join('|');
    if (request.replacement) base += '|replacement';
    if (request.method === 'split') {
      base += '|split|' + (request.strategy || 'random') + '|' + (request.className || '') + '|' + (request.groupName || '') + '|' + (request.percent == null ? '' : request.percent);
    }
    if (request.method === 'cluster') base += '|cluster|' + (request.clusterName || '');
    return base;
  }

  function allocateProportional(counts, n) {
    var N = 0;
    var i;
    for (i = 0; i < counts.length; i++) N += counts[i];
    if (!Number.isInteger(n) || n < 1 || n > N) {
      return { ok: false, message: 'The sample size is outside the source.' };
    }
    var floors = [];
    var rems = [];
    var used = 0;
    for (i = 0; i < counts.length; i++) {
      var quota = n * counts[i];
      var floor = Math.floor(quota / N);
      floors.push(floor);
      rems.push(quota % N);
      used += floor;
    }
    var left = n - used;
    var order = floors.map(function (_, index) { return index; });
    order.sort(function (a, b) {
      if (rems[b] !== rems[a]) return rems[b] - rems[a];
      return a - b;
    });
    for (i = 0; i < left; i++) floors[order[i]] += 1;
    for (i = 0; i < floors.length; i++) {
      if (floors[i] > counts[i]) {
        return { ok: false, message: 'Allocation exceeds a group size.' };
      }
    }
    return { ok: true, counts: floors };
  }

  function groupStrata(strata) {
    var groups = {};
    var order = [];
    var r;
    for (r = 0; r < strata.length; r++) {
      var key = stratumKey(strata[r]);
      if (!groups[key]) {
        groups[key] = [];
        order.push(key);
      }
      groups[key].push(r);
    }
    return { groups: groups, order: order };
  }

  function stratumLabel(key) {
    return String(key).split('\u001f').join(' × ');
  }

  function planAllocation(strata, n) {
    if (!strata || !strata.length) return { ok: false, message: 'Choose a stratification column.' };
    if (!Number.isInteger(n) || n < 1 || n > strata.length) {
      return { ok: false, message: 'The sample size is outside the source.' };
    }
    var grouped = groupStrata(strata);
    var counts = grouped.order.map(function (key) { return grouped.groups[key].length; });
    var alloc = allocateProportional(counts, n);
    if (!alloc.ok) return alloc;
    var N = strata.length;
    var smallest = counts.length ? Math.min.apply(Math, counts) : 0;
    return {
      ok: true,
      observed: grouped.order.length,
      smallest: smallest,
      rows: grouped.order.map(function (key, index) {
        return {
          key: key,
          label: stratumLabel(key),
          source: counts[index],
          sourcePct: N ? (100 * counts[index]) / N : 0,
          planned: alloc.counts[index]
        };
      })
    };
  }

  function drawFrom(pool, take, rng) {
    var copy = pool.slice();
    var i;
    for (i = 0; i < take; i++) {
      var j = i + Math.floor(rng() * (copy.length - i));
      var swap = copy[i];
      copy[i] = copy[j];
      copy[j] = swap;
    }
    return copy.slice(0, take);
  }

  function shuffledCopy(list, rng) {
    var copy = list.slice();
    var i;
    for (i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var swap = copy[i];
      copy[i] = copy[j];
      copy[j] = swap;
    }
    return copy;
  }

  function typedKey(value) {
    if (value == null) return { missing: true, id: '', label: '' };
    if (typeof value === 'number') {
      if (!isFinite(value)) return { missing: true, id: '', label: '' };
      return { missing: false, id: 'n:' + String(value), label: String(value) };
    }
    if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
      return { missing: false, id: 'd:' + String(value.getTime()), label: String(value.getTime()) };
    }
    var text = String(value).replace(/\s+/g, ' ').trim();
    if (!text) return { missing: true, id: '', label: '' };
    return { missing: false, id: 't:' + text, label: text };
  }

  function collectTypedGroups(values) {
    var order = [];
    var groups = Object.create(null);
    var blanks = 0;
    var i;
    for (i = 0; i < values.length; i++) {
      var key = typedKey(values[i]);
      if (key.missing) {
        blanks += 1;
        continue;
      }
      if (!groups[key.id]) {
        groups[key.id] = { id: key.id, label: key.label, indices: [] };
        order.push(key.id);
      }
      groups[key.id].indices.push(i);
    }
    return { order: order, groups: groups, blanks: blanks };
  }

  function sortIndices(list) {
    return list.slice().sort(function (a, b) { return a - b; });
  }

  function expectedUnique(rowCount, draws) {
    var N = rowCount;
    var d = draws;
    if (!Number.isInteger(N) || N < 1 || !Number.isInteger(d) || d < 0) return null;
    if (N === 1) return 1;
    if (d === 0) return 0;
    var stay = Math.exp(d * Math.log1p(-1 / N));
    if (!isFinite(stay) || stay < 0) stay = 0;
    if (stay > 1) stay = 1;
    return N * (1 - stay);
  }

  function resolveTrainingSize(spec) {
    var N = spec && spec.rowCount;
    if (!Number.isInteger(N) || N < 2) {
      return { ok: false, message: 'A train/test split needs at least 2 eligible rows.' };
    }
    if (!isIntegerSeed(spec.seed)) {
      return { ok: false, message: 'Enter an integer seed from 0 to 4,294,967,295.' };
    }
    var mode = spec.sizeMode === 'count' ? 'count' : 'percent';
    var T;
    var note = '';
    if (mode === 'percent') {
      var percent = spec.percent;
      if (typeof percent !== 'number' || !Number.isInteger(percent) || percent < 1 || percent > 99) {
        return { ok: false, message: 'Enter a whole training percentage from 1 to 99.' };
      }
      var raw = (N * percent) / 100;
      T = Math.round(raw);
      if (T !== raw) note = percent + '% of N=' + N.toLocaleString() + ' rounds half up to ' + T.toLocaleString() + ' training rows.';
      if (T < 1 || T > N - 1) {
        var bounded = T < 1 ? 1 : N - 1;
        note = (note ? note + ' ' : '') + 'The target is kept inside 1 to ' + (N - 1).toLocaleString() + ', so training is ' + bounded.toLocaleString() + ' rows.';
        T = bounded;
      }
    } else {
      T = spec.count;
      if (typeof T !== 'number' || !Number.isInteger(T) || T < 1 || T > N - 1) {
        return { ok: false, message: 'Enter a whole number of training rows from 1 to ' + (N - 1).toLocaleString() + '.' };
      }
    }
    var trainPct = (100 * T) / N;
    return {
      ok: true,
      n: T,
      test: N - T,
      mode: mode,
      note: note,
      fractionText: formatSamplePercent(trainPct)
    };
  }

  function resolveDrawCount(spec) {
    var N = spec && spec.rowCount;
    if (!Number.isInteger(N) || N < 1) return { ok: false, message: 'The source has no data rows.' };
    if (!isIntegerSeed(spec.seed)) {
      return { ok: false, message: 'Enter an integer seed from 0 to 4,294,967,295.' };
    }
    var d = spec.count;
    if (typeof d !== 'number' || !Number.isInteger(d) || d < 1) {
      return { ok: false, message: 'Enter a whole number of draws, at least 1.' };
    }
    if (d > MAX_DRAWS) {
      return { ok: false, message: 'Number of draws is limited to ' + MAX_DRAWS.toLocaleString() + ' so the worksheet can hold a header and one row per draw.' };
    }
    return {
      ok: true,
      n: d,
      mode: 'draws',
      note: 'Each draw picks one eligible row. A row can appear more than once. Up to ' + MAX_DRAWS.toLocaleString() + ' draws.',
      fractionText: ''
    };
  }

  function resolveClusterCount(spec) {
    var M = spec && spec.clusterCount;
    if (!Number.isInteger(M) || M < 1) {
      return { ok: false, message: 'Choose a cluster ID with at least one complete group.' };
    }
    if (!isIntegerSeed(spec.seed)) {
      return { ok: false, message: 'Enter an integer seed from 0 to 4,294,967,295.' };
    }
    var k = spec.count;
    if (typeof k !== 'number' || !Number.isInteger(k) || k < 1 || k > M) {
      return { ok: false, message: 'Enter a whole number of clusters from 1 to ' + M.toLocaleString() + '.' };
    }
    return {
      ok: true,
      n: k,
      mode: 'clusters',
      note: k === M ? 'All eligible clusters are included.' : '',
      fractionText: formatSamplePercent((100 * k) / M)
    };
  }

  function defaultClusterCount(clusterCount) {
    var M = clusterCount;
    if (!Number.isInteger(M) || M < 1) return 1;
    return Math.max(1, Math.ceil(0.2 * M));
  }

  function allocateBothSets(counts, target, totalRows) {
    var classes = counts.length;
    var assigned = [];
    var quota = [];
    var total = 0;
    var i;
    for (i = 0; i < classes; i++) {
      var q = (target * counts[i]) / totalRows;
      var start = Math.floor(q);
      if (start < 1) start = 1;
      if (start > counts[i] - 1) start = counts[i] - 1;
      assigned.push(start);
      quota.push(q);
      total += start;
    }
    var guard = 0;
    var limit = totalRows + classes + 5;
    while (total !== target && guard < limit) {
      guard += 1;
      var best = -1;
      var bestScore = 0;
      if (total < target) {
        for (i = 0; i < classes; i++) {
          if (assigned[i] >= counts[i] - 1) continue;
          var addScore = quota[i] - assigned[i];
          if (best < 0 || addScore > bestScore) {
            best = i;
            bestScore = addScore;
          }
        }
        if (best < 0) return { ok: false, message: 'The training target cannot keep every class in both sets.' };
        assigned[best] += 1;
        total += 1;
      } else {
        for (i = 0; i < classes; i++) {
          if (assigned[i] <= 1) continue;
          var removeScore = assigned[i] - quota[i];
          if (best < 0 || removeScore > bestScore) {
            best = i;
            bestScore = removeScore;
          }
        }
        if (best < 0) return { ok: false, message: 'The training target cannot keep every class in both sets.' };
        assigned[best] -= 1;
        total -= 1;
      }
    }
    if (total !== target) return { ok: false, message: 'The training target cannot keep every class in both sets.' };
    return { ok: true, counts: assigned };
  }

  function finishSplit(request, size, train, test, extra) {
    var training = sortIndices(train);
    var testing = sortIndices(test);
    var mark = Object.create(null);
    var i;
    if (training.length + testing.length !== request.rowCount) {
      return { ok: false, message: 'The split did not cover every eligible row. Nothing was changed.' };
    }
    for (i = 0; i < training.length; i++) {
      if (mark[training[i]]) return { ok: false, message: 'The split repeated a row. Nothing was changed.' };
      mark[training[i]] = 'train';
    }
    for (i = 0; i < testing.length; i++) {
      if (mark[testing[i]]) return { ok: false, message: 'Training and test share a row. Nothing was changed.' };
      mark[testing[i]] = 'test';
    }
    var result = {
      ok: true,
      method: 'split',
      strategy: request.strategy || 'random',
      seed: request.seed,
      n: training.length,
      test: testing.length,
      indices: training,
      trainIndices: training,
      testIndices: testing,
      warnings: extra.warnings || [],
      classes: extra.classes || null,
      groups: extra.groups || null,
      adjustment: size.note || '',
      order: 'source',
      algorithm: ALGO_VERSION.split,
      signature: requestSignature(request)
    };
    return result;
  }

  function splitFrame(request) {
    var N = request && request.rowCount;
    var size = resolveTrainingSize({
      rowCount: N,
      sizeMode: request.sizeMode,
      percent: request.percent,
      count: request.n,
      seed: request.seed
    });
    if (!size.ok) return size;
    var strategy = request.strategy || 'random';
    if (strategy !== 'random' && strategy !== 'strat' && strategy !== 'group') {
      return { ok: false, message: 'Choose a random, class-stratified, or grouped split.' };
    }
    var T = size.n;
    var rng = createRng(request.seed);
    if (strategy === 'random') {
      var order = shuffledCopy((function () {
        var ids = [];
        var r;
        for (r = 0; r < N; r++) ids.push(r);
        return ids;
      })(), rng);
      if (request.inject && request.inject.order) {
        if (request.inject.order.length !== N) return { ok: false, message: 'The injected split order does not match the source.' };
        order = request.inject.order.slice();
      }
      return finishSplit(request, size, order.slice(0, T), order.slice(T), {
        warnings: size.note ? [size.note] : []
      });
    }
    var values = strategy === 'strat' ? request.classValues : request.groupValues;
    if (!values || values.length !== N) {
      return { ok: false, message: strategy === 'strat' ? 'Choose one class column.' : 'Choose one entity ID column.' };
    }
    var collected = collectTypedGroups(values);
    if (collected.blanks) {
      var noun = strategy === 'strat' ? 'class labels are blank' : 'entity IDs are blank';
      var hint = strategy === 'strat'
        ? 'Stratified split needs a class on every row. Fill the blanks or use a random split.'
        : 'Fill every entity ID. Blank IDs are not treated as one group.';
      return { ok: false, message: collected.blanks.toLocaleString() + ' ' + noun + '. ' + hint };
    }
    if (collected.order.length < 2) {
      return { ok: false, message: strategy === 'strat' ? 'Choose a class column with at least two classes.' : 'Choose an entity ID with at least two groups.' };
    }
    if (strategy === 'strat') {
      var small = [];
      collected.order.forEach(function (id) {
        if (collected.groups[id].indices.length < 2) small.push(collected.groups[id].label);
      });
      if (small.length) {
        return { ok: false, message: 'Class ' + small[0] + ' has fewer than 2 rows. Stratified split keeps every class in both sets, so this class cannot be used. A random split is still available.' };
      }
      if (T < collected.order.length || (N - T) < collected.order.length) {
        return { ok: false, message: 'Training and test each need at least one row per class (' + collected.order.length.toLocaleString() + ' classes). Change the training size. The split was not changed to another method.' };
      }
      var counts = collected.order.map(function (id) { return collected.groups[id].indices.length; });
      var alloc = allocateBothSets(counts, T, N);
      if (!alloc.ok) return alloc;
      var train = [];
      var test = [];
      var classes = [];
      collected.order.forEach(function (id, index) {
        var pool = collected.groups[id].indices;
        var take = alloc.counts[index];
        var picked = drawFrom(pool, take, rng);
        var pickedMark = Object.create(null);
        picked.forEach(function (row) { pickedMark[row] = true; train.push(row); });
        pool.forEach(function (row) { if (!pickedMark[row]) test.push(row); });
        classes.push({
          label: collected.groups[id].label,
          source: pool.length,
          train: take,
          test: pool.length - take
        });
      });
      return finishSplit(request, size, train, test, { warnings: size.note ? [size.note] : [], classes: classes });
    }
    var groupList = collected.order.map(function (id) { return collected.groups[id]; });
    if (request.inject && request.inject.groupOrder) {
      var byId = Object.create(null);
      groupList.forEach(function (group) { byId[group.id] = group; });
      if (request.inject.groupOrder.length !== groupList.length) {
        return { ok: false, message: 'The injected group order does not match the source.' };
      }
      groupList = [];
      var seenGroup = Object.create(null);
      for (var g = 0; g < request.inject.groupOrder.length; g++) {
        var gid = request.inject.groupOrder[g];
        if (!byId[gid] || seenGroup[gid]) return { ok: false, message: 'The injected group order does not match the source.' };
        seenGroup[gid] = true;
        groupList.push(byId[gid]);
      }
    } else {
      groupList = shuffledCopy(groupList, rng);
    }
    var cumulative = 0;
    var bestCut = 1;
    var bestDistance = Infinity;
    var bestRows = groupList[0].indices.length;
    for (var cut = 1; cut < groupList.length; cut++) {
      cumulative += groupList[cut - 1].indices.length;
      var distance = Math.abs(cumulative - T);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestCut = cut;
        bestRows = cumulative;
      }
    }
    var trainGroups = groupList.slice(0, bestCut);
    var testGroups = groupList.slice(bestCut);
    var groupedTrain = [];
    var groupedTest = [];
    var groupRows = [];
    trainGroups.forEach(function (group) {
      groupedTrain = groupedTrain.concat(group.indices);
      groupRows.push({ label: group.label, source: group.indices.length, set: 'Training' });
    });
    testGroups.forEach(function (group) {
      groupedTest = groupedTest.concat(group.indices);
      groupRows.push({ label: group.label, source: group.indices.length, set: 'Test' });
    });
    var heuristic = 'Approximate heuristic. The closest prefix of one shuffled group order is used. Groups are not divided, and this is not a search over every grouping.';
    if (bestRows !== T) heuristic += ' Achieved training rows ' + bestRows.toLocaleString() + ' differ from the requested ' + T.toLocaleString() + '.';
    return finishSplit(request, size, groupedTrain, groupedTest, {
      warnings: [heuristic],
      groups: groupRows
    });
  }

  function replacementFrame(request) {
    var N = request && request.rowCount;
    var size = resolveDrawCount({ rowCount: N, count: request.n, seed: request.seed });
    if (!size.ok) return size;
    var d = size.n;
    var draws = [];
    var i;
    if (request.inject && request.inject.draws) {
      if (request.inject.draws.length !== d) return { ok: false, message: 'The injected draws do not match the requested length.' };
      for (i = 0; i < d; i++) {
        var injected = request.inject.draws[i];
        if (!Number.isInteger(injected) || injected < 0 || injected >= N) {
          return { ok: false, message: 'An injected draw is outside the source.' };
        }
        draws.push(injected);
      }
    } else {
      var rng = createRng(request.seed);
      for (i = 0; i < d; i++) draws.push(Math.floor(rng() * N));
    }
    var counts = [];
    for (i = 0; i < N; i++) counts.push(0);
    for (i = 0; i < draws.length; i++) counts[draws[i]] += 1;
    var unique = 0;
    for (i = 0; i < counts.length; i++) if (counts[i] > 0) unique += 1;
    var frequencies = counts.map(function (count, index) {
      return { index: index, count: count, share: count / d };
    });
    var share = 0;
    for (i = 0; i < frequencies.length; i++) share += frequencies[i].count;
    if (share !== d) return { ok: false, message: 'Draw frequencies do not add up to the number of draws.' };
    return {
      ok: true,
      method: 'random',
      replacement: true,
      seed: request.seed,
      n: d,
      indices: draws.slice(),
      draws: draws.slice(),
      unique: unique,
      repeated: d - unique,
      undrawn: N - unique,
      coverage: unique / N,
      expectedUnique: expectedUnique(N, d),
      frequencies: frequencies,
      warnings: [],
      order: 'draw',
      algorithm: ALGO_VERSION.replacement,
      signature: requestSignature(request)
    };
  }

  function clusterFrame(request) {
    var N = request && request.rowCount;
    if (!Number.isInteger(N) || N < 1) return { ok: false, message: 'The source has no data rows.' };
    if (!isIntegerSeed(request.seed)) return { ok: false, message: 'Enter an integer seed from 0 to 4,294,967,295.' };
    var values = request.clusterValues;
    if (!values || values.length !== N) return { ok: false, message: 'Choose a cluster ID.' };
    var collected = collectTypedGroups(values);
    if (collected.blanks) {
      return { ok: false, message: collected.blanks.toLocaleString() + ' cluster IDs are blank. Fill every cluster ID. Blank IDs are not grouped together.' };
    }
    var M = collected.order.length;
    if (M < 1) return { ok: false, message: 'Choose a cluster ID with at least one complete group.' };
    var k = request.n;
    if (typeof k !== 'number' || !Number.isInteger(k) || k < 1 || k > M) {
      return { ok: false, message: 'Enter a whole number of clusters from 1 to ' + M.toLocaleString() + '.' };
    }
    var selectedIds;
    if (request.inject && request.inject.clusters) {
      if (request.inject.clusters.length !== k) return { ok: false, message: 'The injected clusters do not match k.' };
      var seen = Object.create(null);
      selectedIds = [];
      for (var c = 0; c < request.inject.clusters.length; c++) {
        var id = request.inject.clusters[c];
        if (!collected.groups[id] || seen[id]) return { ok: false, message: 'An injected cluster is not in the source.' };
        seen[id] = true;
        selectedIds.push(id);
      }
    } else {
      var rng = createRng(request.seed);
      selectedIds = drawFrom(collected.order, k, rng);
    }
    var selectedMark = Object.create(null);
    selectedIds.forEach(function (id) { selectedMark[id] = true; });
    var indices = [];
    var clusters = collected.order.map(function (id) {
      var group = collected.groups[id];
      var selected = !!selectedMark[id];
      if (selected) indices = indices.concat(group.indices);
      return {
        id: id,
        label: group.label,
        source: group.indices.length,
        selected: selected,
        indices: group.indices.slice()
      };
    });
    indices = sortIndices(indices);
    var sizes = clusters.map(function (row) { return row.source; });
    var warnings = [];
    if (sizes.length && Math.max.apply(Math, sizes) === 1) {
      warnings.push('Every cluster has one row. Selecting clusters then selects the same number of rows.');
    }
    return {
      ok: true,
      method: 'cluster',
      seed: request.seed,
      n: indices.length,
      k: k,
      clusterCount: M,
      indices: indices,
      clusters: clusters,
      inclusion: k / M,
      rowFraction: indices.length / N,
      sizeMin: Math.min.apply(Math, sizes),
      sizeMax: Math.max.apply(Math, sizes),
      warnings: warnings,
      order: 'source',
      algorithm: ALGO_VERSION.cluster,
      signature: requestSignature(request)
    };
  }

  function sample(request) {
    if (request && request.method === 'split') return splitFrame(request);
    if (request && request.method === 'cluster') return clusterFrame(request);
    if (request && request.replacement) return replacementFrame(request);
    var N = request && request.rowCount;
    if (!Number.isInteger(N) || N < 1) return { ok: false, message: 'The source has no data rows.' };
    if (!Number.isInteger(request.n) || request.n < 1 || request.n > N) {
      return { ok: false, message: 'Enter a whole number of rows from 1 to ' + N.toLocaleString() + '.' };
    }
    if (!isIntegerSeed(request.seed)) {
      return { ok: false, message: 'Enter an integer seed from 0 to 4,294,967,295.' };
    }
    var method = request.method;
    if (method !== 'random' && method !== 'strat' && method !== 'sys') {
      return { ok: false, message: 'Choose simple random, stratified random, or systematic sampling.' };
    }
    var rng = createRng(request.seed);
    var indices;
    var allocation = null;
    var warnings = [];
    var interval = null;
    if (method === 'random') {
      var all = [];
      var r;
      for (r = 0; r < N; r++) all.push(r);
      indices = drawFrom(all, request.n, rng);
    } else if (method === 'sys') {
      interval = N / request.n;
      var start = rng() * interval;
      indices = [];
      for (r = 0; r < request.n; r++) indices.push(Math.floor(start + r * interval));
      var seen = {};
      for (r = 0; r < indices.length; r++) {
        if (indices[r] < 0 || indices[r] >= N || seen[indices[r]]) {
          return { ok: false, message: 'Systematic sampling could not select ' + request.n + ' distinct rows.' };
        }
        seen[indices[r]] = true;
      }
    } else {
      var strata = request.strata;
      if (!strata || strata.length !== N) {
        return { ok: false, message: 'Choose a stratification column.' };
      }
      var grouped = groupStrata(strata);
      var counts = grouped.order.map(function (key) { return grouped.groups[key].length; });
      var alloc = allocateProportional(counts, request.n);
      if (!alloc.ok) return alloc;
      indices = [];
      allocation = grouped.order.map(function (key, index) {
        var take = alloc.counts[index];
        if (take === 0) warnings.push('Group ' + stratumLabel(key) + ' received no sampled rows.');
        else indices = indices.concat(drawFrom(grouped.groups[key], take, rng));
        return { key: key, label: stratumLabel(key), source: counts[index], allocated: take };
      });
    }
    indices.sort(function (a, b) { return a - b; });
    if (allocation) {
      var selected = {};
      indices.forEach(function (index) {
        var key = stratumKey(request.strata[index]);
        selected[key] = (selected[key] || 0) + 1;
      });
      allocation.forEach(function (row) { row.selected = selected[row.key] || 0; });
    }
    return {
      ok: true,
      method: method,
      seed: request.seed,
      n: request.n,
      indices: indices,
      warnings: warnings,
      allocation: allocation,
      interval: interval,
      start: method === 'sys' ? start : null,
      order: 'source',
      signature: requestSignature(request)
    };
  }

  function canExport(generated, request) {
    if (!generated || !generated.indices || !generated.indices.length) {
      return { ok: false, message: 'The sample is not ready to export.' };
    }
    if (generated.signature !== requestSignature(request)) {
      return { ok: false, message: 'Settings changed. The new sample is not ready to export.' };
    }
    return { ok: true, indices: generated.indices.slice() };
  }

  function numericCell(value) {
    if (typeof value === 'number' && isFinite(value)) return value;
    if (typeof value !== 'string') return null;
    var text = value.trim();
    if (!text || !/^[-+]?\d/.test(text)) return null;
    var parsed = Number(text.replace(/,/g, ''));
    return isFinite(parsed) ? parsed : null;
  }

  function numericValues(rows, indices, column) {
    var values = [];
    var list = indices || rows.map(function (_, i) { return i; });
    list.forEach(function (index) {
      var cell = rows[index] ? rows[index][column] : null;
      var parsed = numericCell(cell);
      if (parsed != null) values.push(parsed);
    });
    return values;
  }

  function meanSd(values) {
    if (!values.length) return { n: 0, mean: null, sd: null };
    var sum = 0;
    var i;
    for (i = 0; i < values.length; i++) sum += values[i];
    var mean = sum / values.length;
    if (values.length < 2) return { n: values.length, mean: mean, sd: null };
    var ss = 0;
    for (i = 0; i < values.length; i++) {
      var d = values[i] - mean;
      ss += d * d;
    }
    return { n: values.length, mean: mean, sd: Math.sqrt(ss / (values.length - 1)) };
  }

  function median(values) {
    if (!values.length) return null;
    var sorted = values.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2) return sorted[mid];
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function numericSummary(rows, indices, column) {
    var list = indices || rows.map(function (_, index) { return index; });
    var values = numericValues(rows, list, column);
    var stats = meanSd(values);
    return {
      valid: values.length,
      missing: list.length - values.length,
      mean: stats.mean,
      sd: stats.sd,
      median: median(values)
    };
  }

  function stratumMeanComparison(sourceKeys, sourceValues, sampleKeys, sampleValues, order) {
    if (!sourceKeys || !sourceValues || sourceKeys.length !== sourceValues.length || !sampleKeys || !sampleValues || sampleKeys.length !== sampleValues.length) {
      return { ok: false, message: 'Stratum means are unavailable.' };
    }
    var buckets = Object.create(null);
    var seen = [];
    function bucket(key) {
      var name = String(key);
      if (!buckets[name]) {
        buckets[name] = {
          key: name,
          sourceSum: 0,
          sourceValid: 0,
          sourceMissing: 0,
          sampleSum: 0,
          sampleValid: 0,
          sampleMissing: 0,
          sampleRows: 0
        };
        seen.push(name);
      }
      return buckets[name];
    }
    function add(keys, values, side) {
      var i;
      for (i = 0; i < keys.length; i++) {
        var row = bucket(keys[i]);
        var value = values[i];
        var valid = typeof value === 'number' && isFinite(value);
        if (side === 'source') {
          if (valid) { row.sourceSum += value; row.sourceValid += 1; }
          else row.sourceMissing += 1;
        } else {
          row.sampleRows += 1;
          if (valid) { row.sampleSum += value; row.sampleValid += 1; }
          else row.sampleMissing += 1;
        }
      }
    }
    add(sourceKeys, sourceValues, 'source');
    add(sampleKeys, sampleValues, 'sample');
    var sequence = [];
    var listed = Object.create(null);
    var list = order && order.length ? order : seen;
    var i;
    for (i = 0; i < list.length; i++) {
      var key = String(list[i]);
      if (listed[key]) continue;
      listed[key] = true;
      sequence.push(key);
    }
    for (i = 0; i < seen.length; i++) {
      if (!listed[seen[i]]) sequence.push(seen[i]);
    }
    function meanOf(sum, count) { return count > 0 ? sum / count : null; }
    function gapReason(row) {
      if (!row.sampleRows) return 'No sampled rows';
      if (!row.sourceValid && !row.sampleValid) return 'No valid values';
      if (!row.sourceValid) return 'No valid source values';
      if (!row.sampleValid) return 'No valid sample values';
      return '';
    }
    var rows = sequence.map(function (key) {
      var row = buckets[key] || {
        key: key, sourceSum: 0, sourceValid: 0, sourceMissing: 0,
        sampleSum: 0, sampleValid: 0, sampleMissing: 0, sampleRows: 0
      };
      var sourceMean = meanOf(row.sourceSum, row.sourceValid);
      var sampleMean = meanOf(row.sampleSum, row.sampleValid);
      return {
        key: key,
        sourceValid: row.sourceValid,
        sourceMissing: row.sourceMissing,
        sampleValid: row.sampleValid,
        sampleMissing: row.sampleMissing,
        sourceMean: sourceMean,
        sampleMean: sampleMean,
        gap: sourceMean != null && sampleMean != null ? sampleMean - sourceMean : null,
        reason: gapReason(row)
      };
    });
    var sourceSum = 0;
    var sourceValid = 0;
    var sourceMissing = 0;
    var sampleSum = 0;
    var sampleValid = 0;
    var sampleMissing = 0;
    for (i = 0; i < sourceValues.length; i++) {
      if (typeof sourceValues[i] === 'number' && isFinite(sourceValues[i])) { sourceSum += sourceValues[i]; sourceValid += 1; }
      else sourceMissing += 1;
    }
    for (i = 0; i < sampleValues.length; i++) {
      if (typeof sampleValues[i] === 'number' && isFinite(sampleValues[i])) { sampleSum += sampleValues[i]; sampleValid += 1; }
      else sampleMissing += 1;
    }
    var sourceMean = meanOf(sourceSum, sourceValid);
    var sampleMean = meanOf(sampleSum, sampleValid);
    var largest = null;
    var ties = [];
    var comparable = 0;
    rows.forEach(function (row) {
      if (row.gap == null) return;
      comparable += 1;
      var magnitude = Math.abs(row.gap);
      if (!largest || magnitude > Math.abs(largest.gap) + 1e-9) {
        largest = row;
        ties = [row];
      } else if (Math.abs(magnitude - Math.abs(largest.gap)) <= 1e-9) ties.push(row);
    });
    return {
      ok: true,
      rows: rows,
      overall: {
        sourceValid: sourceValid,
        sourceMissing: sourceMissing,
        sampleValid: sampleValid,
        sampleMissing: sampleMissing,
        sourceMean: sourceMean,
        sampleMean: sampleMean,
        gap: sourceMean != null && sampleMean != null ? sampleMean - sourceMean : null,
        reason: sourceMean == null ? 'No valid source values' : (sampleMean == null ? 'No valid sample values' : '')
      },
      largest: largest,
      ties: ties,
      comparable: comparable,
      strata: rows.length
    };
  }

  function groupShares(keys, indices) {
    var source = {};
    var order = [];
    keys.forEach(function (key) {
      var name = stratumKey(key);
      if (!source[name]) {
        source[name] = 0;
        order.push(name);
      }
      source[name] += 1;
    });
    var sample = {};
    (indices || []).forEach(function (index) {
      var name = stratumKey(keys[index]);
      sample[name] = (sample[name] || 0) + 1;
    });
    var N = keys.length;
    var n = (indices || []).length;
    return order.map(function (name) {
      return {
        key: name,
        source: source[name],
        sourcePct: N ? (100 * source[name]) / N : 0,
        sample: sample[name] || 0,
        samplePct: n ? (100 * (sample[name] || 0)) / n : 0,
        pp: n ? ((100 * (sample[name] || 0)) / n) - (N ? (100 * source[name]) / N : 0) : null
      };
    });
  }

  function splitGapPp(trainCount, trainTotal, testCount, testTotal) {
    if (!trainTotal || !testTotal) return null;
    if (!isFinite(trainCount) || !isFinite(testCount)) return null;
    return (100 * trainCount) / trainTotal - (100 * testCount) / testTotal;
  }

  var LN_FACT = [0];
  var BALANCE_STREAM = 0xB541CE;
  var BALANCE_EXACT_BUDGET = 250000;
  var BALANCE_SIM_DRAWS = 10000;

  function lnFact(n) {
    if (n < LN_FACT.length) return LN_FACT[n];
    var value = LN_FACT[LN_FACT.length - 1];
    var i;
    for (i = LN_FACT.length; i <= n; i++) {
      value += Math.log(i);
      LN_FACT[i] = value;
    }
    return LN_FACT[n];
  }

  function logChoose(n, k) {
    if (k < 0 || k > n) return -Infinity;
    return lnFact(n) - lnFact(k) - lnFact(n - k);
  }

  function categoryBalance(sourceCounts, sampleCounts, labels) {
    if (!sourceCounts || !sampleCounts || sourceCounts.length !== sampleCounts.length || !sourceCounts.length) {
      return { ok: false, message: 'Category counts are unavailable.' };
    }
    var source = [];
    var sample = [];
    var names = [];
    var N = 0;
    var n = 0;
    var i;
    for (i = 0; i < sourceCounts.length; i++) {
      var Ns = sourceCounts[i];
      var ns = sampleCounts[i];
      if (!Number.isInteger(Ns) || !Number.isInteger(ns) || Ns < 0 || ns < 0 || ns > Ns) {
        return { ok: false, message: 'Category counts are unavailable.' };
      }
      if (Ns === 0 && ns === 0) continue;
      source.push(Ns);
      sample.push(ns);
      names.push(labels && labels[i] != null ? String(labels[i]) : String(i + 1));
      N += Ns;
      n += ns;
    }
    if (N < 1 || n < 1 || n > N) return { ok: false, message: 'Category counts are unavailable.' };
    var overlap = 0;
    var distance = 0;
    var largest = 0;
    var shares = [];
    for (i = 0; i < source.length; i++) {
      var p = source[i] / N;
      var q = sample[i] / n;
      var gap = q - p;
      overlap += Math.min(p, q);
      distance += Math.abs(N * sample[i] - n * source[i]);
      shares.push({
        key: names[i],
        source: source[i],
        sample: sample[i],
        sourcePct: 100 * p,
        samplePct: 100 * q,
        pp: 100 * gap,
        absPp: Math.abs(100 * gap)
      });
      if (shares[i].absPp > shares[largest].absPp) largest = i;
    }
    return {
      ok: true,
      N: N,
      n: n,
      levels: source.length,
      overlap: 100 * overlap,
      distance: distance,
      source: source,
      sample: sample,
      shares: shares,
      largest: shares[largest]
    };
  }

  function meanGap(source, sample) {
    if (!source || !sample || !source.valid || !sample.valid || source.mean == null || sample.mean == null || !isFinite(source.mean) || !isFinite(sample.mean)) {
      return { ok: false, message: 'Mean gap unavailable' };
    }
    var gap = sample.mean - source.mean;
    var standardized = null;
    if (source.sd != null && isFinite(source.sd) && source.sd > 0) standardized = gap / source.sd;
    return { ok: true, gap: gap, standardized: standardized };
  }

  // Ties on the 0–1 similarity scale. Display rounding is separate.
  var SIMILARITY_TOLERANCE = 1e-12;

  function referenceSeed(index) {
    var x = (index + 1) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x7FEB352D);
    x = Math.imul(x ^ (x >>> 15), 0x846CA68B);
    return (x ^ (x >>> 16)) >>> 0;
  }

  function countsFixedByStrata(fieldKeys, stratumKeys) {
    if (!fieldKeys || !stratumKeys || !fieldKeys.length || fieldKeys.length !== stratumKeys.length) return false;
    var seen = Object.create(null);
    var i;
    for (i = 0; i < fieldKeys.length; i++) {
      var stratum = String(stratumKeys[i]);
      var field = String(fieldKeys[i]);
      if (!Object.prototype.hasOwnProperty.call(seen, stratum)) seen[stratum] = field;
      else if (seen[stratum] !== field) return false;
    }
    return true;
  }

  function formatSimilarity(percent, exact) {
    if (typeof percent !== 'number' || !isFinite(percent)) return '—';
    if (percent < 0) percent = 0;
    if (percent > 100) percent = 100;
    if (exact || percent === 100) return '100%';
    var shown = percent.toFixed(1);
    if (shown === '100.0') return '<100%';
    return shown + '%';
  }

  function formatSigned(value, digits) {
    if (typeof value !== 'number' || !isFinite(value)) return '—';
    var text = value.toFixed(digits == null ? 1 : digits);
    return Number(text) > 0 ? '+' + text : text;
  }

  function cumulativeSimilarity(sourceValues, sampleValues) {
    if (!sourceValues || !sampleValues) return { ok: false, message: 'Cumulative similarity unavailable' };
    function valid(list) {
      var out = [];
      var i;
      for (i = 0; i < list.length; i++) {
        var value = list[i];
        if (typeof value === 'number' && isFinite(value)) out.push(value);
      }
      return out;
    }
    var source = valid(sourceValues);
    var sample = valid(sampleValues);
    if (!source.length || !sample.length) return { ok: false, message: 'Cumulative similarity unavailable' };
    source.sort(function (a, b) { return a - b; });
    sample.sort(function (a, b) { return a - b; });
    var pooled = source.concat(sample).sort(function (a, b) { return a - b; });
    var thresholds = [];
    var i;
    for (i = 0; i < pooled.length; i++) {
      if (!thresholds.length || thresholds[thresholds.length - 1] !== pooled[i]) thresholds.push(pooled[i]);
    }
    var si = 0;
    var sj = 0;
    var sourceCount = 0;
    var sampleCount = 0;
    var distance = -1;
    var threshold = thresholds[0];
    var sourceShare = 0;
    var sampleShare = 0;
    for (i = 0; i < thresholds.length; i++) {
      var point = thresholds[i];
      while (si < source.length && source[si] <= point) { sourceCount += 1; si += 1; }
      while (sj < sample.length && sample[sj] <= point) { sampleCount += 1; sj += 1; }
      var sourceCdf = sourceCount / source.length;
      var sampleCdf = sampleCount / sample.length;
      var gap = Math.abs(sourceCdf - sampleCdf);
      if (distance < 0 || gap > distance + SIMILARITY_TOLERANCE) {
        distance = gap;
        threshold = point;
        sourceShare = sourceCdf;
        sampleShare = sampleCdf;
      }
    }
    if (Math.abs(distance) < SIMILARITY_TOLERANCE) distance = 0;
    if (Math.abs(distance - 1) < SIMILARITY_TOLERANCE) distance = 1;
    return {
      ok: true,
      D: distance,
      similarity: 100 * (1 - distance),
      gapPp: 100 * distance,
      threshold: threshold,
      sourceShare: sourceShare,
      sampleShare: sampleShare,
      sourceValid: source.length,
      sampleValid: sample.length,
      exact: distance === 0
    };
  }

  function midrankPercentile(lower, ties, valid) {
    if (!Number.isInteger(lower) || !Number.isInteger(ties) || !Number.isInteger(valid) || valid < 1 || lower < 0 || ties < 0 || lower + ties > valid) {
      return { ok: false, message: 'Similarity rank unavailable' };
    }
    var more = valid - lower - ties;
    if (lower === 0 && more === 0) {
      return { ok: true, variation: false, lower: lower, ties: ties, more: more, valid: valid };
    }
    return {
      ok: true,
      variation: true,
      percentile: 100 * (lower + ties / 2) / valid,
      lowerPct: 100 * lower / valid,
      tiePct: 100 * ties / valid,
      morePct: 100 * more / valid,
      lower: lower,
      ties: ties,
      more: more,
      valid: valid
    };
  }

  function compareSimilarities(observed, scores) {
    if (typeof observed !== 'number' || !isFinite(observed) || !scores || !scores.length) {
      return { ok: false, message: 'Similarity rank unavailable' };
    }
    var finite = [];
    var i;
    for (i = 0; i < scores.length; i++) {
      if (typeof scores[i] === 'number' && isFinite(scores[i])) finite.push(scores[i]);
    }
    if (!finite.length) return { ok: false, message: 'Similarity rank unavailable' };
    var anchor = finite[0];
    var same = true;
    var lower = 0;
    var ties = 0;
    for (i = 0; i < finite.length; i++) {
      if (Math.abs(finite[i] - anchor) > SIMILARITY_TOLERANCE) same = false;
      var delta = finite[i] - observed;
      if (delta < -SIMILARITY_TOLERANCE) lower += 1;
      else if (delta <= SIMILARITY_TOLERANCE) ties += 1;
    }
    if (same) return { ok: true, variation: false, lower: 0, ties: finite.length, more: 0, valid: finite.length };
    return midrankPercentile(lower, ties, finite.length);
  }

  function balanceSpan(counts, n) {
    var span = 1;
    var i;
    for (i = 0; i < counts.length - 1; i++) {
      var width = Math.min(counts[i], n) + 1;
      if (span > BALANCE_EXACT_BUDGET / width) return BALANCE_EXACT_BUDGET + 1;
      span *= width;
    }
    return span;
  }

  function exactSrsTail(source, sample, observed) {
    var N = 0;
    var n = 0;
    var i;
    for (i = 0; i < source.length; i++) {
      N += source[i];
      n += sample[i];
    }
    var order = source.map(function (_, index) { return index; }).sort(function (a, b) { return source[a] - source[b]; });
    var counts = order.map(function (index) { return source[index]; });
    var logDenom = logChoose(N, n);
    var tail = 0;
    var mass = 0;
    var seen = 0;
    var k = counts.length;
    function visit(index, left, dist, logNum) {
      if (seen > BALANCE_EXACT_BUDGET) return false;
      if (index === k - 1) {
        var last = left;
        if (last < 0 || last > counts[index]) return true;
        seen += 1;
        var weight = Math.exp(logNum + logChoose(counts[index], last) - logDenom);
        mass += weight;
        if (dist + Math.abs(N * last - n * counts[index]) >= observed) tail += weight;
        return true;
      }
      var max = Math.min(counts[index], left);
      var take;
      for (take = 0; take <= max; take++) {
        if (!visit(index + 1, left - take, dist + Math.abs(N * take - n * counts[index]), logNum + logChoose(counts[index], take))) return false;
      }
      return true;
    }
    if (balanceSpan(counts, n) > BALANCE_EXACT_BUDGET) return null;
    if (!visit(0, n, 0, 0) || seen > BALANCE_EXACT_BUDGET) return null;
    return { probability: mass > 0 ? tail / mass : 0, mass: mass };
  }

  function prepareSrsBalance(sourceCounts, sampleCounts) {
    var balance = categoryBalance(sourceCounts, sampleCounts);
    if (!balance.ok) return balance;
    var exact = exactSrsTail(balance.source, balance.sample, balance.distance);
    if (exact) {
      return {
        ok: true,
        exact: true,
        done: true,
        probability: exact.probability,
        mass: exact.mass,
        overlap: balance.overlap,
        levels: balance.levels,
        n: balance.n,
        N: balance.N,
        draws: null
      };
    }
    return {
      ok: true,
      exact: false,
      done: false,
      probability: null,
      overlap: balance.overlap,
      levels: balance.levels,
      n: balance.n,
      N: balance.N,
      draws: BALANCE_SIM_DRAWS,
      completed: 0,
      tail: 0,
      source: balance.source,
      observed: balance.distance,
      rng: createRng(BALANCE_STREAM)
    };
  }

  function drawCategoryCounts(source, n, rng) {
    var remaining = source.slice();
    var left = 0;
    var i;
    for (i = 0; i < remaining.length; i++) left += remaining[i];
    var drawn = remaining.map(function () { return 0; });
    var pick;
    for (pick = 0; pick < n; pick++) {
      var aim = rng() * left;
      var acc = 0;
      for (i = 0; i < remaining.length; i++) {
        acc += remaining[i];
        if (aim < acc) {
          remaining[i] -= 1;
          drawn[i] += 1;
          left -= 1;
          break;
        }
      }
    }
    return drawn;
  }

  function continueSrsBalance(job, batch) {
    if (!job || !job.ok || job.exact || job.done) return job;
    var count = Math.max(1, batch || 500);
    var stop = Math.min(job.draws, job.completed + count);
    var N = job.N;
    var n = job.n;
    while (job.completed < stop) {
      var drawn = drawCategoryCounts(job.source, n, job.rng);
      var distance = 0;
      var i;
      for (i = 0; i < drawn.length; i++) distance += Math.abs(N * drawn[i] - n * job.source[i]);
      if (distance >= job.observed) job.tail += 1;
      job.completed += 1;
    }
    if (job.completed >= job.draws) {
      job.done = true;
      job.probability = job.tail / job.draws;
    }
    return job;
  }

  function srsBalanceProbability(sourceCounts, sampleCounts) {
    var job = prepareSrsBalance(sourceCounts, sampleCounts);
    var guard = 0;
    while (job && job.ok && !job.done && guard < 100000) {
      continueSrsBalance(job, 1000);
      guard += 1;
    }
    return job;
  }

  // Display bins only. Means, the CDF gap, and total variation use the raw values.
  var GAP_EXACT_BUDGET = 20000;
  var GAP_DRAWS = 5000;
  var GAP_TOLERANCE = 1e-9;

  function finiteValues(list) {
    var out = [];
    var i;
    for (i = 0; i < (list ? list.length : 0); i++) {
      var value = list[i];
      if (typeof value === 'number' && isFinite(value)) out.push(value);
    }
    return out;
  }

  function edgeText(value) {
    if (typeof value !== 'number' || !isFinite(value)) return '';
    if (Math.abs(value - Math.round(value)) <= 1e-9) return String(Math.round(value));
    return String(Number(value.toPrecision(4)));
  }

  function distributionFrame(values) {
    var finite = finiteValues(values);
    if (!finite.length) return { ok: false, kind: 'unavailable', message: 'No valid values' };
    var min = finite[0];
    var max = finite[0];
    var integers = true;
    var i;
    for (i = 0; i < finite.length; i++) {
      if (finite[i] < min) min = finite[i];
      if (finite[i] > max) max = finite[i];
      if (Math.abs(finite[i] - Math.round(finite[i])) > 1e-9) integers = false;
    }
    if (Math.abs(max - min) <= 1e-9) {
      return { ok: true, kind: 'constant', bins: 1, min: min, max: max, labels: [edgeText(min)] };
    }
    var span = Math.round(max) - Math.round(min);
    if (integers && span >= 1 && span <= 11) {
      var labels = [];
      var level;
      var start = Math.round(min);
      var end = Math.round(max);
      for (level = start; level <= end; level++) labels.push(String(level));
      return { ok: true, kind: 'rating', bins: labels.length, min: start, max: end, labels: labels };
    }
    var width = (max - min) / 12;
    var edges = [];
    for (i = 0; i <= 12; i++) edges.push(min + width * i);
    edges[12] = max;
    var continuous = [];
    for (i = 0; i < 12; i++) {
      var last = i === 11;
      continuous.push(edgeText(edges[i]) + ' to ' + edgeText(edges[i + 1]) + (last ? ', including ' + edgeText(max) : ''));
    }
    return { ok: true, kind: 'continuous', bins: 12, min: min, max: max, width: width, edges: edges, labels: continuous };
  }

  function binIndex(value, frame) {
    if (!frame || !frame.ok) return -1;
    if (frame.kind === 'constant') return 0;
    if (frame.kind === 'rating') {
      var index = Math.round(value) - frame.min;
      if (index < 0 || index >= frame.bins) return -1;
      return index;
    }
    if (!(frame.width > 0)) return 0;
    if (value >= frame.max - 1e-9) return frame.bins - 1;
    var scaled = Math.floor((value - frame.min) / frame.width + 1e-10);
    if (scaled < 0) scaled = 0;
    if (scaled >= frame.bins) scaled = frame.bins - 1;
    return scaled;
  }

  function histogramCounts(values, frame) {
    if (!frame || !frame.ok) return { ok: false, counts: [], valid: 0, percents: [] };
    var counts = [];
    var i;
    for (i = 0; i < frame.bins; i++) counts.push(0);
    var finite = finiteValues(values);
    for (i = 0; i < finite.length; i++) {
      var index = binIndex(finite[i], frame);
      if (index >= 0) counts[index] += 1;
    }
    var percents = counts.map(function (count) {
      return finite.length ? (100 * count) / finite.length : 0;
    });
    return { ok: true, counts: counts, valid: finite.length, percents: percents };
  }

  function sharedPercentScale(groups) {
    var max = 0;
    (groups || []).forEach(function (hist) {
      if (!hist || !hist.percents) return;
      hist.percents.forEach(function (pct) {
        if (typeof pct === 'number' && pct > max) max = pct;
      });
    });
    return max;
  }

  function absoluteMeanGap(sourceValues, sampleValues) {
    var source = finiteValues(sourceValues);
    var sample = finiteValues(sampleValues);
    if (!source.length || !sample.length) return { ok: false, message: 'Mean gap unavailable' };
    var sourceMean = meanSd(source).mean;
    var sampleMean = meanSd(sample).mean;
    return {
      ok: true,
      gap: Math.abs(sampleMean - sourceMean),
      sourceMean: sourceMean,
      sampleMean: sampleMean,
      sourceValid: source.length,
      sampleValid: sample.length
    };
  }

  function totalVariation(sourceCounts, sampleCounts) {
    if (!sourceCounts || !sampleCounts || sourceCounts.length !== sampleCounts.length || !sourceCounts.length) {
      return { ok: false, message: 'Total variation is unavailable.' };
    }
    var N = 0;
    var n = 0;
    var i;
    for (i = 0; i < sourceCounts.length; i++) {
      var Ns = sourceCounts[i];
      var ns = sampleCounts[i];
      if (!Number.isInteger(Ns) || !Number.isInteger(ns) || Ns < 0 || ns < 0) {
        return { ok: false, message: 'Total variation is unavailable.' };
      }
      N += Ns;
      n += ns;
    }
    if (N < 1 || n < 1) return { ok: false, message: 'Total variation is unavailable.' };
    var overlap = 0;
    for (i = 0; i < sourceCounts.length; i++) overlap += Math.min(sourceCounts[i] / N, sampleCounts[i] / n);
    var gap = 1 - overlap;
    if (Math.abs(gap) <= GAP_TOLERANCE) gap = 0;
    if (gap < 0) gap = 0;
    if (gap > 1) gap = 1;
    return { ok: true, gap: gap, overlap: overlap, N: N, n: n };
  }

  function selectionGap(statistic, payload, indices) {
    if (!payload || !indices || !indices.length) return null;
    var chosen = [];
    var i;
    for (i = 0; i < indices.length; i++) chosen.push(payload[indices[i]]);
    if (statistic === 'tv') {
      var shares = groupShares(payload, indices);
      if (!shares.length) return null;
      var tv = totalVariation(shares.map(function (row) { return row.source; }), shares.map(function (row) { return row.sample; }));
      return tv.ok ? tv.gap : null;
    }
    if (statistic === 'cdf') {
      var sim = cumulativeSimilarity(payload, chosen);
      return sim.ok ? sim.D : null;
    }
    var gap = absoluteMeanGap(payload, chosen);
    return gap.ok ? gap.gap : null;
  }

  function finiteGaps(gaps) {
    var out = [];
    var i;
    for (i = 0; i < (gaps ? gaps.length : 0); i++) {
      if (typeof gaps[i] === 'number' && isFinite(gaps[i])) out.push(gaps[i]);
    }
    return out;
  }

  function tailCount(observed, gaps) {
    var tail = 0;
    var first = null;
    var variable = false;
    var i;
    for (i = 0; i < gaps.length; i++) {
      if (first == null) first = gaps[i];
      else if (Math.abs(gaps[i] - first) > GAP_TOLERANCE) variable = true;
      if (gaps[i] + GAP_TOLERANCE >= observed) tail += 1;
    }
    return { tail: tail, variable: variable, valid: gaps.length };
  }

  function referenceTail(observed, gaps) {
    var finite = finiteGaps(gaps);
    if (typeof observed !== 'number' || !isFinite(observed) || !finite.length) {
      return { ok: false, message: 'No usable reference draws.' };
    }
    var count = tailCount(observed, finite);
    return {
      ok: true,
      exact: false,
      probability: (1 + count.tail) / (1 + count.valid),
      tail: count.tail,
      valid: count.valid,
      variable: count.variable
    };
  }

  function exactTail(observed, gaps) {
    var finite = finiteGaps(gaps);
    if (typeof observed !== 'number' || !isFinite(observed) || !finite.length) {
      return { ok: false, message: 'No usable reference draws.' };
    }
    var count = tailCount(observed, finite);
    return {
      ok: true,
      exact: true,
      probability: count.tail / count.valid,
      tail: count.tail,
      valid: count.valid,
      variable: count.variable
    };
  }

  function combinationsFeasible(n, k) {
    if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || n < 0 || k > n) return false;
    if (k === 0 || k === n) return true;
    return logChoose(n, k) <= Math.log(GAP_EXACT_BUDGET);
  }

  function enumerateCombinations(n, k, visit) {
    if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || k > n) return;
    if (k === 0) {
      visit([]);
      return;
    }
    var idx = [];
    var i;
    for (i = 0; i < k; i++) idx.push(i);
    while (true) {
      visit(idx);
      var pos = k - 1;
      while (pos >= 0 && idx[pos] === n - k + pos) pos -= 1;
      if (pos < 0) return;
      idx[pos] += 1;
      for (i = pos + 1; i < k; i++) idx[i] = idx[i - 1] + 1;
    }
  }

  function collectCombinationGaps(statistic, payload, enumerate) {
    var gaps = [];
    var discarded = 0;
    enumerate(function (indices) {
      var gap = selectionGap(statistic, payload, indices);
      if (gap == null) discarded += 1;
      else gaps.push(gap);
    });
    return { ok: true, exact: true, gaps: gaps, discarded: discarded };
  }

  function exactDesignGaps(request) {
    if (!request || !request.payload) return { ok: false, exact: false };
    var statistic = request.statistic === 'cdf' || request.statistic === 'tv' ? request.statistic : 'mean';
    var payload = request.payload;
    var n = request.n;
    if (request.design === 'srs') {
      if (!combinationsFeasible(payload.length, n)) return { ok: false, exact: false };
      return collectCombinationGaps(statistic, payload, function (visit) {
        enumerateCombinations(payload.length, n, function (idx) {
          var chosen = [];
          var i;
          for (i = 0; i < idx.length; i++) chosen.push(idx[i]);
          visit(chosen);
        });
      });
    }
    if (request.design === 'cluster') {
      var collected = collectTypedGroups(request.clusterValues || []);
      if (collected.blanks) {
        return { ok: false, exact: false, message: collected.blanks.toLocaleString() + ' cluster IDs are blank. Fill every cluster ID. Blank IDs are not grouped together.' };
      }
      var order = collected.order;
      if (!combinationsFeasible(order.length, n)) return { ok: false, exact: false };
      return collectCombinationGaps(statistic, payload, function (visit) {
        enumerateCombinations(order.length, n, function (idx) {
          var chosen = [];
          var i;
          var j;
          for (i = 0; i < idx.length; i++) {
            var members = collected.groups[order[idx[i]]].indices;
            for (j = 0; j < members.length; j++) chosen.push(members[j]);
          }
          visit(chosen);
        });
      });
    }
    if (request.design === 'strat') {
      var strata = request.strata;
      if (!strata || strata.length !== payload.length) return { ok: false, exact: false, message: 'Choose a stratification column.' };
      var grouped = groupStrata(strata);
      var counts = grouped.order.map(function (key) { return grouped.groups[key].length; });
      var alloc = allocateProportional(counts, n);
      if (!alloc.ok) return { ok: false, exact: false, message: alloc.message };
      var log = 0;
      var s;
      for (s = 0; s < counts.length; s++) log += logChoose(counts[s], alloc.counts[s]);
      if (log > Math.log(GAP_EXACT_BUDGET)) return { ok: false, exact: false };
      return collectCombinationGaps(statistic, payload, function (visit) {
        function walk(stratum, chosen) {
          if (stratum === grouped.order.length) {
            visit(chosen);
            return;
          }
          var pool = grouped.groups[grouped.order[stratum]];
          enumerateCombinations(pool.length, alloc.counts[stratum], function (local) {
            var next = chosen.slice();
            var i;
            for (i = 0; i < local.length; i++) next.push(pool[local[i]]);
            walk(stratum + 1, next);
          });
        }
        walk(0, []);
      });
    }
    return { ok: false, exact: false };
  }

  function keepColumns(headers, rows, indexes) {
    var wanted = {};
    (indexes || []).forEach(function (index) {
      if (Number.isInteger(index) && index >= 0 && index < headers.length) wanted[index] = true;
    });
    var kept = [];
    headers.forEach(function (_, index) {
      if (wanted[index]) kept.push(index);
    });
    return {
      headers: kept.map(function (index) { return headers[index]; }),
      rows: (rows || []).map(function (row) {
        return kept.map(function (index) { return row ? row[index] : null; });
      })
    };
  }

  function sheetValues(headers, rows, indices) {
    var body = indices.map(function (index) {
      var row = rows[index] || [];
      return headers.map(function (_, column) { return row[column] == null ? '' : row[column]; });
    });
    return [headers.slice()].concat(body);
  }

  function csvCell(value) {
    if (value == null) return '';
    if (typeof value === 'number' && isFinite(value)) return String(value);
    var text = String(value);
    if (/[",\n\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function toCsv(matrix) {
    return matrix.map(function (row) { return row.map(csvCell).join(','); }).join('\n');
  }

  function worksheetNameProblem(name, existing) {
    var raw = String(name == null ? '' : name).trim();
    if (!raw) return 'Enter a worksheet name.';
    if (/[:\\/?*\[\]]/.test(raw)) return 'A worksheet name cannot contain : \\ / ? * [ or ].';
    if (raw.length > SHEET_NAME_MAX) return 'A worksheet name can be at most 31 characters.';
    var taken = (existing || []).some(function (item) {
      return String(item).toLowerCase() === raw.toLowerCase();
    });
    if (taken) return 'A worksheet named "' + raw + '" already exists. Choose another name. Nothing was written.';
    return '';
  }

  var SAMPLER_VERSION = 'sampling-906-1';
  var SHEET_TITLES = {
    sample: 'Created Sample',
    report: 'Sampling report',
    remainder: 'Remaining rows',
    training: 'Training',
    test: 'Test',
    splitReport: 'Split report'
  };
  var TAB_COLORS = ['#FFA578', '#78C8FF', '#98C379', '#78E4BA'];

  function tabColorForSuffix(suffix) {
    var n = suffix ? Number(suffix) : 1;
    if (!isFinite(n) || n < 1) n = 1;
    return TAB_COLORS[(Math.floor(n) - 1) % TAB_COLORS.length];
  }

  function sourceFingerprint(headers, rows) {
    var h = 2166136261;
    function mix(part) {
      var text = part == null ? '' : String(part);
      var i;
      h ^= 124;
      for (i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
    }
    (headers || []).forEach(mix);
    mix('#');
    (rows || []).forEach(function (row, index) {
      mix(index);
      (row || []).forEach(mix);
    });
    return (h >>> 0).toString(16);
  }

  function excelCell(value, asText) {
    if (value == null || value === '') return '';
    if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value.getTime())) {
      function pad(n) { return n < 10 ? '0' + n : String(n); }
      var date = value.getFullYear() + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate());
      if (value.getHours() || value.getMinutes() || value.getSeconds()) {
        date += ' ' + pad(value.getHours()) + ':' + pad(value.getMinutes());
      }
      return date;
    }
    if (typeof value === 'number' && isFinite(value)) return asText ? String(value) : value;
    var text = String(value);
    if (asText || /^[=+\-@\t\r]/.test(text)) return "'" + text;
    return text;
  }

  function excelMatrix(headers, rows, indices, textColumns) {
    var text = {};
    (textColumns || []).forEach(function (index) { text[index] = true; });
    var head = (headers || []).map(function (name) { return excelCell(name, false); });
    var body = (indices || []).map(function (index) {
      var row = rows[index] || [];
      return head.map(function (_, column) { return excelCell(row[column], !!text[column]); });
    });
    return [head].concat(body);
  }

  function complementIndices(rowCount, selected) {
    var mark = Object.create(null);
    (selected || []).forEach(function (index) { mark[index] = true; });
    var out = [];
    var i;
    for (i = 0; i < rowCount; i++) if (!mark[i]) out.push(i);
    return out;
  }

  function namesCollide(names, existing) {
    var seen = Object.create(null);
    var i;
    for (i = 0; i < names.length; i++) {
      var name = String(names[i] || '');
      if (worksheetNameProblem(name, existing)) return true;
      var key = name.toLowerCase();
      if (seen[key]) return true;
      seen[key] = true;
    }
    return false;
  }

  function proposeWorkbookNames(roles, existing) {
    var bases = (roles || []).map(function (role) { return SHEET_TITLES[role] || String(role); });
    if (!bases.length) return { ok: false, message: 'There is no worksheet to create.' };
    if (!namesCollide(bases, existing)) return { ok: true, suffix: '', names: bases.slice() };
    var n = 2;
    while (n < 10000) {
      var suffix = String(n);
      var names = bases.map(function (base) {
        var room = SHEET_NAME_MAX - suffix.length - 1;
        var stem = base.length > room ? base.slice(0, room).trim() : base;
        return stem + ' ' + suffix;
      });
      if (!namesCollide(names, existing)) return { ok: true, suffix: suffix, names: names };
      n += 1;
    }
    return { ok: false, message: 'Every generated worksheet name is already in use. Nothing was written.' };
  }

  function headerRowFromAddress(address) {
    var text = String(address || '');
    var match = text.match(/![A-Za-z]+(\d+)\s*:/);
    if (!match) match = text.match(/^[A-Za-z]+(\d+)\s*:/);
    if (!match) return null;
    var row = Number(match[1]);
    return Number.isInteger(row) && row >= 1 ? row : null;
  }

  function makeRunId(seed, timeMs) {
    var x = ((Number(seed) >>> 0) ^ (Number(timeMs) >>> 0)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x7FEB352D);
    return (x >>> 0).toString(16).padStart(8, '0').slice(0, 4);
  }

  function padReportRow(cells, width) {
    var row = cells.slice();
    while (row.length < width) row.push('');
    return row;
  }

  function buildReport(spec) {
    spec = spec || {};
    var lines = [];
    var bold = [];
    function section(title) {
      bold.push(lines.length);
      lines.push([title]);
    }
    function pair(label, value) {
      lines.push([label, value == null ? '' : value]);
    }
    section(spec.reportTitle || 'Sampling report');
    pair('Run ID', spec.runId || '');
    pair('Time', spec.time || '');
    pair('Sampler', spec.algorithm || SAMPLER_VERSION);
    pair('Replacement', spec.replacementText || 'Without replacement');
    pair('Worksheets', (spec.sheetNames || []).join(', '));
    pair('Note', 'A seed repeats a draw only while the source rows are unchanged. A seed alone cannot restore changed data.');
    section('Source');
    pair('Location', spec.location || '');
    pair('Eligible rows (N)', spec.rowCount);
    pair('Filters', 'None. Every loaded row is eligible.');
    pair('Ordering', spec.ordering || 'Rows are written in source order.');
    section('Design');
    pair('Method', spec.methodLabel || spec.method || '');
    pair('Requested', spec.requested || '');
    pair('Achieved (n)', spec.n);
    pair('Fraction', spec.fraction || '');
    pair('Seed', spec.seed);
    if (spec.method === 'sys') {
      section('Systematic');
      pair('Interval (N/n)', spec.interval);
      pair('Random start', spec.start);
    }
    if (spec.method === 'strat' && spec.allocation && spec.allocation.length) {
      section('Stratification');
      pair('Fields', spec.stratumLabel || '');
      lines.push(['Stratum', 'Source', 'Planned', 'Actual']);
      bold.push(lines.length - 1);
      spec.allocation.forEach(function (item) {
        lines.push([item.label, item.source, item.allocated, item.selected]);
      });
    }
    if (spec.balance) {
      var balance = spec.balance;
      section('Balance');
      pair('Field', balance.field || '');
      pair('Scope', balance.scope || 'This field and the loaded source only.');
      pair('Metric', balance.metric || '');
      pair('Definition', balance.definition || '');
      pair('Result', balance.result || '');
      pair('Source valid', balance.sourceValid);
      pair('Source missing', balance.sourceMissing);
      pair('Sample valid', balance.sampleValid);
      pair('Sample missing', balance.sampleMissing);
      if (balance.support) pair('Support', balance.support);
    }
    if (spec.means && spec.means.rows) {
      section('Within-stratum means');
      pair('Field', spec.means.field || '');
      pair('Strata', spec.means.strata || '');
      pair('Scope', 'Descriptive gaps in field units. Not a fit percentage.');
      lines.push(['Stratum', 'Source valid', 'Sample valid', 'Source mean', 'Sample mean', 'Gap']);
      bold.push(lines.length - 1);
      spec.means.rows.forEach(function (item) {
        lines.push([item.label, item.sourceValid, item.sampleValid, item.sourceMean, item.sampleMean, item.gap]);
      });
    }
    if (spec.fit) {
      section('Reference draws');
      pair('Scope', 'Computed earlier for the inspected field. Export did not run a new simulation.');
      pair('Draws requested', spec.fit.draws);
      pair('Draws used', spec.fit.used);
      pair('Left out', spec.fit.leftOut || '');
      pair('Result', spec.fit.result || '');
    }
    if (spec.warnings && spec.warnings.length) {
      section('Warnings');
      spec.warnings.forEach(function (item) { lines.push([item]); });
    }
    if (spec.clusters && spec.clusters.length) {
      section('Clusters');
      pair('Cluster ID', spec.clusterLabel || '');
      pair('Eligible clusters (M)', spec.clusterCount);
      pair('Clusters selected (k)', spec.clustersSelected);
      pair('Inclusion probability (k/M)', spec.inclusion);
      lines.push(['Cluster', 'Rows', 'Selected']);
      bold.push(lines.length - 1);
      spec.clusters.forEach(function (item) {
        lines.push([item.label, item.source, item.selected ? 'Yes' : 'No']);
      });
    }
    if (spec.frequencies && spec.frequencies.length) {
      section('Draw frequencies');
      pair('Draws (d)', spec.drawCount);
      pair('Unique rows (U)', spec.unique);
      pair('Repeated draws', spec.repeated);
      pair('Unique coverage (U/N)', spec.coverage);
      pair('Undrawn rows', spec.undrawn);
      if (spec.expectedUnique != null && spec.expectedUnique !== '') pair('Expected unique rows', spec.expectedUnique);
      lines.push(['Source row', 'Eligible position', 'Draws', 'Share of draws']);
      bold.push(lines.length - 1);
      spec.frequencies.forEach(function (item) {
        lines.push([item.sourceRow, item.position, item.count, item.share]);
      });
    }
    if (spec.split) {
      section('Split');
      pair('Strategy', spec.split.strategy || '');
      pair('Requested training', spec.split.requested || '');
      pair('Training rows', spec.split.train);
      pair('Test rows', spec.split.test);
      pair('Row overlap', 'None. Training and test share no row.');
      if (spec.split.groupOverlap) pair('Entity overlap', spec.split.groupOverlap);
      if (spec.split.classes && spec.split.classes.length) {
        lines.push(['Class', 'Source', 'Training', 'Test']);
        bold.push(lines.length - 1);
        spec.split.classes.forEach(function (item) {
          lines.push([item.label, item.source, item.train, item.test]);
        });
      }
      if (spec.split.groups && spec.split.groups.length) {
        lines.push(['Group', 'Rows', 'Set']);
        bold.push(lines.length - 1);
        spec.split.groups.forEach(function (item) {
          lines.push([item.label, item.source, item.set]);
        });
      }
    }
    section('Row mapping');
    pair('Scope', spec.mappingScope || 'Output rows on the Sample sheet map to positions in the eligible frame.');
    lines.push(['Output row', 'Eligible position', 'Source row']);
    bold.push(lines.length - 1);
    (spec.mapping || []).forEach(function (item) {
      lines.push([item.outputRow, item.position, item.sourceRow]);
    });
    var width = 1;
    lines.forEach(function (line) { if (line.length > width) width = line.length; });
    return {
      values: lines.map(function (line) { return padReportRow(line, width); }),
      boldRows: bold
    };
  }

  function sourceRowLabel(index, address, demo) {
    var position = index + 1;
    if (demo) return 'Demo row ' + position;
    var header = headerRowFromAddress(address);
    if (header) return String(header + position);
    return 'Eligible position ' + position;
  }

  function sourceRanges(count, limit) {
    var n = count | 0;
    var cap = limit == null ? 10 : (limit | 0);
    if (n < 1 || cap < 1) return [];
    var buckets = Math.min(cap, n);
    var base = Math.floor(n / buckets);
    var extra = n % buckets;
    var ranges = [];
    var start = 0;
    var i;
    for (i = 0; i < buckets; i++) {
      var size = base + (i < extra ? 1 : 0);
      ranges.push({ start: start, end: start + size });
      start += size;
    }
    return ranges;
  }

  function fitsSheet(values) {
    if (!values || !values.length || !values[0] || !values[0].length) return 'A worksheet was empty.';
    if (values.length > EXCEL_MAX_ROWS) return 'A worksheet would exceed ' + EXCEL_MAX_ROWS.toLocaleString() + ' rows. Reduce the draw or clear the report. Nothing was written.';
    if (values[0].length > 16384) return 'A worksheet would exceed 16,384 columns. Nothing was written.';
    return '';
  }

  function uniqueHeader(headers, base) {
    var used = Object.create(null);
    (headers || []).forEach(function (name) { used[String(name).toLowerCase()] = true; });
    if (!used[String(base).toLowerCase()]) return base;
    var n = 2;
    var candidate = base + ' ' + n;
    while (used[candidate.toLowerCase()]) {
      n += 1;
      candidate = base + ' ' + n;
    }
    return candidate;
  }

  function exportReplacement(spec) {
    var headers = spec.headers || [];
    var rows = spec.rows || [];
    var draws = (spec.draws || spec.indices || []).slice();
    if (!headers.length || !draws.length) return { ok: false, message: 'The sample is not ready to export.' };
    var i;
    for (i = 0; i < draws.length; i++) {
      if (!Number.isInteger(draws[i]) || draws[i] < 0 || draws[i] >= rows.length) {
        return { ok: false, message: 'A draw points outside the source. Nothing was written.' };
      }
    }
    var roles = ['sample'];
    if (spec.includeReport !== false) roles.push('report');
    var proposed = proposeWorkbookNames(roles, spec.existing || []);
    if (!proposed.ok) return proposed;
    var textColumns = (spec.textColumns || []).filter(function (index) {
      return Number.isInteger(index) && index >= 0 && index < headers.length;
    });
    var text = {};
    textColumns.forEach(function (index) { text[index] = true; });
    var drawName = uniqueHeader(headers, 'Draw index');
    var sourceName = uniqueHeader(headers.concat([drawName]), 'Source row');
    var head = headers.map(function (name) { return excelCell(name, false); }).concat([drawName, sourceName]);
    var body = draws.map(function (index, offset) {
      var row = rows[index] || [];
      var line = headers.map(function (_, column) { return excelCell(row[column], !!text[column]); });
      line.push(offset + 1);
      line.push(excelCell(sourceRowLabel(index, spec.address, !!spec.demo), true));
      return line;
    });
    var sampleValues = [head].concat(body);
    var problem = fitsSheet(sampleValues);
    if (problem) return { ok: false, message: problem };
    var byRole = {};
    roles.forEach(function (role, index) { byRole[role] = proposed.names[index]; });
    var sheets = [{
      role: 'sample',
      name: byRole.sample,
      values: sampleValues,
      rows: draws.length,
      boldHeader: true,
      textColumns: textColumns,
      idColumn: textColumns.length ? textColumns[0] : -1
    }];
    if (byRole.report) {
      var mapping = draws.map(function (index, offset) {
        return {
          outputRow: offset + 2,
          position: index + 1,
          sourceRow: sourceRowLabel(index, spec.address, !!spec.demo)
        };
      });
      var frequencies = (spec.frequencies || []).map(function (item) {
        return {
          sourceRow: sourceRowLabel(item.index, spec.address, !!spec.demo),
          position: item.index + 1,
          count: item.count,
          share: item.count ? formatSamplePercent(item.share * 100) : formatSamplePercent(0)
        };
      });
      var report = buildReport({
        reportTitle: 'Sampling report',
        algorithm: spec.algorithm || ALGO_VERSION.replacement,
        replacementText: 'With replacement',
        ordering: 'Rows are written in draw order. Repeated draws stay repeated.',
        runId: spec.runId,
        time: spec.time,
        sheetNames: proposed.names,
        location: spec.location,
        rowCount: rows.length,
        method: 'random',
        methodLabel: spec.methodLabel || 'Simple random',
        requested: spec.requested,
        n: draws.length,
        fraction: spec.coverage || '',
        seed: spec.seed,
        balance: spec.balance,
        mapping: mapping,
        mappingScope: 'Output rows on the sample sheet follow draw order. Draw index starts at 1.',
        frequencies: frequencies,
        drawCount: draws.length,
        unique: spec.unique,
        repeated: spec.repeated,
        coverage: spec.coverage,
        undrawn: spec.undrawn,
        expectedUnique: spec.expectedUnique
      });
      problem = fitsSheet(report.values);
      if (problem) return { ok: false, message: problem };
      sheets.push({
        role: 'report',
        name: byRole.report,
        values: report.values,
        rows: null,
        boldHeader: false,
        boldRows: report.boldRows,
        textColumns: [],
        idColumn: -1
      });
    }
    return {
      ok: true,
      census: false,
      remainderDisabled: true,
      suffix: proposed.suffix,
      names: proposed.names.slice(),
      sheets: sheets,
      selected: draws.slice(),
      remainder: []
    };
  }

  function exportSplit(spec) {
    var headers = spec.headers || [];
    var rows = spec.rows || [];
    var train = sortIndices(spec.trainIndices || []);
    var test = sortIndices(spec.testIndices || []);
    if (!headers.length || !train.length || !test.length) return { ok: false, message: 'The split is not ready to export.' };
    var mark = Object.create(null);
    var i;
    function take(list, name) {
      for (i = 0; i < list.length; i++) {
        if (!Number.isInteger(list[i]) || list[i] < 0 || list[i] >= rows.length) {
          return name + ' points outside the source. Nothing was written.';
        }
        if (mark[list[i]]) return 'Training and test share a row. Nothing was written.';
        mark[list[i]] = true;
      }
      return '';
    }
    var overlap = take(train, 'Training') || take(test, 'Test');
    if (overlap) return { ok: false, message: overlap };
    if (train.length + test.length !== rows.length) {
      return { ok: false, message: 'The split does not cover every eligible row. Nothing was written.' };
    }
    var roles = ['training', 'test'];
    if (spec.includeReport !== false) roles.push('splitReport');
    var proposed = proposeWorkbookNames(roles, spec.existing || []);
    if (!proposed.ok) return proposed;
    var textColumns = (spec.textColumns || []).filter(function (index) {
      return Number.isInteger(index) && index >= 0 && index < headers.length;
    });
    var trainingValues = excelMatrix(headers, rows, train, textColumns);
    var testValues = excelMatrix(headers, rows, test, textColumns);
    var problem = fitsSheet(trainingValues) || fitsSheet(testValues);
    if (problem) return { ok: false, message: problem };
    var byRole = {};
    roles.forEach(function (role, index) { byRole[role] = proposed.names[index]; });
    var sheets = [
      {
        role: 'training',
        name: byRole.training,
        values: trainingValues,
        rows: train.length,
        boldHeader: true,
        textColumns: textColumns,
        idColumn: textColumns.length ? textColumns[0] : -1
      },
      {
        role: 'test',
        name: byRole.test,
        values: testValues,
        rows: test.length,
        boldHeader: true,
        textColumns: textColumns,
        idColumn: textColumns.length ? textColumns[0] : -1
      }
    ];
    if (byRole.splitReport) {
      function mapPart(list, setName) {
        return list.map(function (index, offset) {
          return {
            outputRow: offset + 2,
            position: index + 1,
            sourceRow: setName + ' · ' + sourceRowLabel(index, spec.address, !!spec.demo)
          };
        });
      }
      var report = buildReport({
        reportTitle: 'Split report',
        algorithm: spec.algorithm || ALGO_VERSION.split,
        replacementText: 'Not applicable. This is a partition, not a resample.',
        ordering: 'Training and test are each written in source order.',
        runId: spec.runId,
        time: spec.time,
        sheetNames: proposed.names,
        location: spec.location,
        rowCount: rows.length,
        method: 'split',
        methodLabel: spec.methodLabel || 'Train/test split',
        requested: spec.requested,
        n: train.length,
        fraction: spec.fraction,
        seed: spec.seed,
        warnings: spec.warnings,
        split: spec.split,
        mapping: mapPart(train, 'Training').concat(mapPart(test, 'Test')),
        mappingScope: 'Membership stays in this report. Training and test sheets keep only the original columns.'
      });
      problem = fitsSheet(report.values);
      if (problem) return { ok: false, message: problem };
      sheets.push({
        role: 'splitReport',
        name: byRole.splitReport,
        values: report.values,
        rows: null,
        boldHeader: false,
        boldRows: report.boldRows,
        textColumns: [],
        idColumn: -1
      });
    }
    return {
      ok: true,
      census: false,
      remainderDisabled: true,
      suffix: proposed.suffix,
      names: proposed.names.slice(),
      sheets: sheets,
      selected: train,
      remainder: []
    };
  }

  function exportWorkbook(spec) {
    spec = spec || {};
    if (spec.design === 'replacement') return exportReplacement(spec);
    if (spec.design === 'split') return exportSplit(spec);
    var headers = spec.headers || [];
    var rows = spec.rows || [];
    var indices = (spec.indices || []).filter(function (index) {
      return Number.isInteger(index) && index >= 0 && index < rows.length;
    }).slice().sort(function (a, b) { return a - b; });
    if (!headers.length || !indices.length) return { ok: false, message: 'The sample is not ready to export.' };
    var seen = Object.create(null);
    var i;
    for (i = 0; i < indices.length; i++) {
      if (seen[indices[i]]) return { ok: false, message: 'The sample has a repeated row. Nothing was written.' };
      seen[indices[i]] = true;
    }
    var census = indices.length === rows.length;
    var roles = ['sample'];
    if (spec.includeReport !== false) roles.push('report');
    if (spec.includeRemainder && !census) roles.push('remainder');
    var proposed = proposeWorkbookNames(roles, spec.existing || []);
    if (!proposed.ok) return proposed;
    var textColumns = (spec.textColumns || []).filter(function (index) {
      return Number.isInteger(index) && index >= 0 && index < headers.length;
    });
    var byRole = {};
    roles.forEach(function (role, index) { byRole[role] = proposed.names[index]; });
    var sampleValues = excelMatrix(headers, rows, indices, textColumns);
    var sheets = [{
      role: 'sample',
      name: byRole.sample,
      values: sampleValues,
      rows: indices.length,
      boldHeader: true,
      textColumns: textColumns,
      idColumn: textColumns.length ? textColumns[0] : -1
    }];
    if (byRole.report) {
      var mapping = indices.map(function (index, offset) {
        return {
          outputRow: offset + 2,
          position: index + 1,
          sourceRow: sourceRowLabel(index, spec.address, !!spec.demo)
        };
      });
      var report = buildReport({
        runId: spec.runId,
        time: spec.time,
        sheetNames: proposed.names,
        location: spec.location,
        rowCount: rows.length,
        method: spec.method,
        methodLabel: spec.methodLabel,
        requested: spec.requested,
        n: indices.length,
        fraction: spec.fraction,
        seed: spec.seed,
        interval: spec.interval,
        start: spec.start,
        stratumLabel: spec.stratumLabel,
        allocation: spec.allocation,
        balance: spec.balance,
        means: spec.means,
        fit: spec.fit,
        mapping: mapping,
        algorithm: spec.algorithm,
        warnings: spec.warnings,
        clusters: spec.clusters,
        clusterLabel: spec.clusterLabel,
        clusterCount: spec.clusterCount,
        clustersSelected: spec.clustersSelected,
        inclusion: spec.inclusion
      });
      sheets.push({
        role: 'report',
        name: byRole.report,
        values: report.values,
        rows: null,
        boldHeader: false,
        boldRows: report.boldRows,
        textColumns: [],
        idColumn: -1
      });
    }
    var remainder = [];
    if (byRole.remainder) {
      remainder = complementIndices(rows.length, indices);
      sheets.push({
        role: 'remainder',
        name: byRole.remainder,
        values: excelMatrix(headers, rows, remainder, textColumns),
        rows: remainder.length,
        boldHeader: true,
        textColumns: textColumns,
        idColumn: textColumns.length ? textColumns[0] : -1
      });
    }
    return {
      ok: true,
      census: census,
      remainderDisabled: census,
      suffix: proposed.suffix,
      names: proposed.names.slice(),
      sheets: sheets,
      selected: indices,
      remainder: remainder
    };
  }

  function exportRecovery(names) {
    if (!names || !names.length) return 'Nothing was written. The source was not changed.';
    var list = names.map(function (name) { return '"' + name + '"'; }).join(', ');
    return 'Sheets created by this export and left in the workbook: ' + list + '. Delete those sheets if you do not want them. The source was not changed.';
  }

  function demoTable() {
    var rng = createRng(321);
    var headers = ['Row ID', 'Group', 'Site', 'Score'];
    var rows = [];
    var i;
    for (i = 0; i < 1000; i++) {
      var group = i < 500 ? 'A' : (i < 800 ? 'B' : 'C');
      var shift = i < 500 ? 0 : (i < 800 ? 10 : 20);
      var within = i < 500 ? i : (i < 800 ? i - 500 : i - 800);
      var siteCut = i < 500 ? 300 : (i < 800 ? 180 : 120);
      var site = within < siteCut ? 'East' : 'West';
      var score = Math.round((30 + shift + rng() * 30) * 10) / 10;
      rows.push([i + 1, group, site, score]);
    }
    return { headers: headers, rows: rows, address: 'Demo data · 1,000 × 4' };
  }

  function columnProfile(rows, column) {
    var numeric = 0;
    var present = 0;
    var seen = {};
    var distinct = 0;
    rows.forEach(function (row) {
      var cell = row ? row[column] : null;
      if (cell == null || String(cell).trim() === '') return;
      present += 1;
      var key = stratumKey(cell);
      if (!seen[key]) {
        seen[key] = true;
        distinct += 1;
      }
      if (typeof cell === 'number' && isFinite(cell)) numeric += 1;
      else if (typeof cell === 'string' && /^[-+]?\d/.test(cell.trim()) && isFinite(Number(cell.replace(/,/g, '')))) numeric += 1;
    });
    return { present: present, numeric: numeric, distinct: distinct };
  }

  return {
    SEED_MAX: SEED_MAX,
    MISSING: MISSING,
    MAX_DRAWS: MAX_DRAWS,
    ALGO_VERSION: ALGO_VERSION,
    createRng: createRng,
    typedKey: typedKey,
    stratumKey: stratumKey,
    defaultSampleSize: defaultSampleSize,
    defaultClusterCount: defaultClusterCount,
    resolveSampleSize: resolveSampleSize,
    resolveTrainingSize: resolveTrainingSize,
    resolveDrawCount: resolveDrawCount,
    resolveClusterCount: resolveClusterCount,
    expectedUnique: expectedUnique,
    requestSignature: requestSignature,
    allocateProportional: allocateProportional,
    planAllocation: planAllocation,
    stratumLabel: stratumLabel,
    sample: sample,
    canExport: canExport,
    numericCell: numericCell,
    numericValues: numericValues,
    meanSd: meanSd,
    median: median,
    numericSummary: numericSummary,
    stratumMeanComparison: stratumMeanComparison,
    groupShares: groupShares,
    splitGapPp: splitGapPp,
    categoryBalance: categoryBalance,
    meanGap: meanGap,
    referenceSeed: referenceSeed,
    countsFixedByStrata: countsFixedByStrata,
    formatSimilarity: formatSimilarity,
    formatSigned: formatSigned,
    cumulativeSimilarity: cumulativeSimilarity,
    midrankPercentile: midrankPercentile,
    compareSimilarities: compareSimilarities,
    GAP_DRAWS: GAP_DRAWS,
    distributionFrame: distributionFrame,
    histogramCounts: histogramCounts,
    sharedPercentScale: sharedPercentScale,
    absoluteMeanGap: absoluteMeanGap,
    totalVariation: totalVariation,
    selectionGap: selectionGap,
    referenceTail: referenceTail,
    exactTail: exactTail,
    exactDesignGaps: exactDesignGaps,
    prepareSrsBalance: prepareSrsBalance,
    continueSrsBalance: continueSrsBalance,
    srsBalanceProbability: srsBalanceProbability,
    keepColumns: keepColumns,
    sheetValues: sheetValues,
    toCsv: toCsv,
    worksheetNameProblem: worksheetNameProblem,
    SAMPLER_VERSION: SAMPLER_VERSION,
    sourceFingerprint: sourceFingerprint,
    excelCell: excelCell,
    excelMatrix: excelMatrix,
    complementIndices: complementIndices,
    proposeWorkbookNames: proposeWorkbookNames,
    tabColorForSuffix: tabColorForSuffix,
    makeRunId: makeRunId,
    buildReport: buildReport,
    exportWorkbook: exportWorkbook,
    exportRecovery: exportRecovery,
    demoTable: demoTable,
    columnProfile: columnProfile,
    sourceRowLabel: sourceRowLabel,
    sourceRanges: sourceRanges
  };
});
