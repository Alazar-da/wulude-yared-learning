-- The app is for church staff: approval no longer needs an age or a guardian's consent.
ALTER TABLE "members" DROP CONSTRAINT IF EXISTS "members_check";
