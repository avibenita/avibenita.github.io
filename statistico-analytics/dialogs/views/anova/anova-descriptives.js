/**
 * ANOVA Descriptives adapter over the shared group workspace.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../shared/group-descriptives'));
  } else {
    root.AnovaDescriptives = factory(root.GroupDescriptives);
  }
})(typeof self !== 'undefined' ? self : this, function (shared) {
  'use strict';

  function createWorkspace(host) {
    host = host || {};
    return shared.createWorkspace({
      rootId: host.rootId || 'anovaDescWorkspace',
      tabId: host.tabId || 'tab-visuals',
      getBundle: host.getBundle,
      getHeaders: host.getHeaders,
      getRows: host.getRows,
      getSourceIndex: host.getSourceIndex,
      escapeHtml: host.escapeHtml,
      verifiedUnit: host.verifiedUnit,
      responseLabel: host.responseLabel,
      factorLabel: host.factorLabel,
      decimalPlaces: host.decimalPlaces,
      meanNote: 'Means are observed raw means of the included rows, not adjusted marginal means.',
      contextText: function (bundle, pack, scope) {
        var spec = (bundle && bundle.spec) || {};
        var response = host.responseLabel ? host.responseLabel(spec.dv) : (spec.dv || 'Response');
        var group = scope && scope.label ? scope.label : 'Groups';
        var n = pack && pack.cases ? pack.cases.length : 0;
        return response + ' · ' + group + ' · N = ' + n;
      }
    });
  }

  return {
    percentileInc: shared.percentileInc,
    describe: shared.describe,
    histogram: shared.histogram,
    groupedHistograms: shared.groupedHistograms,
    countOnSharedEdges: shared.countOnSharedEdges,
    equalGroupSizes: shared.equalGroupSizes,
    tCritTwoSided: shared.tCritTwoSided,
    collectCases: shared.collectCases,
    detectIdColumn: shared.detectIdColumn,
    scopesFor: shared.scopesFor,
    defaultScopeId: shared.defaultScopeId,
    groupCases: shared.groupCases,
    collisionOffsets: shared.collisionOffsets,
    createWorkspace: createWorkspace
  };
});
