(()=>{
const host=document.querySelector('statistico-core')
if(!host||host.shadowRoot)return
const cfg=window.StatisticoCoreConfig||{}
const root=host.attachShadow({mode:'open'})
root.innerHTML="<style>\n*{box-sizing:border-box}:host{margin:0;color:#eff6ff;background:#091421;font:15px/1.45 Inter,'Segoe UI',Tahoma,sans-serif;min-height:0;display:flex;flex-direction:column;flex:1 1 auto}:host::before{content:'';position:absolute;inset:0 0 auto;height:540px;z-index:-1;background:linear-gradient(#81beee10 1px,transparent 1px),linear-gradient(90deg,#81beee10 1px,transparent 1px),radial-gradient(ellipse at 80% 5%,#23415d,transparent 55%),radial-gradient(ellipse at 0 5%,#513b37,transparent 38%);background-size:32px 32px,32px 32px,auto,auto;mask-image:linear-gradient(black,transparent)}header{background:#143643;border-bottom:1px solid #335664}.wrap,footer{max-width:1450px;width:100%;margin:auto;padding:0 3%;display:flex;align-items:center;gap:26px;height:66px;font-size:14px}a{color:inherit;text-decoration:none}a:hover{text-decoration:underline}.brand{letter-spacing:2px;margin-right:auto;font-weight:850;font-size:19px;line-height:1.1}.brand small{display:block;color:#83e1f6;font-size:10px;letter-spacing:3px}.active{color:#8be3ff;font-weight:650}main{width:min(1130px,95%);margin:auto;padding:0}.intro-slot{display:grid;align-items:center;min-height:108px;padding:13px 0 15px}.intro-slot h1{margin:0;font-size:clamp(27px,2.75vw,38px);font-weight:740;line-height:1.13;letter-spacing:-.032em;text-wrap:balance}.intro-slot .lead{max-width:91ch;margin:7px 0 0;color:#bdcedd;font-size:16px;line-height:1.45}.bar{display:flex;align-items:center;gap:16px;margin:0 auto 13px;font-size:14px;color:#b8ccdf}.bar a{margin-left:auto;color:#9edcff}button{font:inherit;color:inherit;cursor:pointer;background:none;border:0}button:focus-visible,a:focus-visible{outline:3px solid #ffca91;outline-offset:3px}#all{border:1px solid #58738b;border-radius:20px;padding:5px 14px;color:#e2f2ff;background:#11273c}#cards{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:15px;max-width:980px;margin:auto}#cards button{border:1px solid #344e66;border-radius:16px;position:relative;background:linear-gradient(135deg,#1a3047,#0e1f32);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;font-weight:650;font-size:16px;line-height:1.23;height:clamp(146px,19vh,182px)}#cards button:hover,#cards button[aria-pressed=true]{border-color:#75d4ff;background:radial-gradient(ellipse at top,#245171,#10283e)}#cards button[aria-pressed=true]{box-shadow:inset 0 0 0 1px #75d4ff}#cards button[aria-pressed=true]:after{content:'✓';position:absolute;right:10px;top:6px;color:#8ae3ff}#cards svg{width:86px;height:60px}#cards span{min-height:2.5em;display:grid;place-items:center}#modules{border-top:1px solid #36526b;padding-top:7px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin:24px auto;position:relative}#modules button{border:1px solid #39556e;border-radius:10px;background:#13283a;padding:10px 18px;font-weight:600}#modules button:hover,#modules button[aria-pressed=true]{background:#ffbe91;border-color:#ffbe91;color:#172536}article{border:1px solid #3e576f;border-top:2px solid #ffbd8a;border-radius:17px;background:linear-gradient(115deg,#172d43,#0e1d2e);padding:22px 28px;display:grid;grid-template-columns:1.35fr 1fr;align-items:center;gap:32px;min-height:245px}h2{font-size:28px;margin:0 0 6px;letter-spacing:-.7px}p{margin:6px 0;color:#c5d6e7}strong{color:#ace8fd;font-size:17px}#features{display:flex;gap:6px 16px;flex-wrap:wrap;color:#cde3f1;font-size:14px;margin:12px 0 16px}#features span:before{content:'✓ ';color:#77e0c9}#launch{display:inline-block;background:#ffc199;color:#102233;padding:10px 18px;border-radius:24px;font-weight:700}figure{margin:0;border-radius:13px;background:#0a1828;padding:12px 18px}figure svg{display:block;width:100%;height:150px}figcaption{color:#aac3d6;font-size:12px;text-align:center}footer{margin: auto auto 0;color:#99b1c8;height:52px;justify-content:space-between;border-top:1px solid #25394b}section{position:relative}#wire{position:absolute;width:100%;height:100%;inset:0;pointer-events:none;overflow:visible}#index{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin:14px 0}#index button{display:block;text-align:left;width:100%;padding:8px;background:#142537;border-radius:7px;margin-bottom:5px;font-size:14px}#index button:hover{background:#255274}#index button[aria-pressed=true]{color:#ffbe91}#index h3{display:none}details{margin:12px auto;max-width:1000px;width:94%;color:#b3c7da}summary{cursor:pointer}pre{white-space:pre-wrap;font:15px/1.5 system-ui}[hidden]{display:none!important}\n@media(max-height:760px) and (min-width:930px){.wrap{height:54px}main{padding:0;width:min(1060px,95%)}.intro-slot{min-height:0;padding:6px 0 8px}.intro-slot h1{font-size:28px}.intro-slot .lead{margin-top:5px;font-size:14px;line-height:1.35}.bar{margin-bottom:7px}#cards{max-width:895px}#cards button{height:128px;gap:4px;font-size:15px}#cards svg{height:50px}#modules{margin:18px auto}#modules button{padding:8px 14px}article{min-height:205px;padding:12px 22px}h2{font-size:24px}#features{margin:7px 0 10px}figure svg{height:128px}footer{height:36px}}\n@media(max-width:929px){#cards{gap:7px}#cards button{font-size:13px}#cards svg{width:70px}article{grid-template-columns:1fr;gap:14px}.wrap{gap:15px}#modules button{padding:7px 10px}.wrap a:nth-child(3){display:none}}\n@media(max-width:690px){#cards{grid-template-columns:repeat(2,1fr)}#cards button{height:119px;gap:2px}#cards button:last-child{grid-column:1/-1;height:75px;flex-direction:row}#index{grid-template-columns:1fr}#index h3{display:block;font-size:14px;color:#97d9ef}.active,.bar span{display:none}.bar{font-size:13px}article{padding:16px}.intro-slot{min-height:0;padding:12px 0}.intro-slot h1{font-size:27px;text-wrap:wrap}h2{font-size:23px}#modules{margin:17px 0}.wrap{height:56px}footer{font-size:12px}#wire{display:none}}\n\n\n#media{position:relative}#media video{display:block;width:100%;height:150px;object-fit:contain;background:#060d17}#play{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);padding:10px 18px;border-radius:24px;white-space:nowrap;background:#ffc199;color:#0a1620;font-weight:700}dialog{width:min(1100px,94vw);background:#112338;color:white;padding:14px;border:1px solid #486781;border-radius:16px}dialog::backdrop{background:#020812df}dialog video{width:100%;max-height:76vh;display:block}dialog div{display:flex;align-items:center;justify-content:space-between;padding:0 4px 10px}#review{border-top:1px solid #34475a;padding:10px}#review button{border:1px solid #53708e;padding:5px 12px;border-radius:9px}#file{max-width:100%}#index:not([hidden])~#modules{display:none}@media(max-height:760px) and (min-width:930px){#media video{height:128px}}\n\n#cards,#lower,#index,.bar{max-width:1060px;margin-inline:auto}\n#lower{margin-top:52px;padding:20px 0 6px;border-top:1px solid #30485b;display:grid;grid-template-columns:22% minmax(0,1fr);min-height:244px;gap:24px;align-items:start}\n#modules{display:flex;flex-direction:column;margin:0;padding:0 14px 0 0;border:0;border-right:1px solid #263c50;gap:3px;min-height:209px}\n#modules button{display:flex;align-items:center;justify-content:space-between;text-align:left;border:0;border-left:3px solid transparent;background:transparent;border-radius:5px;padding:8px 10px;font-size:14px;min-height:39px;color:#bfd1df;font-weight:500;line-height:1.28}\n#modules button:after{content:'›';color:#7792a9;margin-left:4px;font-size:17px}\n#modules button:hover{background:#172b3e;color:white}\n#modules button[aria-pressed=true]{background:#172f44;border-left-color:#71c8f6;color:#e6f6ff;font-weight:650}\n#modules button[aria-pressed=true]:after{color:#84d6ff}\narticle{border:none;background:none;border-radius:0;padding:4px 0;min-height:0;grid-template-columns:1.65fr 1fr;gap:22px;align-items:start}\n#title{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}\n#question{display:block;color:#ecf4fc;font-size:19px;line-height:1.3;font-weight:620}\n#desc{color:#b2c5d5;font-size:15px;margin:9px 0}\n#features{margin:10px 0 14px;font-size:13px;color:#bcd1de;gap:5px 12px}\n#features span:before{color:#70acb4}\n#launch{background:transparent;color:#ffc195;padding:3px 0;font-size:15px;border-radius:0;font-weight:600}\nfigure{padding:0;background:transparent;align-self:center}\nfigure svg{opacity:.78;filter:saturate(.72);height:122px}\nfigcaption{font-size:12px;color:#96adbf}#media video{height:122px}#play{font-size:13px;padding:7px 12px}\n@media(max-height:760px) and (min-width:930px){#lower{margin-top:40px;padding-top:14px;min-height:226px}#cards,#lower,#index,.bar{max-width:1000px}#cards button{height:128px}}\n@media(max-width:929px){#lower{grid-template-columns:30% 1fr}article{grid-template-columns:1fr;gap:8px}figure{max-width:310px;width:100%}}\n@media(max-width:690px){#lower{grid-template-columns:1fr;gap:12px;margin-top:14px;padding-top:12px}#modules{border:0;border-bottom:1px solid #32495b;padding:0 0 10px;min-height:0}figure{margin:auto}}\n\n\n#overview{padding:0;width:min(940px,94vw);max-height:90dvh;background:#0c1b2c;border-color:#3a586f;box-shadow:0 30px 100px #0008}#overview::backdrop{background:#020a14db;backdrop-filter:blur(4px)}#overview div{display:block;padding:0}#overview .ovhead,#overview .ovfoot,#overview #controls{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:15px 22px}#overview .ovhead{position:sticky;top:0;background:#142a3f;border-bottom:1px solid #334e65;z-index:1}#ovtitle{font-size:22px;margin:0}#overview #ovbody:not([hidden]){display:grid;grid-template-columns:1.25fr 1fr;gap:24px;padding:24px;align-items:center}#overview figure{margin:0;max-width:none;background:#071421;border:1px solid #263d52;padding:12px}#overview svg{height:clamp(165px,32vh,285px);opacity:1;filter:none}#ovq{font-size:21px;line-height:1.3}#ovtip{line-height:1.6;color:#c1d3e4;margin-top:12px}#overview #controls{padding:15px 0 4px;flex-wrap:wrap}#overview button{border-radius:8px;background:#203950;padding:8px 12px}#overview button[aria-pressed=true]{background:#ffbe91;color:#0b1825}#overview .ovfoot{border-top:1px solid #334e65;flex-wrap:wrap}#more{color:#ffbf90;font-weight:600}#sizes{font-size:14px;margin-top:8px}#clip{background:black;max-height:62vh}#launch{border:0}#launch:hover{text-decoration:underline}@media(max-width:700px){#overview #ovbody:not([hidden]){grid-template-columns:1fr;padding:14px}#overview .ovhead{padding:12px}#ovtitle{font-size:18px}}\n\n:host{display:block;isolation:isolate;position:relative;background:#091421}\n:host([theme=light]){background:#f4f8fc;color:#182e46}\n:host([theme=light])::before{opacity:.2}\n:host([theme=light]) #cards button,:host([theme=light]) #modules button,:host([theme=light]) #index button,:host([theme=light]) #all{background:#fff;color:#183d55;border-color:#a4c1d3}\n:host([theme=light]) #cards button[aria-pressed=true],:host([theme=light]) #modules button[aria-pressed=true],:host([theme=light]) #index button[aria-pressed=true]{background:#d4ecfa;border-color:#157fa4;color:#104965}\n:host([theme=light]) :is(.bar,.bar a,#question,#desc,#features,#launch,figcaption,#index h3,.intro-slot .lead){color:#1c4c64}:host([theme=light]) .intro-slot h1{color:#0d2137}\n:host([theme=light]) :is(#cards svg,figure svg){filter:brightness(.66)}\n:host([theme=light]) #cards button[aria-pressed=true]:after{color:#136281}\n#modules button{gap:4px}#modules button small{margin-left:auto}\n#overview #ovbody[hidden],#overview #controls[hidden]{display:none!important}\n#demo{color:#a4e8ff}#launch{text-decoration:underline;text-underline-offset:4px}\n@media(max-width:690px){#index:not([hidden]){display:block}section:has(#index:not([hidden])) #cards{display:none}}\n#lower{margin-top:66px;background:#0b1927;border:1px solid rgb(117 212 255 / .60);border-radius:16px;padding:0;gap:0;align-items:stretch;grid-template-columns:24% minmax(0,1fr);min-height:245px}\n#modules{background:#14283b;border-radius:15px 0 0 15px;justify-content:flex-start;align-self:stretch;padding:15px 12px;gap:3px;border-right:1px solid #294357;min-height:237px}\n#modules button[aria-pressed=true]{background:#23455f;color:#fff}\narticle{padding:22px 24px;grid-template-columns:minmax(0,1fr) 25%;gap:18px}\nfigure{align-self:center;width:100%;margin:0}\n#media{display:grid;place-items:center}\n#media svg{width:100%}\n#media #play{display:flex;align-items:center;justify-content:center;gap:10px;background:transparent;color:#bddeed;position:static;transform:none;min-height:58px;font-size:14px;font-weight:550;padding:6px;white-space:nowrap;flex-wrap:wrap}\n#play:before{content:'▶';display:grid;place-items:center;width:39px;height:39px;box-sizing:border-box;padding-left:3px;border:1px solid #7196aa;border-radius:50%;font-size:13px;color:#a4d9f0}\n#media #play:hover:before,#media #play:focus-visible:before{background:#27506a;color:white;border-color:#83dcff}\nfigcaption:empty{display:none}\n:host([theme=light]) #lower{background:#fff;border-color:#5296b6}\n:host([theme=light]) #modules{background:#e4eff6;border-color:#bed5e1}\n:host([theme=light]) #modules button:not([aria-pressed=true]){background:transparent;border-color:transparent;color:#183d55}\n:host([theme=light]) #modules button[aria-pressed=true]{background:#d4ecfa;color:#104965}\n:host([theme=light]) #media #play,:host([theme=light]) #play:before{color:#245876}\n@media(max-height:760px) and (min-width:930px){#lower{margin-top:36px;min-height:220px}article{padding:16px 18px}#modules{padding:12px 10px;min-height:220px}}\n@media(max-width:929px){#lower{grid-template-columns:30% 1fr}article{grid-template-columns:1fr}figure{justify-self:start}#media{justify-items:start}}\n@media(max-width:690px){#lower{grid-template-columns:1fr;margin-top:26px}#modules{border-radius:15px 15px 0 0;border-right:0;border-bottom:1px solid #294357;min-height:0}article{padding:16px}}\n:host{display:flex;flex-direction:column;flex:1 1 auto}\nmain{margin-block:auto}\n@media(min-width:1440px){.intro-slot{min-height:127px}}\n</style><main><div class=intro-slot><h1>Core statistical analysis</h1><p class=lead>Explore distributions and correlations, find multivariate patterns, compare groups and conditions, and model outcomes. Prepare data, draw samples, and create publication tables.</p></div><div class=bar><button id=all aria-expanded=false>All modules</button><span>17 modules in 5 families</span><a href=\"https://statistico.live/Statistico-Website/explore.html\">Find the right analysis ↗</a></div>\n<section><nav id=cards aria-label=\"Analysis family\"></nav><div id=index hidden></div><div id=lower><nav id=modules aria-label=\"Modules\"></nav><article><div><h2 id=title aria-live=polite></h2><strong id=question></strong><p id=desc></p><div id=features></div><button id=launch aria-haspopup=dialog>View overview</button></div><figure><div id=visual></div><figcaption id=caption></figcaption></figure></article></div><svg id=wire aria-hidden=true></svg></section></main><dialog id=overview aria-labelledby=ovtitle><div class=ovhead><h2 id=ovtitle></h2><button autofocus id=exit>Close ✕</button></div>\n<div id=ovbody><figure><div id=pic></div><figcaption id=ovcaption></figcaption></figure><div><strong id=ovq></strong><p id=ovtip></p><div id=controls><span>Clusters</span><div id=choices><button>2</button> <button>3</button> <button>4</button></div></div><div id=sizes aria-live=polite></div></div></div>\n<video id=clip controls playsinline hidden></video>\n<div class=ovfoot><a id=more target=_blank rel=noopener>Full module page ↗</a><button type=button id=demo hidden>Try demo</button><span id=notice></span><button id=watch hidden>▶ Watch demo</button></div></dialog>"

const names=['Explore & summarize','Multivariate exploration','Compare groups & conditions','Model outcomes','Data & reporting']
const groups=[
[['Univariate','univariate','How much do extreme values shift the mean?','Compare the distribution with and without flagged observations.','Histogram|Outlier impact|Normal Q–Q','Distribution and upper tail'],
['Correlations','correlation','Does the association persist after adjustment?','Compare the raw correlation with the relationship after controlling for another variable.','Pearson|Spearman|Partial correlations','Paired observations']],
[['PCA','pca','Which dimensions capture most of the variation?','Inspect component scores and see which variables contribute to each axis.','Scree plot|Loadings|Biplot','Component biplot'],
['Factor Analysis','factor-analysis','Which items measure a common construct?','Compare loading patterns across rotations and inspect shared variance.','Communalities|Varimax|Promax','Factor loadings'],
['Hierarchical Clustering','hierarchical','Where would you cut the tree?','Trace how observations merge into groups as the distance threshold changes.','Linkage|Dendrogram|Cluster membership','Dendrogram'],
['K-means','k-means','How distinct are the segments?','Compare the profiles of clusters and their spread around each center.','Centroids|Cluster sizes|Profiles','Three clusters']],
[['Independent Groups','independent-means','How large is the difference between groups?','Compare group means and examine the uncertainty around their difference.','Welch test|Effect size|Confidence interval','Group means and intervals'],
['Paired / Repeated','paired-repeated','How consistent is the change within subjects?','Follow individual trajectories across paired or repeated observations.','Paired tests|Repeated measures|Trajectories','Individual trajectories'],
['ANOVA','anova','Which groups account for the differences?','Inspect the overall test and compare individual pairs of groups.','ANOVA table|Post hoc tests|Diagnostics','Group distributions'],
['Contingency Tables','contingency-tables','Which cells contribute to the association?','Compare observed and expected counts across categories.','Chi-square|Cell residuals|Risk measures','Cell residuals'],
['Meta-analysis','meta-analysis','How sensitive is the pooled estimate to one study?','Compare study estimates and assess variation across studies.','Forest plot|Heterogeneity|Leave-one-out','Study estimates and pooled effect']],
[['Linear Regression','linear-regression','How much can one observation change the model?','Inspect influential cases and compare predictions with and without a selected observation.','Cook’s distance|Residuals|2D prediction','Sensitivity of the fitted line'],
['Logistic Regression','logistic-regression','What changes when you move the cutoff?','Explore how a probability threshold affects sensitivity and specificity.','ROC curve|Classification|Calibration','Probability and classification cutoff'],
['Mixed Models','mixed-models','How much variation lies between subjects?','Separate subject-level variation from the overall trend in repeated observations.','Fixed effects|Random effects|ICC','Subject and population trends']],
[['Prepare Data','data-manipulation','Is the dataset ready for analysis?','Inspect variables and identify records that need attention.','Variable types|Missing values|Data checks','Missing values in a data grid'],
['Data Sampling','sampling','How closely does the sample reflect the population?','Compare sample and population characteristics across strata.','Random samples|Stratification|Representativeness','Population and sample'],
['Publication Tables','publication-tables','How should the results appear in your report?','Organize estimates and summaries into a table for publication.','Summary statistics|Group columns|Table layout','Report table']]]
const $=id=>root.getElementById(id),blue='#76dbff',gold='#ffbc8c',muted='#4b6982'
const path=(d,c=blue,w=3,extra='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="none" '+extra+'/>',dot=(x,y,c=gold,r=4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>',rect=(x,y,w,h,c=blue)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="3" fill="'+c+'"/>',seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join(''),svg=(s,b='0 0 360 150')=>'<svg viewBox="'+b+'" aria-hidden="true">'+s+'</svg>'
const icons=[
path('M6 62H92M14 61V42H29V61M30 61V23H45V61M46 61V29H61V61M62 61V46H77V61',blue,2.6)+path('M7 53C25 50 20 9 40 9S58 45 90 51',gold),
path('M10 39H90M48 7V68',muted,2)+path('M48 39L79 11L70 13M79 11L77 20M48 39L17 17L25 17M17 17L18 25M48 39L81 56L73 57M81 56L77 49')+dot(48,39),
seq(3,i=>{let x=20+i*29,y=[38,21,30][i];return path('M'+x+' '+(y-13)+'v13m-10 0h20v18h-20zM'+x+' '+(y+18)+'v10',blue,2.5)+path('M'+(x-10)+' '+(y+8)+'h20',gold)}),
seq(9,i=>dot(10+i*9,58-i*5+Math.sin(i*3.6)*9,gold,3))+path('M6 61L91 10'),
path('M12 10H84V62H12ZM12 25H84M12 43H84M36 10V62M59 10V62',blue,2.6)+path('M43 34L47 38L55 29',gold)]
function chart(id){
let axes=path('M17 10V135H347',muted,1.5),line=path('M20 122L334 28'),scatter=seq(26,i=>dot(26+i*11,112-i*3+Math.sin(i*7)*17,blue,3.5))
switch(id){
case 'univariate':return axes+ [15,36,73,104,93,65,40,24,16,9,6,3].map((h,i)=>rect(25+i*26,134-h,22,h,i>8?gold:'#3299be')).join('')+path('M20 129C52 121 62 23 110 23S162 117 331 131',gold)
case 'correlation':return axes+scatter+line
case 'pca':return path('M180 6V144M12 75H348',muted,1.5)+seq(24,i=>dot(180+119*Math.sin(i*5),75+45*Math.cos(i*4),muted,3))+path('M180 75L300 18l-12 1m12-1-7 10M180 75L66 22l8 10M66 22l12 1M180 75L240 126l-3-10M240 126l-10-1')+dot(180,75)
case 'factor-analysis':return seq(3,i=>seq(5,j=>path('M'+(60+120*i)+' 29L'+(40+70*j)+' 121',i===j%3?blue:muted,i===j%3?3:1)))+seq(3,i=>dot(60+120*i,29,gold,13))+seq(5,j=>rect(23+j*70,115,34,19))
case 'hierarchical':return path('M28 132V91H70V132M49 91V48H115V132M82 48V15H259V50M179 132V80H224V132M201 80V50H303V99M280 132V99H326V132')+path('M10 66H350',gold,2,'stroke-dasharray="5 5"')
case 'k-means':return seq(3,i=>seq(18,j=>dot(66+114*i+Math.sin(j*8)*Math.sqrt(j)*10,[96,48,94][i]+Math.cos(j*3)*Math.sqrt(j)*8,[blue,gold,'#80dbb7'][i],4)))
case 'independent-means':return axes+path('M55 98H185M55 88v20M185 88v20M155 44H305M155 34v20M305 34v20')+dot(120,98,gold,7)+dot(230,44,gold,7)
case 'paired-repeated':case 'mixed-models':return axes+seq(10,i=>path('M36 '+(60+6*i)+'L176 '+(75+27*Math.sin(i))+'L321 '+(18+7*i),muted,1.6))+path('M36 87L176 78L321 50',gold)
case 'anova':return axes+seq(3,i=>{let x=75+i*102,y=[85,36,60][i];return path('M'+x+' '+(y-24)+'v24m-23 0h46v28h-46zM'+x+' '+(y+28)+'v17')+path('M'+(x-23)+' '+(y+13)+'h46',gold)})
case 'contingency-tables':case 'data-manipulation':return seq(24,i=>rect(22+i%6*53,10+33*Math.floor(i/6),48,28,id==='data-manipulation'?([5,13,20].includes(i)?'#111e2d':'#3d829f'):[blue,muted,'#225678',gold,'#4286ab'][i*7%5]))
case 'meta-analysis':return path('M180 5V145',muted,2)+seq(5,i=>{let x=135+50*Math.sin(i*4);return path('M'+(x-78)+' '+(16+i*22)+'h156',blue,2)+rect(x-5,11+i*22,10,10,blue)})+path('M114 132L146 123L178 132L146 141Z',gold)
case 'linear-regression':return axes+scatter+line+path('M20 115L334 63',gold,2,'stroke-dasharray="6 5"')+dot(327,120,gold,6)
case 'logistic-regression':return axes+path('M18 129C184 129 131 14 340 14')+path('M17 72H177V135',gold,2,'stroke-dasharray="5 5"')+dot(177,72)
case 'sampling':return axes+seq(6,i=>rect(30+i*53,134-[80,116,45,73,99,56][i],19,[80,116,45,73,99,56][i])+rect(50+i*53,134-[74,109,56,80,97,53][i],17,[74,109,56,80,97,53][i],gold))
default:return rect(15,9,330,22,'#347faa')+seq(5,i=>rect(20,43+i*20,65+i%3*22,6,muted)+rect(171,43+i*20,51,6,blue)+rect(269,43+i*20,51,6,i===4?gold:blue))}
}


let family=0,last=[0,0,0,0,0],expanded=false,current='',videos=cfg.videos||{},moving=[]
const base='https://statistico.live/Statistico-Website/',reduced=matchMedia('(prefers-reduced-motion: reduce)')
function select(f,i,write=true){
expanded=false;family=f;last[f]=i;let id=groups[f][i][1]
if(write&&id!==current){
  const u=new URL(location.href)
  u.hash=''
  u.searchParams.set('module',cfg.keys?.[id]||(id==='linear-regression'?'regression':id))
  if(location.protocol==='file:')location.hash=id
  else history.pushState(history.state,'',u)
}
render(write)
}
function route(){
const hash=location.hash.slice(1)
const legacy=hash==='analytics-modules'||hash==='module-cap-section'||hash==='home'||hash==='breadcrumb'
const raw=(!legacy&&groups.flat().some(d=>d[1]===hash))?hash:new URLSearchParams(location.search).get('module')
const key=Object.keys(cfg.keys||{}).find(k=>cfg.keys[k]===raw)||cfg.aliases?.[raw]||raw
for(let f=0;f<5;f++){let i=groups[f].findIndex(d=>d[1]===(key==='regression'?'linear-regression':key));if(i>=0){select(f,i,false);if(legacy)host.scrollIntoView({block:'start'});return}}
select(0,0,false);if(legacy)host.scrollIntoView({block:'start'})}
names.forEach((name,f)=>{const button=document.createElement('button');button.innerHTML=svg(icons[f],'0 0 96 74')+'<span>'+name.replace(' & ',' &amp;<br>').replace('Model outcomes','Model<br>outcomes').replace('Multivariate exploration','Multivariate<br>exploration')+'</span>';button.onclick=()=>{select(f,last[f]);if(innerWidth<=690)$('lower').scrollIntoView({block:'nearest'})};$('cards').append(button)})
function render(motion){
const prev=groups[family].some(d=>d[1]===current),f=family,i=last[f],[name,id,q,desc,features,caption]=groups[f][i],changed=current!==id;current=id

$('all').textContent=expanded?'Back to families':'All modules';$('all').setAttribute('aria-expanded',expanded);$('index').hidden=!expanded;$('lower').hidden=expanded
Array.from($('cards').children).forEach((el,k)=>el.setAttribute('aria-pressed',k===f))

function row(d,k,n){
 const b=document.createElement('button')
 b.textContent=d[0]
 b.setAttribute('aria-pressed',String(id===d[1]))
 b.onclick=()=>{select(k,n);$('modules').children[n].focus({preventScroll:true});if(innerWidth<=690)$('lower').scrollIntoView({block:'nearest'})}
 return b
}
$('modules').replaceChildren(...groups[f].map((d,n)=>row(d,f,n)))
$('index').replaceChildren()
if(expanded)groups.forEach((g,k)=>{const col=document.createElement('div'),h=document.createElement('h3');h.textContent=names[k];col.append(h,...g.map((d,n)=>row(d,k,n)));$('index').append(col)})
$('title').textContent=name;$('question').textContent=q;$('desc').textContent=desc;$('features').innerHTML=features.split('|').map(s=>'<span>'+s+'</span>').join('')
$('launch').dataset.url=cfg.pages?.[id]||(id==='sampling'?'https://statistico.live/statistico-analytics/dialogs/views/sampling/sampling-input.html?demo=1':base+'analytics/'+id+'.html')
$('launch').textContent='View overview';if($('overview').open)$('overview').close()

$('visual').innerHTML='<div id=media></div>'
if(videos[id]){
$('media').replaceChildren()
$('caption').textContent=''
let b=document.createElement('button');b.id='play';b.type='button';b.setAttribute('aria-label','Watch '+name+' demo');b.textContent='Watch demo';b.onclick=()=>{$('launch').click();$('watch').click()};$('media').append(b)
}else{
$('media').innerHTML=svg(chart(id))
$('caption').textContent='Illustration · '+caption
const poster=cfg.posters?.[id]
if(poster){const img=document.createElement('img');img.alt=name+' preview';img.style.cssText='width:100%;height:122px;object-fit:contain';img.onload=()=>{if(current!==id)return;$('media').firstElementChild.replaceWith(img);$('caption').textContent=name+' · Preview'};img.src=poster}
}
moving.forEach(a=>a.cancel());moving=[]
if(motion&&!reduced.matches&&changed&&!prev)for(let el of $('cards').children[f].querySelectorAll('path')){let len=el.getTotalLength();if(el.animate)moving.push(el.animate([{strokeDasharray:len+' '+len,strokeDashoffset:len},{strokeDasharray:len+' '+len,strokeDashoffset:0}],{duration:1350,easing:'ease-out'}))}
wire(motion,prev)
}
function wire(animate=false,short=false){
let root=$('wire'),box=root.parentElement.getBoundingClientRect();root.innerHTML=''
if(expanded||innerWidth<=690)return
const card=$('cards').children[family].getBoundingClientRect(),x=card.left+card.width/2-box.left,y=card.bottom-box.top,end=$('lower').getBoundingClientRect().top-box.top
root.innerHTML=path('M'+x+' '+y+' V'+end,blue,1.6)+dot(x,end,blue,3)
let a=root.firstElementChild
if(animate===true&&!short&&!reduced.matches&&a.animate){
let len=a.getTotalLength()
moving.push(a.animate([{strokeDasharray:len+' '+len,strokeDashoffset:len},{strokeDasharray:len+' '+len,strokeDashoffset:0}],{duration:650,delay:320,easing:'ease-out',fill:'backwards'}))
moving.push(root.lastElementChild.animate([{opacity:0},{opacity:1}],{duration:150,delay:850,fill:'backwards'}))}
}
$('all').onclick=()=>{expanded=!expanded;render(false)}

$('exit').onclick=()=>$('overview').close()
$('demo').onclick=()=>{const id=current;$('overview').close();if(typeof cfg.openDemo==='function')cfg.openDemo(id);else if(cfg.demos?.[id])location.href=cfg.demos[id]}
$('more').onclick=e=>{if(current==='sampling'&&typeof cfg.openDemo==='function'){e.preventDefault();$('overview').close();cfg.openDemo('sampling')}}
$('clip').onerror=()=>{if(!$('clip').hidden&&$('overview').open){endFilm();$('notice').textContent='Video unavailable';const id=current,caption=groups[family][last[family]][5];if(cfg.posters?.[id])return; $('pic').innerHTML=svg(chart(id));$('ovcaption').textContent='Illustration · '+caption}}
Array.from($('choices').children).forEach((b,k)=>b.onclick=()=>example(k+2))
let previousOverflow=''
const advice=[
'Compare the median and mean before and after reviewing the extreme values. Check the original records before excluding any observation.',
'Compare the same rows before and after adjusting for a third variable. A weaker partial correlation can help identify which relationship needs further investigation.',
'Inspect the scree plot and cumulative variance together. Then use the loadings to identify which variables define the retained components.',
'Look for items that load strongly on several factors. Compare their loadings after rotation before naming the factors.',
'Move the cut through the tree and check which cases change groups. Large jumps in merge distance deserve a closer look.',
'Watch which group splits as you increase k. A lower within-cluster sum of squares alone does not establish the best number of clusters.',
'Read the confidence interval for the mean difference alongside the effect size. Check how sensitive the conclusion is to unequal variances.',
'Trace the same participants across conditions. A small average change can conceal large changes in opposite directions.',
'Start with the overall test and follow it with adjusted pairwise comparisons to locate the differences between groups.',
'Compare observed and expected counts. Large standardized residuals show where the observed pattern departs most from independence.',
'Look for studies whose omission changes the pooled estimate substantially. Check their precision and study design before interpreting the shift.',
'Compare a high-leverage observation with a large residual. Inspect how the fitted coefficients and predictions change when you temporarily omit one case.',
'Move the classification cutoff and compare missed positives with false alarms. The cutoff changes the classification while fitted probabilities stay fixed.',
'Compare the overall trend with the subject-level trajectories. Check whether each subject has a different starting level or also a different slope.',
'Check data types and missing values before fitting a model. A numeric identifier can be mistaken for a quantitative predictor.',
'Compare subgroup shares as well as the overall mean. A sample can match the mean while underrepresenting a small subgroup.',
'Check that each row identifies its statistic and that group sizes, units and decimal places are clear before sharing the table.'
]
const pts=Array.from({length:54},(_,i)=>{let [x,y]=[[32,48],[78,111],[161,42],[217,97]][i%4];return [x+19*Math.sin(i*13.2),y+16*Math.cos(i*7.55)]})
function cluster(k){
let centers=[pts[0],pts[3],pts[1],pts[2]].slice(0,k),labels,counts
const dist=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2
for(let step=0;step<100;step++){
let next=pts.map(p=>centers.reduce((a,c,i)=>dist(p,c)<dist(p,centers[a])?i:a,0))
if(labels&&labels.every((v,i)=>v===next[i]))break
labels=next;counts=centers.map((_,i)=>labels.filter(v=>v===i).length)
centers=centers.map((_,i)=>[0,1].map(j=>pts.reduce((v,p,t)=>v+(labels[t]===i?p[j]:0),0)/counts[i]))
}
return {centers,labels,counts,ss:pts.reduce((v,p,i)=>v+dist(p,centers[labels[i]]),0)}}
function example(k){
let {centers,labels,counts,ss}=cluster(k),colors=[blue,gold,'#80e3ad','#cfadff']
$('pic').innerHTML=svg(pts.map(([x,y],i)=>dot(x,150-y,colors[labels[i]],3.2)).join('')+centers.map(([x,y])=>path('M'+(x-5)+' '+(150-y)+'h10M'+x+' '+(145-y)+'v10',host.getAttribute('theme')==='light'?'#0D2137':'white',2.2)).join(''),'0 0 250 150')
$('sizes').innerHTML=counts.map((n,i)=>'<span style="color:'+colors[i]+'">● '+n+'</span>').join('　')+'　 SSE '+Math.round(ss).toLocaleString('en-US')
Array.from($('choices').children).forEach((el,i)=>el.setAttribute('aria-pressed',k===i+2))
}
function endFilm(){let v=$('clip');v.pause();v.removeAttribute('src');v.load();v.hidden=true;$('ovbody').hidden=false;$('watch').textContent='▶ Watch demo'}
$('launch').onclick=()=>{
const [name,id,q,desc,list,caption]=groups[family][last[family]],isK=id==='k-means'
$('ovtitle').textContent=isK?'K-means clustering':name
$('ovq').textContent=isK?'How does the partition change as you add clusters?':q
$('ovtip').textContent=advice[groups.flat().findIndex(row=>row[1]===id)]
$('controls').hidden=!isK;$('sizes').hidden=!isK
$('ovcaption').textContent=isK?'54 synthetic cases · Crosses mark centroids':'Illustration · '+caption
$('more').href=$('launch').dataset.url;$('more').textContent=id==='sampling'?'Try sampling demo ↗':'Full module page ↗'
$('watch').hidden=!videos[id];$('notice').textContent=''
if(isK)example(3);else if(cfg.posters?.[id]){const img=document.createElement('img');img.alt=name+' module screen';img.style.cssText='display:block;width:100%;height:clamp(165px,32vh,285px);object-fit:contain';img.onerror=()=>{$('pic').innerHTML=svg(chart(id));$('ovcaption').textContent='Illustration · '+caption};img.onload=()=>{$('ovcaption').textContent='Module screen · '+caption};img.src=cfg.posters[id];$('pic').replaceChildren(img)}else $('pic').innerHTML=svg(chart(id))
$('demo').hidden=!cfg.demos?.[id]
previousOverflow=document.documentElement.style.overflow
document.documentElement.style.overflow='hidden'
$('overview').showModal();$('overview').scrollTop=0
}
$('watch').onclick=()=>{if(!$('clip').hidden){endFilm();return}
$('ovbody').hidden=true;$('clip').hidden=false;$('watch').textContent='← Back to overview';const clip=$('clip');clip.replaceChildren()
if(cfg.captions?.[current]){const track=document.createElement('track');track.kind='captions';track.srclang='en';track.label='English';track.src=cfg.captions[current];clip.append(track)}
clip.src=videos[current];$('clip').play().catch(()=>{if(!$('clip').hidden&&$('overview').open){endFilm();$('notice').textContent='Video unavailable'}})}
$('overview').onclose=()=>{endFilm();document.documentElement.style.overflow=previousOverflow;$('launch').focus({preventScroll:true})}
$('overview').onclick=e=>{if(e.target===$('overview')){let r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('overview').open){e.preventDefault();$('overview').close()}})

window.addEventListener('popstate',route);window.addEventListener('resize',()=>wire(false));route();document.fonts.ready.then(()=>wire(false))

})();