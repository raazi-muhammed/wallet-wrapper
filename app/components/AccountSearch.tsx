"use client";

import { useEffect, useState } from "react";
import { defaultFilter } from "cmdk";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { Search01Icon } from "@hugeicons/core-free-icons";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { recordsQuery } from "@/hooks/use-wallet-data";
import { getAccountIcon } from "@/lib/utils";
import { formatMoney } from "@/lib/format";
import type { Account } from "../actions";
import { useDashboard } from "./DashboardProvider";

function formatType(type: string) {
  return type.replace(/([A-Z])/g, " $1").trim();
}

/** Sidebar button plus ⌘K / Ctrl+K palette for jumping to an account. */
export function AccountSearch({ accounts }: { accounts: Account[] }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session, period } = useDashboard();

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

  const groups = Array.from(
    accounts.reduce((map, a) => {
      const type = a.accountType || "Other";
      if (!map.has(type)) map.set(type, []);
      map.get(type)!.push(a);
      return map;
    }, new Map<string, Account[]>())
  ).sort(([a], [b]) => a.localeCompare(b));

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
        className="rounded-full text-muted hover:bg-secondary dark:hover:bg-secondary aria-expanded:bg-secondary focus-visible:border-transparent focus-visible:ring-0"
      >
        <HugeiconsIcon icon={Search01Icon} className="size-4" />
      </Button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search accounts"
        description="Find an account by name or type"
        // Match on name and type only: each item's value is its id, which shouldn't be searchable.
        filter={(_value, search, keywords) => defaultFilter((keywords ?? []).join(" "), search)}
      >
        <CommandInput placeholder="Search accounts..." />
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
                    onPointerEnter={() => queryClient.prefetchInfiniteQuery(recordsQuery(session, a.id, period))}
                  >
                    <div
                      className="size-7 rounded-md flex items-center justify-center shrink-0"
                      style={{ background: `${a.color ?? "var(--muted-foreground)"}22` }}
                    >
                      <HugeiconsIcon
                        icon={getAccountIcon(a.accountType, a.name)}
                        className="size-4 shrink-0"
                        style={{ color: a.color ?? "currentColor" }}
                      />
                    </div>
                    <span className="truncate">{a.name}</span>
                    <span className={`ml-auto text-xs tabular-nums ${bal < 0 ? "text-danger" : "text-muted-foreground"}`}>
                      {formatMoney(bal, a.balance.currencyCode)}
                    </span>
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
