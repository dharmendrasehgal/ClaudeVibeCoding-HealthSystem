CREATE TABLE IF NOT EXISTS "settings" (
  "key"   text PRIMARY KEY,
  "value" text NOT NULL DEFAULT ''
);

INSERT INTO "settings" ("key", "value") VALUES ('clinic_name', 'My Clinic') ON CONFLICT DO NOTHING;
