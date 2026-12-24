/**
 * Shared Core module overview catalog.
 * The directory popup reads this source. Standalone overview pages keep
 * their existing public URLs and full-page content.
 */
(function (root) {
  'use strict';

  var BLUE = '#76dbff';
  var GOLD = '#ffbc8c';
  var MUTED = '#4b6982';

  var MODULES = {
    univariate: {
      title: 'Univariate Analysis',
      question: 'How much do extreme values shift the mean?',
      inspect: 'Compare the median and mean before and after reviewing the extreme values. Check the original records before excluding any observation.',
      caption: 'Distribution and upper tail',
      schematic: 'univariate',
      poster: '/Statistico-Website/media/demos/univariate/univariate-walkthrough-preview.jpg?v=20261126preview',
      posterAlt: 'Univariate walkthrough preview',
      fullPage: '/Statistico-Website/analytics/univariate.html',
      tryDemo: '/statistico-analytics/dialogs/views/univariate/histogram-standalone.html',
      videoKey: 'univariate'
    },
    correlations: {
      title: 'Correlation Analysis',
      question: 'Does the association persist after adjustment?',
      inspect: 'Compare the same rows before and after adjusting for a third variable. A weaker partial correlation can help identify which relationship needs further investigation.',
      caption: 'Paired observations',
      schematic: 'correlation',
      fullPage: '/Statistico-Website/analytics/correlation.html',
      tryDemo: '/statistico-analytics/dialogs/views/correlations/correlation-matrix.html',
      videoKey: 'correlations'
    },
    pca: {
      title: 'Principal Component Analysis',
      question: 'Which dimensions capture most of the variation?',
      inspect: 'Inspect the scree plot and cumulative variance together. Then use the loadings to identify which variables define the retained components.',
      caption: 'Component biplot',
      schematic: 'pca',
      fullPage: '/Statistico-Website/analytics/pca.html',
      tryDemo: '/statistico-analytics/dialogs/views/pca/pca-analysis.html'
    },
    factor: {
      title: 'Factor Analysis',
      question: 'Which items measure a common construct?',
      inspect: 'Look for items that load strongly on several factors. Compare their loadings after rotation before naming the factors.',
      caption: 'Factor loadings',
      schematic: 'factor',
      fullPage: '/Statistico-Website/analytics/factor-analysis.html',
      tryDemo: '/statistico-analytics/dialogs/views/factor/factor-results-v3.html'
    },
    hierarchical: {
      title: 'Hierarchical Clustering',
      question: 'Where would you cut the tree?',
      inspect: 'Move the cut through the tree and check which cases change groups. Large jumps in merge distance deserve a closer look.',
      caption: 'Dendrogram',
      schematic: 'hierarchical',
      fullPage: '/Statistico-Website/analytics/hierarchical.html',
      tryDemo: '/statistico-analytics/dialogs/views/cluster/cluster-analysis.html?lockedMethod=hierarchical'
    },
    kmeans: {
      title: 'K-means clustering',
      question: 'How does the partition change as you add clusters?',
      inspect: 'Watch which group splits as you increase k. A lower within-cluster sum of squares alone does not establish the best number of clusters.',
      caption: '54 synthetic cases · Crosses mark centroids',
      schematic: 'kmeans',
      interactive: 'kmeans',
      fullPage: '/Statistico-Website/analytics/k-means.html',
      tryDemo: '/statistico-analytics/dialogs/views/cluster/cluster-analysis.html?lockedMethod=kmeans'
    },
    independent: {
      title: 'Independent Means',
      question: 'How large is the difference between groups?',
      inspect: 'Read the confidence interval for the mean difference alongside the effect size. Check how sensitive the conclusion is to unequal variances.',
      caption: 'Group means and intervals',
      schematic: 'independent',
      fullPage: '/Statistico-Website/analytics/independent-means.html',
      tryDemo: '/statistico-analytics/dialogs/views/independent/independent-results.html'
    },
    dependent: {
      title: 'Paired / Repeated Means',
      question: 'How consistent is the change within subjects?',
      inspect: 'Trace the same participants across conditions. A small average change can conceal large changes in opposite directions.',
      caption: 'Individual trajectories',
      schematic: 'paired',
      fullPage: '/Statistico-Website/analytics/paired-repeated.html',
      tryDemo: '/statistico-analytics/dialogs/views/dependent/dependent-results.html'
    },
    anova: {
      title: 'ANOVA',
      question: 'Which groups account for the differences?',
      inspect: 'Start with the overall test and follow it with adjusted pairwise comparisons to locate the differences between groups.',
      caption: 'Group distributions',
      schematic: 'anova',
      fullPage: '/Statistico-Website/analytics/anova.html',
      tryDemo: '/statistico-analytics/dialogs/views/anova/anova-results.html'
    },
    contingency: {
      title: 'Frequency & Contingency Tables',
      question: 'Which cells contribute to the association?',
      inspect: 'Compare observed and expected counts. Large standardized residuals show where the observed pattern departs most from independence.',
      caption: 'Cell residuals',
      schematic: 'contingency',
      fullPage: '/Statistico-Website/analytics/contingency-tables.html',
      tryDemo: '/statistico-analytics/dialogs/views/contingency/contingency-results.html?demo=1'
    },
    metaanalysis: {
      title: 'Meta-Analysis',
      question: 'How sensitive is the pooled estimate to one study?',
      inspect: 'Look for studies whose omission changes the pooled estimate substantially. Check their precision and study design before interpreting the shift.',
      caption: 'Study estimates and pooled effect',
      schematic: 'meta',
      fullPage: '/Statistico-Website/analytics/meta-analysis.html',
      tryDemo: '/statistico-analytics/dialogs/views/meta-analysis/meta-results.html?demo=1'
    },
    regression: {
      title: 'Linear Regression',
      question: 'How much can one observation change the model?',
      inspect: 'Compare a high-leverage observation with a large residual. Inspect how the fitted coefficients and predictions change when you temporarily omit one case.',
      caption: 'Sensitivity of the fitted line',
      schematic: 'regression',
      fullPage: '/Statistico-Website/analytics/linear-regression.html',
      tryDemo: '/statistico-analytics/dialogs/views/regression/regression-coefficients.html',
      videoKey: 'regression'
    },
    logistic: {
      title: 'Logistic Regression',
      question: 'What changes when you move the cutoff?',
      inspect: 'Move the classification cutoff and compare missed positives with false alarms. The cutoff changes the classification while fitted probabilities stay fixed.',
      caption: 'Probability and classification cutoff',
      schematic: 'logistic',
      fullPage: '/Statistico-Website/analytics/logistic-regression.html',
      tryDemo: '/statistico-analytics/dialogs/views/logistic/logistic-results-v3.html'
    },
    mixed: {
      title: 'Mixed Models',
      question: 'How much variation lies between subjects?',
      inspect: 'Compare the overall trend with the subject-level trajectories. Check whether each subject has a different starting level or also a different slope.',
      caption: 'Subject and population trends',
      schematic: 'paired',
      fullPage: '/Statistico-Website/analytics/mixed-models.html',
      tryDemo: '/statistico-analytics/dialogs/views/mixed/mixed-results.html'
    },
    prepare: {
      title: 'Prepare Data',
      question: 'Is the dataset ready for analysis?',
      inspect: 'Check data types and missing values before fitting a model. A numeric identifier can be mistaken for a quantitative predictor.',
      caption: 'Missing values in a data grid',
      schematic: 'prepare',
      fullPage: '/Statistico-Website/analytics/data-manipulation.html',
      tryDemo: '/statistico-analytics/dialogs/views/prepare/prepare-dataset-input.html?demo=1'
    },
    sampling: {
      title: 'Data Sampling',
      question: 'How closely does the sample reflect the population?',
      inspect: 'Compare subgroup shares as well as the overall mean. A sample can match the mean while underrepresenting a small subgroup.',
      caption: 'Population and sample',
      schematic: 'sampling',
      tryDemo: '/statistico-analytics/dialogs/views/sampling/sampling-input.html?demo=1'
    },
    publication: {
      title: 'Publication Tables',
      question: 'How should the results appear in your report?',
      inspect: 'Check that each row identifies its statistic and that group sizes, units and decimal places are clear before sharing the table.',
      caption: 'Report table',
      schematic: 'publication',
      fullPage: '/Statistico-Website/analytics/publication-tables.html',
      tryDemo: '/statistico-analytics/dialogs/views/publication-tables/publication-tables-builder.html?demo=1'
    }
  };

  var KMEANS_POINTS = Array.from({ length: 54 }, function (_, i) {
    var seed = [[32, 48], [78, 111], [161, 42], [217, 97]][i % 4];
    return [seed[0] + 19 * Math.sin(i * 13.2), seed[1] + 16 * Math.cos(i * 7.55)];
  });

  function dist2(a, b) {
    return (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]);
  }

  function clusterKMeans(k) {
    var centers = [KMEANS_POINTS[0], KMEANS_POINTS[3], KMEANS_POINTS[1], KMEANS_POINTS[2]].slice(0, k).map(function (p) {
      return [p[0], p[1]];
    });
    var labels = null;
    var counts = null;
    for (var step = 0; step < 100; step++) {
      var next = KMEANS_POINTS.map(function (p) {
        return centers.reduce(function (best, center, i) {
          return dist2(p, center) < dist2(p, centers[best]) ? i : best;
        }, 0);
      });
      if (labels && labels.every(function (v, i) { return v === next[i]; })) break;
      labels = next;
      counts = centers.map(function (_, i) {
        return labels.filter(function (v) { return v === i; }).length;
      });
      centers = centers.map(function (_, i) {
        if (!counts[i]) return centers[i];
        return [0, 1].map(function (j) {
          return KMEANS_POINTS.reduce(function (sum, p, t) {
            return sum + (labels[t] === i ? p[j] : 0);
          }, 0) / counts[i];
        });
      });
    }
    var ss = KMEANS_POINTS.reduce(function (sum, p, i) {
      return sum + dist2(p, centers[labels[i]]);
    }, 0);
    return { centers: centers, labels: labels, counts: counts, ss: ss, n: KMEANS_POINTS.length };
  }

  function kmeansSelfTest() {
    var two = clusterKMeans(2);
    var three = clusterKMeans(3);
    var four = clusterKMeans(4);
    var again = clusterKMeans(3);
    function ok(result) {
      var sum = result.counts.reduce(function (a, b) { return a + b; }, 0);
      return sum === 54 && result.counts.every(function (n) { return n > 0; });
    }
    return {
      pass: ok(two) && ok(three) && ok(four) && ok(again) &&
        three.counts.join(',') === again.counts.join(',') &&
        Math.round(three.ss) === Math.round(again.ss),
      two: two.counts,
      three: three.counts,
      four: four.counts,
      sse3: Math.round(three.ss)
    };
  }

  function path(d, c, w, extra) {
    return '<path d="' + d + '" stroke="' + (c || BLUE) + '" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round" fill="none" ' + (extra || '') + '/>';
  }
  function dot(x, y, c, r) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 4) + '" fill="' + (c || GOLD) + '"/>';
  }
  function rect(x, y, w, h, c) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="' + (c || BLUE) + '"/>';
  }
  function seq(n, fn) {
    return Array.from({ length: n }, function (_, i) { return fn(i); }).join('');
  }
  function svg(body, box) {
    return '<svg viewBox="' + (box || '0 0 360 150') + '" aria-hidden="true">' + body + '</svg>';
  }

  function schematic(id) {
    var axes = path('M17 10V135H347', MUTED, 1.5);
    var line = path('M20 122L334 28');
    var scatter = seq(26, function (i) { return dot(26 + i * 11, 112 - i * 3 + Math.sin(i * 7) * 17, BLUE, 3.5); });
    switch (id) {
      case 'univariate':
        return axes + [15, 36, 73, 104, 93, 65, 40, 24, 16, 9, 6, 3].map(function (h, i) {
          return rect(25 + i * 26, 134 - h, 22, h, i > 8 ? GOLD : '#3299be');
        }).join('') + path('M20 129C52 121 62 23 110 23S162 117 331 131', GOLD);
      case 'correlation':
        return axes + scatter + line;
      case 'pca':
        return path('M180 6V144M12 75H348', MUTED, 1.5) + seq(24, function (i) {
          return dot(180 + 119 * Math.sin(i * 5), 75 + 45 * Math.cos(i * 4), MUTED, 3);
        }) + path('M180 75L300 18l-12 1m12-1-7 10M180 75L66 22l8 10M66 22l12 1M180 75L240 126l-3-10M240 126l-10-1') + dot(180, 75);
      case 'factor':
        return seq(3, function (i) {
          return seq(5, function (j) {
            return path('M' + (60 + 120 * i) + ' 29L' + (40 + 70 * j) + ' 121', i === j % 3 ? BLUE : MUTED, i === j % 3 ? 3 : 1);
          });
        }) + seq(3, function (i) { return dot(60 + 120 * i, 29, GOLD, 13); }) + seq(5, function (j) { return rect(23 + j * 70, 115, 34, 19); });
      case 'hierarchical':
        return path('M28 132V91H70V132M49 91V48H115V132M82 48V15H259V50M179 132V80H224V132M201 80V50H303V99M280 132V99H326V132') + path('M10 66H350', GOLD, 2, 'stroke-dasharray="5 5"');
      case 'independent':
        return axes + path('M55 98H185M55 88v20M185 88v20M155 44H305M155 34v20M305 34v20') + dot(120, 98, GOLD, 7) + dot(230, 44, GOLD, 7);
      case 'paired':
        return axes + seq(10, function (i) {
          return path('M36 ' + (60 + 6 * i) + 'L176 ' + (75 + 27 * Math.sin(i)) + 'L321 ' + (18 + 7 * i), MUTED, 1.6);
        }) + path('M36 87L176 78L321 50', GOLD);
      case 'anova':
        return axes + seq(3, function (i) {
          var x = 75 + i * 102;
          var y = [85, 36, 60][i];
          return path('M' + x + ' ' + (y - 24) + 'v24m-23 0h46v28h-46zM' + x + ' ' + (y + 28) + 'v17') + path('M' + (x - 23) + ' ' + (y + 13) + 'h46', GOLD);
        });
      case 'contingency':
      case 'prepare':
        return seq(24, function (i) {
          var fill = id === 'prepare'
            ? ([5, 13, 20].indexOf(i) >= 0 ? '#111e2d' : '#3d829f')
            : [BLUE, MUTED, '#225678', GOLD, '#4286ab'][i * 7 % 5];
          return rect(22 + (i % 6) * 53, 10 + 33 * Math.floor(i / 6), 48, 28, fill);
        });
      case 'meta':
        return path('M180 5V145', MUTED, 2) + seq(5, function (i) {
          var x = 135 + 50 * Math.sin(i * 4);
          return path('M' + (x - 78) + ' ' + (16 + i * 22) + 'h156', BLUE, 2) + rect(x - 5, 11 + i * 22, 10, 10, BLUE);
        }) + path('M114 132L146 123L178 132L146 141Z', GOLD);
      case 'regression':
        return axes + scatter + line + path('M20 115L334 63', GOLD, 2, 'stroke-dasharray="6 5"') + dot(327, 120, GOLD, 6);
      case 'logistic':
        return axes + path('M18 129C184 129 131 14 340 14') + path('M17 72H177V135', GOLD, 2, 'stroke-dasharray="5 5"') + dot(177, 72);
      case 'sampling':
        return axes + seq(6, function (i) {
          var a = [80, 116, 45, 73, 99, 56][i];
          var b = [74, 109, 56, 80, 97, 53][i];
          return rect(30 + i * 53, 134 - a, 19, a) + rect(50 + i * 53, 134 - b, 17, b, GOLD);
        });
      default:
        return rect(15, 9, 330, 22, '#347faa') + seq(5, function (i) {
          return rect(20, 43 + i * 20, 65 + (i % 3) * 22, 6, MUTED) + rect(171, 43 + i * 20, 51, 6, BLUE) + rect(269, 43 + i * 20, 51, 6, i === 4 ? GOLD : BLUE);
        });
    }
  }

  function kmeansSvg(result) {
    var colors = [BLUE, GOLD, '#80e3ad', '#cfadff'];
    var pad = 18;
    var minX = 14, maxX = 236, minY = 26, maxY = 128;
    var span = Math.max(maxX - minX, maxY - minY);
    var plot = 214;
    var scale = plot / span;
    function sx(x) { return pad + (x - minX) * scale; }
    function sy(y) { return pad + (maxY - y) * scale; }
    var axes = path('M' + pad + ' ' + pad + 'V' + (pad + plot) + 'H' + (pad + plot), MUTED, 1.4);
    var points = KMEANS_POINTS.map(function (p, i) {
      return dot(sx(p[0]), sy(p[1]), colors[result.labels[i]], 3.2);
    }).join('');
    var mark = document.documentElement.getAttribute('data-theme') === 'light' ? '#0D2137' : 'white';
    var marks = result.centers.map(function (c) {
      var x = sx(c[0]);
      var y = sy(c[1]);
      return path('M' + (x - 5) + ' ' + y + 'h10M' + x + ' ' + (y - 5) + 'v10', mark, 2.2);
    }).join('');
    return svg(axes + points + marks, '0 0 250 250');
  }

  var state = {
    key: '',
    k: 3,
    playing: false,
    returnFocus: null,
    scrollY: 0,
    pushed: false
  };

  function $(id) { return document.getElementById(id); }

  function walkthrough(key) {
    var catalog = root.StatisticoWalkthroughs || {};
    var entry = MODULES[key];
    if (!entry || !entry.videoKey) return null;
    return catalog[entry.videoKey] || null;
  }

  function stopPlayback() {
    var video = $('ovClip');
    if (!video) return;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.hidden = true;
    state.playing = false;
    var body = $('ovBody');
    if (body) body.hidden = false;
    var watch = $('ovWatch');
    if (watch) watch.textContent = 'Watch demo';
    var fullScreen = $('ovFullScreen');
    if (fullScreen) fullScreen.hidden = true;
  }

  function renderKMeans(k) {
    state.k = k;
    var result = clusterKMeans(k);
    $('ovPic').innerHTML = kmeansSvg(result);
    $('ovSizes').hidden = false;
    $('ovSizes').innerHTML = result.counts.map(function (n, i) {
      var colors = [BLUE, GOLD, '#80e3ad', '#cfadff'];
      return '<span style="color:' + colors[i] + '">● ' + n + '</span>';
    }).join('　') + '　Within-cluster SS ' + Math.round(result.ss).toLocaleString('en-US');
    Array.prototype.forEach.call($('ovChoices').children, function (btn, i) {
      btn.setAttribute('aria-pressed', k === i + 2 ? 'true' : 'false');
    });
  }

  function renderExample(entry) {
    $('ovControls').hidden = entry.interactive !== 'kmeans';
    $('ovSizes').hidden = entry.interactive !== 'kmeans';
    if (entry.interactive === 'kmeans') {
      renderKMeans(3);
      $('ovCaption').textContent = entry.caption;
      return;
    }
    if (entry.poster) {
      $('ovPic').innerHTML = '<img class="ov-poster" src="' + entry.poster + '" alt="' + (entry.posterAlt || entry.title) + '">';
      $('ovCaption').textContent = 'Module screen · ' + entry.caption;
      var poster = $('ovPic').querySelector('img');
      if (poster) {
        poster.addEventListener('error', function () {
          if (!state.key) return;
          $('ovPic').innerHTML = svg(schematic(entry.schematic));
          $('ovCaption').textContent = 'Illustration · ' + entry.caption;
        });
      }
      return;
    }
    $('ovPic').innerHTML = svg(schematic(entry.schematic));
    $('ovCaption').textContent = 'Illustration · ' + entry.caption;
  }

  function fillDialog(key) {
    var entry = MODULES[key];
    if (!entry) return false;
    state.key = key;
    stopPlayback();
    $('ovTitle').textContent = entry.title;
    $('ovQuestion').textContent = entry.question;
    $('ovInspect').textContent = entry.inspect;
    $('ovNotice').textContent = '';
    renderExample(entry);

    var full = $('ovFull');
    if (entry.fullPage) {
      full.hidden = false;
      full.href = entry.fullPage;
      full.textContent = 'Full page';
    } else {
      full.hidden = true;
      full.removeAttribute('href');
    }

    var demo = $('ovDemo');
    if (entry.tryDemo) {
      demo.hidden = false;
      demo.dataset.url = entry.tryDemo;
      demo.dataset.title = entry.title;
      demo.dataset.module = key;
    } else {
      demo.hidden = true;
    }

    var clip = walkthrough(key);
    var watch = $('ovWatch');
    watch.hidden = !clip;
    watch.disabled = !clip;
    return true;
  }

  function overviewUrl(key, open) {
    var url = new URL(root.location.href);
    url.searchParams.set('module', key);
    if (open) url.searchParams.set('overview', '1');
    else url.searchParams.delete('overview');
    return url.pathname + url.search + url.hash;
  }

  function open(key, options) {
    options = options || {};
    var dialog = $('moduleOverview');
    if (!dialog || !fillDialog(key)) return false;
    state.returnFocus = options.returnFocus || document.activeElement;
    state.scrollY = root.scrollY;
    if (!dialog.open) {
      dialog.showModal();
      document.body.style.overflow = 'hidden';
    }
    dialog.scrollTop = 0;
    if (options.history !== false) {
      var next = overviewUrl(key, true);
      if (root.location.pathname + root.location.search + root.location.hash !== next) {
        history.pushState({ overview: key }, '', next);
        state.pushed = true;
      }
    }
    var closeBtn = $('ovClose');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
    return true;
  }

  function restoreAfterClose() {
    document.body.style.overflow = '';
    var focusEl = state.returnFocus;
    if (focusEl && typeof focusEl.focus === 'function') {
      focusEl.focus({ preventScroll: true });
    }
    if (typeof state.scrollY === 'number') root.scrollTo(0, state.scrollY);
  }

  function close(options) {
    options = options || {};
    var dialog = $('moduleOverview');
    if (!dialog || (!dialog.open && !state.playing)) return;
    stopPlayback();
    if (options.history !== false) {
      var next = overviewUrl(state.key || 'univariate', false);
      state.pushed = false;
      if (root.location.search.indexOf('overview=1') >= 0) {
        history.replaceState({ overview: null }, '', next);
      }
    }
    if (dialog.open) dialog.close();
    else restoreAfterClose();
  }

  function playClip() {
    var clip = walkthrough(state.key);
    var video = $('ovClip');
    if (!clip || !video) return;
    if (state.playing) {
      stopPlayback();
      renderExample(MODULES[state.key]);
      return;
    }
    $('ovBody').hidden = true;
    video.hidden = false;
    video.src = clip.src;
    state.playing = true;
    $('ovWatch').textContent = 'Back to overview';
    var fullScreen = $('ovFullScreen');
    if (fullScreen) fullScreen.hidden = false;
    video.play().catch(function () {
      if (state.playing && $('moduleOverview').open) {
        stopPlayback();
        renderExample(MODULES[state.key]);
        $('ovNotice').textContent = 'Video unavailable';
      }
    });
  }

  function bind() {
    var dialog = $('moduleOverview');
    if (!dialog || dialog.dataset.bound === '1') return;
    dialog.dataset.bound = '1';

    dialog.addEventListener('close', restoreAfterClose);
    $('ovClose').addEventListener('click', function () { close(); });
    dialog.addEventListener('cancel', function (event) {
      event.preventDefault();
      close();
    });
    dialog.addEventListener('click', function (event) {
      if (event.target !== dialog) return;
      var box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
        close();
      }
    });
    $('ovWatch').addEventListener('click', playClip);
    $('ovClip').addEventListener('error', function () {
      if (!state.playing) return;
      stopPlayback();
      renderExample(MODULES[state.key]);
      $('ovNotice').textContent = 'Video unavailable';
    });
    $('ovFullScreen').addEventListener('click', function () {
      var video = $('ovClip');
      if (!video || video.hidden) return;
      if (video.requestFullscreen) video.requestFullscreen();
      else if (video.webkitRequestFullscreen) video.webkitRequestFullscreen();
    });
    $('ovChoices').addEventListener('click', function (event) {
      var btn = event.target.closest('button[data-k]');
      if (!btn) return;
      renderKMeans(Number(btn.dataset.k));
    });
    $('ovDemo').addEventListener('click', function () {
      var btn = $('ovDemo');
      close({ history: true });
      if (typeof root._wsOpen === 'function') {
        root._wsOpen({ dataset: { wsUrl: btn.dataset.url, wsTitle: btn.dataset.title, wsModule: btn.dataset.module } });
      }
    });
    root.addEventListener('popstate', function () {
      var params = new URLSearchParams(root.location.search);
      var key = params.get('module');
      if (params.get('overview') === '1' && MODULES[key]) {
        if (typeof root.showCapModule === 'function') root.showCapModule(key, { skipScroll: true, skipRedraw: true });
        open(key, { history: false, returnFocus: document.getElementById('capViewOverview') });
        state.pushed = true;
      } else if ($('moduleOverview') && $('moduleOverview').open) {
        state.pushed = false;
        close({ history: false });
      }
    });
  }

  root.StatisticoModuleOverviews = {
    modules: MODULES,
    get: function (key) { return MODULES[key] || null; },
    open: open,
    close: close,
    bind: bind,
    clusterKMeans: clusterKMeans,
    kmeansSelfTest: kmeansSelfTest
  };
})(window);
