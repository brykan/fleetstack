/**
 * App shell (Phase 0.6): sidebar + topbar + org switcher. Auth is enforced
 * here for every page in the (app) group; nav is role-gated.
 */
import { requireOrg, listUserOrgs } from '@/lib/auth';
import { roleAtLeast } from '@/lib/roles';
import { signOutAction } from '@/server/actions/auth';
import { SidebarNav, type NavItem } from '@/components/nav';
import { OrgSwitcher } from '@/components/org-switcher';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireOrg('member');
  const orgs = await listUserOrgs(ctx.user.id);

  const items: NavItem[] = [
    { href: '/overview', label: 'Overview' },
    { href: '/vehicles', label: 'Vehicles' },
    { href: '/drivers', label: 'Drivers' },
    { href: '/rentals', label: 'Rentals' },
    { href: '/maintenance', label: 'Maintenance' },
    { href: '/insurance', label: 'Insurance' },
    { href: '/payments', label: 'Payments' },
  ];
  if (roleAtLeast(ctx.role, 'admin')) {
    items.push({ href: '/settings', label: 'Settings' });
  }
  items.push({ href: '/design', label: 'Design system' });

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col bg-slate-900 p-4 md:flex">
        <div className="mb-6 px-3">
          <p className="text-lg font-semibold text-white">FleetStack</p>
          <p className="text-xs text-slate-400">Operator console</p>
        </div>
        <SidebarNav items={items} />
        <div className="mt-auto px-3 pt-6 text-xs text-slate-500">
          Signed in as {ctx.user.name}
          <br />
          Role: {ctx.role}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-surface px-6 py-3">
          <OrgSwitcher orgs={orgs} activeOrgId={ctx.org.id} />
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-ink-muted sm:block">{ctx.user.email}</span>
            <form action={signOutAction}>
              <button
                type="submit"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-surface-muted"
              >
                Sign out
              </button>
            </form>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
