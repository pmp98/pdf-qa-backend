-- Run once against an existing database that was created before the `name` column existed.
ALTER TABLE users ADD COLUMN IF NOT EXISTS name VARCHAR(255);
UPDATE users SET name = SPLIT_PART(email, '@', 1) WHERE name IS NULL OR TRIM(name) = '';
ALTER TABLE users ALTER COLUMN name SET NOT NULL;
