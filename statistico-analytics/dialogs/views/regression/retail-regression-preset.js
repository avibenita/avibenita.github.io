/**
 * Public retail regression preset.
 * Rows are Retail-144.csv in source order: one synthetic store, same period.
 * store_id is a label. The design is rebuilt from raw spend, price, floor area,
 * and region; A, P, and F stay on fixed scales for every refit.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.StatisticoRetailRegression = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var headers = ["store_id","sales_kusd","ad_spend_kusd","floor_area_m2","avg_price_usd","region"];
  var rows = [["S001",201.97,57.98,162,9.788,"Central"],["S002",225.85,69.47,206,11.483,"North"],["S003",183.95,55.61,113,12.758,"South"],["S004",210.33,46.67,173,10.322,"Central"],["S005",186.87,32.84,160,8.18,"North"],["S006",187.88,66.74,142,12.032,"South"],["S007",211.84,76.61,187,10.517,"Central"],["S008",205.95,69.41,149,11.588,"North"],["S009",184.17,63.11,118,9.521,"South"],["S010",181.76,56.69,122,8.162,"Central"],["S011",219.63,61.04,175,9.941,"North"],["S012",195.49,69.02,163,11.348,"South"],["S013",207.06,50.09,169,11.921,"Central"],["S014",227.15,59.03,189,11.849,"North"],["S015",153.67,24.44,90,9.752,"South"],["S016",210.31,57.89,167,9.965,"Central"],["S017",212.52,50.12,165,8.198,"North"],["S018",192.69,67.73,198,9.173,"South"],["S019",173.22,76.31,116,9.962,"Central"],["S020",197.4,35.93,176,11.192,"North"],["S021",221.77,68.9,208,10.898,"South"],["S022",179.32,69.62,104,13.943,"Central"],["S023",192.29,65.18,97,8.846,"North"],["S024",176.25,65.39,113,8.453,"South"],["S025",191.38,79.1,148,11.165,"Central"],["S026",217.71,38.48,199,9.437,"North"],["S027",168.98,38.57,169,12.632,"South"],["S028",164.06,25.52,109,9.047,"Central"],["S029",210.65,39.77,159,10.793,"North"],["S030",156.96,68.33,107,8.075,"South"],["S031",85.69,86.6,136,14.54,"Central"],["S032",171.67,33.35,91,11.3,"North"],["S033",152.79,20.39,153,9.98,"South"],["S034",218.95,56.39,132,10.652,"Central"],["S035",192.2,64.34,185,8.276,"North"],["S036",159.69,39.62,127,12.59,"South"],["S037",228.44,59.03,198,9.884,"Central"],["S038",153.11,39.41,158,13.946,"North"],["S039",182.83,58.82,95,12.182,"South"],["S040",181.54,29.69,126,8.852,"Central"],["S041",154.09,33.98,134,13.826,"North"],["S042",139.67,23.21,105,11.246,"South"],["S043",183.63,32.33,151,8.636,"Central"],["S044",175.03,25.34,123,9.575,"North"],["S045",187.79,31.67,194,9.653,"South"],["S046",175.73,64.46,91,12.845,"Central"],["S047",204.42,61.04,157,8.108,"North"],["S048",170.24,31.61,148,11.027,"South"],["S049",171.79,77.96,113,13.61,"Central"],["S050",208.61,76.67,149,13.421,"North"],["S051",193.9,45.11,184,10.694,"South"],["S052",223.07,75.17,192,11.684,"Central"],["S053",204.96,74.09,143,10.712,"North"],["S054",140.33,25.7,113,11.03,"South"],["S055",102.81,20.3,94,13.079,"Central"],["S056",191.82,73.85,102,9.806,"North"],["S057",207.51,40.67,186,10.079,"South"],["S058",208.97,70.73,155,9.731,"Central"],["S059",180.97,31.01,118,8.42,"North"],["S060",195.15,77.9,208,13.1,"South"],["S061",159.07,20.93,152,9.584,"Central"],["S062",204.69,75.65,156,12.542,"North"],["S063",176.98,42.11,184,12.374,"South"],["S064",224.05,66.5,198,12.08,"Central"],["S065",185.88,32.75,201,12.212,"North"],["S066",115.33,29.03,150,13.613,"South"],["S067",201.03,73.01,155,13.247,"Central"],["S068",229.63,68.99,200,10.424,"North"],["S069",202.3,77.45,203,10.61,"South"],["S070",202.19,76.79,179,9.998,"Central"],["S071",141.81,21.65,107,12.161,"North"],["S072",172.76,15.5,196,7.64,"South"],["S073",140.19,22.94,200,12.746,"Central"],["S074",111.07,22.49,168,13.805,"North"],["S075",176.02,47.21,146,11.087,"South"],["S076",199.98,50.33,163,8.213,"Central"],["S077",226.71,55.7,204,13.13,"North"],["S078",191.31,35.12,176,8.966,"South"],["S079",155.37,40.88,111,13.514,"Central"],["S080",214.18,50.15,136,9.395,"North"],["S081",202.59,43.64,205,9.317,"South"],["S082",186.29,60.5,139,13.628,"Central"],["S083",190.48,55.01,148,12.647,"North"],["S084",207.82,53.96,141,8.951,"South"],["S085",201.62,78.98,170,9.911,"Central"],["S086",218.6,44.87,148,8.921,"North"],["S087",161.59,43.97,183,13.754,"South"],["S088",204.7,45.35,150,10.397,"Central"],["S089",198.8,36.74,126,10.094,"North"],["S090",162.5,39.59,171,12.824,"South"],["S091",179.41,33.59,165,12.035,"Central"],["S092",141.19,20.12,95,11.009,"North"],["S093",204.37,72.29,179,9.095,"South"],["S094",206.11,52.01,155,10.748,"Central"],["S095",172.23,29.81,164,12.584,"North"],["S096",144.32,22.73,104,9.587,"South"],["S097",192.39,61.7,157,12.677,"Central"],["S098",196.47,60.68,129,12.425,"North"],["S099",171.53,78.62,102,9.869,"South"],["S100",158.79,33.74,97,11.687,"Central"],["S101",215.03,58.22,125,13.391,"North"],["S102",182.23,48.86,114,10.463,"South"],["S103",212.06,77.87,202,10.643,"Central"],["S104",264.18,50,174,11,"North"],["S105",176.25,43.31,197,12.887,"South"],["S106",200.34,73.55,175,9.449,"Central"],["S107",216.13,74.75,194,10.298,"North"],["S108",165.3,31.52,99,9.545,"South"],["S109",193.3,75.23,116,12.956,"Central"],["S110",192.64,58.91,148,13.346,"North"],["S111",150.91,20.78,148,9.386,"South"],["S112",164.89,27.8,171,12.086,"Central"],["S113",225.57,67.73,194,11.228,"North"],["S114",156.08,23.39,167,9.509,"South"],["S115",141.2,24.08,123,11.345,"Central"],["S116",210.37,58.1,145,9.83,"North"],["S117",182.2,55.16,137,8.255,"South"],["S118",212.63,46.88,198,11.222,"Central"],["S119",228.01,60.35,209,13.595,"North"],["S120",175.04,62.3,99,8.747,"South"],["S121",198.03,54.44,145,8.819,"Central"],["S122",221.93,63.2,178,9.044,"North"],["S123",167.9,59.03,102,12.905,"South"],["S124",176.31,67.73,127,8.342,"Central"],["S125",204.98,30.92,169,10.385,"North"],["S126",178.27,68.63,155,8.252,"South"],["S127",179.91,34.85,102,8.033,"Central"],["S128",202.39,52.73,199,13.394,"North"],["S129",190.47,67.55,121,11.918,"South"],["S130",209.85,56.45,140,10.211,"Central"],["S131",220.82,67.22,175,12.545,"North"],["S132",178.97,75.41,140,11.819,"South"],["S133",203.25,51.41,167,12.116,"Central"],["S134",168,26.36,109,10.784,"North"],["S135",167.61,49.91,106,13.385,"South"],["S136",197.45,73.37,132,13.853,"Central"],["S137",221.43,60.14,161,9.299,"North"],["S138",158.89,27.23,132,9.716,"South"],["S139",213.96,67.01,173,10.874,"Central"],["S140",160.71,39.23,118,13.277,"North"],["S141",204.65,65.42,164,11.783,"South"],["S142",196.08,39.98,171,8.894,"Central"],["S143",185.52,79.19,137,13.733,"North"],["S144",153.8,39.08,177,13.982,"South"]];

  function scaled(key, name, source, center, scale, groupLabel) {
    return { key: key, name: name, kind: 'scaled', source: source, center: center, scale: scale, groupLabel: groupLabel, parents: [] };
  }

  var columns = [
    scaled('A', 'A', 'ad_spend_kusd', 50, 30, 'Ad spend'),
    scaled('P', 'P', 'avg_price_usd', 11, 3, 'Price'),
    scaled('F', 'F', 'floor_area_m2', 150, 1, 'Floor area'),
    { key: 'region_North', name: 'North', kind: 'dummy', factor: 'region', level: 'North', groupLabel: 'Region', parents: [] },
    { key: 'region_South', name: 'South', kind: 'dummy', factor: 'region', level: 'South', groupLabel: 'Region', parents: [] },
    { key: 'A2', name: 'A²', kind: 'power', source: 'ad_spend_kusd', center: 50, scale: 30, power: 2, parents: ['A'] },
    { key: 'P2', name: 'P²', kind: 'power', source: 'avg_price_usd', center: 11, scale: 3, power: 2, parents: ['P'] },
    {
      key: 'AP',
      name: 'A×P',
      kind: 'interaction',
      parents: ['A', 'P'],
      factors: [
        { kind: 'scaled', name: 'A', source: 'ad_spend_kusd', center: 50, scale: 30 },
        { kind: 'scaled', name: 'P', source: 'avg_price_usd', center: 11, scale: 3 }
      ]
    }
  ];
  columns.forEach(function (col, index) { col.sourceIndex = index; });

  return {
    id: 'retail',
    headers: headers,
    rows: rows,
    columns: columns,
    prompt: 'How much does one store change the sales forecast?',
    focusCase: 'S031',
    modelSpec: {
      y: 'sales_kusd',
      xn: [],
      xc: ['region'],
      intercept: 1,
      preset: 'retail',
      designColumns: columns,
      sliderSources: ['ad_spend_kusd', 'avg_price_usd', 'floor_area_m2'],
      scenario: { ad_spend_kusd: 74, avg_price_usd: 13.4, floor_area_m2: 150, region: 'Central' },
      surface: { xName: 'ad_spend_kusd', yName: 'avg_price_usd', mode: '3d', alpha: 28, beta: 55 },
      scaleNote: 'A = (ad spend − 50) / 30, P = (price − 11) / 3, and F = floor area − 150. These constants stay fixed on every refit.'
    }
  };
});
