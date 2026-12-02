CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE TABLE IF NOT EXISTS creations (
  account_id TEXT NOT NULL REFERENCES accounts(id),
  id TEXT NOT NULL,
  title TEXT NOT NULL,
  recipe TEXT NOT NULL,
  saved_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, id)
);
CREATE INDEX IF NOT EXISTS creations_recent ON creations(account_id, saved_at DESC);
CREATE TABLE IF NOT EXISTS auth_attempts (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_expiry ON auth_attempts(expires);

CREATE TABLE IF NOT EXISTS project_heads (
  account_id TEXT NOT NULL REFERENCES accounts(id),
  id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  title TEXT,
  recipe TEXT,
  deleted INTEGER NOT NULL,
  changed_at INTEGER NOT NULL,
  mutation TEXT NOT NULL,
  PRIMARY KEY (account_id,id)
);
CREATE TABLE IF NOT EXISTS project_history (
  account_id TEXT NOT NULL REFERENCES accounts(id),
  id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  title TEXT,
  recipe TEXT,
  deleted INTEGER NOT NULL,
  changed_at INTEGER NOT NULL,
  mutation TEXT,
  PRIMARY KEY (account_id,id,revision)
);
CREATE UNIQUE INDEX IF NOT EXISTS project_mutations ON project_history(account_id,id,mutation);

-- The existing library is a compatibility mirror. Old records enter history lazily.
CREATE TRIGGER IF NOT EXISTS project_first_revision AFTER INSERT ON project_heads
BEGIN
  INSERT OR IGNORE INTO project_history
    SELECT account_id,id,1,title,recipe,0,saved_at,NULL FROM creations WHERE account_id=NEW.account_id AND id=NEW.id;
  INSERT INTO project_history VALUES(NEW.account_id,NEW.id,NEW.revision,NEW.title,NEW.recipe,NEW.deleted,NEW.changed_at,NEW.mutation);
  INSERT INTO creations(account_id,id,title,recipe,saved_at)
    SELECT NEW.account_id,NEW.id,NEW.title,NEW.recipe,NEW.changed_at WHERE NEW.deleted=0
    ON CONFLICT(account_id,id) DO UPDATE SET title=excluded.title,recipe=excluded.recipe,saved_at=excluded.saved_at;
  DELETE FROM creations WHERE account_id=NEW.account_id AND id=NEW.id AND NEW.deleted=1;
END;
CREATE TRIGGER IF NOT EXISTS project_next_revision AFTER UPDATE OF revision ON project_heads
BEGIN
  INSERT INTO project_history VALUES(NEW.account_id,NEW.id,NEW.revision,NEW.title,NEW.recipe,NEW.deleted,NEW.changed_at,NEW.mutation);
  INSERT INTO creations(account_id,id,title,recipe,saved_at)
    SELECT NEW.account_id,NEW.id,NEW.title,NEW.recipe,NEW.changed_at WHERE NEW.deleted=0
    ON CONFLICT(account_id,id) DO UPDATE SET title=excluded.title,recipe=excluded.recipe,saved_at=excluded.saved_at;
  DELETE FROM creations WHERE account_id=NEW.account_id AND id=NEW.id AND NEW.deleted=1;
  DELETE FROM project_history WHERE account_id=NEW.account_id AND id=NEW.id AND revision<=NEW.revision-32;
END;
