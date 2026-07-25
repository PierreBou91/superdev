"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  ReceiptText,
  ArrowLeftRight,
  TrendingUp,
  CalendarDays,
  Users,
  LogOut,
  Menu,
  Mountain,
} from "lucide-react";
import { signOut } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { CURRENT_VERSION } from "@/lib/changelog";
import { isAdmin } from "@/lib/authz";

type NavUser = { name: string; email: string; role?: string | null };

const NAV = [
  { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
  { href: "/transactions", label: t.nav.transactions, icon: ReceiptText },
  { href: "/settlements", label: t.nav.settlements, icon: ArrowLeftRight },
  { href: "/reservations", label: t.nav.bookings, icon: CalendarDays },
  { href: "/reports", label: t.nav.reports, icon: TrendingUp },
];

const ADMIN_NAV = { href: "/admin", label: t.nav.admin, icon: Users };

function NavLinks({
  pathname,
  isAdmin,
  onNavigate,
}: {
  pathname: string;
  isAdmin: boolean;
  onNavigate?: () => void;
}) {
  const items = isAdmin ? [...NAV, ADMIN_NAV] : NAV;
  return (
    <nav className="flex flex-col gap-1">
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-primary text-sidebar-primary-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2 px-2">
      <Mountain className="size-6 text-primary" />
      <div className="leading-tight">
        <p className="font-heading text-lg font-semibold">{t.app.name}</p>
        <p className="text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground">
          {t.app.place}
        </p>
      </div>
    </div>
  );
}

function UserFooter({ user }: { user: NavUser }) {
  const router = useRouter();
  async function logout() {
    await signOut();
    router.push("/login");
    router.refresh();
  }
  return (
    <div className="space-y-2 border-t border-sidebar-border pt-3">
      <div className="flex items-center justify-between gap-2 px-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
        </div>
        <div className="flex shrink-0 items-center">
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            aria-label={t.nav.logout}
            onClick={logout}
          >
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
      <Link
        href="/nouveautes"
        className="block px-2 text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        {t.nav.whatsNew} · v{CURRENT_VERSION}
      </Link>
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: NavUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isAdminUser = isAdmin(user.role);

  return (
    <div className="flex min-h-full flex-1">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col gap-6 border-r border-sidebar-border bg-sidebar p-4 md:flex">
        <Brand />
        <div className="flex-1">
          <NavLinks pathname={pathname} isAdmin={isAdminUser} />
        </div>
        <UserFooter user={user} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex items-center justify-between border-b border-border bg-sidebar/60 px-4 py-3 md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
              render={
                <Button variant="ghost" size="icon" aria-label="Menu">
                  <Menu className="size-5" />
                </Button>
              }
            />
            <SheetContent side="left" className="flex w-72 flex-col gap-6 p-4">
              <SheetTitle className="sr-only">{t.app.name}</SheetTitle>
              <Brand />
              <div className="flex-1">
                <NavLinks
                  pathname={pathname}
                  isAdmin={isAdminUser}
                  onNavigate={() => setOpen(false)}
                />
              </div>
              <UserFooter user={user} />
            </SheetContent>
          </Sheet>
          <Brand />
          <div className="w-9" />
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-10">{children}</main>
      </div>
    </div>
  );
}
