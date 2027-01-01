"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { defaultFilter } from "cmdk";
import { HugeiconsIcon } from "@hugeicons/react";
import { Search01Icon } from "@hugeicons/core-free-icons";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { useHoverPrefetch } from "@/hooks/use-hover-prefetch";
import { cn, getAccountIcon } from "@/lib/utils";
import { formatMoney } from "@/lib/format";
import type { Account } from "../actions";
import { IconTile } from "./IconTile";
import { useDashboard } from "./DashboardProvider";

function formatType(type: string) {
  return type.replace(/([A-Z])/g, " $1").trim();
}

// Each item's value is the account id (names can repeat), so match on the keywords only.
const filterByKeywords = (_value: string, search: string, keywords?: string[]) =>
  defaultFilter((keywords ?? []).join(" "), search);

/** Sidebar button plus ⌘K / Ctrl+K palette for jumping to an account. */
export function AccountSearch({ accounts }: { accounts: Account[] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { session, period } = useDashboard();
  const prefetchOnHover = useHoverPrefetch(session, period);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const groups = useMemo(
    () =>
      Array.from(
        accounts.reduce((map, a) => {
          const type = a.accountType || "Other";
          if (!map.has(type)) map.set(type, []);
          map.get(type)!.push(a);
          return map;
        }, new Map<string, Account[]>())
      ).sort(([a], [b]) => a.localeCompare(b)),
    [accounts]
  );

  const goTo = (id: string) => {
    setOpen(false);
    router.push(`/account/${id}`);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Search accounts"
        title="Search accounts (⌘K)"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="text-muted-foreground"
      >
        <HugeiconsIcon icon={Search01Icon} />
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search accounts"
        description="Find an account by name or type"
        showCloseButton={false}
        filter={filterByKeywords}
      >
        <CommandInput placeholder="Search accounts…" />
        <CommandList>
          <CommandEmpty>No accounts found.</CommandEmpty>
          {groups.map(([type, accs]) => (
            <CommandGroup key={type} heading={formatType(type)}>
              {accs.map((a) => {
                const bal = a.balance.currentBalance;
                return (
                  <CommandItem
                    key={a.id}
                    value={a.id}
                    keywords={[a.name, formatType(type)]}
                    onSelect={goTo}
                    {...prefetchOnHover(a.id)}
                  >
                    <IconTile size="sm" icon={getAccountIcon(a.accountType, a.name)} color={a.color} />
                    <span className="truncate">{a.name}</span>
                    <CommandShortcut className={cn("tabular-nums", bal < 0 && "text-destructive")}>
                      {formatMoney(bal, a.balance.currencyCode)}
                    </CommandShortcut>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
