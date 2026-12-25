CREATE TABLE IF NOT EXISTS forma_users (owner TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, birth TEXT NOT NULL, password_hash TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS forma_sessions (token_hash TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS forma_codes (target TEXT PRIMARY KEY, code_hash TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS forma_session_owner ON forma_sessions(owner);
