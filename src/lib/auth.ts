/**
 * Auth + multi-tenancy (Phase 0.4), implemented as the "mock" auth adapter:
 * database-backed sessions behind the same helper API the app will keep when
 * Clerk/Auth0 is wired in (set AUTH_ADAPTER in .env and replace the internals).
 *
 * Every server action and page goes through requireOrg(), which resolves the
 * current user, validates org membership, and enforces a minimum role.
 */
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { roleAtLeast, isRole, type Role } from '@/lib/roles';

const SESSION_COOKIE = 'fs_session';
const ORG_COOKIE = 'fs_org';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export async function createSession(userId: string) {
  const session = await db.session.create({
    data: { userId, expiresAt: new Date(Date.now() + SESSION_TTL_MS) },
  });
  cookies().set(SESSION_COOKIE, session.id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_MS / 1000,
  });
}

export async function destroySession() {
  const id = cookies().get(SESSION_COOKIE)?.value;
  if (id) await db.session.deleteMany({ where: { id } });
  cookies().delete(SESSION_COOKIE);
  cookies().delete(ORG_COOKIE);
}

export async function getCurrentUser() {
  const id = cookies().get(SESSION_COOKIE)?.value;
  if (!id) return null;
  const session = await db.session.findUnique({ where: { id }, include: { user: true } });
  if (!session || session.expiresAt < new Date()) return null;
  return session.user;
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in');
  return user;
}

export function setActiveOrgCookie(orgId: string) {
  cookies().set(ORG_COOKIE, orgId, { httpOnly: true, sameSite: 'lax', path: '/' });
}

export type OrgContext = {
  user: { id: string; email: string; name: string };
  org: { id: string; name: string; slug: string };
  role: Role;
};

/**
 * Resolve the active org for the signed-in user and enforce a minimum role.
 * Falls back to the user's first org when no org cookie is set. Redirects to
 * org creation when the user belongs to none.
 */
export async function requireOrg(minRole: Role = 'member'): Promise<OrgContext> {
  const user = await requireUser();
  const memberships = await db.membership.findMany({
    where: { userId: user.id },
    include: { org: true },
    orderBy: { id: 'asc' },
  });
  if (memberships.length === 0) redirect('/onboarding/org');

  const wanted = cookies().get(ORG_COOKIE)?.value;
  const membership = memberships.find((m) => m.orgId === wanted) ?? memberships[0]!;

  const role = isRole(membership.role) ? membership.role : 'member';
  if (!roleAtLeast(role, minRole)) {
    throw new Error(`Forbidden: requires ${minRole} role`);
  }
  return {
    user: { id: user.id, email: user.email, name: user.name },
    org: { id: membership.org.id, name: membership.org.name, slug: membership.org.slug },
    role,
  };
}

/** All orgs the current user can switch to (for the header org switcher). */
export async function listUserOrgs(userId: string) {
  const memberships = await db.membership.findMany({
    where: { userId },
    include: { org: true },
    orderBy: { id: 'asc' },
  });
  return memberships.map((m) => ({ id: m.org.id, name: m.org.name, role: m.role }));
}

/** Auto-accept pending invites for a user's email (mock-adapter convenience). */
export async function acceptPendingInvites(userId: string, email: string) {
  const invites = await db.invite.findMany({ where: { email, status: 'pending' } });
  for (const invite of invites) {
    await db.membership.upsert({
      where: { userId_orgId: { userId, orgId: invite.orgId } },
      update: {},
      create: { userId, orgId: invite.orgId, role: invite.role },
    });
    await db.invite.update({ where: { id: invite.id }, data: { status: 'accepted' } });
  }
}
