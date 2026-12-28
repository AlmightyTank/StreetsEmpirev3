-- Milestone 1: accounts, rounds, pimps, holdings, cash ledger.

CREATE TABLE users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_ci ON users (lower(email));

CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,           -- SHA-256 of the cookie; the raw token is never stored
  user_id    bigint NOT NULL REFERENCES users ON DELETE CASCADE,
  csrf_token text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);
CREATE INDEX sessions_expiry ON sessions (expires_at);

CREATE TABLE cities (
  code text PRIMARY KEY,
  name text NOT NULL UNIQUE
);
INSERT INTO cities (code, name) VALUES
  ('nyc', 'New York City'),
  ('la', 'Los Angeles'),
  ('miami', 'Miami'),
  ('bh', 'Beverly Hills');

-- One row per game. A "reset" is a new round; finished rounds are kept.
CREATE TABLE rounds (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name             text NOT NULL UNIQUE,
  ruleset          text NOT NULL,
  starts_at        timestamptz NOT NULL,
  ends_at          timestamptz NOT NULL,
  player_limit     integer NOT NULL CHECK (player_limit > 0),
  next_pimp_number integer NOT NULL DEFAULT 1 CHECK (next_pimp_number > 0),
  CHECK (ends_at > starts_at),
  CHECK (next_pimp_number <= player_limit + 1)
);

-- Money is whole dollars. The upper bounds keep every value exactly
-- representable in JavaScript and stop the overflow the original suffered from.
CREATE TABLE pimps (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  round_id   bigint NOT NULL REFERENCES rounds,
  user_id    bigint NOT NULL REFERENCES users,
  number     integer NOT NULL,
  name       text NOT NULL CHECK (name ~ '^[A-Za-z0-9_.-]{3,20}$'),
  city       text NOT NULL REFERENCES cities,
  cash       bigint NOT NULL CHECK (cash BETWEEN 0 AND 1000000000000000),
  turns      integer NOT NULL CHECK (turns >= 0),
  last_tick  bigint NOT NULL,             -- index of the last turn tick credited
  net_worth  bigint NOT NULL CHECK (net_worth >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (round_id, user_id),
  UNIQUE (round_id, number)
);
CREATE UNIQUE INDEX pimps_name_ci ON pimps (round_id, lower(name));
CREATE INDEX pimps_national_rank ON pimps (round_id, net_worth DESC, number);
CREATE INDEX pimps_city_rank ON pimps (round_id, city, net_worth DESC, number);
CREATE INDEX pimps_user ON pimps (user_id);

CREATE TABLE assets (
  code text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('crew', 'supply', 'weapon', 'vehicle', 'drug'))
);
INSERT INTO assets (code, kind) VALUES
  ('hoes', 'crew'), ('thugs', 'crew'),
  ('condoms', 'supply'), ('medicine', 'supply'), ('beer', 'supply'),
  ('pistol', 'weapon'), ('shotgun', 'weapon'), ('smg', 'weapon'), ('ak47', 'weapon'),
  ('lowrider', 'vehicle'),
  ('crack', 'drug');

CREATE TABLE pimp_holdings (
  pimp_id  bigint NOT NULL REFERENCES pimps ON DELETE CASCADE,
  asset    text NOT NULL REFERENCES assets,
  quantity bigint NOT NULL CHECK (quantity BETWEEN 0 AND 1000000000000),
  PRIMARY KEY (pimp_id, asset)
);

-- Append-only audit trail: every change to a pimp's cash has one row here.
CREATE TABLE cash_ledger (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pimp_id        bigint NOT NULL REFERENCES pimps,
  request_id     uuid NOT NULL,
  kind           text NOT NULL CHECK (kind IN ('starting_cash', 'purchase', 'sale')),
  asset          text REFERENCES assets,
  quantity_delta bigint NOT NULL,
  unit_price     bigint NOT NULL CHECK (unit_price >= 0),
  cash_delta     bigint NOT NULL,
  cash_after     bigint NOT NULL CHECK (cash_after >= 0),
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pimp_id, request_id),           -- a form submission can only take effect once
  CHECK (kind = 'starting_cash'
         OR (asset IS NOT NULL AND quantity_delta <> 0
             AND cash_delta = -quantity_delta * unit_price))
);
CREATE INDEX cash_ledger_history ON cash_ledger (pimp_id, id DESC);

CREATE FUNCTION forbid_ledger_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'cash_ledger is append-only';
END $$;
CREATE TRIGGER cash_ledger_append_only BEFORE UPDATE OR DELETE ON cash_ledger
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_change();
