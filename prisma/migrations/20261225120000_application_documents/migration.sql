ALTER TABLE "Application"
  ADD COLUMN "customCv" JSONB,
  ADD COLUMN "resumeOriginalName" TEXT,
  ADD COLUMN "resumeMimeType" TEXT,
  ADD COLUMN "resumeSizeBytes" INTEGER;
