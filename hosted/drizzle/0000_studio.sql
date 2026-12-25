CREATE TABLE IF NOT EXISTS profile (owner TEXT PRIMARY KEY, username TEXT NOT NULL, preferences TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS usage (bucket TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS histories (owner TEXT PRIMARY KEY, version TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS by_expiry ON histories (expires);
