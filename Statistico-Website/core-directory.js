(() => {
  const host = document.querySelector('statistico-core');
  if (!host || host.shadowRoot) return;
  const cfg = window.StatisticoCoreConfig || {};
  const pages = window.StatisticoCoreModuleCopy || [];
  const root = host.attachShadow({ mode: 'open' });

  const names = ['Explore & summarize', 'Multivariate exploration', 'Compare groups & conditions', 'Model outcomes', 'Data & reporting'];
  const groups = [
    [['Univariate', 'univariate'], ['Correlations', 'correlation']],
    [['PCA', 'pca'], ['Factor Analysis', 'factor-analysis'], ['Hierarchical Clustering', 'hierarchical'], ['K-means', 'k-means']],
    [['Independent Groups', 'independent-means'], ['Paired / Repeated', 'paired-repeated'], ['ANOVA', 'anova'], ['Contingency Tables', 'contingency-tables'], ['Meta-analysis', 'meta-analysis']],
    [['Linear Regression', 'linear-regression'], ['Logistic Regression', 'logistic-regression'], ['Mixed Models', 'mixed-models']],
    [['Prepare Data', 'data-manipulation'], ['Data Sampling', 'sampling'], ['Publication Tables', 'publication-tables']]
  ];
  const ids = pages.map((page) => page.id);
  const pageById = Object.fromEntries(pages.map((page) => [page.id, page]));
  const videos = cfg.videos || {};
  const posters = cfg.posters || {};
  const blue = '#76dbff';
  const gold = '#ffbc8c';
  const muted = '#4b6982';
  const path = (d, c = blue, w = 3, extra = '') => '<path d="' + d + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" fill="none" ' + extra + '/>';
  const dot = (x, y, c = gold, r = 4) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
  const rect = (x, y, w, h, c = blue) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3" fill="' + c + '"/>';
  const seq = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const svg = (s, b = '0 0 360 150') => '<svg viewBox="' + b + '" aria-hidden="true">' + s + '</svg>';
  const icons = [
    path('M6 62H92M14 61V42H29V61M30 61V23H45V61M46 61V29H61V61M62 61V46H77V61', blue, 2.6) + path('M7 53C25 50 20 9 40 9S58 45 90 51', gold),
    path('M10 39H90M48 7V68', muted, 2) + path('M48 39L79 11L70 13M79 11L77 20M48 39L17 17L25 17M17 17L18 25M48 39L81 56L73 57M81 56L77 49') + dot(48, 39),
    seq(3, (i) => { const x = 20 + i * 29, y = [38, 21, 30][i]; return path('M' + x + ' ' + (y - 13) + 'v13m-10 0h20v18h-20zM' + x + ' ' + (y + 18) + 'v10', blue, 2.5) + path('M' + (x - 10) + ' ' + (y + 8) + 'h20', gold); }),
    seq(9, (i) => dot(10 + i * 9, 58 - i * 5 + Math.sin(i * 3.6) * 9, gold, 3)) + path('M6 61L91 10'),
    path('M12 10H84V62H12ZM12 25H84M12 43H84M36 10V62M59 10V62', blue, 2.6) + path('M43 34L47 38L55 29', gold)
  ];

  function chart(id) {
    const axes = path('M17 10V135H347', muted, 1.5);
    const line = path('M20 122L334 28');
    const scatter = seq(26, (i) => dot(26 + i * 11, 112 - i * 3 + Math.sin(i * 7) * 17, blue, 3.5));
    switch (id) {
      case 'univariate': return axes + [15, 36, 73, 104, 93, 65, 40, 24, 16, 9, 6, 3].map((h, i) => rect(25 + i * 26, 134 - h, 22, h, i > 8 ? gold : '#3299be')).join('') + path('M20 129C52 121 62 23 110 23S162 117 331 131', gold);
      case 'correlation': return axes + scatter + line;
      case 'pca': return path('M180 6V144M12 75H348', muted, 1.5) + seq(24, (i) => dot(180 + 119 * Math.sin(i * 5), 75 + 45 * Math.cos(i * 4), muted, 3)) + path('M180 75L300 18l-12 1m12-1-7 10M180 75L66 22l8 10M66 22l12 1M180 75L240 126l-3-10M240 126l-10-1') + dot(180, 75);
      case 'factor-analysis': return seq(3, (i) => seq(5, (j) => path('M' + (60 + 120 * i) + ' 29L' + (40 + 70 * j) + ' 121', i === j % 3 ? blue : muted, i === j % 3 ? 3 : 1))) + seq(3, (i) => dot(60 + 120 * i, 29, gold, 13)) + seq(5, (j) => rect(23 + j * 70, 115, 34, 19));
      case 'hierarchical': return path('M28 132V91H70V132M49 91V48H115V132M82 48V15H259V50M179 132V80H224V132M201 80V50H303V99M280 132V99H326V132') + path('M10 66H350', gold, 2, 'stroke-dasharray="5 5"');
      case 'k-means': return seq(3, (i) => seq(18, (j) => dot(66 + 114 * i + Math.sin(j * 8) * Math.sqrt(j) * 10, [96, 48, 94][i] + Math.cos(j * 3) * Math.sqrt(j) * 8, [blue, gold, '#80dbb7'][i], 4)));
      case 'independent-means': return axes + path('M55 98H185M55 88v20M185 88v20M155 44H305M155 34v20M305 34v20') + dot(120, 98, gold, 7) + dot(230, 44, gold, 7);
      case 'paired-repeated': case 'mixed-models': return axes + seq(10, (i) => path('M36 ' + (60 + 6 * i) + 'L176 ' + (75 + 27 * Math.sin(i)) + 'L321 ' + (18 + 7 * i), muted, 1.6)) + path('M36 87L176 78L321 50', gold);
      case 'anova': return axes + seq(3, (i) => { const x = 75 + i * 102, y = [85, 36, 60][i]; return path('M' + x + ' ' + (y - 24) + 'v24m-23 0h46v28h-46zM' + x + ' ' + (y + 28) + 'v17') + path('M' + (x - 23) + ' ' + (y + 13) + 'h46', gold); });
      case 'contingency-tables': case 'data-manipulation': return seq(24, (i) => rect(22 + (i % 6) * 53, 10 + 33 * Math.floor(i / 6), 48, 28, id === 'data-manipulation' ? ([5, 13, 20].includes(i) ? '#111e2d' : '#3d829f') : [blue, muted, '#225678', gold, '#4286ab'][i * 7 % 5]));
      case 'meta-analysis': return path('M180 5V145', muted, 2) + seq(5, (i) => { const x = 135 + 50 * Math.sin(i * 4); return path('M' + (x - 78) + ' ' + (16 + i * 22) + 'h156', blue, 2) + rect(x - 5, 11 + i * 22, 10, 10, blue); }) + path('M114 132L146 123L178 132L146 141Z', gold);
      case 'linear-regression': return axes + scatter + line + path('M20 115L334 63', gold, 2, 'stroke-dasharray="6 5"') + dot(327, 120, gold, 6);
      case 'logistic-regression': return axes + path('M18 129C184 129 131 14 340 14') + path('M17 72H177V135', gold, 2, 'stroke-dasharray="5 5"') + dot(177, 72);
      case 'sampling': return axes + seq(6, (i) => rect(30 + i * 53, 134 - [80, 116, 45, 73, 99, 56][i], 19, [80, 116, 45, 73, 99, 56][i]) + rect(50 + i * 53, 134 - [74, 109, 56, 80, 97, 53][i], 17, [74, 109, 56, 80, 97, 53][i], gold));
      default: return rect(15, 9, 330, 22, '#347faa') + seq(5, (i) => rect(20, 43 + i * 20, 65 + (i % 3) * 22, 6, muted) + rect(171, 43 + i * 20, 51, 6, blue) + rect(269, 43 + i * 20, 51, 6, i === 4 ? gold : blue));
    }
  }

  function scatter(u) {
    const rho = 0.58 + 0.30 * u;
    const pts = Array.from({ length: 68 }, (_, i) => {
      const a = i * 2.39996323, r = Math.sqrt((i + 0.5) / 68);
      const x = r * Math.cos(a), y = r * Math.sin(a);
      return [181 + 155 * x, 74 - 58 * (rho * x + Math.sqrt(1 - rho * rho) * y)];
    });
    const xs = pts.map((p) => p[0]);
    const mean = (k) => pts.reduce((v, p) => v + p[k], 0) / pts.length;
    const mx = mean(0), my = mean(1);
    const slope = pts.reduce((v, [x, y]) => v + (x - mx) * (y - my), 0) / xs.reduce((v, x) => v + (x - mx) ** 2, 0);
    const fit = (x) => my + slope * (x - mx);
    const lo = Math.min(...xs), hi = Math.max(...xs);
    return path('M' + lo + ' ' + fit(lo) + 'L' + hi + ' ' + fit(hi), gold, 2.5) + pts.map(([x, y], i) => dot(x, y, i % 8 ? blue : gold, 3.7)).join('');
  }

  function art(id, u) {
    const axes = path('M12 9V139H350', muted, 1.6);
    const v = 60 + 30 * u;
    switch (id) {
      case 'univariate': {
        const y = (x) => 134 - 111 * Math.exp(-(((x - 111 - 18 * u) / (x < 111 + 18 * u ? 52 : 87 + 11 * u)) ** 2));
        return axes + seq(13, (i) => { const h = y(31 + i * 25); return rect(20 + i * 25, h + 7, 21, 132 - h, i > 9 ? gold : '#399ec1'); }) + path('M' + Array.from({ length: 81 }, (_, i) => (19 + i * 4) + ',' + y(19 + i * 4)).join('L'), gold, 4);
      }
      case 'correlation': return axes + scatter(u);
      case 'pca': return path('M180 6V144M12 75H348', muted, 1.5) + seq(35, (i) => dot(180 + 130 * Math.sin(i * 5), 75 + 38 * Math.cos(i * 4) - 19 * u * Math.sin(i * 5), muted, 3)) + seq(4, (i) => { const a = [-21, 164, 25, -132][i] + u * 8; return '<g transform="translate(180 75) rotate(' + a + ')">' + path('M0 0H' + (106 - i * 13) + 'l-8 -5m8 5l-8 5', i % 2 ? blue : gold) + '</g>'; });
      case 'factor-analysis': return seq(3, (i) => seq(6, (k) => path('M' + (70 + i * 110) + ' 24L' + (34 + k * 58) + ' 121', k % 3 === i ? gold : muted, k % 3 === i ? 3 + 1.5 * u : 1, 'opacity="' + (i === k % 3 ? 1 : 0.5) + '"')) + dot(70 + i * 110, 24, blue, 13)) + seq(6, (i) => rect(22 + i * 58, 114, 24, 19));
      case 'hierarchical': return chart(id).replace('M10 66H350', 'M10 ' + v + 'H350');
      case 'k-means': return seq(3, (i) => { const x = 67 + i * 112, y = [94, 43, 94][i], r = 1 + u * 0.22; return seq(21, (k) => dot(x + Math.sin(k * 8) * Math.sqrt(k) * 9 * r, y + Math.cos(k * 3) * Math.sqrt(k) * 7 * r, [blue, gold, '#88dfbd'][i], 3.4)) + path('M' + (x - 7) + ' ' + y + 'h14m-7 -7v14', 'white'); });
      case 'independent-means': return axes + seq(2, (i) => { const x = 115 + 120 * i + (2 * i - 1) * u * 18, y = 43 + 58 * i; return path('M' + (x - v) + ' ' + y + 'h' + 2 * v + 'm0 -8v16m-' + 2 * v + ' -16v16') + dot(x, y, gold, 7); });
      case 'paired-repeated': return axes + seq(12, (i) => path('M44 ' + (45 + 7 * i) + 'L300 ' + (74 + 32 * Math.sin(i) + 22 * u), i % 3 ? blue : gold, 2) + dot(44, 45 + 7 * i, blue) + dot(300, 74 + 32 * Math.sin(i) + 22 * u, gold));
      case 'anova': return axes + seq(3, (i) => { const x = 75 + i * 102, y = [85, 41, 65][i] + u * [10, -10, 14][i]; return path('M' + x + ' ' + (y - 24) + 'v24m-23 0h46v28h-46zM' + x + ' ' + (y + 28) + 'v17') + path('M' + (x - 23) + ' ' + (y + 13) + 'h46', gold); });
      case 'contingency-tables': return seq(24, (i) => '<g opacity="' + (0.65 + 0.34 * Math.cos(i + u * 2)) + '">' + rect(22 + (i % 6) * 53, 10 + 33 * Math.floor(i / 6), 48, 28, [blue, muted, '#225678', gold, '#4286ab'][i * 7 % 5]) + '</g>');
      case 'meta-analysis': return path('M180 5V145', muted, 2) + seq(5, (i) => { const x = 135 + 50 * Math.sin(i * 2); return path('M' + (x - 78) + ' ' + (16 + i * 22) + 'h156', blue, 2) + rect(x - 5, 11 + i * 22, 10, 10, i === Math.round(2 + 2 * u) ? gold : blue); }) + path('M' + (106 + 12 * u) + ' 132l32 -10l32 10l-32 10Z', gold);
      case 'linear-regression': return axes + seq(25, (i) => dot(26 + i * 11, 112 - i * 3 + Math.sin(i * 7) * 17, blue, 3.5)) + path('M20 114L334 29', muted, 2, 'stroke-dasharray="6 5"') + path('M20 ' + (112 - 5 * u) + 'L334 ' + (42 + 12 * u), gold) + dot(327, 72 + 54 * u, gold, 6);
      case 'logistic-regression': { const t = 175 + 45 * u, y = 132 - 116 / (1 + Math.exp(-(t - 175) / 30)); return axes + path('M' + Array.from({ length: 81 }, (_, i) => [20 + i * 4, 132 - 116 / (1 + Math.exp(-(20 + i * 4 - 175) / 30))].join(',')).join('L')) + path('M12 ' + y + 'H' + t + 'V138', gold, 2, 'stroke-dasharray="5 5"') + dot(t, y, gold, 6); }
      case 'mixed-models': return axes + seq(8, (i) => path('M36 ' + (96 + 4 * (i - 4) * (1 + u * 0.5)) + 'L321 ' + (46 + Math.cos(i) * 26 * (1 + u * 0.4)), muted, 2)) + path('M36 96L321 46', gold, 4);
      case 'data-manipulation': return chart(id) + seq(3, (i) => { const k = [5, 13, 20][i]; return path('M' + (33 + (k % 6) * 53) + ' ' + (17 + 33 * Math.floor(k / 6)) + 'l20 14m0 -14l-20 14', gold, 2.6, 'opacity="' + (0.64 + u * 0.34) + '"'); });
      case 'sampling': return axes + seq(6, (i) => { const h = [80, 116, 45, 73, 99, 56][i], z = h + Math.sin(i * 4) * (0.7 + u) * 12; return rect(30 + i * 53, 134 - h, 19, h) + rect(50 + i * 53, 134 - z, 17, z, gold); });
      default: return chart(id) + rect(13, 39 + Math.round(2 + 2 * u) * 20, 330, 2, gold);
    }
  }

  root.innerHTML = `
<style>
*{box-sizing:border-box}
:host{margin:0;color:#eff6ff;background:#091421;font:15px/1.45 Inter,'Segoe UI',Tahoma,sans-serif;min-height:0;display:flex;flex-direction:column;flex:1 1 auto;isolation:isolate;position:relative}
:host::before{content:'';position:absolute;inset:0 0 auto;height:540px;z-index:-1;background:linear-gradient(#81beee10 1px,transparent 1px),linear-gradient(90deg,#81beee10 1px,transparent 1px),radial-gradient(ellipse at 80% 5%,#23415d,transparent 55%),radial-gradient(ellipse at 0 5%,#513b37,transparent 38%);background-size:32px 32px,32px 32px,auto,auto;mask-image:linear-gradient(black,transparent)}
main{width:min(1130px,95%);margin:auto;padding:0;flex:1 1 auto;display:flex;flex-direction:column}
.intro-slot{display:grid;align-items:center;min-height:108px;padding:13px 0 15px}
.intro-slot h1{margin:0;font-size:clamp(27px,2.75vw,38px);font-weight:740;line-height:1.13;letter-spacing:-.032em}
.intro-slot .lead{max-width:91ch;margin:7px 0 0;color:#bdcedd;font-size:16px;line-height:1.45}
.bar{display:flex;align-items:center;gap:16px;margin:0 auto 13px;font-size:14px;color:#b8ccdf;max-width:1060px;width:100%}
.bar a{margin-left:auto;color:#9edcff;text-decoration:none}
button{font:inherit;color:inherit;cursor:pointer;background:none;border:0}
button:focus-visible,a:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #ffca91;outline-offset:3px}
#all{border:1px solid #58738b;border-radius:20px;padding:5px 14px;color:#e2f2ff;background:#11273c}
#cards{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:15px;max-width:1060px;margin:0 auto;width:100%}
#cards button{border:1px solid #344e66;border-radius:16px;position:relative;background:linear-gradient(135deg,#1a3047,#0e1f32);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;font-weight:650;font-size:16px;line-height:1.23;height:clamp(146px,19vh,182px)}
#cards button:hover,#cards button[aria-pressed=true]{border-color:#75d4ff;background:radial-gradient(ellipse at top,#245171,#10283e)}
#cards button[aria-pressed=true]{box-shadow:inset 0 0 0 1px #75d4ff}
#cards button[aria-pressed=true]:after{content:'✓';position:absolute;right:10px;top:6px;color:#8ae3ff}
#cards svg{width:86px;height:60px}
#cards span{min-height:2.5em;display:grid;place-items:center;text-align:center}
#lower{margin-top:66px;background:#0b1927;border:1px solid rgb(117 212 255 / .60);border-radius:16px;display:grid;grid-template-columns:24% minmax(0,1fr);min-height:245px;max-width:1060px;width:100%;margin-left:auto;margin-right:auto;position:relative}
#modules{background:#14283b;border-radius:15px 0 0 15px;display:flex;flex-direction:column;justify-content:flex-start;padding:15px 12px;gap:3px;border-right:1px solid #294357}
#modules button{display:flex;align-items:center;justify-content:space-between;text-align:left;border:0;border-left:3px solid transparent;background:transparent;border-radius:5px;padding:8px 10px;font-size:14px;min-height:39px;color:#bfd1df;font-weight:500}
#modules button:after{content:'›';color:#7792a9;margin-left:4px}
#modules button:hover{background:#172b3e;color:white}
#modules button[aria-pressed=true]{background:#23455f;border-left-color:#71c8f6;color:#fff;font-weight:650}
.visuals{display:grid;grid-template-columns:1fr 1fr 2.2fr;align-items:center;gap:4%;padding:18px 20px;min-width:0}
.visuals.no-video{grid-template-columns:1fr 2.4fr}
.visuals button{padding:0;background:transparent;border:0;color:#d1e7f5;font:600 14px/1.4 inherit;min-width:0}
.visuals button:not(#motion){width:86%;max-width:142px;justify-self:center}
.visuals button:not(#motion) svg,.visuals button:not(#motion) img{display:block;width:100%;border:1px solid #48667c;border-radius:10px;background:#102638;margin-bottom:8px;object-fit:cover;aspect-ratio:200/130}
.visuals button:not(#motion):hover{color:#8be2ff}
.visuals #motion{width:100%;max-width:360px;justify-self:center;position:relative}
.visuals #motion svg{display:block;width:100%;height:auto}
.visuals #motion.paused:after{content:'▶';position:absolute;top:12%;right:6%;color:white}
section{position:relative}
#wire{position:absolute;width:100%;height:100%;inset:0;pointer-events:none;overflow:visible}
[hidden]{display:none!important}
dialog{padding:0;border:1px solid rgba(255,255,255,.14);border-radius:18px;background:#1A212B;color:#e5eff7}
dialog::backdrop{background:#040f1bdd;backdrop-filter:blur(6px)}
#overview{width:min(1020px,94vw);max-height:92dvh;height:min(690px,92dvh);overflow:hidden}
#overview[open]{display:flex;flex-direction:column}
#overview header{display:flex;align-items:center;gap:12px;padding:16px 24px;background:#18384B;border-bottom:1px solid rgba(255,255,255,.14);font-size:23px;font-weight:700}
#overview #title{margin:0}
#overviewBtn{color:#ace5ff;border:1px solid #48768d;background:transparent;font-weight:600;padding:2px 10px;font-size:22px;border-radius:8px}
#overviewBtn:hover,#overviewBtn[aria-pressed=true]{background:#24516b;border-color:#73cff4;color:#fff}
#closeBtn{margin-left:auto;background:#203950;border:0;padding:8px 12px;border-radius:8px;color:#e5eff7}
#overview article{display:grid;grid-template-columns:235px 1fr;min-height:0;flex:1}
#topics{background:#18384B;padding:14px 12px;border-right:1px solid rgba(255,255,255,.14);overflow:auto}
#topics .offer{font-size:18px;font-weight:700;margin:6px 10px 14px;border-bottom:1px solid rgba(255,255,255,.14);padding-bottom:13px}
#topics h3{font-size:11px;letter-spacing:1.1px;text-transform:uppercase;color:#9cbdcf;margin:14px 10px 6px}
#topics button{display:block;width:100%;text-align:left;background:none;border:0;border-left:3px solid transparent;padding:10px;color:#e5eff7}
#topics button[aria-pressed=true]{border-color:rgb(120,200,255);background:#214762;color:#fff;font-weight:650}
#topics button[aria-pressed=true]:after{content:'›';float:right;color:#81dfff}
#overview label[for=pick]{display:none}
#pick{display:none}
#copy{padding:24px 30px;overflow:auto;min-width:0}
#copy h2{margin:0 0 8px;font-size:clamp(21px,2.1vw,28px);line-height:1.2}
#copy h4{font-size:16px;color:#83dcfa;margin:20px 0 5px}
#copy p,#copy li{color:#c3d4e1}
#copy ul{padding-left:20px}
#copy li{margin-bottom:12px}
#copy .note{margin-top:20px;border-left:3px solid rgb(255,165,120);background:#122639;border-radius:6px;padding:14px 18px}
#copy .note h4{color:#ffc19a;margin:0 0 8px}
#copy .story{max-width:64ch}
#copy .story:before{content:"";display:block;width:54px;height:3px;border-radius:3px;background:rgb(255,165,120);margin-bottom:18px}
#copy .story h2{font-size:clamp(26px,3vw,36px);letter-spacing:-.035em}
#copy .lead{font-size:1.18em;font-weight:550;color:#a8e6ff}
#copy .difference{margin:20px 0 0;padding:2px 0 2px 16px;border-left:3px solid rgb(255,165,120)}
#copy .difference b{display:block;color:#ffc49e;font-size:13px}
#copy .difference p{margin:6px 0 0}
#film{width:min(780px,94vw)}
#film header,#finder header{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;background:#18384B}
#film video{width:100%;max-height:76vh;background:#000;display:block}
#finder{width:min(650px,94vw)}
#search{display:block;width:calc(100% - 40px);margin:16px 20px 4px;padding:12px;background:#081725;color:white;border:1px solid #49718a;border-radius:8px;font:inherit}
#matches{overflow:auto;padding:0 20px 20px;max-height:60dvh}
#matches h3{margin:12px 0 6px;font-size:13px;color:#9cbdcf}
#matches button{display:block;width:100%;text-align:left;background:#13283b;margin:2px 0;padding:10px 12px;border-radius:8px}
#matches button:hover{background:#255577}
:host([theme=light]){background:#f4f8fc;color:#182e46}
:host([theme=light])::before{opacity:.2}
:host([theme=light]) #cards button,:host([theme=light]) #all{background:#fff;color:#183d55;border-color:#a4c1d3}
:host([theme=light]) #cards button[aria-pressed=true]{background:#d4ecfa;border-color:#157fa4;color:#104965}
:host([theme=light]) .bar,:host([theme=light]) .bar a,:host([theme=light]) .intro-slot .lead{color:#1c4c64}
:host([theme=light]) .intro-slot h1{color:#0d2137}
:host([theme=light]) #lower{background:#fff;border-color:#5296b6}
:host([theme=light]) #modules{background:#e4eff6;border-color:#bed5e1}
:host([theme=light]) #modules button{color:#183d55}
:host([theme=light]) #modules button[aria-pressed=true]{background:#d4ecfa;color:#104965}
:host([theme=light]) :is(#cards svg,#motion svg,#read svg,#play svg){filter:brightness(.66)}
:host([theme=light]) .visuals button{color:#183d55}
:host([theme=light]) #overview,:host([theme=light]) #film,:host([theme=light]) #finder{background:#fff;color:#0D2137;border-color:rgba(13,33,55,.16)}
:host([theme=light]) #overview header,:host([theme=light]) #topics,:host([theme=light]) #film header,:host([theme=light]) #finder header{background:#E8EEF4;color:#0D2137}
:host([theme=light]) #closeBtn,:host([theme=light]) #filmClose,:host([theme=light]) #finderClose,:host([theme=light]) #matches button{background:#fff;color:#0D2137;border:1px solid rgba(13,33,55,.16)}
:host([theme=light]) #topics button{color:#0D2137}
:host([theme=light]) #topics button[aria-pressed=true]{background:#d4ecfa;color:#104965}
:host([theme=light]) #overviewBtn{color:#0E8A8A;border-color:#5296b6}
:host([theme=light]) #overviewBtn:hover,:host([theme=light]) #overviewBtn[aria-pressed=true]{background:#d4ecfa;border-color:#157fa4;color:#104965}
:host([theme=light]) #pick{background:#fff;color:#0D2137;border:1px solid rgba(13,33,55,.16)}
:host([theme=light]) #copy h2,:host([theme=light]) #copy li b{color:#0D2137}
:host([theme=light]) #copy p,:host([theme=light]) #copy li{color:#1c4c64}
:host([theme=light]) #copy .lead{color:#0E8A8A}
:host([theme=light]) #copy .difference b,:host([theme=light]) #copy .note h4{color:#8a4b24}
:host([theme=light]) #search{background:#fff;color:#0D2137}
@media(max-height:760px) and (min-width:930px){.intro-slot{min-height:0;padding:6px 0 8px}.intro-slot h1{font-size:28px}#cards button{height:128px}#lower{margin-top:36px;min-height:220px}}
@media(max-width:929px){#cards{gap:7px}#cards button{font-size:13px}#lower{grid-template-columns:30% 1fr}.visuals{gap:3%;padding:14px}}
@media(max-width:740px){.bar span{display:none}#cards{display:flex;overflow-x:auto;gap:8px}#cards button{flex:none;width:135px;height:119px}#lower{grid-template-columns:1fr;margin-top:26px}#modules{border-radius:15px 15px 0 0;border-right:0;border-bottom:1px solid #294357;flex-direction:row;flex-wrap:wrap}#modules button{width:auto}#modules button:after{display:none}.visuals,.visuals.no-video{grid-template-columns:1fr 1fr;padding:14px}#motion{grid-column:1/-1}#overview article{display:flex;flex-direction:column}#topics{display:none}#overview label[for=pick]{display:block;margin:10px 14px}#pick{display:block;width:calc(100% - 28px);margin:0 14px 8px}#copy{padding:16px}#overview header{padding:12px 9px;font-size:16px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
@media(min-width:1440px){.intro-slot{min-height:127px}main{width:min(1240px,95%)}#cards,#lower,.bar{max-width:1160px}}
</style>
<main>
  <div class="intro-slot"><h1>Core statistical analysis</h1><p class="lead">Explore distributions and correlations, find multivariate patterns, compare groups and conditions, and model outcomes. Prepare data, draw samples, and create publication tables.</p></div>
  <div class="bar"><button id="all" aria-haspopup="dialog">All modules</button><span>17 modules in 5 families</span><a href="https://statistico.live/Statistico-Website/explore.html">Find the right analysis ↗</a></div>
  <section>
    <nav id="cards" aria-label="Analysis family"></nav>
    <div id="lower">
      <nav id="modules" aria-label="Modules"></nav>
      <div class="visuals">
        <button type="button" id="read"></button>
        <button type="button" id="play"></button>
        <button type="button" id="motion"></button>
      </div>
    </div>
    <svg id="wire" aria-hidden="true"></svg>
  </section>
</main>
<dialog id="overview" aria-labelledby="title"><header><span id="title"></span><button type="button" id="overviewBtn" aria-label="Return to introduction" title="Return to introduction">⌂</button><button type="button" id="closeBtn">Close ×</button></header><article><nav id="topics" aria-label="Module features"></nav><label for="pick">What’s included</label><select id="pick"></select><aside id="copy" tabindex="0" aria-label="Module details" aria-live="polite"></aside></article></dialog>
<dialog id="film" aria-labelledby="movieTitle"><header><span id="movieTitle"></span><button type="button" id="filmClose">Close ×</button></header><video id="clip" controls playsinline></video></dialog>
<dialog id="finder" aria-label="All modules"><header>All modules<button type="button" id="finderClose">Close ×</button></header><input type="search" placeholder="Search modules" aria-label="Search modules" id="search"><div id="matches"></div></dialog>
`;

  const $ = (id) => root.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let family = 0;
  let last = [0, 0, 0, 0, 0];
  let current = '';
  let paused = reduced.matches;
  let phase = 0;
  let prev = 0;
  let previousOverflow = '';
  const mem = groups.map(() => 0);

  function moduleName(id) {
    const row = groups.flat().find((item) => item[1] === id);
    return (pageById[id] && pageById[id].name) || (row && row[0]) || id;
  }

  function select(f, i, write = true) {
    family = f;
    last[f] = i;
    mem[f] = i;
    const id = groups[f][i][1];
    if (write && id !== current) {
      const u = new URL(location.href);
      u.hash = '';
      u.searchParams.set('module', cfg.keys?.[id] || (id === 'linear-regression' ? 'regression' : id));
      if (location.protocol === 'file:') location.hash = id;
      else history.pushState(history.state, '', u);
    }
    render();
  }

  function route() {
    const hash = location.hash.slice(1);
    const legacy = hash === 'analytics-modules' || hash === 'module-cap-section' || hash === 'home' || hash === 'breadcrumb';
    const raw = (!legacy && groups.flat().some((d) => d[1] === hash)) ? hash : new URLSearchParams(location.search).get('module');
    const key = Object.keys(cfg.keys || {}).find((k) => cfg.keys[k] === raw) || cfg.aliases?.[raw] || raw;
    root.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
    for (let f = 0; f < 5; f++) {
      const i = groups[f].findIndex((d) => d[1] === (key === 'regression' ? 'linear-regression' : key));
      if (i >= 0) {
        select(f, i, false);
        if (legacy) host.scrollIntoView({ block: 'start' });
        return;
      }
    }
    select(0, 0, false);
    if (legacy) host.scrollIntoView({ block: 'start' });
  }

  names.forEach((name, f) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = svg(icons[f], '0 0 96 74') + '<span>' + name.replace(' & ', ' &amp;<br>').replace('Model outcomes', 'Model<br>outcomes').replace('Multivariate exploration', 'Multivariate<br>exploration') + '</span>';
    button.onclick = () => { select(f, last[f]); if (innerWidth <= 740) $('lower').scrollIntoView({ block: 'nearest' }); };
    $('cards').append(button);
  });

  function paint() {
    $('motion').innerHTML = svg(art(current, Math.sin(phase)));
  }

  function syncMotion() {
    $('motion').classList.toggle('paused', paused);
    $('motion').setAttribute('aria-label', (paused ? 'Resume ' : 'Pause ') + moduleName(current) + ' animation');
  }

  function render() {
    const id = groups[family][last[family]][1];
    current = id;
    const name = moduleName(id);
    Array.from($('cards').children).forEach((el, k) => el.setAttribute('aria-pressed', String(k === family)));
    $('modules').replaceChildren(...groups[family].map((row, n) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = row[0];
      button.setAttribute('aria-pressed', String(row[1] === id));
      button.onclick = () => { select(family, n); $('modules').children[n].focus({ preventScroll: true }); };
      return button;
    }));
    const hasVideo = !!videos[id];
    $('play').hidden = !hasVideo;
    root.querySelector('.visuals').classList.toggle('no-video', !hasVideo);
    $('read').setAttribute('aria-label', 'Explore module — ' + name);
    $('read').innerHTML = svg(rect(0, 0, 200, 130, '#0e2031') + rect(0, 0, 200, 21, '#25455c') + rect(9, 8, 47, 5, blue) + rect(0, 22, 57, 108, '#19364c') + seq(6, (i) => rect(7, 31 + 15 * i, 42, 6, muted)) + rect(67, 32, 92, 6, '#cce6f3') + seq(7, (i) => rect(67, 47 + 9 * i, 111 - (i % 3) * 11, 3, muted)) + rect(67, 110, 100, 4, gold), '0 0 200 130') + 'Explore module';
    if (hasVideo) {
      $('play').setAttribute('aria-label', 'Watch video — ' + name);
      if (posters[id]) {
        $('play').innerHTML = '<img alt="" src="' + posters[id] + '">Watch video';
      } else {
        $('play').innerHTML = svg('<g opacity=".5" transform="translate(0 14) scale(.55 .67)">' + art(id, 0) + '</g>' + dot(100, 65, gold, 24) + '<path d="M94 54L111 65L94 76Z" fill="#14293b"/>' + rect(10, 118, 180, 3, muted) + rect(10, 118, 55, 3, gold), '0 0 200 130') + 'Watch video';
      }
    }
    phase = 0;
    paint();
    syncMotion();
    wire();
  }

  function wire() {
    const line = $('wire');
    const section = line.parentElement;
    const box = section.getBoundingClientRect();
    line.innerHTML = '';
    line.setAttribute('viewBox', '0 0 ' + box.width + ' ' + box.height);
    if (innerWidth <= 740) return;
    const card = $('cards').children[family].getBoundingClientRect();
    const x = card.left + card.width / 2 - box.left;
    const y = card.bottom - box.top;
    const end = $('lower').getBoundingClientRect().top - box.top;
    line.innerHTML = path('M' + x + ' ' + y + ' V' + end, blue, 1.6) + dot(x, end, blue, 3);
  }

  function show(index) {
    const page = pageById[current];
    $('copy').innerHTML = index ? page.features[index - 1].body : '<section class="story">' + page.intro + '</section>';
    $('copy').scrollTop = 0;
    $('pick').selectedIndex = index;
    $('overviewBtn').setAttribute('aria-pressed', index ? 'false' : 'true');
    $('topics').querySelectorAll('button').forEach((button, k) => button.setAttribute('aria-pressed', String(k === index - 1)));
  }

  function explore() {
    const page = pageById[current];
    const nav = $('topics');
    $('title').textContent = page.name;
    nav.innerHTML = '<div class="offer">What’s included</div>';
    $('pick').innerHTML = '<option>Module overview</option>';
    let group;
    page.features.forEach((feature, n) => {
      if (!group || group.label !== feature.group) {
        const heading = document.createElement('h3');
        heading.textContent = feature.group;
        nav.append(heading);
        group = document.createElement('optgroup');
        group.label = feature.group;
        $('pick').append(group);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = feature.title;
      button.onclick = () => show(n + 1);
      nav.append(button);
      group.append(new Option(feature.title));
    });
    previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    show(0);
    $('overview').showModal();
    nav.scrollTop = 0;
  }

  function openFilm() {
    if (!videos[current]) return;
    const clip = $('clip');
    $('movieTitle').textContent = moduleName(current);
    clip.pause();
    clip.removeAttribute('src');
    clip.load();
    if (cfg.captions?.[current]) {
      const track = document.createElement('track');
      track.kind = 'captions';
      track.srclang = 'en';
      track.label = 'English';
      track.src = cfg.captions[current];
      clip.append(track);
    }
    clip.src = videos[current];
    previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    $('film').showModal();
    clip.play().catch(() => {});
  }

  function closeFilm() {
    const clip = $('clip');
    clip.pause();
    clip.removeAttribute('src');
    clip.load();
    if ($('film').open) $('film').close();
  }

  function search() {
    const list = $('matches');
    const q = $('search').value.trim().toLowerCase();
    list.replaceChildren();
    groups.forEach((group, f) => {
      const found = group.filter((row) => {
        const page = pageById[row[1]];
        return [names[f], row[0], row[1], ...(page ? page.features.map((feature) => feature.title) : [])].join(' ').toLowerCase().includes(q);
      });
      if (!found.length) return;
      const heading = document.createElement('h3');
      heading.textContent = names[f];
      list.append(heading);
      found.forEach((row) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = row[0];
        button.onclick = () => {
          $('finder').close();
          select(f, group.findIndex((item) => item[1] === row[1]));
          $('read').focus();
        };
        list.append(button);
      });
    });
    if (!list.children.length) list.textContent = 'No matching modules.';
  }

  $('read').onclick = explore;
  $('play').onclick = openFilm;
  $('motion').onclick = () => { paused = !paused; syncMotion(); };
  $('pick').onchange = () => show($('pick').selectedIndex);
  $('overviewBtn').onclick = () => { show(0); $('overviewBtn').focus(); };
  $('closeBtn').onclick = () => $('overview').close();
  $('filmClose').onclick = closeFilm;
  $('finderClose').onclick = () => $('finder').close();
  $('all').onclick = () => { $('search').value = ''; search(); $('finder').showModal(); $('search').focus(); };
  $('search').oninput = search;
  $('overview').addEventListener('close', () => {
    document.documentElement.style.overflow = previousOverflow;
    $('read').focus({ preventScroll: true });
  });
  $('film').addEventListener('close', () => {
    const clip = $('clip');
    clip.pause();
    clip.removeAttribute('src');
    clip.load();
    document.documentElement.style.overflow = previousOverflow;
    if (!$('play').hidden) $('play').focus({ preventScroll: true });
  });
  $('finder').addEventListener('close', () => $('all').focus({ preventScroll: true }));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = root.querySelector('dialog[open]');
    if (!open) return;
    event.preventDefault();
    if (open.id === 'film') closeFilm();
    else open.close();
  });

  function loop(t) {
    if (t - prev > 40) {
      if (!paused && !root.querySelector('dialog[open]') && !document.hidden) {
        phase += Math.min(65, t - prev) * Math.PI / 4000;
        paint();
      }
      prev = t;
    }
    requestAnimationFrame(loop);
  }

  window.addEventListener('popstate', route);
  window.addEventListener('resize', () => wire());
  document.addEventListener('visibilitychange', () => { if (document.hidden) prev = 0; });
  route();
  requestAnimationFrame(loop);
  window.StatisticoCoreDirectory = { explore, openFilm, select, current: () => current };
})();
