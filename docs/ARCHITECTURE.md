# Architecture and milestones

The repository was empty, so nothing was replaced.

## Stack

| Choice | Reason |
|---|---|
| Server-rendered HTML, no client JavaScript | Matches 2001; the browser holds no game state to tamper with |
| Node 22 running TypeScript directly, Fastify | No build step; six small runtime dependencies |
| PostgreSQL | Row locks, constraints and transactions protect the economy |

## Layers

- `src/rules/` - every number, each tagged with its evidence. Rounds store a ruleset ID, so prices never change mid-round.
- `src/domain/` - pure functions: turns, net worth, trade pricing.
- `src/services/` - database transactions.
- `src/web/` - routes and HTML. Every value is escaped by the `html` template.
- `db/migrations/` - ordered SQL, applied once.

## How the economy is protected

- An action locks the pimp's row, so its actions run one at a time.
- Each form carries a one-time ID; `UNIQUE (pimp_id, request_id)` means it can only count once.
- Cash, stock, net worth and the ledger row commit together. The ledger is append-only by trigger.
- `CHECK` constraints refuse negative or overflowing balances even if the code is wrong.
- Prices come only from the ruleset; clients send an item, a side and a quantity.

Accounts use scrypt password hashes, hashed session tokens, HttpOnly SameSite cookies, CSRF tokens, a cross-site check and rate limits (held in memory, so per server process).

## Milestones

| | Contents | State |
|---|---|---|
| M1 | Accounts, rounds, pimps, turn clock, stores, net worth, ranks, search, ledger | **Done** |
| M2 | Payout, happiness, scouting, crack production, events | Next; formulas need S5-S8 |
| M3 | Attacks and battle logs, starting with home invasion | Shooting formula ready |
| M4 | Messages, console, profile text | |
| M5 | Alliances, travel | |
| M6 | Administration: lookup, moderation, ledger inspection, audit log, round control | Needed before a public launch |
