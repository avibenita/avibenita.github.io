/**
 * Demo comments for Survey Text Explorer.
 * countingFixture() is the 10-row regression table: Group A has six rows and
 * five answers, Group B has four rows and three answers.
 * The public demo is survey-text-demo.csv (360 synthetic respondents).
 * Example theme coding is labelled as an example. It is not an AI result.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.StatisticoSurveyTextSample = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var HEADERS = ['Respondent ID', 'Group', 'Comment', 'Rating'];

  var ROWS = [
    ['R1', 'A', 'waiting waiting waiting for a reply', 2],
    ['R2', 'A', 'still waiting on the form', 3],
    ['R3', 'A', 'the waiting list is too long', 1],
    ['R4', 'A', 'staff were helpful', 5],
    ['R5', 'A', '   ', 4],
    ['R6', 'A', 'none', ''],
    ['R7', 'B', 'waiting for hours', 2],
    ['R8', 'B', 'clear instructions', 4],
    ['R9', 'B', 'thanks for the help', 5],
    ['R10', 'B', '', 3]
  ];

  function countingFixture() {
    return {
      headers: HEADERS.slice(),
      rows: ROWS.map(function (row) { return row.slice(); }),
      spec: {
        responseColumn: 'Comment',
        idColumn: 'Respondent ID',
        groupColumn: 'Group',
        ratingColumn: 'Rating'
      },
      waitingIds: ['R1', 'R2', 'R3', 'R7']
    };
  }

  function exampleTaxonomy(fingerprint) {
    return {
      version: 1,
      status: 'reviewed',
      source: 'example',
      model: null,
      fingerprint: fingerprint || null,
      themes: [{
        id: 'waiting',
        label: 'Waiting',
        description: 'Example coding supplied with the demo so the counts can be reviewed. This was not produced by the AI.',
        status: 'reviewed',
        memberIds: ['R1', 'R2', 'R3', 'R7'],
        excerpts: [
          { respondentId: 'R1', excerpt: 'waiting', start: 0, end: 7 },
          { respondentId: 'R7', excerpt: 'waiting for hours', start: 0, end: 17 }
        ]
      }]
    };
  }

  var DEMO_ID = 'survey-text-demo-360';
  var DEMO_URL = 'survey-text-demo.csv?v=20261213demo';
  var DEMO_SPEC = {
    responseColumn: 'Comment',
    idColumn: 'Respondent_ID',
    groupColumn: 'Group',
    ratingColumn: 'Rating'
  };

  function parseCsv(text) {
    var src = String(text || '').replace(/^\uFEFF/, '');
    var rows = [];
    var row = [];
    var field = '';
    var quoted = false;
    for (var i = 0; i < src.length; i++) {
      var ch = src.charAt(i);
      if (quoted) {
        if (ch === '"') {
          if (src.charAt(i + 1) === '"') {
            field += '"';
            i += 1;
          } else quoted = false;
        } else field += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && src.charAt(i + 1) === '\n') i += 1;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else field += ch;
    }
    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }
    while (rows.length && rows[rows.length - 1].every(function (cell) { return cell === ''; })) rows.pop();
    return rows;
  }

  function fixtureFromCsv(text) {
    var table = parseCsv(text);
    var headers = table.length ? table[0].slice() : [];
    var body = table.slice(1).filter(function (record) {
      return record.some(function (cell) { return cell !== ''; });
    });
    return {
      headers: headers,
      rows: body.map(function (record) { return record.slice(); }),
      spec: {
        responseColumn: DEMO_SPEC.responseColumn,
        idColumn: DEMO_SPEC.idColumn,
        groupColumn: DEMO_SPEC.groupColumn,
        ratingColumn: DEMO_SPEC.ratingColumn
      },
      demoId: DEMO_ID,
      synthetic: true
    };
  }

  function loadDemoFixture() {
    return fetch(DEMO_URL).then(function (response) {
      if (!response.ok) throw new Error('The synthetic demo file did not load.');
      return response.text();
    }).then(fixtureFromCsv);
  }

  return {
    HEADERS: HEADERS,
    DEMO_ID: DEMO_ID,
    countingFixture: countingFixture,
    exampleTaxonomy: exampleTaxonomy,
    demoTaxonomy: function () {
      var root = typeof globalThis !== 'undefined' ? globalThis : this;
      return root.StatisticoSurveyTextDemoThemes || null;
    },
    parseCsv: parseCsv,
    fixtureFromCsv: fixtureFromCsv,
    loadDemoFixture: loadDemoFixture
  };
});
