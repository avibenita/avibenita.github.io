(function(){
  function esc(v){ return String(v == null ? "" : v); }
  function id(map, key, fallback){ return esc((map && map[key]) || fallback || ""); }

  function termTip(tip) {
    return '<span class="pwstd-term-help" role="note" aria-label="' + esc(tip) + '">'
      + '<i class="fa-regular fa-circle-question" aria-hidden="true"></i>'
      + '<span class="pwstd-term-tip">' + esc(tip) + '</span></span>';
  }

  function labelWithTip(label, tip) {
    return esc(label) + termTip(tip);
  }

  var _floatTipEl = null;
  var _floatTipAnchor = null;
  var _floatTipScrollBound = false;

  function _ensureFloatingTip() {
    if (_floatTipEl) return _floatTipEl;
    _floatTipEl = document.createElement('div');
    _floatTipEl.id = 'pwstd-floating-term-tip';
    _floatTipEl.className = 'pwstd-floating-term-tip';
    _floatTipEl.hidden = true;
    _floatTipEl.setAttribute('role', 'tooltip');
    document.body.appendChild(_floatTipEl);
    return _floatTipEl;
  }

  function _positionFloatingTip(anchor, tipEl) {
    if (!anchor || !tipEl) return;
    tipEl.hidden = false;
    tipEl.style.visibility = 'hidden';
    tipEl.style.display = 'block';
    var rect = anchor.getBoundingClientRect();
    var tipRect = tipEl.getBoundingClientRect();
    var pad = 10;
    var gap = 8;
    var top = rect.bottom + gap;
    if (top + tipRect.height > window.innerHeight - pad) {
      top = rect.top - tipRect.height - gap;
    }
    top = Math.max(pad, Math.min(top, window.innerHeight - tipRect.height - pad));
    var left = rect.left + (rect.width / 2) - (tipRect.width / 2);
    left = Math.max(pad, Math.min(left, window.innerWidth - tipRect.width - pad));
    tipEl.style.top = top + 'px';
    tipEl.style.left = left + 'px';
    tipEl.style.visibility = 'visible';
  }

  function _hideFloatingTip() {
    if (_floatTipEl) {
      _floatTipEl.hidden = true;
      _floatTipEl.style.visibility = 'hidden';
    }
    _floatTipAnchor = null;
    if (_floatTipScrollBound) {
      window.removeEventListener('scroll', _onFloatTipScroll, true);
      window.removeEventListener('resize', _onFloatTipScroll, true);
      _floatTipScrollBound = false;
    }
  }

  function _onFloatTipScroll() {
    if (_floatTipAnchor && _floatTipEl && !_floatTipEl.hidden) {
      _positionFloatingTip(_floatTipAnchor, _floatTipEl);
    }
  }

  function _showFloatingTip(anchor) {
    var tipSource = anchor.querySelector('.pwstd-term-tip');
    var text = tipSource ? tipSource.textContent : (anchor.getAttribute('aria-label') || '');
    if (!text) return;
    var tipEl = _ensureFloatingTip();
    tipEl.textContent = text;
    _floatTipAnchor = anchor;
    _positionFloatingTip(anchor, tipEl);
    if (!_floatTipScrollBound) {
      window.addEventListener('scroll', _onFloatTipScroll, true);
      window.addEventListener('resize', _onFloatTipScroll, true);
      _floatTipScrollBound = true;
    }
  }

  function _initTermTips(root) {
    var scope = root || document;
    scope.querySelectorAll('.pwstd-term-help').forEach(function (help) {
      if (help._pwTipBound) return;
      help._pwTipBound = true;
      help.addEventListener('mouseenter', function () { _showFloatingTip(help); });
      help.addEventListener('mouseleave', _hideFloatingTip);
      help.addEventListener('focusin', function () { _showFloatingTip(help); });
      help.addEventListener('focusout', function (e) {
        if (!help.contains(e.relatedTarget)) _hideFloatingTip();
      });
    });
  }

  var _customTimer = null;
  var _assumeTimer = null;
  var _sliderFrame = 0;

  var CHIPS = [
    { pct: '80',     key: 'req80',     fallback: 'powReq80'      },
    { pct: '85',     key: 'req85',     fallback: 'powReq85'      },
    { pct: '90',     key: 'req90',     fallback: 'powReq90'      },
    { pct: '95',     key: 'req95',     fallback: 'powReq95'      },
    { pct: 'Custom', key: 'reqCustom', fallback: 'customRequiredN' }
  ];

  function _parseTargetPower(raw) {
    var v = parseFloat(raw);
    if (!isFinite(v)) return NaN;
    if (v > 1) v = v / 100;
    return v;
  }

  function _formatTargetLabel(pct) {
    if (pct === 'Custom') {
      var inp = document.getElementById('customPowerInput');
      var v = _parseTargetPower(inp && inp.value);
      if (isFinite(v)) return Math.round(v * 100) + '%';
      return 'Custom';
    }
    return pct + '%';
  }

  function _effectWordFromShell() {
    var shell = document.getElementById('pwstd-shell');
    var variant = shell && shell.getAttribute('data-variant');
    if (variant === 'mixed') return 'partial η²';
    if (variant === 'anova') return 'η²';
    return 'R²';
  }

  function _updateHeroTargetLabels() {
    var t = window.StatisticoPowerTemplate && typeof window.StatisticoPowerTemplate.getSelectedTargetPower === 'function'
      ? window.StatisticoPowerTemplate.getSelectedTargetPower()
      : { pct: '85%' };
    var pct = t.pct || '85%';
    var shell = document.getElementById('pwstd-shell');
    var variant = shell && shell.getAttribute('data-variant');
    var nWord = variant === 'mixed' ? 'subjects' : 'N';
    var effectWord = _effectWordFromShell();
    var req = document.getElementById('pwstd-hero-req-label');
    var det = document.getElementById('pwstd-hero-det-label');
    if (req) req.textContent = 'Required ' + nWord + ' at ' + pct + ' power';
    if (det) det.textContent = 'Detectable ' + effectWord + ' at ' + pct + ' power';
  }

  function _updatePlanningCard(pct, n) {
    var label  = document.getElementById('pwstd-reqN-label');
    var reqEl  = document.getElementById('powRequired');
    var target = _formatTargetLabel(pct);
    if (label) label.textContent = 'Required N (' + target + ' target)';
    if (reqEl && n != null) reqEl.textContent = n;
    var selEl = document.getElementById('pwstd-selected-target');
    if (selEl) selEl.textContent = target;
  }

  function _scheduleCustomCompute() {
    var chip = document.querySelector('.pwstd-chip--selected[data-pct="Custom"]');
    if (!chip) return;
    clearTimeout(_customTimer);
    _customTimer = setTimeout(function(){
      if (window.StatisticoPowerTemplate && typeof window.StatisticoPowerTemplate.runCustomCompute === 'function') {
        window.StatisticoPowerTemplate.runCustomCompute();
      }
    }, 350);
  }

  function runCustomCompute() {
    var tpl = window.StatisticoPowerTemplate;
    if (!tpl || tpl._customBusy) return;
    tpl._customBusy = true;
    var icon = document.getElementById('customPowerIcon');
    var status = document.getElementById('customPowerStatus');
    var valEl = document.getElementById('customRequiredN');
    if (icon) icon.classList.add('fa-spin');
    if (status) status.style.display = 'block';
    if (valEl && (valEl.textContent === '--' || valEl.textContent === '…')) valEl.textContent = '…';
    var finish = function () {
      tpl._customBusy = false;
      if (icon) icon.classList.remove('fa-spin');
      if (status) status.style.display = 'none';
    };
    var safety = setTimeout(finish, 8000);
    try {
      if (typeof tpl._customComputeFn === 'function') tpl._customComputeFn();
    } catch (err) {
      console.error('[StatisticoPowerTemplate] custom compute failed:', err);
      if (valEl) { valEl.textContent = 'Error'; valEl.style.color = '#ff6b6b'; }
    } finally {
      clearTimeout(safety);
      finish();
    }
  }

  function buildDefaultMetricsHtml(ids, effectMetricLabel, effectSizeMetricLabel, sampleSizeLabel, sampleSizeTip) {
    var nLabel = sampleSizeTip ? labelWithTip(sampleSizeLabel, sampleSizeTip) : esc(sampleSizeLabel);
    return ''
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label">Achieved Power</div><div class="pwstd-metric-value" id="' + id(ids,'observed','powObserved') + '">—</div></div>'
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label" id="pwstd-metric-n-label">' + nLabel + '</div><div class="pwstd-metric-value" id="' + id(ids,'sampleSize','powSampleSize') + '">—</div></div>'
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label" id="pwstd-metric-effect-label">' + esc(effectMetricLabel) + '</div><div class="pwstd-metric-value" id="pwstd-metric-r2">—</div></div>'
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label" id="pwstd-metric-f-label">' + esc(effectSizeMetricLabel) + '</div><div class="pwstd-metric-value" id="' + id(ids,'effectSize','powEffectSize') + '">—</div></div>';
  }

  function buildMixedMetricsHtml(ids) {
    return ''
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label">' + labelWithTip('Achieved Power', 'Estimated probability of detecting the observed effect at the chosen α, given the current number of subjects and design.') + '</div><div class="pwstd-metric-value" id="' + id(ids,'observed','powObserved') + '">—</div></div>'
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label">' + labelWithTip('Subjects', 'Independent clustering units (e.g., people). Mixed-model power is planned primarily in subjects, not total observations.') + '</div><div class="pwstd-metric-value" id="powMetricSubjects">—</div></div>'
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label">' + labelWithTip('Observations', 'Total analyzed rows, including all repeated measurements across subjects.') + '</div><div class="pwstd-metric-value" id="powMetricObservations">—</div></div>'
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label" id="pwstd-metric-effect-label">' + labelWithTip('Partial η²', 'Proportion of outcome variance explained by the selected fixed effect, adjusting for other predictors. Derived from the Type III F test.') + '</div><div class="pwstd-metric-value" id="pwstd-metric-r2">—</div></div>'
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label" id="pwstd-metric-f-label">' + labelWithTip("Cohen's f²", "Standardized effect size used in power calculations: f² = partial η² / (1 − partial η²). Cohen benchmarks: small ≈ 0.02, medium ≈ 0.15, large ≈ 0.35.") + '</div><div class="pwstd-metric-value" id="' + id(ids,'effectSize','powEffectSize') + '">—</div></div>'
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label">' + labelWithTip('ICC', 'Intraclass correlation — the share of variance between clusters (e.g., subjects). High ICC means within-subject observations are similar; adding subjects usually helps more than adding repeats.') + '</div><div class="pwstd-metric-value" id="powMetricICC">—</div></div>'
      + '    <div class="pwstd-metric-card"><div class="pwstd-metric-label">' + labelWithTip('Meas. / Subject', 'Average repeated observations per subject in the current data (total observations ÷ subjects).') + '</div><div class="pwstd-metric-value" id="powMetricMeasPerSub">—</div></div>';
  }

  function buildMixedDesignAssumptionsHtml() {
    return ''
      + '  <div class="pwstd-card pwstd-card--design-assumptions" id="pwstd-design-assumptions">'
      + '    <div class="pwstd-card-h">' + labelWithTip('Design Assumptions', 'Study-design inputs that drive required sample size in mixed models. Values come from the fitted model unless noted.') + '</div>'
      + '    <div class="pwstd-card-b">'
      + '      <div class="pwstd-design-assumptions-grid">'
      + '        <div class="pwstd-design-assumption"><span>Repeated measurements' + termTip('Average number of within-subject measurements used when converting required subjects to total observations.') + '</span><strong id="powDesignMeas">—</strong></div>'
      + '        <div class="pwstd-design-assumption"><span>ICC' + termTip('Intraclass correlation from the fitted model. Higher ICC increases the value of additional subjects relative to additional repeated measures.') + '</span><strong id="powDesignICC">—</strong></div>'
      + '        <div class="pwstd-design-assumption"><span>Dropout' + termTip('Assumed proportion of subjects lost before completing all measurements. Currently fixed at 0%; interactive adjustment is planned.') + '</span><strong id="powDesignDropout">0%</strong></div>'
      + '        <div class="pwstd-design-assumption"><span>Random structure' + termTip('Random effects in the fitted model. Random intercept = unique baseline per subject; adding slopes requires more subjects for stable estimation.') + '</span><strong id="powDesignRandom">—</strong></div>'
      + '      </div>'
      + '    </div>'
      + '  </div>';
  }

  function buildMixedDetectableHtml() {
    return ''
      + '    <div class="pwstd-card pwstd-card--detectable" id="pwstd-card-detectable">'
      + '      <div class="pwstd-card-h">' + labelWithTip('Minimum Detectable Effect', 'The smallest effect your current design could reliably detect at the selected target power — compare with the observed effect to judge adequacy.') + '</div>'
      + '      <div class="pwstd-card-b">'
      + '        <div class="pwstd-detectable-grid">'
      + '          <div class="pwstd-detectable-item"><span>Observed partial η²' + termTip('Partial η² from the Type III test for the selected fixed effect in the fitted model.') + '</span><strong id="pwstd-r2-observed">—</strong></div>'
      + '          <div class="pwstd-detectable-item"><span>Minimum detectable partial η²' + termTip('Smallest partial η² detectable with adequate power at the current subject count and design assumptions.') + '</span><strong id="pwstd-r2-detectable">—</strong></div>'
      + '        </div>'
      + '        <p class="pwstd-r2-insight" id="pwstd-r2-insight">Detectable threshold appears after analysis runs.</p>'
      + '      </div>'
      + '    </div>';
  }

  function buildDefaultDetectableHtml() {
    return ''
      + '    <div class="pwstd-card pwstd-card--detectable" id="pwstd-card-detectable">'
      + '      <div class="pwstd-card-h">Detectable Effect</div>'
      + '      <div class="pwstd-card-b">'
      + '        <div class="pwstd-detectable-grid">'
      + '          <div class="pwstd-detectable-item"><span>Observed R²</span><strong id="pwstd-r2-observed">—</strong></div>'
      + '          <div class="pwstd-detectable-item"><span>Detectable R²</span><strong id="pwstd-r2-detectable">—</strong></div>'
      + '        </div>'
      + '        <p class="pwstd-r2-insight" id="pwstd-r2-insight">Detectable threshold appears after analysis runs.</p>'
      + '      </div>'
      + '    </div>';
  }

  function renderAnalysisLayout(container, opts) {
    if (!container) return;
    var o = opts || {};
    var ids = o.ids || {};
    var title = o.title || 'Power & Sample Size';
    var variant = o.variant || 'regression';
    var subtitle = o.subtitle || (variant === 'mixed'
      ? 'Required subjects, achieved power, and detectable effect'
      : 'Required N, achieved power, and detectable effect');
    var assumeEffectName = variant === 'mixed' ? 'partial η²' : (variant === 'anova' ? 'η²' : 'R²');
    var assumePLabel = variant === 'mixed' ? 'df₁' : (variant === 'anova' ? 'Groups' : 'Predictors');
    var assumeNLabel = variant === 'mixed' ? 'Subjects' : 'N';
    var designChip = variant === 'mixed'
      ? '        <span class="pwstd-meta-chip"><span class="pwstd-meta-k">Design</span><span class="pwstd-meta-v" id="powDesignPattern">—</span></span>\n'
      : '';

    var chipSubHtml = variant === 'mixed'
      ? function (valueId) { return '  <div class="pwstd-chip-sub" id="' + valueId + 'Sub"></div>'; }
      : function () { return ''; };

    var reqMetricLabel = variant === 'mixed' ? 'Required subjects' : 'Required N';
    var presetChipHtml = CHIPS.filter(function (c) { return c.pct !== 'Custom'; }).map(function(c){
      var valueId = id(ids, c.key, c.fallback);
      var isDefault = c.pct === '85';
      return ''
        + '<div class="pwstd-chip pwstd-chip--selectable' + (isDefault ? ' pwstd-chip--selected' : '') + '"'
        + ' data-pct="' + c.pct + '" data-value-id="' + valueId + '"'
        + ' onclick="window.StatisticoPowerTemplate._onChipClick(this)">'
        + '  <div class="pwstd-chip-check"><i class="fa-solid fa-check"></i></div>'
        + '  <div class="pwstd-chip-label">' + c.pct + '% power</div>'
        + '  <div class="pwstd-chip-metric">' + reqMetricLabel + '</div>'
        + '  <div class="pwstd-chip-value" id="' + valueId + '">...</div>'
        + chipSubHtml(valueId)
        + '</div>';
    }).join('\n');
    var customChip = CHIPS.filter(function (c) { return c.pct === 'Custom'; })[0];
    var customValueId = id(ids, customChip.key, customChip.fallback);
    var customChipHtml = ''
      + '<div class="pwstd-chip pwstd-chip--selectable pwstd-chip--custom" data-pct="Custom" data-value-id="' + customValueId + '"'
      + ' onclick="window.StatisticoPowerTemplate._onChipClick(this)">'
      + '  <div class="pwstd-chip-check"><i class="fa-solid fa-check"></i></div>'
      + '  <div class="pwstd-chip-label">Custom power</div>'
      + '  <div class="pwstd-chip-custom-ctrl" onclick="event.stopPropagation()">'
      + '    <input class="pwstd-power-slider" type="range" id="customPowerSlider"'
      + ' min="50" max="99" step="1" value="85" style="--pw:71.4%"'
      + ' aria-label="Custom power" aria-valuemin="50" aria-valuemax="99" aria-valuenow="85"'
      + ' oninput="window.StatisticoPowerTemplate._onCustomSlider(this.value)">'
      + '    <span class="pwstd-chip-pct pwstd-chip-pct--live" id="customPowerReadout">85%</span>'
      + '    <input type="hidden" id="' + id(ids,'customInput','customPowerInput') + '" value="85">'
      + '  </div>'
      + '  <div class="pwstd-chip-metric">' + reqMetricLabel + '</div>'
      + '  <div class="pwstd-chip-value" id="' + customValueId + '">--</div>'
      + chipSubHtml(customValueId)
      + '</div>';

    var planningHeadHtml = variant === 'mixed'
      ? labelWithTip('Sample Size Planning', 'Required subjects for each power target. Sub-counts show approximate total observations (subjects × measurements per subject).')
      : 'Sample Size Planning';

    container.innerHTML = [
      '<div class="pwstd-shell pwstd-shell--analysis pwstd-mode-fromN" id="pwstd-shell" data-pwstd-version="20260913e">',
      '  <header class="pwstd-page-header">',
      '    <h2 class="pwstd-title"><i class="fa-solid fa-bolt"></i> ' + esc(title) + '</h2>',
      '    <p class="pwstd-subtitle">' + esc(subtitle) + '</p>',
      '    <div class="pwstd-assume-row" id="pwstd-assume-row">',
      '      <span class="pwstd-assume-item"><span class="pwstd-assume-k">Analysis</span><span class="pwstd-assume-v" id="' + id(ids,'design','powDesignType') + '">Linear regression</span></span>',
      designChip ? designChip.replace('pwstd-meta-chip', 'pwstd-assume-item').replace('pwstd-meta-k', 'pwstd-assume-k').replace('pwstd-meta-v', 'pwstd-assume-v') : '',
      '      <span class="pwstd-assume-item"><span class="pwstd-assume-k">' + assumeNLabel + '</span><span class="pwstd-assume-v" id="' + id(ids,'sampleSize','powSampleSize') + '">—</span></span>',
      '      <label class="pwstd-assume-item pwstd-assume-item--edit">',
      '        <span class="pwstd-assume-k" id="pwstd-assume-effect-label">Assumed ' + assumeEffectName + '</span>',
      '        <input class="pwstd-assume-input" type="number" id="pwstd-assume-effect" min="0.001" max="0.999" step="0.001" value="" title="Effect used for planning. The observed value is shown as a reference.">',
      '      </label>',
      '      <span class="pwstd-assume-item"><span class="pwstd-assume-k" id="pwstd-assume-obs-label">Observed ' + assumeEffectName + '</span><span class="pwstd-assume-v" id="pwstd-assume-obs">—</span></span>',
      '      <span class="pwstd-assume-item"><span class="pwstd-assume-k" id="pwstd-assume-p-label">' + assumePLabel + '</span><span class="pwstd-assume-v" id="pwstd-assume-p">—</span></span>',
      '      <span class="pwstd-assume-item"><span class="pwstd-assume-k">α</span><span class="pwstd-assume-v" id="' + id(ids,'alpha','powAlpha') + '">0.050</span></span>',
      '    </div>',
      '  </header>',
      '  <div class="pwstd-hero" id="pwstd-hero">',
      '    <div class="pwstd-hero-card">',
      '      <div class="pwstd-hero-label" id="pwstd-hero-power-label">Power assuming ' + assumeEffectName + '</div>',
      '      <div class="pwstd-hero-value" id="' + id(ids,'observed','powObserved') + '">—</div>',
      '    </div>',
      '    <div class="pwstd-hero-card">',
      '      <div class="pwstd-hero-label" id="pwstd-hero-req-label">Required ' + (variant === 'mixed' ? 'subjects' : 'N') + ' at 85% power</div>',
      '      <div class="pwstd-hero-value" id="' + id(ids,'requiredN','powRequired') + '">—</div>',
      '    </div>',
      '    <div class="pwstd-hero-card">',
      '      <div class="pwstd-hero-label" id="pwstd-hero-det-label">Detectable ' + assumeEffectName + ' at 85% power</div>',
      '      <div class="pwstd-hero-value" id="pwstd-r2-detectable">—</div>',
      '    </div>',
      '  </div>',
      '  <div class="pwstd-exec pwstd-exec--neutral" id="pwstd-exec-summary">' + esc(o.emptySummary || 'Run analysis to populate power results.') + '</div>',
      variant === 'mixed' ? buildMixedDesignAssumptionsHtml() : '',
      '  <div class="pwstd-grid pwstd-grid--workspace">',
      '    <div class="pwstd-card pwstd-card--planning pwstd-card--primary" id="pwstd-card-planning">',
      '      <div class="pwstd-card-h" id="pwstd-head-planning">' + planningHeadHtml + '</div>',
      '      <div class="pwstd-card-b">',
      '        <div class="pwstd-targets">' + presetChipHtml + '</div>',
      '        <div class="pwstd-targets-custom">' + customChipHtml + '</div>',
      '        <span id="' + id(ids,'customStatus','customPowerStatus') + '" class="pwstd-custom-status"><i class="fa-solid fa-spinner fa-spin"></i> Calculating...</span>',
      '        <span id="pwstd-selected-target" hidden aria-hidden="true"></span>',
      '        <span id="pwstd-reqN-label" hidden aria-hidden="true"></span>',
      '        <span id="' + id(ids,'partialEta','powPartialEta') + '" hidden aria-hidden="true"></span>',
      '        <p class="pwstd-planning-summary" id="pwstd-planning-summary">Select a target power to see required sample size.</p>',
      '        <div class="pwstd-for-detectable">',
      '          <div class="pwstd-row"><span class="pwstd-label">Target power</span><input class="pwstd-select" type="number" id="' + id(ids,'detectableTarget','powDetectableTarget') + '" min="0.5" max="0.99" step="0.05" value="0.80"></div>',
      '          <div class="pwstd-row"><span class="pwstd-label">Current total N</span><span class="pwstd-value" id="pwstd-det-n">—</span></div>',
      '          <div class="pwstd-row"><span class="pwstd-label">Min detectable f²</span><span class="pwstd-value" id="' + id(ids,'minF','powMinDetectableF') + '">—</span></div>',
      '          <div class="pwstd-row"><span class="pwstd-label">Min detectable R²</span><span class="pwstd-value" id="' + id(ids,'minEta','powMinDetectableEta') + '">—</span></div>',
      '          <p class="pwstd-det-interpret pwstd-for-detectable" id="pwstd-det-interpret"></p>',
      '          <button type="button" class="hero-action-btn pwstd-det-btn" onclick="' + esc(o.detectableHandler || "window.StatisticoPowerTemplate._computeDetectable && window.StatisticoPowerTemplate._computeDetectable()") + '"><i class="fa-solid fa-calculator"></i> Compute</button>',
      '        </div>',
      '      </div>',
      '    </div>',
      '    <div class="pwstd-card pwstd-card--curve">',
      '      <div class="pwstd-card-h pwstd-card-h--curve">',
      '        <span>Power Curve</span>',
      '        <button type="button" class="pwstd-curve-zoom" id="pwstd-curve-zoom">Zoom near current N</button>',
      '      </div>',
      '      <div class="pwstd-card-b pwstd-curve-wrap">',
      '        <div class="pwstd-curve-interactive">',
      '          <svg id="pwstd-power-curve-svg" class="pwstd-power-curve" viewBox="0 0 640 300" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Power versus sample size curve"></svg>',
      '          <div id="pwstd-curve-tooltip" class="pwstd-curve-tooltip" hidden></div>',
      '        </div>',
      '        <p class="pwstd-curve-note" id="pwstd-curve-note">Exact noncentral F curve at fixed f² and α — hover to read power at any N.</p>',
      '        <div class="pwstd-curve-legend">',
      '          <span><i class="pwstd-legend-line pwstd-legend-line--curve"></i> Power vs N</span>',
      '          <span><i class="pwstd-legend-line pwstd-legend-line--current"></i> Current N</span>',
      '          <span><i class="pwstd-legend-line pwstd-legend-line--target"></i> Target power</span>',
      '        </div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="pwstd-r2-compare pwstd-for-r2compare" id="pwstd-r2-compare" hidden></div>',
      '  <div class="pwstd-card pwstd-card--technicals pwstd-tech-panel" id="pwstd-tech-panel">',
      '    <button type="button" class="pwstd-card-h pwstd-card-h--toggle" id="pwstd-tech-panel-toggle" aria-expanded="false" onclick="window.StatisticoPowerTemplate._toggleTechPanel()">',
      '      <i class="fa-solid fa-chevron-right pwstd-tech-chevron"></i><span>Technical Details</span><span class="pwstd-tech-panel-hint">click to expand</span>',
      '    </button>',
      '    <div class="pwstd-card-b pwstd-card-b--technicals" id="pwstd-tech-panel-body" hidden>',
      '      <p class="pwstd-tech-note" id="pwstd-tech-note">Power is calculated using the exact noncentral F distribution for the fixed-model regression test.</p>',
      '      <p class="pwstd-tech-engine" id="' + id(ids,'engineNote','powEngineNote') + '">Exact noncentral F — λ = N·f², f² = R²/(1−R²). Post-hoc power is descriptive; use Required N or Detectable R² for planning.</p>',
      '      <div class="pwstd-row pwstd-row--formula"><span class="pwstd-label">df formulas</span><span class="pwstd-value pwstd-value--formula" id="' + id(ids,'dfFormula','powDfFormula') + '">df1=p · df2=N−p−1</span></div>',
      '      <div class="pwstd-row"><span class="pwstd-label">Noncentrality λ</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outLambda','powOutLambda') + '">—</span></div>',
      '      <div class="pwstd-row"><span class="pwstd-label">df1</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outDf1','powOutDf1') + '">—</span></div>',
      '      <div class="pwstd-row"><span class="pwstd-label">df2</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outDf2','powOutDf2') + '">—</span></div>',
      '      <div class="pwstd-row"><span class="pwstd-label">Critical F</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outCritF','powOutCritF') + '">—</span></div>',
      '      <div class="pwstd-row"><span class="pwstd-label">Sample size</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outN','powOutN') + '">—</span></div>',
      '      <div class="pwstd-row"><span class="pwstd-label">Actual power</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outPower','powOutPower') + '">—</span></div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');

    _updateDfFormulaLabel(o);
    _applyVariant(o);
    _syncDefaultChip();
    _updateHeroTargetLabels();
    _bindAssumeEffect();
    _initTermTips(container);
  }

  function render(container, opts){
    if (!container) return;
    var o   = opts || {};
    if (o.layout === 'analysis' || o.variant === 'regression' || o.variant === 'logistic' || o.variant === 'anova' || o.variant === 'mixed') {
      renderAnalysisLayout(container, o);
      return;
    }
    var ids = o.ids || {};
    var title = o.title || "Power & Sample Size";
    var customHandler = esc(o.customHandler || 'window.StatisticoPowerTemplate.runCustomCompute()');

    var chipHtml = CHIPS.map(function(c){
      var valueId = id(ids, c.key, c.fallback);
      var isDefault = c.pct === '85';

      if (c.pct === 'Custom') {
        return ''
          + '<div class="pwstd-chip pwstd-chip--selectable pwstd-chip--custom" data-pct="Custom" data-value-id="' + valueId + '"'
          + ' onclick="window.StatisticoPowerTemplate._onChipClick(this)">'
          + '  <div class="pwstd-chip-check"><i class="fa-solid fa-check"></i></div>'
          + '  <div class="pwstd-chip-label">Custom</div>'
          + '  <div class="pwstd-chip-custom-ctrl" onclick="event.stopPropagation()">'
          + '    <input class="pwstd-select pwstd-chip-input" type="number" id="' + id(ids,'customInput','customPowerInput') + '"'
          + ' min="0.5" max="0.99" step="0.01" value="0.85"'
          + ' oninput="window.StatisticoPowerTemplate._onCustomInput()"'
          + ' onclick="event.stopPropagation()">'
          + '    <button type="button" class="pwstd-chip-btn" onclick="event.stopPropagation();' + customHandler + '" title="Recalculate">'
          + '      <i class="fa-solid fa-sync" id="' + id(ids,'customIcon','customPowerIcon') + '"></i>'
          + '    </button>'
          + '  </div>'
          + '  <div class="pwstd-chip-value" id="' + valueId + '">--</div>'
          + '</div>';
      }

      return ''
        + '<div class="pwstd-chip pwstd-chip--selectable' + (isDefault ? ' pwstd-chip--selected' : '') + '"'
        + ' data-pct="' + c.pct + '" data-value-id="' + valueId + '"'
        + ' onclick="window.StatisticoPowerTemplate._onChipClick(this)">'
        + '  <div class="pwstd-chip-check"><i class="fa-solid fa-check"></i></div>'
        + '  <div class="pwstd-chip-label">' + c.pct + '%</div>'
        + '  <div class="pwstd-chip-value" id="' + valueId + '">...</div>'
        + '</div>';
    }).join('\n          ');

    container.innerHTML = [
      '<div class="pwstd-shell pwstd-mode-fromN" id="pwstd-shell" data-pwstd-version="20260707b">',
      '  <h2 class="pwstd-title"><i class="fa-solid fa-bolt"></i> ' + esc(title) + '</h2>',
      '  <div class="pwstd-grid pwstd-grid--top">',
      '    <div class="pwstd-card pwstd-card--context">',
      '      <div class="pwstd-card-h">What is being powered?</div>',
      '      <div class="pwstd-card-b">',
      '        <div class="pwstd-row"><span class="pwstd-label">Analysis target</span><span class="pwstd-value" id="' + id(ids,'target','powTargetWhat') + '">Omnibus test</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Study design</span><span class="pwstd-value" id="' + id(ids,'design','powDesignType') + '">Repeated measures</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Effect size source</span><span class="pwstd-value" id="' + id(ids,'effectSource','powEffectSource') + '">From observed data</span></div>',
      '        <div class="pwstd-row">',
      '          <span class="pwstd-label">Power task</span>',
      '          <select class="pwstd-select" id="' + id(ids,'taskMode','powTaskMode') + '" onchange="window.StatisticoPowerTemplate._onTaskChange(this.value)">',
      '            <option value="fromN">Power from N</option>',
      '            <option value="requiredN">Required N for target power</option>',
      '            <option value="detectable">Detectable effect size</option>',
      '          </select>',
      '        </div>',
      '      </div>',
      '    </div>',
      '    <div class="pwstd-card pwstd-card--observed" id="pwstd-card-observed">',
      '      <div class="pwstd-card-h" id="pwstd-head-observed">Observed Data Power</div>',
      '      <div class="pwstd-card-b">',
      '        <div class="pwstd-row"><span class="pwstd-label">Achieved power</span><span class="pwstd-value" id="' + id(ids,'observed','powObserved') + '">...</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Cohen\'s f</span><span class="pwstd-value" id="' + id(ids,'effectSize','powEffectSize') + '">...</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">' + labelWithTip('Current N (subjects)', 'Number of subjects (participants), each measured at every time point — not the total number of measurements.') + '</span><span class="pwstd-value" id="' + id(ids,'sampleSize','powSampleSize') + '">...</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Alpha</span><span class="pwstd-value" id="' + id(ids,'alpha','powAlpha') + '">0.050</span></div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="pwstd-r2-compare pwstd-for-r2compare" id="pwstd-r2-compare" hidden>',
      '    <table class="pwstd-mini-table">',
      '      <thead><tr><th>Metric</th><th>Value</th></tr></thead>',
      '      <tbody>',
      '        <tr><td>Observed R²</td><td id="pwstd-r2-observed">—</td></tr>',
      '        <tr><td>Detectable R²</td><td id="pwstd-r2-detectable">—</td></tr>',
      '      </tbody>',
      '    </table>',
      '    <p class="pwstd-r2-insight" id="pwstd-r2-insight"></p>',
      '  </div>',
      '  <div class="pwstd-grid pwstd-grid--technicals">',
      '    <div class="pwstd-card pwstd-card--technicals pwstd-tech-panel" id="pwstd-tech-panel">',
      '      <button type="button" class="pwstd-card-h pwstd-card-h--toggle" id="pwstd-tech-panel-toggle" aria-expanded="false"',
      '        onclick="window.StatisticoPowerTemplate._toggleTechPanel()">',
      '        <i class="fa-solid fa-chevron-right pwstd-tech-chevron" aria-hidden="true"></i>',
      '        <span>Technicals</span>',
      '        <span class="pwstd-tech-panel-hint">click to expand</span>',
      '      </button>',
      '      <div class="pwstd-card-b pwstd-card-b--technicals" id="pwstd-tech-panel-body" hidden>',
      '        <div class="pwstd-row pwstd-row--engine">',
      '          <span class="pwstd-label">Power engine</span>',
      '          <select class="pwstd-select" id="' + id(ids,'powerMethod','powPowerMethod') + '"',
      '            onchange="window.StatisticoPowerTemplate._onPowerMethodChange()">',
      '            <option value="univariate">Univariate RM-ANOVA</option>',
      '            <option value="gpower_manova">G*Power MANOVA-style</option>',
      '          </select>',
      '        </div>',
      '        <div class="pwstd-row pwstd-row--engine pwstd-row--formula"><span class="pwstd-label">df formulas</span>',
      '          <span class="pwstd-value pwstd-value--formula" id="' + id(ids,'dfFormula','powDfFormula') + '">df1=(k−1)·ε · df2=(N−1)(k−1)·ε</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Average correlation among repeated measures</span><span class="pwstd-value" id="' + id(ids,'avgCorrelation','powAvgCorrelation') + '">...</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Nonsphericity correction ε</span><span class="pwstd-value" id="' + id(ids,'epsilon','powEpsilon') + '">...</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Noncentrality λ</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outLambda','powOutLambda') + '">—</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">df1</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outDf1','powOutDf1') + '">—</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">df2</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outDf2','powOutDf2') + '">—</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Critical F</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outCritF','powOutCritF') + '">—</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Total N (subjects)</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outN','powOutN') + '">—</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Actual power</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outPower','powOutPower') + '">—</span></div>',
      '        <div class="pwstd-row"><span class="pwstd-label">Pillai V</span><span class="pwstd-value pwstd-value--mono" id="' + id(ids,'outPillaiV','powOutPillaiV') + '">—</span></div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="pwstd-planning-suite" id="pwstd-planning-suite">',
      '  <div class="pwstd-grid pwstd-grid--bottom">',
      '    <div class="pwstd-card pwstd-card--planning" id="pwstd-card-planning">',
      '      <div class="pwstd-card-h" id="pwstd-head-planning">Sample Size Planning</div>',
      '      <div class="pwstd-card-b">',
      '        <div class="pwstd-row pwstd-for-main">',
      '          <span class="pwstd-label">Selected target</span>',
      '          <span class="pwstd-value" id="pwstd-selected-target">85%</span>',
      '        </div>',
      '        <div class="pwstd-row pwstd-for-main">',
      '          <span class="pwstd-label" id="pwstd-reqN-label">Required N</span>',
      '          <span class="pwstd-value" id="' + id(ids,'requiredN','powRequired') + '">...</span>',
      '        </div>',
      '        <div class="pwstd-row pwstd-for-main">',
      '          <span class="pwstd-label">Partial η² used</span>',
      '          <span class="pwstd-value" id="' + id(ids,'partialEta','powPartialEta') + '">...</span>',
      '        </div>',
      '        <div class="pwstd-row pwstd-for-detectable">',
      '          <span class="pwstd-label">Target power</span>',
      '          <span class="pwstd-value" style="display:flex;gap:6px;align-items:center;min-width:unset;background:none;border:none;padding:0;">',
      '            <input class="pwstd-select" type="number" id="' + id(ids,'detectableTarget','powDetectableTarget') + '" min="0.5" max="0.99" step="0.05" value="0.80" style="width:72px;">',
      '          </span>',
      '        </div>',
      '        <div class="pwstd-row pwstd-for-detectable"><span class="pwstd-label">Current N (subjects)</span><span class="pwstd-value" id="pwstd-det-n">...</span></div>',
      '        <div class="pwstd-row pwstd-for-detectable"><span class="pwstd-label">Min detectable Cohen\'s f</span><span class="pwstd-value" id="' + id(ids,'minF','powMinDetectableF') + '">—</span></div>',
      '        <div class="pwstd-row pwstd-for-detectable"><span class="pwstd-label">Min detectable partial η²</span><span class="pwstd-value" id="' + id(ids,'minEta','powMinDetectableEta') + '">—</span></div>',
      '        <p class="pwstd-det-interpret pwstd-for-detectable" id="pwstd-det-interpret"></p>',
      '        <div class="pwstd-row pwstd-for-detectable" style="justify-items:end;">',
      '          <span></span>',
      '          <button type="button" class="hero-action-btn" style="font-size:12px;padding:5px 12px;" onclick="' + esc(o.detectableHandler || "window.StatisticoPowerTemplate._computeDetectable && window.StatisticoPowerTemplate._computeDetectable()") + '">',
      '            <i class="fa-solid fa-calculator"></i>&nbsp;Compute',
      '          </button>',
      '        </div>',
      '      </div>',
      '    </div>',
      '    <div class="pwstd-card pwstd-card--targets" id="pwstd-card-targets">',
      '      <div class="pwstd-card-h">Power Targets — click to select</div>',
      '      <div class="pwstd-card-b">',
      '        <div class="pwstd-targets">' + chipHtml + '</div>',
      '        <span id="' + id(ids,'customStatus','customPowerStatus') + '" class="pwstd-custom-status"><i class="fa-solid fa-spinner fa-spin"></i> Calculating...</span>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  </div>',
      '  <div class="pwstd-band" id="' + id(ids,'status','powStatusMessage') + '">Run analysis to populate power results.</div>',
      '  <div class="pwstd-engine"><i class="fa-solid fa-cloud"></i> <span id="' + id(ids,'engineNote','powEngineNote') + '">Power engine configured per module.</span></div>',
      '</div>'
    ].join('\n');

    _syncTaskUI('fromN');
    _updateDfFormulaLabel(o);
    _applyVariant(o);
    _initTermTips(container);
  }

  function _setRowLabel(valueId, text) {
    var el = document.getElementById(valueId);
    if (!el) return;
    var row = el.closest('.pwstd-row');
    if (!row) return;
    var lbl = row.querySelector('.pwstd-label');
    if (lbl) lbl.textContent = text;
  }

  function _hidePowerRow(valueId) {
    var el = document.getElementById(valueId);
    if (!el) return;
    var row = el.closest('.pwstd-row');
    if (row) row.style.display = 'none';
  }

  function _applyVariant(opts) {
    var o = opts || {};
    var variant = o.variant || 'rm';
    var shell = document.getElementById('pwstd-shell');
    if (!shell) return;
    shell.setAttribute('data-variant', variant);

    var target = document.getElementById('powTargetWhat');
    var design = document.getElementById('powDesignType');
    var source = document.getElementById('powEffectSource');

    if (variant === 'mixed') {
      if (target) target.textContent = o.targetLabel || 'Primary fixed effect';
      if (design) design.textContent = o.designLabel || 'Linear Mixed Model';
      if (source) source.textContent = o.effectSourceLabel || 'Observed estimate';
      _setRowLabel('powPartialEta', 'Partial η² used');
      _setRowLabel('powMinDetectableEta', 'Minimum detectable partial η²');
      _setRowLabel('powEffectSize', "Cohen's f²");
      _setRowLabel('powMinDetectableF', 'Minimum detectable f²');
      var headPlanning = document.getElementById('pwstd-head-planning');
      if (headPlanning) {
        headPlanning.innerHTML = labelWithTip('Sample Size Planning', 'Required subjects for each power target. Sub-counts show approximate total observations (subjects × measurements per subject).');
      }
      var engine = document.getElementById('powEngineNote');
      if (engine) {
        engine.innerHTML = '<i class="fa-solid fa-calculator"></i> Approximate mixed-model power (noncentral F). Observed power is descriptive; use required subjects or detectable effect for planning.';
      }
      var tech = document.getElementById('pwstd-tech-note');
      if (tech) {
        tech.textContent = 'Power is approximated using an effective sample size / noncentral F approximation for the selected fixed effect. Suitable for screening — confirm with simulation before final design validation.';
      }
      return;
    }

    if (variant !== 'regression' && variant !== 'logistic') return;

    if (variant === 'logistic') {
      if (target) target.textContent = o.targetLabel || 'Global logistic model (Nagelkerke R²)';
      if (design) design.textContent = o.designLabel || 'Logistic regression';
      if (source) source.textContent = o.effectSourceLabel || 'From observed Nagelkerke R²';
      _setRowLabel('powPartialEta', 'Nagelkerke R² used');
      _setRowLabel('powMinDetectableEta', 'Min detectable Nagelkerke R²');
    } else {
      if (target) target.textContent = o.targetLabel || 'Global regression model (R²)';
      if (design) design.textContent = o.designLabel || 'Linear regression';
      if (source) source.textContent = o.effectSourceLabel || 'Observed R²';
      _setRowLabel('powPartialEta', 'R² used');
      _setRowLabel('powMinDetectableEta', 'Min detectable R²');
    }

    _setRowLabel('powEffectSize', "Cohen's f²");
    _setRowLabel('powMinDetectableF', "Min detectable Cohen's f²");

    ['powPowerMethod', 'powAvgCorrelation', 'powEpsilon', 'powOutPillaiV'].forEach(_hidePowerRow);

    var dfEl = document.getElementById('powDfFormula');
    if (dfEl) dfEl.textContent = 'df1=p · df2=N−p−1';
    var engine = document.getElementById('powEngineNote');
    if (engine) {
      if (variant === 'logistic') {
        engine.innerHTML = '<i class="fa-solid fa-calculator"></i> Omnibus logistic power (Cohen f² approximation): Nagelkerke R² → f²=R²/(1−R²), λ=N·f², exact noncentral F. Post-hoc power is descriptive.';
      } else {
        engine.innerHTML = '<i class="fa-solid fa-calculator"></i> Exact noncentral F — λ=N·f², f²=R²/(1−R²). Cohen benchmarks: 0.02 small, 0.15 medium, 0.35 large.';
      }
    }
  }

  function _updateDfFormulaLabel(opts) {
    var el = document.getElementById('powDfFormula');
    if (!el) return;
    var shell = document.getElementById('pwstd-shell');
    var v = shell && shell.getAttribute('data-variant');
    if (v === 'regression' || v === 'logistic') {
      el.textContent = 'df1=p · df2=N−p−1';
      return;
    }
    var sel = document.getElementById('powPowerMethod');
    if (!sel) return;
    if (sel.value === 'gpower_manova') {
      el.textContent = 'df1=(k−1)·ε · df2=N−groups−df1+1';
    } else {
      el.textContent = 'df1=(k−1)·ε · df2=(N−1)(k−1)·ε';
    }
  }

  function _onPowerMethodChange() {
    _updateDfFormulaLabel();
    if (typeof window.StatisticoPowerTemplate._recalcFn === 'function') {
      window.StatisticoPowerTemplate._recalcFn();
    }
  }

  function _bindAssumeEffect() {
    var inp = document.getElementById('pwstd-assume-effect');
    if (!inp || inp.dataset.pwBound) return;
    inp.dataset.pwBound = '1';
    function markAssumeEdit() {
      if (!inp.dataset) return;
      inp.dataset.userEdited = (inp.value === '' || inp.value == null) ? '' : '1';
    }
    inp.addEventListener('input', function () {
      markAssumeEdit();
      clearTimeout(_assumeTimer);
      _assumeTimer = setTimeout(function () {
        if (typeof window.StatisticoPowerTemplate._recalcFn === 'function') {
          window.StatisticoPowerTemplate._recalcFn();
        }
      }, 350);
    });
    inp.addEventListener('change', function () {
      markAssumeEdit();
      clearTimeout(_assumeTimer);
      if (typeof window.StatisticoPowerTemplate._recalcFn === 'function') {
        window.StatisticoPowerTemplate._recalcFn();
      }
    });
  }

  function _onChipClick(chipEl) {
    document.querySelectorAll('.pwstd-chip--selectable').forEach(function(c){
      c.classList.remove('pwstd-chip--selected');
    });
    chipEl.classList.add('pwstd-chip--selected');

    var pct     = chipEl.getAttribute('data-pct');
    var valueId = chipEl.getAttribute('data-value-id');
    var valEl   = valueId ? document.getElementById(valueId) : null;
    var n       = valEl ? valEl.textContent : '...';

    _updatePlanningCard(pct, n);
    _updateHeroTargetLabels();

    if (typeof window.StatisticoPowerTemplate._recalcFn === 'function') {
      window.StatisticoPowerTemplate._recalcFn();
    } else if (typeof window.StatisticoPowerTemplate._updatePlanningSummaryFn === 'function') {
      window.StatisticoPowerTemplate._updatePlanningSummaryFn();
    }

    if (pct === 'Custom' && typeof window.StatisticoPowerTemplate._recalcFn !== 'function') {
      var inp = document.getElementById('customPowerInput');
      if (inp) inp.focus();
      window.StatisticoPowerTemplate.runCustomCompute();
    }
  }

  function _syncCustomSlider(pct) {
    pct = Math.max(50, Math.min(99, Math.round(Number(pct))));
    if (!isFinite(pct)) pct = 85;
    var inp = document.getElementById('customPowerInput');
    var readout = document.getElementById('customPowerReadout');
    var slider = document.getElementById('customPowerSlider');
    if (inp) inp.value = String(pct);
    if (readout) readout.textContent = pct + '%';
    if (slider) {
      slider.value = String(pct);
      slider.setAttribute('aria-valuenow', String(pct));
      slider.style.setProperty('--pw', (((pct - 50) / 49) * 100).toFixed(1) + '%');
    }
    return pct;
  }

  function _selectCustomChip() {
    var chip = document.querySelector('.pwstd-chip--custom');
    if (!chip) return;
    if (!chip.classList.contains('pwstd-chip--selected')) {
      document.querySelectorAll('.pwstd-chip--selectable').forEach(function (c) {
        c.classList.remove('pwstd-chip--selected');
      });
      chip.classList.add('pwstd-chip--selected');
    }
    _updateHeroTargetLabels();
  }

  function _onCustomInput() {
    var customChip = document.querySelector('.pwstd-chip--selected[data-pct="Custom"]');
    if (!customChip) return;
    var valEl = document.getElementById('customRequiredN');
    var n = valEl ? valEl.textContent : '--';
    _updatePlanningCard('Custom', n);
    _scheduleCustomCompute();
  }

  function _onCustomSlider(raw) {
    var pct = _syncCustomSlider(raw);
    _selectCustomChip();
    var valEl = document.getElementById('customRequiredN');
    _updatePlanningCard('Custom', valEl ? valEl.textContent : '…');
    if (_sliderFrame) return;
    _sliderFrame = requestAnimationFrame(function () {
      _sliderFrame = 0;
      var tpl = window.StatisticoPowerTemplate;
      if (!tpl || typeof tpl._customComputeFn !== 'function') return;
      try { tpl._customComputeFn(); }
      catch (err) { console.error('[StatisticoPowerTemplate] custom slider compute failed:', err); }
    });
    return pct;
  }

  function _onCustomComplete(n) {
    var customChip = document.querySelector('.pwstd-chip--selected[data-pct="Custom"]');
    if (!customChip) return;
    _updatePlanningCard('Custom', n);
  }

  function _syncDefaultChip() {
    var chip = document.querySelector('.pwstd-chip--selected');
    if (!chip) {
      chip = document.querySelector('.pwstd-chip[data-pct="85"]');
      if (chip) chip.classList.add('pwstd-chip--selected');
    }
    if (!chip) return;
    var valueId = chip.getAttribute('data-value-id');
    var valEl   = valueId ? document.getElementById(valueId) : null;
    if (valEl) _updatePlanningCard(chip.getAttribute('data-pct'), valEl.textContent);
    if (typeof window.StatisticoPowerTemplate._updatePlanningSummaryFn === 'function') {
      window.StatisticoPowerTemplate._updatePlanningSummaryFn();
    }
  }

  function _syncTaskUI(mode) {
    var shell = document.getElementById('pwstd-shell');
    if (!shell) return;

    shell.classList.remove('pwstd-mode-fromN', 'pwstd-mode-requiredN', 'pwstd-mode-detectable');
    shell.classList.add('pwstd-mode-' + mode);

    if (shell.classList.contains('pwstd-shell--analysis')) {
      var planCard = document.getElementById('pwstd-card-planning');
      var detectCard = document.getElementById('pwstd-card-detectable');
      if (planCard) planCard.classList.toggle('pwstd-card--primary', mode !== 'detectable');
      if (detectCard) detectCard.classList.toggle('pwstd-card--primary', mode === 'detectable');
      var planHead = document.getElementById('pwstd-head-planning');
      if (planHead) {
        planHead.textContent = mode === 'detectable' ? 'Detectable Effect Planning' : 'Sample Size Planning';
      }
      var sel = document.getElementById('powTaskMode');
      if (sel && sel.value !== mode) sel.value = mode;
      return;
    }

    var obsCard  = document.getElementById('pwstd-card-observed');
    var obsHead  = document.getElementById('pwstd-head-observed');
    var planCard = document.getElementById('pwstd-card-planning');
    var planHead = document.getElementById('pwstd-head-planning');
    var suite    = document.getElementById('pwstd-planning-suite');
    var targets  = document.getElementById('pwstd-card-targets');

    if (suite) {
      suite.classList.remove('pwstd-planning-suite--active', 'pwstd-planning-suite--dim');
      if (mode === 'requiredN' || mode === 'detectable') {
        suite.classList.add('pwstd-planning-suite--active');
      } else if (mode === 'fromN') {
        suite.classList.add('pwstd-planning-suite--dim');
      }
    }
    if (planCard) planCard.classList.remove('pwstd-card--primary');
    if (targets)  targets.classList.remove('pwstd-card--primary');

    if (mode === 'fromN') {
      _setCard(obsCard,  true);
      if (obsHead)  obsHead.textContent  = 'Observed Data Power';
      if (planHead) planHead.textContent = 'Sample Size Reference';
    } else if (mode === 'requiredN') {
      _setCard(obsCard,  false);
      if (obsHead)  obsHead.textContent  = 'Current Study Power';
      if (planHead) planHead.textContent = 'Sample Size Planning';
    } else if (mode === 'detectable') {
      _setCard(obsCard,  false);
      if (obsHead)  obsHead.textContent  = 'Current Study';
      if (planHead) planHead.textContent = 'Detectable Effect Planning';
      var nEl  = document.getElementById('powSampleSize');
      var detN = document.getElementById('pwstd-det-n');
      if (detN && nEl) detN.textContent = nEl.textContent;
    }

    var sel = document.getElementById('powTaskMode');
    if (sel && sel.value !== mode) sel.value = mode;
  }

  function _toggleTechPanel() {
    var body = document.getElementById('pwstd-tech-panel-body');
    var btn  = document.getElementById('pwstd-tech-panel-toggle');
    var card = document.getElementById('pwstd-tech-panel');
    if (!body) return;
    var open = body.hidden;
    body.hidden = !open;
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (card) card.classList.toggle('pwstd-tech-panel--open', open);
    try {
      document.dispatchEvent(new CustomEvent('pwstd-tech-toggle', { detail: { open: open } }));
    } catch (e) { /* older engines without CustomEvent constructor */ }
    if (open && card && typeof card.scrollIntoView === 'function') {
      requestAnimationFrame(function () {
        card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    }
  }

  function _setCard(card, isPrimary) {
    if (!card) return;
    if (isPrimary) card.classList.add('pwstd-card--primary');
    else           card.classList.remove('pwstd-card--primary');
  }

  window.StatisticoPowerTemplate = {
    renderById: function(containerId, opts){
      render(document.getElementById(containerId), opts);
    },
    render: render,
    syncTaskUI:       _syncTaskUI,
    syncDefaultChip:  _syncDefaultChip,
    onCustomComplete: _onCustomComplete,
    runCustomCompute: runCustomCompute,
    _customBusy: false,
    _customComputeFn: null,
    _onTaskChange:    function(mode){
      _syncTaskUI(mode);
      if (typeof window.StatisticoPowerTemplate._recalcFn === 'function') {
        window.StatisticoPowerTemplate._recalcFn();
      }
    },
    _onChipClick:     _onChipClick,
    _onCustomInput:   _onCustomInput,
    _onCustomSlider:  _onCustomSlider,
    _toggleTechDetails: _toggleTechPanel,
    _onPowerMethodChange: _onPowerMethodChange,
    _toggleTechPanel:   _toggleTechPanel,
    _recalcFn: null,
    _computeDetectable: null,
    _updatePlanningSummaryFn: null,
    initTermTips: _initTermTips,
    parseTargetPower: _parseTargetPower,
    getSelectedTargetPower: function() {
      var chip = document.querySelector('.pwstd-chip--selected');
      if (!chip) return { pct: '85%', power: 0.85 };
      var pct = chip.getAttribute('data-pct');
      if (pct === 'Custom') {
        var inp = document.getElementById('customPowerInput');
        var v = _parseTargetPower(inp && inp.value);
        if (!isFinite(v) || v < 0.5 || v > 0.99) v = 0.85;
        return { pct: Math.round(v * 100) + '%', power: v };
      }
      return { pct: pct + '%', power: parseInt(pct, 10) / 100 };
    }
  };
})();
