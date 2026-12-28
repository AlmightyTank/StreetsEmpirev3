# Acceptance matrix

Maps each documented mechanic to its code and test. "-" means not built. Test files are in `tests/`.

| Evidence | Mechanic | Code | Test |
|---|---|---|---|
| E-01 | Turn clock and cap | `domain/turns.ts` | `domain`: E-01 (two tests); `services`: turns build up while away |
| E-02 | Rounds, player limit | `services/rounds.ts`, `scripts/create-round.ts` | `services`: last 3 places, stores close; `web`: after the round ends |
| E-03 | Starting cash | `services/pimps.ts` | `services`: E-03 |
| E-04, E-05 | Net worth | `domain/networth.ts` | `domain`: E-04, E-05 |
| E-06 to E-09 | Store prices and trading | `rules/ruleset.ts`, `domain/trade.ts` | `domain`: E-06 to E-09; `services`: buying and selling |
| E-10 | Selling crack lowers net worth | `rules/ruleset.ts` | `domain`: E-10 |
| E-11 | City and national ranks | `services/pimps.ts` | `services`: rankings; `web`: players see each other |
| E-12 | City choice | `db/migrations/001` | `services`: one pimp per account |
| E-13 | Find Pimp, profiles | `services/pimps.ts` | `services`: search; `web`: players see each other |
| E-20 to E-30 | Scouting, payout, happiness, crack, events | - (M2) | - |
| E-40 to E-52 | Attacks | - (M3) | - |
| E-65, E-67 | Messages, logs, profile text | - (M4) | - |
| E-60 to E-64, E-66 | Alliances, travel | - (M5) | - |
| E-68 | No bank | Deliberately absent | - |

## Brief's acceptance criteria

| Criterion | State |
|---|---|
| Register, log in, persist | Met: `web`: sign up ... everything is still there |
| Economy | Partly: stores work; income arrives with M2 |
| Inventory | Partly: buy, sell, hold; supplies and guns have no effect until M2 and M3 |
| Combat | Not met (M3) |
| Player interactions | Partly: ranks, search, profiles |
| Progression | Partly: net worth and rank |
| Consistent database | Met for M1: race tests, ledger reconciliation |
| Security tested | Met for M1: tampering, replay, CSRF, escaping, rate limit |
| Classic interface | Partly: period style; exact layout unknown (U-14) |
| No dead buttons | Met: `web`: every link and page works |
| No fake data | Met |
