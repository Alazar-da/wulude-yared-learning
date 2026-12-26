// The database functions the app calls with .rpc(...), rewritten for Prisma.
// Error messages (NOT_ALLOWED, ATTEMPT_LIMIT, BAD_CODE ...) are the same as before,
// because the screens look for them.
import { prisma } from './prisma';
import { ApiError, notAllowed } from './errors';
import { serialize } from './db';

const audienceOk = (ctx, audience) => !ctx.audiences || ctx.audiences.includes(audience || 'all');
const big = (v) => {
  try {
    return BigInt(String(v));
  } catch {
    return null;
  }
};

const RPCS = {
  async get_quiz_questions(ctx, { p_quiz_id }) {
    if (!ctx.uid || !(ctx.approved || ctx.staff)) throw notAllowed();
    const id = big(p_quiz_id);
    if (id === null) return [];
    const qs = await prisma.quiz_questions.findMany({ where: { quiz_id: id }, orderBy: { id: 'asc' } });
    return qs.map((q) => ({
      id: Number(q.id),
      quiz_id: Number(q.quiz_id),
      question_type: q.question_type || 'mcq',
      question: q.question,
      options: q.options,
    }));
  },

  async submit_quiz(ctx, { p_quiz_id, p_answers }) {
    if (!ctx.uid || !(ctx.approved || ctx.staff)) throw notAllowed();
    const id = big(p_quiz_id);
    const quiz = id === null ? null : await prisma.quizzes.findUnique({ where: { id } });
    if (!quiz) throw new ApiError('QUIZ_NOT_FOUND', 404);
    const answers = p_answers && typeof p_answers === 'object' ? p_answers : {};

    return prisma.$transaction(async (tx) => {
      if (quiz.max_attempts != null) {
        const used = await tx.quiz_attempts.count({ where: { quiz_id: id, member_id: ctx.uid } });
        if (used >= quiz.max_attempts) throw new ApiError('ATTEMPT_LIMIT', 403);
      }
      const qs = await tx.quiz_questions.findMany({ where: { quiz_id: id }, orderBy: { id: 'asc' } });
      let score = 0;
      let total = 0;
      const review = [];
      for (const q of qs) {
        const a = answers[String(q.id)];
        const type = q.question_type || 'mcq';
        if (type === 'mcq' || type === 'tf') {
          total += 1;
          if (typeof a === 'number' && a === q.correct_index) score += 1;
        } else if (type === 'short') {
          total += 1;
          const want = (q.correct_text || '').trim().toLowerCase();
          if (a != null && want && String(a).trim().toLowerCase() === want) score += 1;
        }
        review.push({ id: Number(q.id), correct_index: q.correct_index, correct_text: q.correct_text, explanation: q.explanation });
      }
      if (total === 0) total = qs.length;
      const attempt = await tx.quiz_attempts.create({
        data: { quiz_id: id, member_id: ctx.uid, score, total, answers },
      });
      return { score, total, review, attempt: serialize('quiz_attempts', attempt) };
    });
  },

  async register_push_token(ctx, { p_token, p_platform }) {
    if (!ctx.uid || !ctx.isMember) throw notAllowed();
    if (typeof p_token !== 'string' || p_token.length < 10 || p_token.length > 300) throw new ApiError('BAD_TOKEN');
    const platform = p_platform ? String(p_platform).slice(0, 20) : null;
    await prisma.push_tokens.upsert({
      where: { token: p_token },
      create: { token: p_token, member_id: ctx.uid, platform },
      update: { member_id: ctx.uid, platform, updated_at: new Date() },
    });
    return null;
  },

  // The app reports whether the phone lets it show notifications, so admins can see who turned them off
  async set_notification_status(ctx, { p_on }) {
    if (!ctx.uid) throw notAllowed();
    await prisma.members.updateMany({
      where: { id: ctx.uid },
      data: { notifications_on: p_on === true, notifications_checked_at: new Date() },
    });
    return null;
  },

  async mark_all_notifications_read(ctx) {
    if (!ctx.uid) return null;
    const or = [{ member_id: ctx.uid }];
    if (ctx.isMember)
      or.push({ member_id: null, ...(ctx.audiences ? { audience: { in: ctx.audiences } } : {}) });
    const ns = await prisma.notifications.findMany({ where: { OR: or }, select: { id: true } });
    if (ns.length)
      await prisma.notification_reads.createMany({
        data: ns.map((n) => ({ notification_id: n.id, member_id: ctx.uid })),
        skipDuplicates: true,
      });
    return null;
  },

  async check_in(ctx, { p_gathering_id, p_code }) {
    if (!ctx.uid || !ctx.approved) throw notAllowed();
    const id = big(p_gathering_id);
    const g = id === null ? null : await prisma.gatherings.findUnique({ where: { id }, include: { gathering_codes: true } });
    if (!g || !audienceOk(ctx, g.audience)) throw new ApiError('NOT_FOUND', 404);
    if (!g.self_checkin) throw new ApiError('CHECKIN_CLOSED');
    const code = g.gathering_codes?.code || '';
    if (code && String(p_code || '').trim().toUpperCase() !== code.trim().toUpperCase()) throw new ApiError('BAD_CODE');
    const now = Date.now();
    const start = g.starts_at.getTime();
    const end = g.ends_at ? g.ends_at.getTime() : start + 6 * 3600e3;
    if (now < start - 3600e3 || now > end) throw new ApiError('OUTSIDE_TIME');
    const status = now > start + 15 * 60e3 ? 'late' : 'present';
    // an admin's mark is never overwritten
    await prisma.attendance.createMany({
      data: [{ gathering_id: id, member_id: ctx.uid, status, method: 'self', marked_by: ctx.uid }],
      skipDuplicates: true,
    });
    const row = await prisma.attendance.findUnique({
      where: { gathering_id_member_id: { gathering_id: id, member_id: ctx.uid } },
    });
    return row.status;
  },

  async attendance_report(ctx, { p_from, p_to } = {}) {
    if (!ctx.staff) return [];
    const starts = {};
    if (p_from) starts.gte = new Date(p_from);
    if (p_to) starts.lte = new Date(p_to);
    const rows = await prisma.attendance.findMany({
      where: Object.keys(starts).length ? { gatherings: { starts_at: starts } } : {},
      select: { member_id: true, status: true, members_attendance_member_idTomembers: { select: { full_name: true, title: true } } },
    });
    const by = new Map();
    for (const r of rows) {
      const e = by.get(r.member_id) || {
        member_id: r.member_id,
        full_name: r.members_attendance_member_idTomembers.full_name,
        title: r.members_attendance_member_idTomembers.title,
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
      };
      e[r.status] += 1;
      by.set(r.member_id, e);
    }
    return [...by.values()].sort((a, b) => a.full_name.localeCompare(b.full_name));
  },
};

export async function runRpc(ctx, name, args) {
  const fn = RPCS[name];
  if (!fn) throw new ApiError(`function ${name} does not exist`, 404, '42883');
  return fn(ctx, args || {});
}
