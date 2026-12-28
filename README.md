# Streets Empire

A turn-based multiplayer browser game that reconstructs the mechanics of PimpWar (pimpwar.com, 2001) with original code, names and styling. Adult satire; players must confirm they are 18 or older.

**State:** Milestone 1 of 6. You can sign up, join a round, trade at four stores, and compete on net worth. There is no scouting, income or combat yet.

## Run it

Needs Node 22.18+ and PostgreSQL (tested on 16).

```bash
npm install
createuser --createdb --pwprompt streets   # password: streets, or edit .env
createdb --owner streets streets_empire
cp .env.example .env
npm run migrate
npm run round:create -- --name "Round 1"
npm start
```

Open http://localhost:3000. A round lasts 30 days with 10,000 places unless you pass `--days` or `--players`. To reset the game, create another round.

In production, serve over HTTPS with `COOKIE_SECURE=true`.

## Test

```bash
npm run typecheck
npm test
```

Tests create and drop their own databases on the server in `TEST_DATABASE_URL`.

## Documentation

- [Original game research](docs/ORIGINAL_GAME_RESEARCH.md)
- [Evidence matrix](docs/MECHANICS_EVIDENCE_MATRIX.md)
- [Unknown mechanics](docs/UNKNOWN_MECHANICS.md)
- [Gameplay specification](docs/GAMEPLAY_SPECIFICATION.md)
- [Architecture and milestones](docs/ARCHITECTURE.md)
- [Acceptance matrix](docs/ACCEPTANCE_MATRIX.md)
