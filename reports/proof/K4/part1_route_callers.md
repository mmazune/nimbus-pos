
## unified-approvals: 3 routes
importers outside the module (1):
  apps/api/src/app.module.ts  { UnifiedApprovalsModule }  from ./modules/unified-approvals/unified-approvals.module
jobs and listeners (0):
| method | path | keys | pages reach | dead web | api src | e2e | browser |
|---|---|---|---|---|---|---|---|
| GET | /approvals | approvals:read | — | 0 | — | bg2-approvals-and-audit.e2e-spec.ts | 0 |
| GET | /approvals/:id | approvals:read | — | 0 | — | bg2-approvals-and-audit.e2e-spec.ts | 0 |
| POST | /approvals/:id/decide | approvals:decide | — | 0 | — | bg2-approvals-and-audit.e2e-spec.ts | 0 |

## staff-insights: 10 routes
importers outside the module (1):
  apps/api/src/app.module.ts  { StaffInsightsModule }  from ./modules/staff-insights/staff-insights.module
jobs and listeners (0):
| method | path | keys | pages reach | dead web | api src | e2e | browser |
|---|---|---|---|---|---|---|---|
| GET | /staff/weights | pos:staff:weights:read | — | 0 | — | staff-insights.e2e-spec.ts | 0 |
| PATCH | /staff/weights | pos:staff:weights:update | — | 0 | — | staff-insights.e2e-spec.ts | 0 |
| GET | /staff/insights | pos:staff:insights:read | — | 0 | — | staff-insights.e2e-spec.ts | 0 |
| GET | /staff/insights/:employeeId | pos:staff:insights:read | — | 0 | — | staff-insights.e2e-spec.ts | 0 |
| POST | /staff/insights/generate | pos:staff:insights:read | — | 0 | — | staff-insights.e2e-spec.ts | 0 |
| POST | /staff/awards | pos:staff:awards:create | — | 0 | — | staff-insights.e2e-spec.ts | 0 |
| GET | /staff/awards | pos:staff:awards:read | — | 0 | — | staff-insights.e2e-spec.ts | 0 |
| POST | /staff/promotion-suggestions/generate | pos:staff:promotions:generate | — | 0 | — | staff-insights.e2e-spec.ts | 0 |
| GET | /staff/promotion-suggestions | pos:staff:promotions:generate | — | 0 | — | staff-insights.e2e-spec.ts | 0 |
| PATCH | /staff/promotion-suggestions/:id/decision | pos:staff:promotions:decide | — | 0 | — | staff-insights.e2e-spec.ts | 0 |

## hms-integration: 18 routes
importers outside the module (1):
  apps/api/src/app.module.ts  { HmsIntegrationModule }  from ./modules/hms-integration
jobs and listeners (0):
| method | path | keys | pages reach | dead web | api src | e2e | browser |
|---|---|---|---|---|---|---|---|
| GET | /hms/whoami | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/access-logs | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/organization | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/branches | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/orders | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/orders/:id | hms:read:* | — | 0 | — | — | 0 |
| GET | /hms/payments | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/refunds | hms:read:* | — | 0 | — | — | 0 |
| GET | /hms/sales/summary | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/reservations | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/events | hms:read:* | — | 0 | — | — | 0 |
| GET | /hms/event-bookings | hms:read:* | — | 0 | — | — | 0 |
| GET | /hms/menu | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/inventory | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/shifts | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/accounting/accounts | hms:read:* | — | 0 | — | bg7-hms-integration.e2e-spec.ts | 0 |
| GET | /hms/accounting/invoices | hms:read:* | — | 0 | — | — | 0 |
| GET | /hms/accounting/vendor-bills | hms:read:* | — | 0 | — | — | 0 |

## reports: 29 routes
importers outside the module (3):
  apps/api/src/app.module.ts  { ReportsModule }  from ./modules/reports/reports.module
  apps/api/src/modules/exports/exports.module.ts  { ReportsModule }  from ../reports/reports.module
  apps/api/src/modules/exports/exports.service.ts  { ReportsService }  from ../reports/reports.service
jobs and listeners (0):
| method | path | keys | pages reach | dead web | api src | e2e | browser |
|---|---|---|---|---|---|---|---|
| GET | /reports/catalog | pos:reports:catalog:read | apps/web/src/lib/manager/api.ts | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/shift-end | pos:reports:shift-end:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/daily-sales | pos:reports:daily-sales:generate | — | 0 | — | bg6-exports-and-downloads.e2e-spec.ts, reports.e2e-spec.ts | 0 |
| POST | /reports/payment-mix | pos:reports:payment-mix:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/top-items | pos:reports:top-items:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/sales-by-category | pos:reports:sales-by-category:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/sales-by-hour | pos:reports:sales-by-hour:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/open-closed-orders | pos:reports:daily-sales:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/discounts-summary | pos:reports:discounts:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/voids-summary | pos:reports:voids:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/refunds-summary | pos:reports:refunds:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/cash-variance | pos:reports:cash-variance:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/cash-movements | pos:reports:cash-movements:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/stock-variance | pos:reports:stock-variance:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/wastage-summary | pos:reports:wastage:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/low-stock | pos:reports:low-stock:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/reservation-summary | pos:reports:reservations:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/reservation-deposits | pos:reports:reservations:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/reservation-no-shows | pos:reports:reservations:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/event-summary | pos:reports:events:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/event-bookings | pos:reports:events:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/event-checkins | pos:reports:events:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/anomaly-summary | pos:reports:anomaly-summary:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/high-risk-actors | pos:reports:anomaly-summary:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| POST | /reports/staff-operations | pos:reports:staff-operations:generate | — | 0 | — | reports.e2e-spec.ts | 0 |
| GET | /reports | pos:reports:history:read | apps/web/src/lib/manager/api.ts, apps/web/src/lib/manager/reports-api.ts | 0 | — | bg6-exports-and-downloads.e2e-spec.ts, reports.e2e-spec.ts | 0 |
| GET | /reports/:id | pos:reports:history:read | apps/web/src/lib/manager/api.ts, apps/web/src/lib/manager/reports-api.ts | 0 | — | bg6-exports-and-downloads.e2e-spec.ts, reports.e2e-spec.ts | 0 |
| POST | /reports/export | pos:reports:exports:read | apps/web/src/lib/manager/reports-api.ts | 0 | — | reports.e2e-spec.ts | 0 |
| GET | /reports/exports/:id/download | pos:reports:exports:download | — | 0 | — | reports.e2e-spec.ts | 0 |

web files reached from pages: 583 of 661
