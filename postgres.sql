CREATE SCHEMA IF NOT EXISTS midnight;
REVOKE ALL ON SCHEMA midnight FROM PUBLIC;
CREATE TABLE IF NOT EXISTS midnight.events(id text PRIMARY KEY, unlock bigint NOT NULL);
INSERT INTO midnight.events VALUES('ny27',1798741800000) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS midnight.creators(id serial PRIMARY KEY,name text NOT NULL,phone text NOT NULL,hash text UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS midnight.sessions(hash text PRIMARY KEY,owner integer REFERENCES midnight.creators ON DELETE CASCADE,expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS midnight.admin_sessions(hash text PRIMARY KEY,expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS midnight.suspended(owner integer PRIMARY KEY REFERENCES midnight.creators ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS midnight.wishes(id serial PRIMARY KEY,owner integer NOT NULL REFERENCES midnight.creators ON DELETE CASCADE,event text DEFAULT 'ny27' REFERENCES midnight.events,created bigint NOT NULL,token text UNIQUE,data text NOT NULL);
CREATE INDEX IF NOT EXISTS owned ON midnight.wishes(owner);
CREATE INDEX IF NOT EXISTS session_owner ON midnight.sessions(owner);
CREATE INDEX IF NOT EXISTS session_expiry ON midnight.sessions(expires);
ALTER TABLE midnight.creators ENABLE ROW LEVEL SECURITY;
ALTER TABLE midnight.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE midnight.admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE midnight.suspended ENABLE ROW LEVEL SECURITY;
ALTER TABLE midnight.wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE midnight.events ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE VIEW midnight.public_wishes AS
SELECT token,data::jsonb->>'recipient' recipient,data::jsonb->>'sender' sender,(data::jsonb->>'theme')::integer theme,
CASE WHEN extract(epoch FROM clock_timestamp())*1000>=unlock THEN data END payload
FROM midnight.wishes JOIN midnight.events ON event=events.id WHERE token IS NOT NULL;
