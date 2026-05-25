ALTER TYPE note_type ADD VALUE IF NOT EXISTS 'DOCTOR_REPLY';
--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN IF NOT EXISTS "parent_id" text REFERENCES "notes"("id") ON DELETE SET NULL;
