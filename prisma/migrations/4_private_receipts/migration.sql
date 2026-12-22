-- Phase 2: receipt photos become private, one folder per user.

-- The column now holds the file's path inside the bucket ("<userId>/<uuid>.jpg"), not a public link.
ALTER TABLE "Expense" RENAME COLUMN "receiptUrl" TO "receiptPath";
UPDATE "Expense"
SET "receiptPath" = "userId"::text || '/' || split_part("receiptPath", '/storage/v1/object/public/receipts/', 2)
WHERE "receiptPath" LIKE '%/storage/v1/object/public/receipts/%' AND "userId" IS NOT NULL;

-- Private bucket: files open only through short-lived signed links.
UPDATE storage.buckets SET public = false WHERE id = 'receipts';

-- Signed-in users can add, view and remove files only in their own folder.
DROP POLICY IF EXISTS "Anyone can upload receipt images" ON storage.objects;

CREATE POLICY "Users upload receipts to their own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'receipts' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "Users view their own receipts" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'receipts' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "Users delete their own receipts" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'receipts' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
