-- EduBI Stage 4 database schema (PostgreSQL 16+)
-- Part A: core intelligence entities (PRD v1.1 section 16.5, ENT-*), with permanent IDs,
--         slug history and versioned fields (FR-DATA-01 to FR-DATA-10).
-- Part B: the autonomous editorial and market intelligence engine (Stage 4 brief, section 11).
-- Commercial entities (plans, subscriptions, sponsorship, orders) are deliberately left out.
--
-- Conventions
--   * Every entity has a permanent text ID with a type prefix (ORG-000001). IDs never change or get reused.
--     Slugs are presentation only and keep their history in slug_history.
--   * Foreign keys always reference IDs, never slugs.
--   * Tracked fields are written through field_versions (history, never overwrite). The current value is
--     also kept on the entity row for fast reads, and the two are kept in step in one transaction.
--   * Every row that came from the outside world links to a source or a source_document.
--   * Retrieved web content is stored as data; it is never executed or treated as instructions.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS citext;
-- pgvector (near-duplicate clustering and entity matching) is optional. The standard Windows installer does
-- not include it, so the embedding columns are added at the end of this file only when it is available.
DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS vector;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pgvector not available: embedding columns skipped (matching uses trigram similarity instead).';
END $$;

-- ---------------------------------------------------------------------------------------------
-- Part A. Reference data and core entities
-- ---------------------------------------------------------------------------------------------

CREATE TYPE confidence_grade AS ENUM ('A', 'B', 'C');
CREATE TYPE coverage_level   AS ENUM ('primary', 'secondary', 'watch');
CREATE TYPE data_layer       AS ENUM ('verified', 'live_pilot', 'demo');   -- keeps fictional demo data and unverified pilot data apart



CREATE TABLE id_counters (prefix text PRIMARY KEY, last_value bigint NOT NULL DEFAULT 0);
CREATE FUNCTION next_entity_id(p text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
  INSERT INTO id_counters(prefix, last_value) VALUES (p, 1)
  ON CONFLICT (prefix) DO UPDATE SET last_value = id_counters.last_value + 1
  RETURNING last_value INTO n;
  RETURN p || '-' || lpad(n::text, 6, '0');
END $$;

CREATE TABLE countries (                                   -- ENT-COUNTRY, GEO-03
  iso            char(2) PRIMARY KEY,
  name           text NOT NULL,
  region         text NOT NULL CHECK (region IN ('GCC', 'Africa', 'Other')),
  coverage       coverage_level NOT NULL,
  currency       char(3) NOT NULL,
  languages      text[] NOT NULL DEFAULT '{en}',
  summary        text,
  regulator_note text
);

CREATE TABLE taxonomy_terms (                              -- ENT-TAXONOMY, ADM-08
  taxonomy   text NOT NULL,          -- sector, org_type, project_status, deal_type, relationship_type, change_event_type, listing_category, content_class
  code       text NOT NULL,
  label      text NOT NULL,
  parent     text,
  sort_order int NOT NULL DEFAULT 0,
  active     boolean NOT NULL DEFAULT true,
  PRIMARY KEY (taxonomy, code)
);

CREATE TABLE users (                                        -- ENT-USER (admin and editorial staff in R1)
  id         text PRIMARY KEY DEFAULT next_entity_id('USR'),
  email      citext UNIQUE NOT NULL,
  name       text NOT NULL,
  roles      text[] NOT NULL DEFAULT '{}',   -- admin, editor, researcher, olmec_deal_team
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE publishers (                                   -- who publishes: media, company, government, blog, podcast
  id                 text PRIMARY KEY DEFAULT next_entity_id('PUB'),
  name               text NOT NULL,
  primary_domain     text UNIQUE NOT NULL,
  publisher_type     text NOT NULL CHECK (publisher_type IN ('media', 'company', 'government', 'regulator', 'research', 'association', 'blog', 'podcast_video', 'unknown')),
  country_iso        char(2) REFERENCES countries,
  credibility        smallint NOT NULL DEFAULT 50 CHECK (credibility BETWEEN 0 AND 100),
  credibility_basis  text,                       -- why this score (editor note or rule)
  permission         text NOT NULL DEFAULT 'link_and_summary'
                     CHECK (permission IN ('blocked', 'link_only', 'link_and_summary', 'excerpt_allowed', 'full_text_licensed')),
  image_rights       text NOT NULL DEFAULT 'none' CHECK (image_rights IN ('none', 'licensed', 'own_content')),
  paywalled          boolean NOT NULL DEFAULT false,
  robots_respected   boolean NOT NULL DEFAULT true,
  status             text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'trusted', 'blocked')),
  first_seen_at      timestamptz NOT NULL DEFAULT now(),
  reviewed_by        text REFERENCES users,
  reviewed_at        timestamptz
);

CREATE TABLE sources (                                      -- ENT-SOURCE: a specific feed, register or page we monitor
  id            text PRIMARY KEY DEFAULT next_entity_id('SRC'),
  publisher_id  text REFERENCES publishers,
  name          text NOT NULL,
  source_type   text NOT NULL,     -- official register, procurement portal, company release, media, rss, submission
  url           text,
  country_iso   char(2) REFERENCES countries,
  reliability   text NOT NULL CHECK (reliability IN ('High', 'Medium', 'Low')),
  permission    text NOT NULL DEFAULT 'Pending',
  last_fetched  timestamptz
);

CREATE TABLE slug_history (                                 -- FR-DATA-10: old URLs keep resolving
  entity_id  text NOT NULL,
  slug       text NOT NULL,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to   timestamptz,
  PRIMARY KEY (entity_id, slug)
);
CREATE UNIQUE INDEX slug_history_current ON slug_history (slug) WHERE valid_to IS NULL;

CREATE TABLE organisations (                                -- ENT-ORG
  id            text PRIMARY KEY DEFAULT next_entity_id('ORG'),
  slug          text UNIQUE NOT NULL,
  name          text NOT NULL,
  aliases       text[] NOT NULL DEFAULT '{}',   -- incl. Arabic names, for entity matching
  types         text[] NOT NULL,
  country_iso   char(2) REFERENCES countries,
  city          text,
  website       text,
  segments      text[] NOT NULL DEFAULT '{}',
  ownership     text,
  size_band     text,
  founded       smallint,
  description   text,
  layer         data_layer NOT NULL DEFAULT 'verified',
  completeness  smallint,
  claimed_by    text REFERENCES users,
  last_verified date
);
CREATE INDEX organisations_name_trgm ON organisations USING gin (name gin_trgm_ops);

CREATE TABLE people (                                       -- ENT-PERSON (executives, interviewees, appointments)
  id              text PRIMARY KEY DEFAULT next_entity_id('PER'),
  slug            text UNIQUE NOT NULL,
  name            text NOT NULL,
  aliases         text[] NOT NULL DEFAULT '{}',
  role_title      text,
  organisation_id text REFERENCES organisations,
  public          boolean NOT NULL DEFAULT false,
  removal_requested boolean NOT NULL DEFAULT false,
  layer           data_layer NOT NULL DEFAULT 'verified'
);

CREATE TABLE institutions (                                 -- ENT-INSTITUTION
  id            text PRIMARY KEY DEFAULT next_entity_id('INS'),
  slug          text UNIQUE NOT NULL,
  name          text NOT NULL,
  operator_id   text REFERENCES organisations,
  country_iso   char(2) NOT NULL REFERENCES countries,
  city          text,
  segment       text NOT NULL,
  curricula     text[] NOT NULL DEFAULT '{}',
  capacity      int,
  enrolment     int,
  fee_band      text,
  year_opened   smallint,
  accreditation text,
  project_id    text,               -- set when converted from a project (FR-PRJ-04)
  layer         data_layer NOT NULL DEFAULT 'verified',
  last_verified date,
  confidence    confidence_grade
);

CREATE TABLE projects (                                     -- ENT-PROJECT
  id            text PRIMARY KEY DEFAULT next_entity_id('PRJ'),
  slug          text UNIQUE NOT NULL,
  name          text NOT NULL,
  project_type  text NOT NULL,
  developer_id  text REFERENCES organisations,
  operator_id   text REFERENCES organisations,
  country_iso   char(2) NOT NULL REFERENCES countries,
  city          text,
  segment       text NOT NULL,
  curricula     text[] NOT NULL DEFAULT '{}',
  capacity      int,
  opening_year  smallint,
  investment_amount numeric, investment_currency char(3), investment_usd numeric, investment_fx_date date,  -- GEO-06
  status        text NOT NULL,
  confidence    confidence_grade NOT NULL,
  description   text,
  layer         data_layer NOT NULL DEFAULT 'verified'
);
ALTER TABLE institutions ADD FOREIGN KEY (project_id) REFERENCES projects;

CREATE TABLE project_status_history (                       -- FR-PRJ-02 / AC-PRJ-02.1: no status change without a source
  project_id  text NOT NULL REFERENCES projects,
  status      text NOT NULL,
  status_date date NOT NULL,
  source_id   text REFERENCES sources,
  source_document_id text,           -- FK added after source_documents exists
  recorded_by text REFERENCES users,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CHECK (source_id IS NOT NULL OR source_document_id IS NOT NULL)
);

CREATE TABLE transactions (                                 -- ENT-TRANSACTION
  id             text PRIMARY KEY DEFAULT next_entity_id('DEA'),
  slug           text UNIQUE NOT NULL,
  title          text NOT NULL,
  deal_type      text NOT NULL,
  announced_on   date,
  completed_on   date,
  target_id      text REFERENCES organisations,
  acquirer_ids   text[] NOT NULL DEFAULT '{}',
  value_amount   numeric, value_currency char(3), value_usd numeric, value_fx_date date,
  stake_pct      numeric(5,2),
  status         text NOT NULL,
  country_iso    char(2) REFERENCES countries,
  segment        text,
  confidence     confidence_grade NOT NULL,
  layer          data_layer NOT NULL DEFAULT 'verified'
);

CREATE TABLE tenders (                                      -- ENT-TENDER
  id          text PRIMARY KEY DEFAULT next_entity_id('TND'),
  slug        text UNIQUE NOT NULL,
  title       text NOT NULL,
  issuer_id   text REFERENCES organisations,
  country_iso char(2) NOT NULL REFERENCES countries,
  category    text,
  summary     text,
  published_on date, deadline date,
  est_value   text,
  source_url  text,
  status      text NOT NULL,
  winner_id   text REFERENCES organisations,
  layer       data_layer NOT NULL DEFAULT 'verified'
);

CREATE TABLE listings (                                     -- ENT-LISTING (opportunities, 13 categories)
  id           text PRIMARY KEY DEFAULT next_entity_id('LST'),
  ref_code     text UNIQUE NOT NULL,
  category     text NOT NULL,
  origin       text NOT NULL CHECK (origin IN ('olmec_mandate', 'authorised_third_party', 'publicly_reported')),
  authority_record text,
  source_url   text,
  title        text NOT NULL,
  summary      text,
  country_iso  char(2) NOT NULL REFERENCES countries,
  segment      text,
  metrics      jsonb NOT NULL DEFAULT '{}',   -- deal size, revenue, capacity, plot area… (structured, filterable)
  status       text NOT NULL,
  posted_on    date, expires_on date,
  layer        data_layer NOT NULL DEFAULT 'verified',
  -- An inferred opportunity is a hypothesis, never a listing (brief 7). Listings require an origin and authority.
  CHECK (origin <> 'authorised_third_party' OR authority_record IS NOT NULL),
  CHECK (origin <> 'publicly_reported' OR source_url IS NOT NULL)
);

CREATE TABLE requirements (                                 -- ENT-MANDATE (investor and operator requirements)
  id               text PRIMARY KEY DEFAULT next_entity_id('REQ'),
  ref_code         text UNIQUE NOT NULL,
  requirement_type text NOT NULL,
  origin           text NOT NULL,
  title            text NOT NULL,
  summary          text,
  countries        char(2)[] NOT NULL,
  segments         text[] NOT NULL,
  ticket_usd_min   numeric, ticket_usd_max numeric,
  name_opt_in      boolean NOT NULL DEFAULT false,
  posted_on        date,
  layer            data_layer NOT NULL DEFAULT 'verified'
);

CREATE TABLE articles (                                     -- ENT-ARTICLE: original EduBI content AND curated external items
  id               text PRIMARY KEY DEFAULT next_entity_id('ART'),
  slug             text UNIQUE NOT NULL,
  content_origin   text NOT NULL CHECK (content_origin IN ('edubi_original', 'external_curated', 'press_release', 'ai_insight')),  -- brief 6 labels
  article_type     text NOT NULL,       -- news, feature, intelligence, interview, research, opinion
  headline         text NOT NULL,
  summary          text,                -- for external items: EduBI's own brief original summary
  why_it_matters   text,
  body             text,                -- NULL for external_curated: we link, we do not reproduce
  author           text,
  published_at     timestamptz NOT NULL,
  -- external attribution (required when content_origin = 'external_curated')
  original_headline text,
  publisher_id     text REFERENCES publishers,
  original_author  text,
  canonical_url    text,
  original_published_at timestamptz,
  image_rights     text NOT NULL DEFAULT 'none',
  ai_assisted      boolean NOT NULL DEFAULT false,
  countries        char(2)[] NOT NULL DEFAULT '{}',
  segment          text,
  topic            text,
  layer            data_layer NOT NULL DEFAULT 'verified',
  CHECK (content_origin <> 'external_curated' OR (canonical_url IS NOT NULL AND publisher_id IS NOT NULL AND body IS NULL))
);

CREATE TABLE article_mentions (                             -- ENT-MENTION
  article_id  text NOT NULL REFERENCES articles,
  entity_id   text NOT NULL,          -- any entity ID (ORG-, PRJ-, DEA-, …) or country ISO
  role        text NOT NULL DEFAULT 'mentioned',
  PRIMARY KEY (article_id, entity_id, role)
);

CREATE TABLE relationships (                                -- ENT-RELATIONSHIP, FR-DATA-05
  id             text PRIMARY KEY DEFAULT next_entity_id('REL'),
  from_entity_id text NOT NULL,
  to_entity_id   text NOT NULL,
  rel_type       text NOT NULL,
  stake_pct      numeric(5,2),
  start_date     date NOT NULL,
  end_date       date,
  source_id      text REFERENCES sources,
  source_document_id text,
  confidence     confidence_grade NOT NULL,
  status         text NOT NULL DEFAULT 'verified' CHECK (status IN ('verified', 'reported', 'hypothesis_promoted')),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE TABLE change_events (                                -- ENT-CHANGE, FR-DATA-06 (business activity timeline)
  id            text PRIMARY KEY DEFAULT next_entity_id('CHG'),
  entity_id     text NOT NULL,
  event_type    text NOT NULL,
  event_date    date NOT NULL,
  description   text NOT NULL,
  old_value     text, new_value text,
  source_id     text REFERENCES sources,
  source_document_id text,
  confidence    confidence_grade,
  published     boolean NOT NULL DEFAULT false
);

CREATE TABLE field_versions (                               -- ENT-FIELD-HISTORY, FR-DATA-01 to 04
  entity_id   text NOT NULL,
  field       text NOT NULL,
  value       text NOT NULL,
  valid_from  date NOT NULL,
  valid_to    date,
  source_id   text REFERENCES sources,
  source_document_id text,
  confidence  confidence_grade NOT NULL,
  verified_at timestamptz,
  verified_by text,
  accepted_by text REFERENCES users,
  PRIMARY KEY (entity_id, field, valid_from),
  CHECK (valid_to IS NULL OR valid_to > valid_from)
);
CREATE UNIQUE INDEX field_versions_one_current ON field_versions (entity_id, field) WHERE valid_to IS NULL;

CREATE TABLE review_tasks (                                 -- ENT-REVIEW-TASK; extended to carry engine bundles
  id             text PRIMARY KEY DEFAULT next_entity_id('RT'),
  task_kind      text NOT NULL,       -- news_draft, project_candidate, transaction_candidate, entity_match, profile_update, featured_recommendation, hypothesis
  status         text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'approved', 'edited', 'rejected', 'applied', 'expired')),
  bundle_id      text,                -- groups the proposed changes from one discovery (see engine_bundles)
  depends_on     text[] NOT NULL DEFAULT '{}',
  payload        jsonb NOT NULL,      -- proposed fields: current, proposed, source span
  edited_payload jsonb,
  confidence     numeric(4,3),
  prompt_version text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  decided_by     text REFERENCES users,
  decided_at     timestamptz,
  decision_note  text
);

CREATE TABLE enquiries (                                    -- ENT-ENQUIRY (unchanged from Stage 3)
  ref          text PRIMARY KEY,
  form_type    text NOT NULL,
  related_entity_id text,
  contact      jsonb NOT NULL,
  fields       jsonb NOT NULL DEFAULT '{}',
  consents     jsonb NOT NULL,         -- data_processing, third_party_referral, newsletter, recorded_at, wording_version
  status       text NOT NULL,
  owner_id     text REFERENCES users,
  routed_to    text,
  received_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE newsletter_subscribers (                       -- ENT-SUBSCRIBER
  email        citext PRIMARY KEY,
  org_type     text,
  markets      text[] NOT NULL DEFAULT '{}',
  source       text NOT NULL,
  consent_at   timestamptz NOT NULL,
  wording_version text NOT NULL,
  status       text NOT NULL CHECK (status IN ('pending_confirmation', 'confirmed', 'unsubscribed')),
  import_source text
);

CREATE TABLE audit_log (                                    -- ENT-AUDIT, ADM-14: every approval, edit, override, pause
  id          bigserial PRIMARY KEY,
  at          timestamptz NOT NULL DEFAULT now(),
  actor       text NOT NULL,          -- user ID or 'engine'
  action      text NOT NULL,
  entity_id   text,
  before      jsonb,
  after       jsonb,
  reason      text
);

-- ---------------------------------------------------------------------------------------------
-- Part B. Autonomous editorial and market intelligence engine
-- ---------------------------------------------------------------------------------------------

CREATE TABLE search_providers (                             -- brief 1: interchangeable providers
  code            text PRIMARY KEY,        -- claude_web_search, brave, tavily, rss, official_feed, approved_extraction, submission
  label           text NOT NULL,
  enabled         boolean NOT NULL DEFAULT false,
  priority        smallint NOT NULL DEFAULT 100,   -- lower runs first; others are fallbacks
  supports_news   boolean NOT NULL DEFAULT true,
  supports_arabic boolean NOT NULL DEFAULT true,
  daily_request_cap int NOT NULL DEFAULT 200,
  monthly_budget_usd numeric(8,2),          -- usage guardrail, not a pricing feature
  config          jsonb NOT NULL DEFAULT '{}'   -- endpoint options; secrets live in the secret store, never here
);

CREATE TABLE search_queries (                               -- brief 2: configurable query library
  id               text PRIMARY KEY DEFAULT next_entity_id('QRY'),
  query_text       text NOT NULL,
  language         text NOT NULL CHECK (language IN ('en', 'ar')),
  country_iso      char(2) REFERENCES countries,
  sector           text,
  content_category text,          -- news, interview, research, transaction, project, tender, regulation, appointment, listing, requirement, property, edtech_investment, media
  commercial_topic text,
  date_window_days smallint NOT NULL DEFAULT 7,
  origin           text NOT NULL DEFAULT 'library' CHECK (origin IN ('library', 'follow_up', 'watchlist', 'editor')),
  parent_query_id  text REFERENCES search_queries,      -- follow-up lineage
  depth            smallint NOT NULL DEFAULT 0,
  active           boolean NOT NULL DEFAULT true,
  schedule_slots   text[] NOT NULL DEFAULT '{morning,midday,evening}',
  last_run_at      timestamptz,
  yield_score      numeric(5,2)                         -- share of results that became eligible candidates (learning signal)
);

CREATE TABLE research_cycles (                              -- brief 10: one scheduled run
  id             text PRIMARY KEY DEFAULT next_entity_id('CYC'),
  slot           text NOT NULL CHECK (slot IN ('morning', 'midday', 'evening', 'manual')),
  started_at     timestamptz NOT NULL DEFAULT now(),
  finished_at    timestamptz,
  status         text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'stopped_limit', 'failed', 'paused')),
  limits         jsonb NOT NULL,   -- max_depth, max_requests, max_seconds, max_usd
  usage          jsonb NOT NULL DEFAULT '{}',  -- requests, tokens, seconds, usd per provider
  step_results   jsonb NOT NULL DEFAULT '[]',  -- the 14 steps with counts and timings
  error          text
);

CREATE TABLE search_executions (                            -- brief 11: one provider call
  id            text PRIMARY KEY DEFAULT next_entity_id('EXE'),
  cycle_id      text NOT NULL REFERENCES research_cycles,
  query_id      text NOT NULL REFERENCES search_queries,
  provider_code text NOT NULL REFERENCES search_providers,
  requested_at  timestamptz NOT NULL DEFAULT now(),
  duration_ms   int,
  result_count  int,
  status        text NOT NULL CHECK (status IN ('ok', 'error', 'rate_limited', 'skipped_budget')),
  error         text,
  usage         jsonb
);

CREATE TABLE source_documents (                             -- brief 11: one retrieved document (untrusted data)
  id                 text PRIMARY KEY DEFAULT next_entity_id('DOC'),
  canonical_url      text UNIQUE NOT NULL,
  url_hash           bytea NOT NULL,
  publisher_id       text REFERENCES publishers,
  original_headline  text NOT NULL,
  author             text,
  language           text,
  published_at       timestamptz,            -- publication date (from the page or provider)
  event_date         date,                   -- when the thing happened (extracted)
  discovered_at      timestamptz NOT NULL DEFAULT now(),  -- discovery date
  date_confidence    text CHECK (date_confidence IN ('stated', 'inferred', 'unknown')),
  snippet            text,                   -- provider snippet, length-capped
  extracted_text_ref text,                   -- object-store key for permitted extraction only; never republished
  access             text NOT NULL DEFAULT 'open' CHECK (access IN ('open', 'paywalled', 'blocked_robots', 'error')),
  content_hash       bytea,
  injection_flags    text[] NOT NULL DEFAULT '{}'   -- embedded instructions detected and ignored
);
ALTER TABLE project_status_history ADD FOREIGN KEY (source_document_id) REFERENCES source_documents;
ALTER TABLE relationships           ADD FOREIGN KEY (source_document_id) REFERENCES source_documents;
ALTER TABLE change_events           ADD FOREIGN KEY (source_document_id) REFERENCES source_documents;
ALTER TABLE field_versions          ADD FOREIGN KEY (source_document_id) REFERENCES source_documents;

CREATE TABLE duplicate_clusters (                           -- brief 4/11: reports of the same event
  id               text PRIMARY KEY DEFAULT next_entity_id('CLU'),
  event_label      text NOT NULL,
  first_seen_at    timestamptz NOT NULL DEFAULT now(),
  representative_candidate_id text,          -- best report of the event; set after scoring
  status           text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'merged', 'split'))
);

CREATE TABLE discovery_candidates (                         -- brief 11: one candidate item per document per cycle
  id                   text PRIMARY KEY DEFAULT next_entity_id('CAN'),
  cycle_id             text NOT NULL REFERENCES research_cycles,
  execution_id         text REFERENCES search_executions,
  source_document_id   text NOT NULL REFERENCES source_documents,
  cluster_id           text REFERENCES duplicate_clusters,
  is_cluster_representative boolean NOT NULL DEFAULT false,
  status               text NOT NULL DEFAULT 'new'
                       CHECK (status IN ('new', 'excluded', 'scored', 'recommended', 'approved', 'rejected', 'published', 'archived')),
  exclusion_reason     text,                 -- consumer content, out of date window, blocked publisher, paywall…
  summary              text,                 -- brief ORIGINAL summary (never copied text)
  why_it_matters       text,
  countries            char(2)[] NOT NULL DEFAULT '{}',
  sectors              text[] NOT NULL DEFAULT '{}',
  verification_status  text NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'corroborated', 'verified', 'disputed')),
  permission_status    text NOT NULL DEFAULT 'pending',    -- derived from publisher permission at decision time
  image_rights_status  text NOT NULL DEFAULT 'none',
  extracted            jsonb NOT NULL DEFAULT '{}',        -- structured fields: amounts, capacity, dates, parties
  model_version        text,
  created_at           timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE duplicate_clusters ADD FOREIGN KEY (representative_candidate_id) REFERENCES discovery_candidates;

CREATE TABLE content_classifications (                      -- brief 3: one row per class (multi-label)
  candidate_id  text NOT NULL REFERENCES discovery_candidates,
  content_class text NOT NULL,       -- news, interview, opinion, analysis, research_report, investment_opportunity, transaction, education_project, regulatory, tender, leadership_appointment, commercial_signal
  confidence    numeric(4,3) NOT NULL,
  PRIMARY KEY (candidate_id, content_class)
);

CREATE TABLE editorial_scoring_models (                     -- brief 4: editable weights and thresholds
  id          text PRIMARY KEY DEFAULT next_entity_id('ESM'),
  weights     jsonb NOT NULL,     -- {"commercial":25,"strategic":20,"credibility":15,"geographic":10,"freshness":10,"impact":10,"depth":5,"novelty":5}
  thresholds  jsonb NOT NULL,     -- {"lead":85,"featured":75,"regular":60,"database":45}
  active      boolean NOT NULL DEFAULT false,
  created_by  text REFERENCES users,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_active_scoring_model ON editorial_scoring_models (active) WHERE active;

CREATE TABLE editorial_scores (
  candidate_id     text NOT NULL REFERENCES discovery_candidates,
  scoring_model_id text NOT NULL REFERENCES editorial_scoring_models,
  total            numeric(5,2) NOT NULL CHECK (total BETWEEN 0 AND 100),
  band             text NOT NULL CHECK (band IN ('lead', 'featured', 'regular', 'database', 'reject')),
  scored_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (candidate_id, scoring_model_id)
);

CREATE TABLE editorial_component_scores (
  candidate_id     text NOT NULL,
  scoring_model_id text NOT NULL,
  component        text NOT NULL,   -- commercial, strategic, credibility, geographic, freshness, impact, depth, novelty
  score            smallint NOT NULL CHECK (score BETWEEN 0 AND 100),
  explanation      text NOT NULL,
  PRIMARY KEY (candidate_id, scoring_model_id, component),
  FOREIGN KEY (candidate_id, scoring_model_id) REFERENCES editorial_scores
);

CREATE TABLE featured_placements (                          -- brief 5: what is (or was) in each slot
  id            text PRIMARY KEY DEFAULT next_entity_id('PLC'),
  slot          text NOT NULL,   -- lead, secondary_1..n, interview, intelligence, transaction, project, opportunity, newsletter, regular
  candidate_id  text REFERENCES discovery_candidates,
  article_id    text REFERENCES articles,
  starts_at     timestamptz NOT NULL,
  ends_at       timestamptz,
  pinned        boolean NOT NULL DEFAULT false,
  pinned_by     text REFERENCES users,
  scheduled     boolean NOT NULL DEFAULT false,    -- homepage editorial schedule
  CHECK (candidate_id IS NOT NULL OR article_id IS NOT NULL)
);

CREATE TABLE editorial_decisions (                          -- brief 5: why each item was selected, rejected, promoted or demoted
  id            text PRIMARY KEY DEFAULT next_entity_id('EDD'),
  cycle_id      text REFERENCES research_cycles,
  candidate_id  text REFERENCES discovery_candidates,
  decision      text NOT NULL CHECK (decision IN ('selected', 'rejected', 'promoted', 'demoted', 'kept', 'pinned', 'overridden', 'approved', 'published')),
  slot          text,
  reason        text NOT NULL,
  decided_by    text NOT NULL,     -- 'engine' or a user ID
  compared_with text[] NOT NULL DEFAULT '{}',   -- candidate or placement IDs it was compared against
  decided_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE content_publications (                         -- brief 11: publication history
  id            text PRIMARY KEY DEFAULT next_entity_id('PBL'),
  candidate_id  text REFERENCES discovery_candidates,
  article_id    text NOT NULL REFERENCES articles,
  action        text NOT NULL CHECK (action IN ('published', 'updated', 'unpublished', 'corrected')),
  channel       text NOT NULL CHECK (channel IN ('portal', 'homepage', 'newsletter')),
  approved_by   text NOT NULL REFERENCES users,       -- human approval required in R1
  automated     boolean NOT NULL DEFAULT false,       -- future: low-risk verified content only
  at            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE entity_match_candidates (                      -- brief 7/11
  id               text PRIMARY KEY DEFAULT next_entity_id('EMC'),
  candidate_id     text NOT NULL REFERENCES discovery_candidates,
  mention_text     text NOT NULL,
  mention_role     text,              -- acquirer, target, operator, developer, investor, interviewee, regulator
  entity_kind      text NOT NULL,
  matched_entity_id text,             -- NULL = proposed new entity
  match_score      numeric(4,3),
  match_method     text NOT NULL,     -- exact_alias, trigram, embedding, llm
  status           text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'confirmed', 'rejected', 'new_entity_created')),
  decided_by       text REFERENCES users
);

CREATE TABLE intelligence_hypotheses (                      -- brief 7: analytical, never shown as fact
  id            text PRIMARY KEY DEFAULT next_entity_id('HYP'),
  statement     text NOT NULL,       -- e.g. "Operator X may enter Saudi Arabia via a developer partnership"
  hypothesis_type text NOT NULL,     -- possible_transaction, possible_market_entry, possible_opportunity, possible_relationship, trend
  entity_ids    text[] NOT NULL DEFAULT '{}',
  confidence    numeric(4,3) NOT NULL,
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'supported', 'confirmed', 'refuted', 'expired')),
  confirmed_as_entity_id text,       -- set only when a human confirms it as a real record (e.g. a listing with authority)
  created_at    timestamptz NOT NULL DEFAULT now(),
  reviewed_by   text REFERENCES users
);

CREATE TABLE supporting_evidence (                          -- brief 7/11: every insight keeps its evidence
  id              text PRIMARY KEY DEFAULT next_entity_id('EVD'),
  hypothesis_id   text REFERENCES intelligence_hypotheses,
  relationship_id text REFERENCES relationships,
  candidate_id    text REFERENCES discovery_candidates,
  source_document_id text NOT NULL REFERENCES source_documents,
  quote_span      text,              -- short span for internal review only, not republished
  supports        boolean NOT NULL DEFAULT true,   -- false = contradicting evidence
  added_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(hypothesis_id, relationship_id, candidate_id) >= 1)
);

CREATE TABLE watchlists (                                   -- brief 8
  id           text PRIMARY KEY DEFAULT next_entity_id('WAT'),
  name         text NOT NULL,
  watch_type   text NOT NULL,   -- operator, investor, university, developer, executive, country_sector, project, pending_transaction, policy, trend
  entity_ids   text[] NOT NULL DEFAULT '{}',
  keywords     text[] NOT NULL DEFAULT '{}',   -- English and Arabic
  country_iso  char(2) REFERENCES countries,
  sector       text,
  origin       text NOT NULL DEFAULT 'editor' CHECK (origin IN ('editor', 'ai_suggested')),
  status       text NOT NULL DEFAULT 'active' CHECK (status IN ('suggested', 'active', 'paused', 'closed')),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE watchlist_events (
  id            text PRIMARY KEY DEFAULT next_entity_id('WEV'),
  watchlist_id  text NOT NULL REFERENCES watchlists,
  candidate_id  text REFERENCES discovery_candidates,
  change_event_id text REFERENCES change_events,
  summary       text NOT NULL,
  significance  smallint,
  at            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE follow_up_tasks (                              -- brief 2/8: recursive research with limits
  id               text PRIMARY KEY DEFAULT next_entity_id('FUT'),
  origin_candidate_id text REFERENCES discovery_candidates,
  hypothesis_id    text REFERENCES intelligence_hypotheses,
  watchlist_id     text REFERENCES watchlists,
  question         text NOT NULL,           -- the research question
  generated_query_ids text[] NOT NULL DEFAULT '{}',
  depth            smallint NOT NULL,
  status           text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'answered', 'unresolved', 'dropped_limit')),
  answer_summary   text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  last_attempt_at  timestamptz
);

CREATE TABLE engine_bundles (                               -- links the engine to the Stage 3 approval workflow
  id            text PRIMARY KEY DEFAULT next_entity_id('WF'),
  candidate_id  text NOT NULL REFERENCES discovery_candidates,
  status        text NOT NULL DEFAULT 'awaiting_review' CHECK (status IN ('awaiting_review', 'applied', 'discarded')),
  applied_at    timestamptz,
  applied_by    text REFERENCES users
);
ALTER TABLE review_tasks ADD FOREIGN KEY (bundle_id) REFERENCES engine_bundles;

CREATE TABLE automation_controls (                          -- pause switches and future low-risk automation
  key        text PRIMARY KEY,   -- engine_paused, provider:<code>:paused, auto_publish_low_risk
  value      jsonb NOT NULL,
  changed_by text REFERENCES users,
  changed_at timestamptz NOT NULL DEFAULT now()
);

-- Useful views
CREATE VIEW candidate_inbox AS
SELECT c.id, c.cycle_id, d.original_headline, p.name AS publisher, d.canonical_url, d.published_at, d.discovered_at,
       s.total, s.band, c.status, c.cluster_id, c.is_cluster_representative, c.verification_status, p.permission
FROM discovery_candidates c
JOIN source_documents d ON d.id = c.source_document_id
LEFT JOIN publishers p ON p.id = d.publisher_id
LEFT JOIN editorial_scores s ON s.candidate_id = c.id
  AND s.scoring_model_id = (SELECT id FROM editorial_scoring_models WHERE active);

-- Optional embedding columns (only when pgvector is installed).
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') THEN
    ALTER TABLE organisations    ADD COLUMN IF NOT EXISTS name_embedding vector(1024);
    ALTER TABLE source_documents ADD COLUMN IF NOT EXISTS embedding      vector(1024);
  END IF;
END $$;
