-- CreateTable
CREATE TABLE "announcements" (
    "id" BIGSERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'normal',
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "image_path" TEXT,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "expires_at" TIMESTAMPTZ(6),
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance" (
    "gathering_id" BIGINT NOT NULL,
    "member_id" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "note" TEXT,
    "method" TEXT NOT NULL DEFAULT 'admin',
    "marked_by" UUID,
    "marked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_pkey" PRIMARY KEY ("gathering_id","member_id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" BIGSERIAL NOT NULL,
    "sender_id" UUID,
    "body" TEXT,
    "image_path" TEXT,
    "audio_path" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gathering_codes" (
    "gathering_id" BIGINT NOT NULL,
    "code" TEXT NOT NULL,

    CONSTRAINT "gathering_codes_pkey" PRIMARY KEY ("gathering_id")
);

-- CreateTable
CREATE TABLE "gatherings" (
    "id" BIGSERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'meeting',
    "description" TEXT,
    "location" TEXT,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6),
    "audience" TEXT NOT NULL DEFAULT 'all',
    "self_checkin" BOOLEAN NOT NULL DEFAULT false,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gatherings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_items" (
    "id" BIGSERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT,
    "description" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'book',
    "category" TEXT,
    "file_path" TEXT NOT NULL,
    "cover_path" TEXT,
    "mime_type" TEXT,
    "file_size" BIGINT,
    "allow_download" BOOLEAN NOT NULL DEFAULT true,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "full_name" TEXT NOT NULL,
    "christian_name" TEXT,
    "parish" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "birth_year" INTEGER NOT NULL,
    "church_education" TEXT,
    "is_ordained" BOOLEAN NOT NULL DEFAULT false,
    "school_level" TEXT,
    "employed" BOOLEAN,
    "work_field" TEXT,
    "interests" TEXT,
    "instagram" TEXT,
    "tiktok" TEXT,
    "data_consent_at" TIMESTAMPTZ(6) NOT NULL,
    "guardian_consent_at" TIMESTAMPTZ(6),
    "status" TEXT NOT NULL DEFAULT 'pending',
    "role" TEXT NOT NULL DEFAULT 'member',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "email" TEXT,
    "birth_date" DATE,
    "age" INTEGER,
    "status_type" TEXT,
    "talent" TEXT,
    "avatar_path" TEXT,
    "bio" TEXT,
    "sefer" TEXT,
    "deacon_year" INTEGER,
    "abinet_school" TEXT,
    "is_sunday_school" BOOLEAN DEFAULT false,
    "service_role" TEXT,
    "spiritual_father" TEXT,
    "telegram" TEXT,
    "added_by" UUID,
    "admin_note" TEXT,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_reads" (
    "notification_id" BIGINT NOT NULL,
    "member_id" UUID NOT NULL,
    "read_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_reads_pkey" PRIMARY KEY ("notification_id","member_id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" BIGSERIAL NOT NULL,
    "member_id" UUID,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "link" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'general',
    "audience" TEXT NOT NULL DEFAULT 'all',
    "push" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "post_views" (
    "post_id" BIGINT NOT NULL,
    "member_id" UUID NOT NULL,
    "viewed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_views_pkey" PRIMARY KEY ("post_id","member_id")
);

-- CreateTable
CREATE TABLE "posts" (
    "id" BIGSERIAL NOT NULL,
    "author_id" UUID,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "file_path" TEXT,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cover_path" TEXT,
    "allow_download" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_tokens" (
    "token" TEXT NOT NULL,
    "member_id" UUID NOT NULL,
    "platform" TEXT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_tokens_pkey" PRIMARY KEY ("token")
);

-- CreateTable
CREATE TABLE "questions" (
    "id" BIGSERIAL NOT NULL,
    "asker_id" UUID,
    "body" TEXT,
    "file_path" TEXT,
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "answer" TEXT,
    "answer_file_path" TEXT,
    "answered_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_attempts" (
    "id" BIGSERIAL NOT NULL,
    "quiz_id" BIGINT,
    "member_id" UUID,
    "score" INTEGER,
    "total" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answers" JSONB,

    CONSTRAINT "quiz_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_questions" (
    "id" BIGSERIAL NOT NULL,
    "quiz_id" BIGINT NOT NULL,
    "question_type" TEXT NOT NULL DEFAULT 'mcq',
    "question" TEXT NOT NULL,
    "options" JSONB,
    "correct_index" INTEGER,
    "correct_text" TEXT,
    "explanation" TEXT,

    CONSTRAINT "quiz_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quizzes" (
    "id" BIGSERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "max_attempts" INTEGER,

    CONSTRAINT "quizzes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_changes" (
    "lesson_date" DATE NOT NULL,
    "start_time" TIME(6) NOT NULL,
    "note" TEXT,

    CONSTRAINT "schedule_changes_pkey" PRIMARY KEY ("lesson_date")
);

-- CreateTable
CREATE TABLE "zema" (
    "id" BIGSERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'mezmur',
    "mode" TEXT,
    "season" TEXT,
    "lyrics" TEXT,
    "notes" TEXT,
    "audio_path" TEXT,
    "notation_path" TEXT,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zema_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "password_hash" TEXT,
    "google_sub" TEXT,
    "token_version" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_sign_in_at" TIMESTAMPTZ(6),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "attendance_member_idx" ON "attendance"("member_id");

-- CreateIndex
CREATE INDEX "gatherings_starts_idx" ON "gatherings"("starts_at" DESC);

-- CreateIndex
CREATE INDEX "library_items_kind_idx" ON "library_items"("kind");

-- CreateIndex
CREATE INDEX "notifications_member_idx" ON "notifications"("member_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "zema_category_idx" ON "zema"("category");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_google_sub_key" ON "users"("google_sub");

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_gathering_id_fkey" FOREIGN KEY ("gathering_id") REFERENCES "gatherings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_marked_by_fkey" FOREIGN KEY ("marked_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "gathering_codes" ADD CONSTRAINT "gathering_codes_gathering_id_fkey" FOREIGN KEY ("gathering_id") REFERENCES "gatherings"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "gatherings" ADD CONSTRAINT "gatherings_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "library_items" ADD CONSTRAINT "library_items_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "notification_reads" ADD CONSTRAINT "notification_reads_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "notification_reads" ADD CONSTRAINT "notification_reads_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "post_views" ADD CONSTRAINT "post_views_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "post_views" ADD CONSTRAINT "post_views_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_answered_by_fkey" FOREIGN KEY ("answered_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_asker_id_fkey" FOREIGN KEY ("asker_id") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "quiz_questions" ADD CONSTRAINT "quiz_questions_quiz_id_fkey" FOREIGN KEY ("quiz_id") REFERENCES "quizzes"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "quizzes" ADD CONSTRAINT "quizzes_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "zema" ADD CONSTRAINT "zema_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "members"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- Check constraints (Prisma's schema language can't express these)
ALTER TABLE "members" ADD CONSTRAINT "members_role_check" CHECK (role IN ('member','teacher','staff','admin','main_admin'));
ALTER TABLE "members" ADD CONSTRAINT "members_status_check" CHECK (status IN ('pending','approved','rejected'));
ALTER TABLE "posts" ADD CONSTRAINT "posts_audience_check" CHECK (audience IN ('all','ordained','not_ordained'));
ALTER TABLE "zema" ADD CONSTRAINT "zema_audience_check" CHECK (audience IN ('all','ordained','not_ordained'));
ALTER TABLE "library_items" ADD CONSTRAINT "library_items_audience_check" CHECK (audience IN ('all','ordained','not_ordained'));
ALTER TABLE "library_items" ADD CONSTRAINT "library_items_kind_check" CHECK (kind IN ('book','audio','video','document','other'));
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_audience_check" CHECK (audience IN ('all','ordained','not_ordained'));
ALTER TABLE "gatherings" ADD CONSTRAINT "gatherings_audience_check" CHECK (audience IN ('all','ordained','not_ordained'));
ALTER TABLE "gatherings" ADD CONSTRAINT "gatherings_kind_check" CHECK (kind IN ('sunday_class','zema_practice','meeting','service','event','other'));
ALTER TABLE "gatherings" ADD CONSTRAINT "gatherings_check" CHECK (ends_at IS NULL OR ends_at >= starts_at);
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_status_check" CHECK (status IN ('present','late','absent','excused'));
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_method_check" CHECK (method IN ('admin','self'));
ALTER TABLE "members" ADD CONSTRAINT "members_check" CHECK (status <> 'approved' OR birth_year < (EXTRACT(year FROM created_at))::integer - 18 OR guardian_consent_at IS NOT NULL);
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_priority_check" CHECK (priority IN ('normal','important','urgent'));
