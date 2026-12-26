-- Approving a member needs them to be 18 or older, or to have a guardian's consent.
-- The old rule compared years only (birth_year < year - 18), so someone who had just
-- turned 18, like a member born in September 2008 who registered in December 2026,
-- was refused. Use the full birth date when there is one.
ALTER TABLE "members" DROP CONSTRAINT IF EXISTS "members_check";
ALTER TABLE "members" ADD CONSTRAINT "members_check" CHECK (
  status <> 'approved'
  OR guardian_consent_at IS NOT NULL
  OR (birth_date IS NOT NULL AND birth_date <= (created_at - INTERVAL '18 years')::date)
  OR (birth_date IS NULL AND (birth_year IS NULL OR birth_year <= (EXTRACT(year FROM created_at))::integer - 18))
);
