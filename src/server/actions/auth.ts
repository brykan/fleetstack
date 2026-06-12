'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db';
import {
  createSession,
  destroySession,
  requireOrg,
  requireUser,
  acceptPendingInvites,
  setActiveOrgCookie,
} from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { isRole } from '@/lib/roles';

export type FormState = { error?: string } | undefined;

const signInSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(80).optional(),
});

/** Mock-adapter sign-in: find-or-create the user, start a DB session. */
export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({
    email: String(formData.get('email') ?? '')
      .toLowerCase()
      .trim(),
    name: String(formData.get('name') ?? '').trim() || undefined,
  });
  if (!parsed.success) return { error: 'Enter a valid email address.' };

  let user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (!user) {
    if (!parsed.data.name) return { error: 'New here? Add your name to create an account.' };
    user = await db.user.create({ data: { email: parsed.data.email, name: parsed.data.name } });
  }
  await acceptPendingInvites(user.id, user.email);
  await createSession(user.id);
  redirect('/overview');
}

export async function signOutAction() {
  await destroySession();
  redirect('/sign-in');
}

export async function switchOrgAction(orgId: string) {
  const user = await requireUser();
  const membership = await db.membership.findUnique({
    where: { userId_orgId: { userId: user.id, orgId } },
  });
  if (!membership) throw new Error('Forbidden: not a member of that organization');
  setActiveOrgCookie(orgId);
  revalidatePath('/', 'layout');
  redirect('/overview');
}

const createOrgSchema = z.object({ name: z.string().min(2).max(80) });

export async function createOrgAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = createOrgSchema.safeParse({ name: String(formData.get('name') ?? '').trim() });
  if (!parsed.success) return { error: 'Organization name must be at least 2 characters.' };

  const base = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  const org = await db.organization.create({ data: { name: parsed.data.name, slug } });
  await db.membership.create({ data: { userId: user.id, orgId: org.id, role: 'owner' } });
  await writeAudit({ orgId: org.id, actorId: user.id, action: 'org.created' });
  setActiveOrgCookie(org.id);
  redirect('/overview');
}

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(['admin', 'member']),
});

/** Invite a teammate (1.1). Admin+. Existing users join immediately. */
export async function inviteMemberAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireOrg('admin');
  const parsed = inviteSchema.safeParse({
    email: String(formData.get('email') ?? '')
      .toLowerCase()
      .trim(),
    role: formData.get('role'),
  });
  if (!parsed.success) return { error: 'Enter a valid email and role.' };

  const existing = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    await db.membership.upsert({
      where: { userId_orgId: { userId: existing.id, orgId: ctx.org.id } },
      update: {},
      create: { userId: existing.id, orgId: ctx.org.id, role: parsed.data.role },
    });
    await db.invite.create({
      data: {
        orgId: ctx.org.id,
        email: parsed.data.email,
        role: parsed.data.role,
        status: 'accepted',
      },
    });
  } else {
    await db.invite.create({
      data: { orgId: ctx.org.id, email: parsed.data.email, role: parsed.data.role },
    });
  }
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'member.invited',
    detail: { email: parsed.data.email, role: parsed.data.role },
  });
  revalidatePath('/settings');
  return undefined;
}

/** Change a member's role. Owner only; the last owner cannot be demoted. */
export async function changeRoleAction(membershipId: string, role: string) {
  const ctx = await requireOrg('owner');
  if (!isRole(role) || role === 'owner') throw new Error('Role must be admin or member');
  const membership = await db.membership.findUnique({ where: { id: membershipId } });
  if (!membership || membership.orgId !== ctx.org.id) throw new Error('Not found');
  if (membership.role === 'owner') {
    const owners = await db.membership.count({ where: { orgId: ctx.org.id, role: 'owner' } });
    if (owners <= 1) throw new Error('Cannot demote the only owner');
  }
  await db.membership.update({ where: { id: membershipId }, data: { role } });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'member.role_changed',
    subjectType: 'membership',
    subjectId: membershipId,
    detail: { role },
  });
  revalidatePath('/settings');
}

const orgProfileSchema = z.object({
  name: z.string().min(2).max(80),
  brandColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .or(z.literal('')),
});

export async function updateOrgProfileAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const ctx = await requireOrg('admin');
  const parsed = orgProfileSchema.safeParse({
    name: String(formData.get('name') ?? '').trim(),
    brandColor: String(formData.get('brandColor') ?? '').trim(),
  });
  if (!parsed.success) return { error: 'Check the organization name and brand color.' };
  await db.organization.update({
    where: { id: ctx.org.id },
    data: { name: parsed.data.name, brandColor: parsed.data.brandColor || null },
  });
  await writeAudit({ orgId: ctx.org.id, actorId: ctx.user.id, action: 'org.profile_updated' });
  revalidatePath('/', 'layout');
  return undefined;
}
