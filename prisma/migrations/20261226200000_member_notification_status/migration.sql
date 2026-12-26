-- Whether the member has notifications turned on in their phone, as the app last saw it.
ALTER TABLE "members" ADD COLUMN "notifications_on" BOOLEAN, ADD COLUMN "notifications_checked_at" TIMESTAMPTZ(6);
