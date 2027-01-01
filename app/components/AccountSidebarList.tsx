"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Calendar03Icon,
  Database01Icon,
  LayoutListIcon,
  PieChart01Icon,
  SparklesIcon,
} from "@hugeicons/core-free-icons";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { accountsQuery, statsQuery } from "@/hooks/use-wallet-data";
import { useHoverPrefetch } from "@/hooks/use-hover-prefetch";
import { useIdlePreload } from "@/hooks/use-idle-preload";
import type { Account } from "../actions";
import { cn, getAccountIcon } from "@/lib/utils";
import { useScrolledPast } from "@/hooks/use-scrolled-past";
import { IconTile } from "./IconTile";
import { useDashboard } from "./DashboardProvider";
import { SidebarToggle } from "./SidebarToggle";
import { SettingsPopover } from "./SettingsPopover";
import { AccountSearch } from "./AccountSearch";
import { ErrorBox, NoAccounts } from "./EditControls";
import { formatMoney } from "@/lib/format";

const NO_ACCOUNTS: Account[] = [];

const NAV_ITEMS = [
  { href: "/records", label: "All Accounts", icon: LayoutListIcon },
  { href: "/insights", label: "Insights", icon: SparklesIcon },
  { href: "/budgets", label: "Budgets", icon: PieChart01Icon },
  { href: "/planned", label: "Planned Payments", icon: Calendar03Icon },
];

function SidebarSkeleton() {
  return (
    <SidebarGroup className="gap-1 px-3">
      {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-9 rounded-lg" />)}
      <div className="flex flex-col gap-3 px-2.5 pt-6">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center gap-2.5">
            <Skeleton className="size-9 shrink-0 rounded-lg" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </SidebarGroup>
  );
}

function SidebarBody({ accounts, pathname }: { accounts: Account[]; pathname: string }) {
  const { session, period } = useDashboard();
  const prefetchOnHover = useHoverPrefetch(session, period);
  // The sidebar re-renders on every navigation (it reads the pathname); the grouping only changes with the accounts.
  const groupedAccounts = useMemo(() => {
    const byType = new Map<string, Account[]>();
    for (const a of accounts) {
      const type = a.accountType || "Other";
      const group = byType.get(type);
      if (group) group.push(a); else byType.set(type, [a]);
    }
    return [...byType].sort(([a], [b]) => a.localeCompare(b));
  }, [accounts]);

  return (
    <>
      <SidebarGroup className="px-3 py-0">
        <SidebarGroupContent>
          <SidebarMenu className="gap-0.5">
            {NAV_ITEMS.map(({ href, label, icon }) => (
              <SidebarMenuItem key={href}>
                <SidebarMenuButton asChild isActive={pathname === href || (pathname === "/" && href === "/records")}>
                  <Link href={href} {...(href === "/records" ? prefetchOnHover() : undefined)}>
                    <HugeiconsIcon icon={icon} className="text-tint" />
                    <span>{label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      {groupedAccounts.map(([type, accs]) => (
        <SidebarGroup key={type} className="px-3 py-0">
          <SidebarGroupLabel className="px-2.5">{type.replace(/([A-Z])/g, " $1").trim()}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {accs.map((a) => {
                const bal = a.balance.currentBalance;
                return (
                  <SidebarMenuItem key={a.id}>
                    <SidebarMenuButton asChild size="lg" isActive={pathname === `/account/${a.id}`}>
                      <Link href={`/account/${a.id}`} {...prefetchOnHover(a.id)}>
                        <IconTile icon={getAccountIcon(a.accountType, a.name)} color={a.color} />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-medium">{a.name}</span>
                          <span className={cn("truncate text-xs font-normal tabular-nums", bal < 0 ? "text-destructive" : "text-muted-foreground")}>
                            {formatMoney(bal, a.balance.currencyCode)}
                          </span>
                        </span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}

// The modal (and its forms) loads on first open; until then the sidebar only needs this button.
const ManageDataModal = dynamic(() => import("./ManageDataModal").then((m) => m.ManageDataModal));

function preloadManageData() {
  void import("./ManageDataModal");
}

function ManageDataButton() {
  const [open, setOpen] = useState(false);
  // Mounted from the first open on, so later closes keep the dialog's exit animation.
  const [opened, setOpened] = useState(false);
  useIdlePreload(preloadManageData);

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Manage accounts, categories, labels and budgets"
        title="Manage data"
        aria-expanded={open}
        onClick={() => { setOpen(true); setOpened(true); }}
        className="text-muted-foreground"
      >
        <HugeiconsIcon icon={Database01Icon} />
      </Button>
      {opened && <ManageDataModal open={open} onOpenChange={setOpen} />}
    </>
  );
}

export function AccountSidebarList() {
  const { session, maskedToken, tokenReady, period, setPeriod, handleSave, handleDisconnect } = useDashboard();
  const pathname = usePathname();
  const [topRef, scrolled] = useScrolledPast();

  const { data: accounts = NO_ACCOUNTS, isLoading: accountsLoading, error: accountsError } = useQuery(accountsQuery(session));
  const { data: stats = null } = useQuery(statsQuery(session));

  // Stable across navigations, so SidebarBody's grouping and the search palette don't redo their work.
  const activeAccounts = useMemo(() => accounts.filter((a) => !a.archived), [accounts]);
  const initialLoading = !tokenReady || (!!session && accountsLoading && activeAccounts.length === 0);

  if (tokenReady && !session) return null;

  let content: React.ReactNode;
  if (initialLoading) {
    content = <SidebarSkeleton />;
  } else if (activeAccounts.length > 0) {
    content = <SidebarBody accounts={activeAccounts} pathname={pathname} />;
  } else if (accountsError) {
    content = (
      <div className="px-3">
        <ErrorBox error={accountsError} />
      </div>
    );
  } else {
    // Keep the header: Settings and Manage data are the only ways out of here.
    content = <NoAccounts allArchived={accounts.length > 0} />;
  }

  // The resizable Panel (DashboardShell.tsx) already provides the correct,
  // draggable width and a properly bounded, independently-scrollable height,
  // so this just fills whatever box the Panel gives it — `collapsible="none"`
  // renders a plain, non-fixed, non-collapsing column (no separate
  // "floating"/fixed-position variant needed, and no per-breakpoint
  // branching here — same markup at every width).
  return (
    <Sidebar collapsible="none" className="@container h-full w-full">
      <SidebarContent className="relative gap-5 pb-6">
        <div ref={topRef} aria-hidden className="absolute top-0 h-px w-full" />
        <header
          data-scrolled={scrolled}
          className="material-bar sticky top-0 z-20 -mb-3 flex h-14 shrink-0 items-center gap-1 pr-2 pl-5.5 md:pl-3.5 [--bar:var(--sidebar)]"
        >
          <SidebarToggle place="sidebar" />
          {/* Left out of a sidebar dragged too narrow for it, rather than cut short. */}
          <span className="truncate text-xl font-bold @max-[15.5rem]:hidden">Wallet</span>
          <div className="ml-auto flex shrink-0 items-center">
            {activeAccounts.length > 0 && <AccountSearch accounts={activeAccounts} />}
            <ManageDataButton />
            <SettingsPopover
              connected={!!session}
              maskedToken={maskedToken}
              stats={stats}
              period={period}
              setPeriod={setPeriod}
              onSave={handleSave}
              onDisconnect={handleDisconnect}
            />
          </div>
        </header>
        {content}
      </SidebarContent>
    </Sidebar>
  );
}
