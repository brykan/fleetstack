/* eslint-disable no-console */
/**
 * Dev helper: mint a session cookie for a seeded user so authed pages can be
 * smoke-tested with curl. Usage: npx tsx scripts/dev-session.ts [email]
 */
import { createPrismaClient } from '../src/lib/db';

const db = createPrismaClient();

async function main() {
  const email = process.argv[2] ?? 'avery@westside.demo';
  const user = await db.user.findUnique({ where: { email } });
  if (!user) throw new Error(`No user ${email} — run npm run db:seed first`);
  const session = await db.session.upsert({
    where: { id: 'devsession' },
    update: { userId: user.id, expiresAt: new Date(Date.now() + 86400000) },
    create: { id: 'devsession', userId: user.id, expiresAt: new Date(Date.now() + 86400000) },
  });
  console.log(`fs_session=${session.id}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
