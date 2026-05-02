-- Persist uploaded PDF path on disk (nullable for documents uploaded before this migration).
ALTER TABLE documents ADD COLUMN IF NOT EXISTS storage_path VARCHAR(1024);
