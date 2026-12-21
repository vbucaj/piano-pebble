CREATE TABLE learner_profiles (
  family_id text NOT NULL,
  id text NOT NULL,
  nickname text NOT NULL,
  revision uuid NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (family_id, id)
);

CREATE TABLE lessons (
  family_id text NOT NULL,
  profile_id text NOT NULL,
  id text NOT NULL,
  title text NOT NULL,
  book integer NOT NULL,
  notation text NOT NULL,
  notice text NOT NULL,
  plans jsonb NOT NULL CHECK (jsonb_typeof(plans) = 'array'),
  PRIMARY KEY (family_id, profile_id, id),
  FOREIGN KEY (family_id, profile_id) REFERENCES learner_profiles ON DELETE CASCADE
);

CREATE TABLE lesson_progress (
  family_id text NOT NULL,
  profile_id text NOT NULL,
  lesson_id text NOT NULL,
  position integer NOT NULL CHECK (position >= 0),
  measure integer NOT NULL CHECK (measure > 0),
  steps integer NOT NULL CHECK (steps > position),
  speed text NOT NULL,
  finished boolean NOT NULL,
  updated_ms bigint NOT NULL,
  PRIMARY KEY (family_id, profile_id, lesson_id),
  FOREIGN KEY (family_id, profile_id, lesson_id) REFERENCES lessons ON DELETE CASCADE
);

CREATE TABLE tutor_usage (
  family_id text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX usage_by_family ON tutor_usage (family_id, requested_at);
