-- Storage objects must be removed through the Storage API so their bytes are
-- deleted. The cleanup script empties and deletes this bucket first.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'tasker-verification') THEN
    RAISE EXCEPTION 'Empty tasker-verification through the Storage API before this migration';
  END IF;
END $$;

DELETE FROM storage.buckets WHERE id = 'tasker-verification';
