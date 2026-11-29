/**
 * Demo comments for Survey Text Explorer.
 * The 10-row table is the counting fixture: Group A has six rows and five
 * answers, Group B has four rows and three answers.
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

  return {
    HEADERS: HEADERS,
    countingFixture: countingFixture,
    exampleTaxonomy: exampleTaxonomy
  };
});
