(() => {
  const host = document.querySelector('statistico-core');
  if (!host) return;

  const FEATURES = [
    {
      group: 'Core descriptive',
      label: 'Distribution',
      html: '<h2>Distribution</h2><h4>Purpose</h4><p>See where values concentrate, how widely they vary and what lies beyond a typical observation.</p><h4>Interactive features</h4><ul><li><b>Reshape the histogram.</b> Adjust the number of bins. Wider intervals reveal broad patterns, while narrower ones can expose gaps and clusters.</li><li><b>Follow the cumulative distribution.</b> Switch from counts within intervals to the proportion at or below a value. See how many observations meet a service target.</li><li><b>Start from a percentile.</b> Find the value below which 90% of observations fall. For delivery times, this gives a practical threshold for all but the slowest tenth.</li><li><b>Compare the center and tails.</b> Switch to the box plot and locate the median, quartiles and extreme observations. Compare the long side of the box plot with the histogram.</li></ul><div class="uni-note"><h4>Distinctive features</h4><b>Two ways to answer a threshold question</b><p>Start with a deadline and find the share of deliveries that met it. Or start with a desired share and find the deadline you would need. The cumulative and percentile views let you work in either direction.</p></div>'
    },
    {
      group: 'Core descriptive',
      label: 'Outliers impact',
      html: '<h2>Outliers impact</h2><h4>Purpose</h4><p>Find out whether a few unusual observations change the story your summary statistics tell.</p><h4>Interactive features</h4><ul><li><b>Locate unusual values.</b> Review the flagged observations and see which end of the distribution they occupy. A very low value can matter as much as a high one.</li><li><b>Compare both samples.</b> Switch between all observations and the sample without flagged values. Check how many records contribute to each result.</li><li><b>Trace the effect.</b> Compare the mean, median and standard deviation. A shift in the mean with a stable median tells a different story from a large change in spread alone.</li><li><b>Return to the full sample.</b> Restore every observation and review the original records before deciding how to report the analysis.</li></ul><div class="uni-note"><h4>Distinctive features</h4><b>A reversible sensitivity check</b><p>You can quantify the impact of flagged values without editing the worksheet. That makes it easier to explain whether a conclusion depends on retaining a few unusual records.</p></div>'
    },
    {
      group: 'Core descriptive',
      label: 'Kernel',
      html: '<h2>Kernel</h2><h4>Purpose</h4><p>Reveal peaks, shoulders and long tails with a smooth estimate of the distribution.</p><h4>Interactive features</h4><ul><li><b>Bring out local detail.</b> Reduce the bandwidth to see smaller clusters. Notice where the curve develops separate peaks.</li><li><b>Pull back for the overall shape.</b> Increase the bandwidth gradually. Nearby peaks may merge, while a broad shoulder may persist.</li><li><b>Cross-check the histogram.</b> Return to Distribution and change the bin count. Look for patterns that appear under both ways of displaying the data.</li></ul><div class="uni-note"><h4>Distinctive features</h4><b>Check a peak two ways</b><p>Binning and smoothing affect shape differently. A peak that survives changes to both settings is a stronger lead for further investigation, although it does not establish a separate population.</p></div>'
    },
    {
      group: 'Advanced diagnostics',
      label: 'Normality',
      html: '<h2>Normality</h2><h4>Purpose</h4><p>Assess how closely your data follow a normal distribution and locate departures that could affect your analysis.</p><h4>Interactive features</h4><ul><li><b>Start with the summary.</b> Read the NSI for an overall impression, then compare each test’s statistic and p-value. Look for agreement and for exceptions.</li><li><b>Examine the tails.</b> Switch to the normal Q–Q plot. Follow the points at both ends to see whether the smallest or largest observations stray from the reference line.</li><li><b>Inspect the center.</b> Switch to the P–P plot to compare observed and expected cumulative probabilities. Differences around the middle can be easier to see here.</li><li><b>Investigate disagreement.</b> When the tests give mixed results, compare the plots with Outliers impact. Check whether a few extreme observations also shift the mean or spread.</li></ul><div class="uni-note"><h4>Distinctive features</h4><b>Six tests. One summary index.</b><p>Review Shapiro–Wilk, Anderson–Darling, Kolmogorov–Smirnov, Cramér–von Mises, D’Agostino–Pearson and Jarque–Bera together. The NSI summarizes the evidence while keeping every test visible for review. It does not give the probability that the data are normal.</p></div>'
    },
    {
      group: 'Advanced diagnostics',
      label: 'Confidence intervals',
      html: '<h2>Confidence intervals</h2><h4>Purpose</h4><p>See how precisely your sample estimates the population mean.</p><h4>Interactive features</h4><ul><li><b>Choose a confidence level.</b> Move between confidence levels and watch the lower and upper limits change around the same sample mean.</li><li><b>Compare widths.</b> Try 90%, 95% and 99% confidence. See how much wider the interval becomes as you ask for greater confidence from the same sample.</li><li><b>Check a practical threshold.</b> Compare both limits with a benchmark. Does the interval stay entirely above it, entirely below it or span it?</li></ul><div class="uni-note"><h4>Distinctive features</h4><b>What-if analysis for precision</b><p>Explore the trade-off between confidence and interval width directly. You can show a colleague how much wider the range becomes when they ask for greater confidence.</p></div>'
    },
    {
      group: 'Advanced diagnostics',
      label: 'One-sample test',
      html: '<h2>One-sample test</h2><h4>Purpose</h4><p>Compare the mean of one sample with a target, standard or historical reference.</p><h4>Interactive features</h4><ul><li><b>Set a meaningful target.</b> Enter a reference value in the original units. Read the difference between the sample mean and the target before looking at the p-value.</li><li><b>Explore an alternative benchmark.</b> Change the reference value and follow the difference, t statistic and p-value together. The sample itself stays fixed.</li><li><b>Connect the test to the interval.</b> For a two-sided t test at 5%, compare the target with the matching 95% t interval for the same mean. Check whether the target falls inside it.</li></ul><div class="uni-note"><h4>Distinctive features</h4><b>A moving benchmark in familiar units</b><p>A small change in the target can change the test result. Explore that sensitivity while keeping the size of the gap visible. Use the prespecified target for formal reporting.</p></div>'
    },
    {
      group: 'Group comparison',
      label: 'By Group',
      html: '<h2>By Group</h2><h4>Purpose</h4><p>Discover differences between groups that disappear in a single overall summary.</p><h4>Interactive features</h4><ul><li><b>Choose a grouping variable.</b> Split the same measurement by site, treatment or shift. Check the group sizes before comparing results.</li><li><b>Compare typical values.</b> Review group means alongside medians. A large gap in one group can point to an asymmetric distribution.</li><li><b>Look beyond averages.</b> Compare spread across groups. Two sites can have similar average turnaround times while one delivers much less consistent results.</li><li><b>Explore group similarity.</b> Use the similarity view to identify groups worth comparing, then return to their descriptive statistics to investigate what they share.</li></ul><div class="uni-note"><h4>Distinctive features</h4><b>A shortcut to useful comparisons</b><p>The similarity view gives you a starting point when there are many groups to review. Use the group summaries to explain the pattern before drawing conclusions about differences.</p></div>'
    }
  ];

  const INTRO = '<section class="uni-story"><h2>The shape behind the numbers</h2><p class="uni-lead">Two groups can have the same average and tell very different stories. A histogram can show you why.</p><p>At Statistico, we believe that even the most ambitious analysis begins with understanding one variable at a time. Select a column of numbers in Excel and Univariate brings its distribution to life.</p><p>Move the slider to change the histogram’s bin width. Does that second peak persist, or was it an effect of how the values were grouped?</p><div class="uni-difference"><b>What sets Statistico apart</b><p>In Statistico, you can set flagged observations aside and instantly see how the mean, median and spread change. Restore them at any time without editing your Excel data.</p></div><p>In the classroom, invite students to predict what will happen to the mean if you set aside the largest value. Then let them try it. That moment of discovery is what makes statistics memorable.</p></section>';

  const CSS = `
#uniOverview{padding:0;width:min(1020px,94vw);max-width:96vw;max-height:92dvh;height:min(690px,92dvh);background:#1A212B;color:#e5eff7;border:1px solid rgba(255,255,255,.14);border-radius:18px;box-shadow:0 32px 100px #0007;overflow:hidden}
#uniOverview[open]{display:flex;flex-direction:column}
#uniOverview::backdrop{background:#040f1bdd;backdrop-filter:blur(6px)}
#uniOverview header,#uniOverview footer,#uniOverview article,#uniOverview nav,#uniOverview aside,#uniOverview h2,#uniOverview h3,#uniOverview h4,#uniOverview p,#uniOverview ul,#uniOverview b,#uniOverview strong,#uniOverview div{all:revert}
#uniOverview div{display:block;padding:0}
#uniOverview header{display:flex;align-items:center;justify-content:flex-start;gap:12px;padding:16px 24px;background:#18384B;border-bottom:1px solid rgba(255,255,255,.14);font-size:23px;font-weight:700;color:#e5eff7;height:auto}
#uniOverview #uniTitle{margin:0;font:inherit}
#uniOverview header button{font:inherit;font-size:14px;font-weight:500;color:inherit;cursor:pointer;border-radius:8px}
#uniOverview #uniOverviewBtn{color:#ace5ff;border:1px solid #48768d;background:transparent;font-weight:600;padding:8px 14px}
#uniOverview #uniOverviewBtn:hover,#uniOverview #uniOverviewBtn[aria-pressed=true]{background:#24516b;border-color:#73cff4;color:#fff}
#uniOverview #uniOverviewBtn:after{content:none}
#uniOverview #uniClose{margin-left:auto;background:#203950;border:0;padding:8px 12px;color:#e5eff7}
#uniOverview article{display:grid;grid-template-columns:235px 1fr;min-height:0;flex:1;grid-template-rows:minmax(0,1fr)}
#uniOverview nav{background:#18384B;padding:14px 12px;border-right:1px solid rgba(255,255,255,.14);min-height:0;overflow:auto;overscroll-behavior:contain}
#uniOverview .uni-offer{font-size:18px;font-weight:700;margin:6px 10px 14px;border-bottom:1px solid rgba(255,255,255,.14);padding-bottom:13px;color:#e5eff7}
#uniOverview nav h3{font-size:11px;letter-spacing:1.1px;text-transform:uppercase;color:#9cbdcf;margin:14px 10px 6px}
#uniOverview nav button{display:block;text-align:left;width:100%;background:none;border:0;border-left:3px solid transparent;font:inherit;font-size:15px;padding:10px;color:#e5eff7;cursor:pointer}
#uniOverview nav button[aria-pressed=true]{border-color:rgb(120,200,255);background:#214762;color:#fff;font-weight:650}
#uniOverview nav button[aria-pressed=true]:after{content:'›';float:right;color:#81dfff}
#uniOverview label[for=uniPick]{display:none}
#uniOverview #uniPick{display:none;font:inherit;color:inherit;background:#203e56;border:0;border-radius:8px;padding:10px 16px}
#uniOverview aside{padding:24px 30px;min-width:0;min-height:0;overflow:auto;overscroll-behavior:contain;line-height:1.55;scrollbar-color:#48758d #102031;scrollbar-width:thin}
#uniOverview aside:focus-visible{outline:2px solid rgb(120,200,255);outline-offset:-3px}
#uniOverview h2{margin:0 0 8px;font-size:clamp(21px,2.1vw,28px);line-height:1.2;color:#e5eff7}
#uniOverview h4{font-size:16px;color:#83dcfa;margin:20px 0 5px}
#uniOverview p,#uniOverview li{color:#c3d4e1;margin:0}
#uniOverview ul{padding-left:20px;margin:6px 0}
#uniOverview li{padding-left:4px;margin-bottom:12px}
#uniOverview li::marker{color:#65cef6}
#uniOverview li b{color:#eef6ff}
#uniOverview .uni-note{margin-top:20px;border-left:3px solid rgb(255,165,120);background:#122639;border-radius:6px;padding:14px 18px}
#uniOverview .uni-note h4{color:#ffc19a;margin:0 0 8px}
#uniOverview .uni-note b{color:#fff;font-size:17px}
#uniOverview .uni-note p{margin-top:4px}
#uniOverview .uni-story{padding:4px 2px 12px;max-width:64ch}
#uniOverview .uni-story:before{content:"";display:block;width:54px;height:3px;border-radius:3px;background:rgb(255,165,120);margin-bottom:18px}
#uniOverview .uni-story h2{font-size:clamp(26px,3vw,36px);line-height:1.13;letter-spacing:-.035em}
#uniOverview .uni-story p{line-height:1.58;margin-top:16px}
#uniOverview .uni-lead{font-size:1.18em;font-weight:550;line-height:1.45;color:#a8e6ff}
#uniOverview .uni-story>p:last-child{padding-top:16px;border-top:1px solid #314b60;color:#f3dfcf}
#uniOverview .uni-difference{margin:20px 0 0;padding:2px 0 2px 16px;border-left:3px solid rgb(255,165,120)}
#uniOverview .uni-difference b{display:block;color:#ffc49e;font-size:13px;letter-spacing:.02em;font-weight:700}
#uniOverview .uni-difference p{display:block;margin:4px 0 0;color:#d6e4ef}
#uniOverview footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 22px;border-top:1px solid rgba(255,255,255,.14);background:#18384B;color:#b5cfdd;height:auto;max-width:none;margin:0;width:auto}
#uniOverview footer a{color:rgb(255,165,120);font-weight:600;text-decoration:none}
#uniOverview footer button{border:0;border-radius:8px;background:#203950;padding:8px 12px;color:#e5eff7;cursor:pointer}
#uniOverview #uniClip{width:100%;max-height:62vh;background:#000;flex:1}
#uniOverview button:focus-visible,#uniOverview a:focus-visible,#uniOverview select:focus-visible{outline:2px solid rgb(255,165,120);outline-offset:2px}
:host([theme=light]) #uniOverview{background:#fff;color:#0D2137;border-color:rgba(13,33,55,.16)}
:host([theme=light]) #uniOverview header,:host([theme=light]) #uniOverview footer,:host([theme=light]) #uniOverview nav{background:#E8EEF4;color:#0D2137;border-color:rgba(13,33,55,.16)}
:host([theme=light]) #uniOverview #uniClose,:host([theme=light]) #uniOverview footer button{background:#fff;color:#0D2137;border:1px solid rgba(13,33,55,.16)}
:host([theme=light]) #uniOverview #uniOverviewBtn{color:#0E8A8A;border-color:#0E8A8A}
:host([theme=light]) #uniOverview #uniOverviewBtn:hover,:host([theme=light]) #uniOverview #uniOverviewBtn[aria-pressed=true]{background:#d4ecfa;border-color:#157fa4;color:#104965}
:host([theme=light]) #uniOverview nav h3,:host([theme=light]) #uniOverview p,:host([theme=light]) #uniOverview li{color:#1c4c64}
:host([theme=light]) #uniOverview h2,:host([theme=light]) #uniOverview .uni-offer,:host([theme=light]) #uniOverview li b{color:#0D2137}
:host([theme=light]) #uniOverview h4{color:#0E8A8A}
:host([theme=light]) #uniOverview nav button{color:#0D2137}
:host([theme=light]) #uniOverview nav button[aria-pressed=true]{background:#d4ecfa;color:#104965;border-color:#157fa4}
:host([theme=light]) #uniOverview .uni-lead{color:#0E8A8A}
:host([theme=light]) #uniOverview .uni-story>p:last-child{color:#0D2137;border-color:rgba(13,33,55,.16)}
:host([theme=light]) #uniOverview .uni-note{background:#F4F7FB}
:host([theme=light]) #uniOverview .uni-difference b,:host([theme=light]) #uniOverview .uni-note h4,:host([theme=light]) #uniOverview .uni-note b{color:#8a4b24}
:host([theme=light]) #uniOverview .uni-difference p{color:#0D2137}
:host([theme=light]) #uniOverview #uniPick{background:#fff;color:#0D2137;border:1px solid rgba(13,33,55,.16)}
@media(max-height:730px){#uniOverview header,#uniOverview footer{padding:9px 18px}#uniOverview aside{padding:18px}#uniOverview nav{padding:6px 10px}#uniOverview nav button{padding:8px}}
@media(max-width:760px){#uniOverview article{display:flex;flex-direction:column}#uniOverview nav{display:none}#uniOverview label[for=uniPick]{display:block;margin:10px 14px;color:#9cbdcf}#uniOverview #uniPick{display:block;width:calc(100% - 28px);margin:0 14px 8px}#uniOverview aside{padding:16px}#uniOverview header,#uniOverview footer{padding:12px}:host([theme=light]) #uniOverview label[for=uniPick]{color:#1c4c64}}
@media(max-width:480px){#uniOverview header{gap:7px;padding:12px 9px;font-size:16px}#uniOverview #uniOverviewBtn,#uniOverview #uniClose{padding:8px;font-size:13px}}
`;

  function currentModule() {
    const pressed = host.shadowRoot && host.shadowRoot.querySelector('#modules button[aria-pressed=true]');
    if (pressed) return pressed.textContent === 'Univariate';
    const raw = new URLSearchParams(location.search).get('module') || '';
    return raw === 'univariate' || raw === '';
  }

  function boot() {
    const root = host.shadowRoot;
    if (!root || root.getElementById('uniOverview')) return !!root;
    const style = document.createElement('style');
    style.textContent = CSS;
    root.append(style);

    const dialog = document.createElement('dialog');
    dialog.id = 'uniOverview';
    dialog.setAttribute('aria-labelledby', 'uniTitle');
    dialog.innerHTML = '<header><span id="uniTitle">Univariate</span><button type="button" id="uniOverviewBtn" aria-pressed="true">Overview</button><button type="button" id="uniClose" autofocus>Close ×</button></header><article><nav id="uniNav" aria-label="Univariate views"><div class="uni-offer">What’s included</div></nav><label for="uniPick">What’s included</label><select id="uniPick"><option>Module overview</option></select><aside id="uniBody" tabindex="0" aria-label="Module details" aria-live="polite"></aside></article><video id="uniClip" controls playsinline hidden></video><footer><a id="uniMore" target="_blank" rel="noopener">Full module page ↗</a><button type="button" id="uniDemo" hidden>Try demo</button><span id="uniNotice"></span><button type="button" id="uniWatch" hidden>▶ Watch demo</button></footer>';
    root.append(dialog);

    const $ = (id) => root.getElementById(id);
    const nav = $('uniNav');
    const pick = $('uniPick');
    const body = $('uniBody');
    const overviewBtn = $('uniOverviewBtn');
    let group;
    let previousOverflow = '';
    const buttons = [];

    FEATURES.forEach((feature) => {
      if (!group || group.label !== feature.group) {
        const heading = document.createElement('h3');
        heading.textContent = feature.group;
        nav.append(heading);
        group = document.createElement('optgroup');
        group.label = feature.group;
        pick.append(group);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = feature.label;
      button.setAttribute('aria-pressed', 'false');
      nav.append(button);
      buttons.push(button);
      group.append(new Option(feature.label));
    });

    function endFilm() {
      const clip = $('uniClip');
      clip.pause();
      clip.removeAttribute('src');
      clip.load();
      clip.hidden = true;
      dialog.querySelector('article').hidden = false;
      $('uniWatch').textContent = '▶ Watch demo';
    }

    function choose(index) {
      endFilm();
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i + 1 === index)));
      pick.selectedIndex = index;
      body.innerHTML = index === 0 ? INTRO : FEATURES[index - 1].html;
      body.scrollTop = 0;
      overviewBtn.setAttribute('aria-pressed', index === 0 ? 'true' : 'false');
    }

    buttons.forEach((button, i) => {
      button.onclick = () => choose(i + 1);
    });
    pick.onchange = () => choose(pick.selectedIndex);
    overviewBtn.onclick = () => {
      choose(0);
      overviewBtn.focus();
    };

    function closeUni() {
      if (dialog.open) dialog.close();
    }

    function openUni() {
      const cfg = window.StatisticoCoreConfig || {};
      choose(0);
      $('uniMore').href = root.getElementById('launch').dataset.url;
      $('uniDemo').hidden = !(cfg.demos && cfg.demos.univariate);
      $('uniWatch').hidden = !(cfg.videos && cfg.videos.univariate);
      $('uniNotice').textContent = '';
      previousOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      dialog.showModal();
      body.scrollTop = 0;
    }

    $('uniClose').onclick = closeUni;
    dialog.addEventListener('close', () => {
      endFilm();
      document.documentElement.style.overflow = previousOverflow;
      const launch = root.getElementById('launch');
      if (launch) launch.focus({ preventScroll: true });
    });
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeUni();
    });
    $('uniDemo').onclick = () => {
      const cfg = window.StatisticoCoreConfig || {};
      closeUni();
      if (typeof cfg.openDemo === 'function') cfg.openDemo('univariate');
      else if (cfg.demos && cfg.demos.univariate) location.href = cfg.demos.univariate;
    };
    $('uniMore').onclick = (event) => {
      const cfg = window.StatisticoCoreConfig || {};
      if (typeof cfg.openDemo === 'function' && (!cfg.pages || !cfg.pages.univariate)) {
        event.preventDefault();
        closeUni();
        cfg.openDemo('univariate');
      }
    };
    $('uniWatch').onclick = () => {
      const cfg = window.StatisticoCoreConfig || {};
      const clip = $('uniClip');
      if (!clip.hidden) {
        endFilm();
        return;
      }
      dialog.querySelector('article').hidden = true;
      clip.hidden = false;
      $('uniWatch').textContent = '← Back to overview';
      clip.replaceChildren();
      if (cfg.captions && cfg.captions.univariate) {
        const track = document.createElement('track');
        track.kind = 'captions';
        track.srclang = 'en';
        track.label = 'English';
        track.src = cfg.captions.univariate;
        clip.append(track);
      }
      clip.src = cfg.videos.univariate;
      clip.play().catch(() => {
        if (!clip.hidden && dialog.open) {
          endFilm();
          $('uniNotice').textContent = 'Video unavailable';
        }
      });
    };
    $('uniClip').onerror = () => {
      if (!$('uniClip').hidden && dialog.open) {
        endFilm();
        $('uniNotice').textContent = 'Video unavailable';
      }
    };

    const launch = root.getElementById('launch');
    const originalLaunch = launch.onclick;
    launch.onclick = function (event) {
      if (currentModule()) {
        openUni();
        return;
      }
      if (typeof originalLaunch === 'function') originalLaunch.call(this, event);
    };

    const modules = root.getElementById('modules');
    const observer = new MutationObserver(() => {
      if (!currentModule()) closeUni();
      bindPlay();
    });
    observer.observe(modules, { childList: true, subtree: true, attributes: true });
    observer.observe(root.getElementById('visual'), { childList: true, subtree: true });

    function bindPlay() {
      const play = root.getElementById('play');
      if (!play || play.dataset.uniBound) return;
      play.dataset.uniBound = '1';
      const original = play.onclick;
      play.onclick = function (event) {
        if (currentModule()) {
          openUni();
          if (!$('uniWatch').hidden) $('uniWatch').click();
          return;
        }
        if (typeof original === 'function') original.call(this, event);
      };
    }
    bindPlay();

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && dialog.open) {
        event.preventDefault();
        closeUni();
      }
    });

    window.StatisticoUnivariateOverview = { open: openUni, choose, dialog };
    return true;
  }

  if (!boot()) {
    const wait = new MutationObserver(() => {
      if (boot()) wait.disconnect();
    });
    wait.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
