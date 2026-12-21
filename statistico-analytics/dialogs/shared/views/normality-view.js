/**
 * Normality Tests View - Shared Analysis Component
 * 
 * Can be used by: Univariate, Regression (residuals testing), any module needing normality assessment
 * 
 * Requirements:
 * - Global variable: resultsData { rawData, descriptive, column, n }
 * - Highcharts library must be loaded (for gauge chart)
 * - highcharts-more.js must be loaded
 * - solid-gauge.js must be loaded
 * - jStat library must be loaded
 * 
 * Exports:
 * - displayNormalityView() - Main display function
 * - Shapiro-Wilk, Jarque-Bera, Kolmogorov-Smirnov, Anderson-Darling tests
 * - Normality score calculation and gauge
 */

/**
 * Shapiro-Wilk Test
 */
function shapiroWilkTest(data) {
  if (typeof StatisticoShapiroWilk === 'undefined' || typeof StatisticoShapiroWilk.test !== 'function') {
    return { statistic: NaN, pValue: NaN };
  }
  const result = StatisticoShapiroWilk.test(data);
  return { statistic: result.statistic, pValue: result.pValue };
}

/**
 * Jarque-Bera Test
 */
function jarqueBeraTest(data) {
  const n = data.length;
  const mean = data.reduce((a, b) => a + b, 0) / n;
  const variance = data.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);
  
  const m3 = data.reduce((acc, val) => acc + Math.pow((val - mean) / stdDev, 3), 0) / n;
  const m4 = data.reduce((acc, val) => acc + Math.pow((val - mean) / stdDev, 4), 0) / n;
  
  const skewness = m3;
  const kurtosis = m4;
  
  const JB = (n / 6) * (Math.pow(skewness, 2) + Math.pow(kurtosis - 3, 2) / 4);
  const pValue = 1 - jStat.chisquare.cdf(JB, 2);
  
  return { statistic: JB, pValue, skewness, kurtosis };
}

/**
 * Kolmogorov-Smirnov Test
 */
function kolmogorovSmirnovTest(data) {
  const n = data.length;
  const sorted = [...data].sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const variance = n > 1 ? sorted.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);
  if (!(stdDev > 0)) return { statistic: NaN, pValue: NaN };

  let maxD = 0;
  for (let i = 0; i < n; i++) {
    const Fz = jStat.normal.cdf((sorted[i] - mean) / stdDev, 0, 1);
    maxD = Math.max(maxD, Math.abs((i + 1) / n - Fz), Math.abs(i / n - Fz));
  }

  const pValue = typeof StatisticoLilliefors !== 'undefined' && typeof StatisticoLilliefors.pValue === 'function'
    ? StatisticoLilliefors.pValue(maxD, n)
    : NaN;

  return { statistic: maxD, pValue };
}

function kolmogorovCDF(x) {
  let sum = 0;
  for (let k = 1; k <= 100; k++) {
    sum += Math.pow(-1, k - 1) * Math.exp(-2 * k * k * x * x);
  }
  return 1 - 2 * sum;
}

/**
 * Anderson-Darling Test
 */
function andersonDarlingTest(data) {
  const n = data.length;
  const sorted = [...data].sort((a, b) => a - b);
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const variance = sorted.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);
  
  let A2 = 0;
  for (let i = 0; i < n; i++) {
    const z = (sorted[i] - mean) / stdDev;
    const Fz = jStat.normal.cdf(z, 0, 1);
    const Fz_complement = 1 - jStat.normal.cdf((sorted[n - 1 - i] - mean) / stdDev, 0, 1);
    
    if (Fz > 0 && Fz < 1 && Fz_complement > 0 && Fz_complement < 1) {
      A2 += (2 * (i + 1) - 1) * (Math.log(Fz) + Math.log(Fz_complement));
    }
  }
  
  A2 = -n - (A2 / n);
  A2 = A2 * (1 + 0.75 / n + 2.25 / (n * n));
  
  let pValue;
  if (A2 >= 0.6) {
    pValue = Math.exp(1.2937 - 5.709 * A2 + 0.0186 * A2 * A2);
  } else if (A2 >= 0.34) {
    pValue = Math.exp(0.9177 - 4.279 * A2 - 1.38 * A2 * A2);
  } else if (A2 >= 0.2) {
    pValue = 1 - Math.exp(-8.318 + 42.796 * A2 - 59.938 * A2 * A2);
  } else {
    pValue = 1 - Math.exp(-13.436 + 101.14 * A2 - 223.73 * A2 * A2);
  }
  
  pValue = Math.max(0, Math.min(1, pValue));
  
  return { statistic: A2, pValue };
}

/**
 * Calculate normality score (0-100)
 */
function calculateNormalityScore(sw, jb, ks, ad) {
  const parts = [
    { weight: 0.35, p: sw && sw.pValue },
    { weight: 0.25, p: jb && jb.pValue },
    { weight: 0.20, p: ks && ks.pValue },
    { weight: 0.20, p: ad && ad.pValue }
  ];
  let totalWeight = 0;
  let score = 0;
  parts.forEach((part) => {
    if (!Number.isFinite(part.p)) return;
    score += part.weight * (part.p * 100);
    totalWeight += part.weight;
  });
  return totalWeight > 0 ? Math.round(score / totalWeight) : 0;
}

/**
 * Display normality tests view
 */
function displayNormalityView() {
  const { rawData, descriptive, column, n } = resultsData;
  
  document.getElementById('variableName').textContent = column || 'Variable';
  document.getElementById('sampleSize').textContent = `(n=${n})`;
  
  const sw = shapiroWilkTest(rawData);
  const jb = jarqueBeraTest(rawData);
  const ks = kolmogorovSmirnovTest(rawData);
  const ad = andersonDarlingTest(rawData);
  
  const normalityScore = calculateNormalityScore(sw, jb, ks, ad);
  
  const getResultClass = (pValue) => !Number.isFinite(pValue) ? '' : (pValue >= 0.05 ? 'pass' : 'fail');
  const getResultText = (pValue) => !Number.isFinite(pValue) ? 'Unavailable' : (pValue >= 0.05 ? 'Do not reject' : 'Reject normality');
  const getResultIcon = (pValue) => !Number.isFinite(pValue) ? 'fa-minus' : (pValue >= 0.05 ? 'fa-circle-check' : 'fa-circle-xmark');
  const swDecision = !Number.isFinite(sw.pValue)
    ? 'Unavailable'
    : (sw.pValue >= 0.05 ? 'Do not reject normality' : 'Reject normality');
  const swStat = Number.isFinite(sw.statistic) ? sw.statistic.toFixed(4) : '—';
  const swP = Number.isFinite(sw.pValue) ? sw.pValue.toFixed(4) : '—';
  
  document.getElementById('resultsContent').innerHTML = `
    <link rel="stylesheet" href="./shared/views/universal-popup-styles.css">
    
    <div class="normality-container">
      <div class="normality-grid">
        <!-- Normality Score Gauge -->
        <div class="normality-card gauge-card">
          <div class="card-header">
            <h3>Normality Score</h3>
          </div>
          <div id="normalityGauge"></div>
          <div class="gauge-label">
            <strong>${normalityScore}/100</strong>
            <p>${normalityScore >= 70 ? 'Likely Normal' : normalityScore >= 40 ? 'Questionable' : 'Not Normal'}</p>
          </div>
        </div>
        
        <!-- Summary Statistics -->
        <div class="normality-card">
          <div class="card-header">
            <h3>Summary</h3>
          </div>
          <div class="summary-grid">
            <div class="summary-item">
              <span class="summary-label">Mean</span>
              <span class="summary-value">${descriptive.mean.toFixed(3)}</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Std Dev</span>
              <span class="summary-value">${descriptive.stdDev.toFixed(3)}</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Skewness</span>
              <span class="summary-value">${jb.skewness.toFixed(3)}</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">Kurtosis</span>
              <span class="summary-value">${jb.kurtosis.toFixed(3)}</span>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Test Results Cards -->
      <div class="tests-grid">
        <div class="test-card">
          <div class="test-header">
            <i class="fa-solid fa-vial"></i>
            <h4>Shapiro-Wilk Test</h4>
          </div>
          <div class="test-body">
            <div class="test-stat">
              <span>W Statistic</span>
              <strong>${swStat}</strong>
            </div>
            <div class="test-stat">
              <span>p-value</span>
              <strong>${swP}</strong>
            </div>
            <div class="test-result ${getResultClass(sw.pValue)}">
              <i class="fa-solid ${getResultIcon(sw.pValue)}"></i>
              ${swDecision} (α=0.05)
            </div>
          </div>
          <div class="test-info">Most powerful test for small to medium samples (n &lt; 50)</div>
        </div>
        
        <div class="test-card">
          <div class="test-header">
            <i class="fa-solid fa-chart-bar"></i>
            <h4>Jarque-Bera Test</h4>
          </div>
          <div class="test-body">
            <div class="test-stat">
              <span>JB Statistic</span>
              <strong>${jb.statistic.toFixed(4)}</strong>
            </div>
            <div class="test-stat">
              <span>p-value</span>
              <strong>${jb.pValue.toFixed(4)}</strong>
            </div>
            <div class="test-result ${getResultClass(jb.pValue)}">
              <i class="fa-solid ${getResultIcon(jb.pValue)}"></i>
              ${getResultText(jb.pValue)} (α=0.05)
            </div>
          </div>
          <div class="test-info">Tests skewness and kurtosis match normal distribution</div>
        </div>
        
        <div class="test-card">
          <div class="test-header">
            <i class="fa-solid fa-wave-square"></i>
            <h4>Kolmogorov-Smirnov</h4>
          </div>
          <div class="test-body">
            <div class="test-stat">
              <span>D Statistic</span>
              <strong>${ks.statistic.toFixed(4)}</strong>
            </div>
            <div class="test-stat">
              <span>p-value</span>
              <strong>${ks.pValue.toFixed(4)}</strong>
            </div>
            <div class="test-result ${getResultClass(ks.pValue)}">
              <i class="fa-solid ${getResultIcon(ks.pValue)}"></i>
              ${getResultText(ks.pValue)} (α=0.05)
            </div>
          </div>
          <div class="test-info">Measures maximum distance between empirical and theoretical CDF</div>
        </div>
        
        <div class="test-card">
          <div class="test-header">
            <i class="fa-solid fa-chart-line"></i>
            <h4>Anderson-Darling</h4>
          </div>
          <div class="test-body">
            <div class="test-stat">
              <span>A² Statistic</span>
              <strong>${ad.statistic.toFixed(4)}</strong>
            </div>
            <div class="test-stat">
              <span>p-value</span>
              <strong>${ad.pValue.toFixed(4)}</strong>
            </div>
            <div class="test-result ${getResultClass(ad.pValue)}">
              <i class="fa-solid ${getResultIcon(ad.pValue)}"></i>
              ${getResultText(ad.pValue)} (α=0.05)
            </div>
          </div>
          <div class="test-info">More sensitive to deviations in the tails than KS test</div>
        </div>
      </div>
    </div>
  `;
  
  setTimeout(() => {
    createNormalityGauge(normalityScore);
  }, 100);
}

/**
 * Create normality score gauge chart
 */
function createNormalityGauge(score) {
  const textColor = document.body.classList.contains('theme-dark') ? '#ffffff' : '#1e293b';
  
  Highcharts.chart('normalityGauge', {
    chart: {
      type: 'solidgauge',
      backgroundColor: 'transparent',
      height: 200
    },
    title: null,
    pane: {
      center: ['50%', '70%'],
      size: '100%',
      startAngle: -90,
      endAngle: 90,
      background: {
        backgroundColor: 'rgba(128, 128, 128, 0.1)',
        innerRadius: '60%',
        outerRadius: '100%',
        shape: 'arc'
      }
    },
    tooltip: { enabled: false },
    yAxis: {
      min: 0,
      max: 100,
      stops: [
        [0.3, '#e74c3c'],
        [0.6, '#f39c12'],
        [1, '#27ae60']
      ],
      lineWidth: 0,
      tickWidth: 0,
      minorTickInterval: null,
      tickAmount: 2,
      labels: {
        y: 16,
        style: { color: textColor, fontSize: '10px' }
      }
    },
    plotOptions: {
      solidgauge: {
        dataLabels: {
          y: -25,
          borderWidth: 0,
          useHTML: true,
          format: '<div style="text-align:center"><span style="font-size:28px;color:' + textColor + '">{y}</span></div>'
        }
      }
    },
    series: [{
      name: 'Normality',
      data: [score],
      dataLabels: {
        format: '<div style="text-align:center"><span style="font-size:28px;color:' + textColor + '">{y}</span></div>'
      }
    }]
  });
}
