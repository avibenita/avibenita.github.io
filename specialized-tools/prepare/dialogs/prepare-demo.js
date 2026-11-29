/* Built-in Check & Prepare example. Orders, with label variants, a blank, and a repeated row. */
(function (root) {
  'use strict';

  var headers = ['order_id', 'site', 'region_text', 'product', 'units', 'unit_price_usd', 'order_date', 'sales_channel'];
  var rows = [
    ['O001', 'North', ' north ', 'Starter', 9, 30, '2026-05-01', 'Online'],
    ['O002', 'South', ' south', 'Starter', 2, 30, '2026-05-02', 'Partner'],
    ['O003', 'North', 'North', 'Plus', 2, 60, '2026-05-03', 'Phone'],
    ['O004', 'South', 'SOUTH', 'Plus', 3, 60, '2026-05-04', 'Online'],
    ['O005', 'North', 'NORTH', 'Enterprise', 4, 110, '2026-05-05', 'Online'],
    ['O006', 'South', 'South', 'Enterprise', 10, 110, '2026-05-06', 'Partner'],
    ['O007', 'North', ' north ', 'Starter', '', 30, '2026-05-07', 'Phone'],
    ['O008', 'South', ' south', 'Starter', 'unknown', 30, '2026-05-08', 'Online'],
    ['O009', 'North', 'North', 'Plus', 8, 60, '2026-05-09', 'Phone'],
    ['O010', 'South', 'SOUTH', 'Plus', 6, 60, '2026-05-10', 'Online'],
    ['O004', 'South', 'SOUTH', 'Plus', 3, 60, '2026-05-04', 'Online'],
    ['O011', 'North', 'NORTH', 'Enterprise', 2, 110, '2026-05-11', 'Online']
  ];

  root.StatisticoPrepareDemo = {
    name: 'Orders',
    address: 'Demo data · Orders',
    headers: headers,
    rows: rows,
    table: function () {
      return { headers: headers.slice(), rows: rows.map(function (row) { return row.slice(); }), address: 'Demo data · Orders', name: 'Orders' };
    }
  };
})(typeof window !== 'undefined' ? window : this);
