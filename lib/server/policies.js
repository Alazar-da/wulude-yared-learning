// Who may read and change what. This is a port of the Supabase row-level-security
// policies and triggers (rls_policies.sql, db_fixes_2026_12.sql, features_2026_12.sql,
// members_gatherings_2026_12.sql) into server code, because Prisma Postgres
// connects as a superuser and so cannot enforce RLS in the database.
//
// For each table:
//   select(ctx)                 → Prisma `where` for the rows the user may read, or false
//   insert(ctx, row)            → may this new row exist? (checked after the insert, inside
//                                 the transaction, like a WITH CHECK clause)
//   update.using(ctx)           → `where` for rows the user may change, or false
//   update.check(ctx, new, old) → is the changed row allowed? (may throw a clear message)
//   remove(ctx)                 → `where` for rows the user may delete, or false
import { prisma } from './prisma';
import { ApiError } from './errors';

// teachers make content (posts, zema, library, quizzes, answers, uploads); admins also manage members
const STAFF = ['teacher', 'admin', 'main_admin'];
const ADMIN = ['admin', 'main_admin'];

export async function buildContext(user) {
  const me = user ? await prisma.members.findUnique({ where: { id: user.id } }) : null;
  const approved = me?.status === 'approved';
  const role = approved ? me.role : null;
  const staff = STAFF.includes(role);
  const ordained = approved && !!me.is_ordained;
  return {
    uid: user?.id || null,
    user,
    me,
    approved,
    role,
    staff,
    admin: ADMIN.includes(role),
    mainAdmin: role === 'main_admin',
    manager: ADMIN.includes(role),
    isMember: !!me && me.status !== 'rejected',
    ordained,
    // audiences this user may see; null = everything (staff)
    audiences: staff ? null : ['all', ordained ? 'ordained' : 'not_ordained'],
  };
}

const NONE = false;
const ALL = {};
const audienceWhere = (ctx) => (ctx.audiences ? { audience: { in: ctx.audiences } } : ALL);
const and = (...parts) => {
  if (parts.some((p) => p === false)) return false;
  const real = parts.filter((p) => p && Object.keys(p).length);
  return real.length ? { AND: real } : ALL;
};
const staffAll = {
  select: (ctx) => (ctx.staff ? ALL : NONE),
  insert: (ctx) => ctx.staff,
  update: { using: (ctx) => (ctx.staff ? ALL : NONE), check: (ctx) => ctx.staff },
  remove: (ctx) => (ctx.staff ? ALL : NONE),
};
const ownRows = {
  select: (ctx) => (ctx.uid ? { member_id: ctx.uid } : NONE),
  insert: (ctx, row) => !!ctx.uid && row.member_id === ctx.uid,
  update: {
    using: (ctx) => (ctx.uid ? { member_id: ctx.uid } : NONE),
    check: (ctx, row) => row.member_id === ctx.uid,
  },
  remove: (ctx) => (ctx.uid ? { member_id: ctx.uid } : NONE),
};

export const POLICIES = {
  members: {
    select: (ctx) => {
      if (!ctx.uid) return NONE;
      return ctx.manager ? ALL : { id: ctx.uid };
    },
    insert: async (ctx, row) => {
      if (!ctx.uid) return false;
      // a new user filling in the membership form for themselves
      if (row.id === ctx.uid && row.status === 'pending' && row.role === 'member') return true;
      // an admin registering someone who has no app account
      if (!ctx.manager || row.added_by !== ctx.uid) return false;
      if (row.role === 'main_admin') return false;
      if (row.role !== 'member' && !ctx.mainAdmin) return false;
      const account = await prisma.users.findUnique({ where: { id: row.id }, select: { id: true } });
      return !account;
    },
    update: {
      using: (ctx) => (!ctx.uid ? NONE : ctx.manager ? ALL : { id: ctx.uid }),
      check: (ctx, row, old) => {
        if (row.id !== old.id) throw new ApiError('የአባል መለያ (id) መቀየር አይቻልም።', 403);
        if (row.role !== old.role) {
          // admins give the member or teacher role; only the main admin makes or removes admins
          if (!ctx.manager) throw new ApiError('ሚና መቀየር የሚችሉት አስተዳዳሪዎች ብቻ ናቸው።', 403);
          const high = ['admin', 'main_admin'];
          if ((high.includes(row.role) || high.includes(old.role)) && !ctx.mainAdmin)
            throw new ApiError('አስተዳዳሪ መሾም ወይም ማንሳት የሚችለው main_admin ብቻ ነው።', 403);
          if (row.role === 'main_admin' && old.role !== 'main_admin') throw new ApiError('main_admin መሾም አይቻልም።', 403);
        }
        if (old.role === 'main_admin' && old.id !== ctx.uid && !ctx.mainAdmin)
          throw new ApiError('የ main_admin መረጃን መቀየር አይቻልም።', 403);
        if (row.status !== old.status && !ctx.manager)
          throw new ApiError('የአባልነት ሁኔታን መቀየር የሚችሉት አስተዳዳሪዎች ብቻ ናቸው።', 403);
        if ((row.admin_note !== old.admin_note || row.added_by !== old.added_by) && !ctx.manager)
          throw new ApiError('ይህን መረጃ መቀየር የሚችሉት አስተዳዳሪዎች ብቻ ናቸው።', 403);
        return ctx.manager || row.id === ctx.uid;
      },
    },
    remove: (ctx) => {
      if (!ctx.uid || !ctx.admin) return NONE;
      const base = { id: { not: ctx.uid }, role: { not: 'main_admin' } };
      return ctx.mainAdmin ? base : { ...base, role: { in: ['member', 'teacher'] } };
    },
  },

  // read-only list of approved members, for any approved member
  members_public: {
    model: 'members',
    columns: ['id', 'title', 'full_name', 'christian_name', 'parish', 'role', 'is_ordained'],
    select: (ctx) => (ctx.approved ? { status: 'approved' } : NONE),
  },

  posts: {
    select: (ctx) => (ctx.approved ? audienceWhere(ctx) : NONE),
    insert: (ctx, row) => ctx.staff && row.author_id === ctx.uid,
    update: {
      using: (ctx) => (ctx.admin ? ALL : ctx.staff ? { author_id: ctx.uid } : NONE),
      check: (ctx, row) => ctx.admin || (ctx.staff && row.author_id === ctx.uid),
    },
    remove: (ctx) => (ctx.admin ? ALL : ctx.staff ? { author_id: ctx.uid } : NONE),
  },

  post_views: {
    select: (ctx) => (ctx.staff ? ALL : ctx.uid ? { member_id: ctx.uid } : NONE),
    insert: (ctx, row) => ctx.approved && row.member_id === ctx.uid,
  },

  questions: {
    select: (ctx) => {
      if (ctx.staff) return ALL;
      if (!ctx.approved) return NONE;
      return { OR: [{ approved: true }, { asker_id: ctx.uid }] };
    },
    insert: (ctx, row) =>
      ctx.approved &&
      (row.asker_id === ctx.uid || row.asker_id === null) &&
      row.approved === false &&
      row.answer === null &&
      row.answer_file_path === null &&
      row.answered_by === null,
    update: { using: (ctx) => (ctx.staff ? ALL : NONE), check: (ctx) => ctx.staff },
    remove: (ctx) => (ctx.admin ? ALL : NONE),
  },

  schedule_changes: {
    select: (ctx) => (ctx.approved ? ALL : NONE),
    insert: (ctx) => ctx.admin,
    update: { using: (ctx) => (ctx.admin ? ALL : NONE), check: (ctx) => ctx.admin },
    remove: (ctx) => (ctx.admin ? ALL : NONE),
  },

  quizzes: { ...staffAll, select: (ctx) => (ctx.approved ? ALL : NONE) },
  quiz_questions: staffAll, // answers included, so staff only; members use get_quiz_questions
  quiz_attempts: {
    select: (ctx) => (ctx.staff ? ALL : ctx.uid ? { member_id: ctx.uid } : NONE),
    remove: (ctx) => (ctx.admin ? ALL : NONE),
    // new attempts only through submit_quiz
  },

  chat_messages: {
    select: (ctx) => (ctx.isMember ? ALL : NONE),
    insert: (ctx, row) => ctx.isMember && row.sender_id === ctx.uid,
    remove: (ctx) => (ctx.admin ? ALL : ctx.uid ? { sender_id: ctx.uid } : NONE),
  },

  zema: {
    ...staffAll,
    select: (ctx) => (ctx.staff ? ALL : ctx.approved ? and({ published: true }, audienceWhere(ctx)) : NONE),
  },
  library_items: {
    ...staffAll,
    select: (ctx) => (ctx.staff ? ALL : ctx.approved ? audienceWhere(ctx) : NONE),
  },
  announcements: {
    ...staffAll,
    select: (ctx) => {
      if (ctx.staff) return ALL;
      if (!ctx.isMember) return NONE;
      return and(audienceWhere(ctx), { OR: [{ expires_at: null }, { expires_at: { gt: new Date() } }] });
    },
  },

  notifications: {
    select: (ctx) => {
      if (!ctx.uid) return NONE;
      const own = { member_id: ctx.uid };
      if (!ctx.isMember) return own;
      return { OR: [own, and({ member_id: null }, audienceWhere(ctx))] };
    },
    insert: (ctx, row) => ctx.staff && row.created_by === ctx.uid,
    remove: (ctx) => (ctx.staff ? ALL : NONE),
  },
  notification_reads: ownRows,
  push_tokens: ownRows,

  gathering_codes: staffAll,
  gatherings: {
    ...staffAll,
    select: (ctx) => (ctx.staff ? ALL : ctx.isMember ? audienceWhere(ctx) : NONE),
  },
  attendance: {
    select: (ctx) => (ctx.staff ? ALL : ctx.uid ? { member_id: ctx.uid } : NONE),
    insert: (ctx, row) => ctx.staff && row.marked_by === ctx.uid,
    update: {
      using: (ctx) => (ctx.staff ? ALL : NONE),
      check: (ctx, row) => ctx.staff && row.marked_by === ctx.uid,
    },
    remove: (ctx) => (ctx.staff ? ALL : NONE),
  },
};

export { and as andWhere };
