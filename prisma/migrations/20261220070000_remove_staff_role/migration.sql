-- The staff role is removed: anyone who had it becomes a teacher.
UPDATE "members" SET "role" = 'teacher' WHERE "role" = 'staff';
ALTER TABLE "members" DROP CONSTRAINT IF EXISTS "members_role_check";
ALTER TABLE "members" ADD CONSTRAINT "members_role_check" CHECK (role IN ('member','teacher','admin','main_admin'));
