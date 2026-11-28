-- =============================================================================
-- Golden Record — Nullable conflict_queue.confidence_score (D-026 / D-027)
-- migration_023.sql
--
-- What this migration does:
--   1. Drops NOT NULL on conflict_queue.confidence_score so never-scored holds
--      (D-027) and D-023 multi-candidate holds can store NULL instead of 0.
--   Nothing else.
-- =============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'conflict_queue'
      AND column_name = 'confidence_score'
      AND is_nullable = 'YES'
  ) THEN
    RAISE EXCEPTION
      'migration_023 already applied — conflict_queue.confidence_score is already nullable. Aborting.';
  END IF;
END $$;

ALTER TABLE conflict_queue
  ALTER COLUMN confidence_score DROP NOT NULL;
