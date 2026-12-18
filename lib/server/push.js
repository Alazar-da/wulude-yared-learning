// Notifications: phone push through Expo, and the automatic notifications that the
// database triggers used to create (membership approved, question answered).
import { prisma } from './prisma';

const STAFF = ['teacher', 'staff', 'admin', 'main_admin'];

// Sends one notification row to the phones it is meant for. Never throws: the
// notification still shows inside the app even if push fails.
export async function sendPush(n) {
  if (!n || n.push === false) return;
  try {
    let tokens;
    if (n.member_id) {
      tokens = await prisma.push_tokens.findMany({ where: { member_id: n.member_id } });
    } else {
      tokens = await prisma.push_tokens.findMany({
        where: {
          OR: [
            { member_id: null }, // phones with the member app (no account)
            {
              members: {
                status: 'approved',
                OR: [
                  ...(n.audience === 'all' ? [{}] : []),
                  { role: { in: STAFF } },
                  ...(n.audience === 'ordained' ? [{ is_ordained: true }] : []),
                  ...(n.audience === 'not_ordained' ? [{ is_ordained: false }] : []),
                ],
              },
            },
          ],
        },
        orderBy: { token: 'asc' },
      });
    }
    const messages = tokens.map((t) => ({
      to: t.token,
      title: n.title,
      body: (n.body || '').slice(0, 180),
      sound: 'default',
      channelId: 'announcements',
      data: { link: n.link, notification_id: Number(n.id) },
    }));
    // Expo accepts up to 100 messages per request
    for (let i = 0; i < messages.length; i += 100) {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(messages.slice(i, i + 100)),
      }).catch(() => {});
    }
  } catch (e) {
    console.warn('push failed:', e?.message);
  }
}

// Runs inside the write transaction (tx). Returns notifications that need a push
// after the transaction commits.
export async function afterUpdateHooks(tx, table, row, old) {
  const created = [];
  if (table === 'members' && row.status === 'approved' && old.status !== 'approved') {
    created.push(
      await tx.notifications.create({
        data: {
          member_id: row.id,
          title: '🎉 አባልነትዎ ጸድቋል!',
          body: 'እንኳን ደስ አለዎ! አሁን ፈተናዎች፣ የዜማ ቤት እና ቤተ መጻሕፍት ተከፍተውልዎታል።',
          link: '/',
          kind: 'approval',
        },
      })
    );
  }
  if (
    table === 'questions' &&
    row.asker_id &&
    (row.answer !== null || row.answer_file_path !== null) &&
    old.answer === null &&
    old.answer_file_path === null
  ) {
    created.push(
      await tx.notifications.create({
        data: {
          member_id: row.asker_id,
          title: '💬 ጥያቄዎ ተመልሷል',
          body: (row.answer || 'መልሱን ለማየት ይጫኑ።').slice(0, 160),
          link: '/questions',
          kind: 'answer',
        },
      })
    );
  }
  return created;
}
