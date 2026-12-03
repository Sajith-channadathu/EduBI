-- EduBI local application store (Windows laptop, PostgreSQL 16+).
-- Applied after schema.sql by scripts/local/setup.mjs. Safe to run again.
--
-- The portal and the engine work on complete records (the same shapes the user interface uses). The local app
-- keeps each record as one JSON document with its permanent ID, so nothing is lost on a round trip, and keeps
-- every earlier version in app_record_history. The relational tables in schema.sql remain the production
-- target; see docs/local-app/WINDOWS-LOCAL-APP.md for how the two relate.

CREATE TABLE IF NOT EXISTS app_records (
  collection  text        NOT NULL,          -- organisations, institutions, projects, deals, articles, ...
  id          text        NOT NULL,          -- permanent ID, e.g. ORG-000012 or art-...
  seq         int         NOT NULL DEFAULT 0,       -- order within the collection, as the interface shows it
  doc         jsonb       NOT NULL,
  layer       text GENERATED ALWAYS AS (coalesce(doc->>'layer', 'demo')) STORED,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  text,
  PRIMARY KEY (collection, id)
);
CREATE INDEX IF NOT EXISTS app_records_doc ON app_records USING gin (doc jsonb_path_ops);
CREATE INDEX IF NOT EXISTS app_records_layer ON app_records (collection, layer);

-- Every change keeps the previous version (history is never overwritten).
CREATE TABLE IF NOT EXISTS app_record_history (
  collection  text        NOT NULL,
  id          text        NOT NULL,
  doc         jsonb       NOT NULL,
  valid_from  timestamptz NOT NULL,
  valid_to    timestamptz NOT NULL DEFAULT now(),
  changed_by  text
);
CREATE INDEX IF NOT EXISTS app_record_history_id ON app_record_history (collection, id, valid_to DESC);

CREATE OR REPLACE FUNCTION app_records_keep_history() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    INSERT INTO app_record_history (collection, id, doc, valid_from, changed_by) VALUES (OLD.collection, OLD.id, OLD.doc, OLD.updated_at, 'deleted');
    RETURN OLD;
  END IF;
  IF OLD.doc IS DISTINCT FROM NEW.doc THEN
    INSERT INTO app_record_history (collection, id, doc, valid_from, changed_by) VALUES (OLD.collection, OLD.id, OLD.doc, OLD.updated_at, NEW.updated_by);
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS app_records_history ON app_records;
CREATE TRIGGER app_records_history BEFORE UPDATE OR DELETE ON app_records FOR EACH ROW EXECUTE FUNCTION app_records_keep_history();

-- Editorial desk, approval workflow and other application state (one JSON value per key).
CREATE TABLE IF NOT EXISTS app_state (
  key        text PRIMARY KEY,                -- desk, workflow
  value      jsonb       NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Private records. Never exported to the Bluehost site.
CREATE TABLE IF NOT EXISTS app_enquiries (
  ref        text PRIMARY KEY,
  doc        jsonb       NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS app_subscribers (
  email      citext PRIMARY KEY,
  doc        jsonb       NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Research cycles run by the local engine (simulation, or live search once paid APIs are approved).
CREATE TABLE IF NOT EXISTS app_engine_cycles (
  id         text PRIMARY KEY,
  as_of      date        NOT NULL,
  provider   text        NOT NULL,
  result     jsonb       NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Exports to the Bluehost test site.
CREATE TABLE IF NOT EXISTS app_exports (
  id         bigserial PRIMARY KEY,
  kind       text        NOT NULL,             -- update, full
  records    int         NOT NULL,
  zip_path   text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS app_meta (key text PRIMARY KEY, value text NOT NULL);
INSERT INTO app_meta VALUES ('local_app_schema', '1') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
