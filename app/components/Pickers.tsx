"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, ArrowDown01Icon, ChevronDownIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { cn, getAccountIcon, getCategoryIcon } from "@/lib/utils";
import type { Account, Category, Label } from "../actions";
import { ErrorBox, LabelChip } from "./EditControls";
import { IconTile } from "./IconTile";

// ── Shared pieces ─────────────────────────────────────────────────────────────

/** Looks like a field and opens a searchable list. Filtering is done by each picker, so cmdk only handles the keyboard. */
function Picker({ id, className, disabled, open, onOpenChange, trigger, search, onSearchChange, searchPlaceholder, selectedValue, children }: {
  id?: string;
  /** Applies to the trigger. */
  className?: string;
  disabled?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactNode;
  search: string;
  onSearchChange: (search: string) => void;
  searchPlaceholder: string;
  /** Highlighted when the list opens. */
  selectedValue?: string;
  children: React.ReactNode;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          className={cn(
            "flex min-h-10 w-full items-center justify-between gap-2 rounded-lg bg-input px-3 py-1.5 text-left text-base outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-50 pointer-coarse:min-h-11 md:text-sm",
            className
          )}
        >
          {trigger}
          <HugeiconsIcon icon={ChevronDownIcon} className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-56 overflow-hidden p-0">
        <Command shouldFilter={false} defaultValue={selectedValue}>
          <CommandInput value={search} onValueChange={onSearchChange} placeholder={searchPlaceholder} />
          <CommandList className="max-h-[min(18rem,calc(var(--radix-popover-content-available-height)-3rem))] overscroll-contain">
            {children}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function Placeholder({ children }: { children: React.ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

function NoMatches({ children }: { children: React.ReactNode }) {
  return <p className="px-3 py-6 text-center text-sm text-muted-foreground">{children}</p>;
}

function SelectedTick() {
  return <HugeiconsIcon icon={Tick02Icon} className="ml-auto text-tint" />;
}

// ── Account ───────────────────────────────────────────────────────────────────

export function AccountSelect({ id, className, accounts, value, onChange, placeholder = "Select account", disabled }: {
  id?: string;
  className?: string;
  accounts: Account[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selected = accounts.find((a) => a.id === value);
  const q = search.trim().toLowerCase();
  const filtered = q ? accounts.filter((a) => a.name.toLowerCase().includes(q)) : accounts;

  return (
    <Picker
      id={id}
      className={className}
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search accounts…"
      selectedValue={value}
      trigger={selected ? (
        <span className="flex min-w-0 items-center gap-2">
          <IconTile size="sm" icon={getAccountIcon(selected.accountType, selected.name)} color={selected.color} />
          <span className="truncate">{selected.name}</span>
        </span>
      ) : <Placeholder>{placeholder}</Placeholder>}
    >
      {filtered.length > 0 ? (
        <CommandGroup>
          {filtered.map((a) => (
            <CommandItem key={a.id} value={a.id} onSelect={() => { onChange(a.id); setOpen(false); setSearch(""); }}>
              <IconTile size="sm" icon={getAccountIcon(a.accountType, a.name)} color={a.color} />
              <span className="truncate">{a.name}</span>
              {a.id === value && <SelectedTick />}
            </CommandItem>
          ))}
        </CommandGroup>
      ) : <NoMatches>No accounts found</NoMatches>}
    </Picker>
  );
}

// ── Category ──────────────────────────────────────────────────────────────────

export function CategorySelect({ id, className, categories, value, onChange }: {
  id?: string;
  className?: string;
  categories: Category[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [closedGroups, setClosedGroups] = useState<ReadonlySet<string>>(new Set());

  const selected = categories.find((c) => c.id === value);

  // Matches are always shown, even in a group that was closed.
  const q = search.trim().toLowerCase();
  const searching = !!q;
  const filtered = searching ? categories.filter((c) => c.name.toLowerCase().includes(q)) : categories;

  const groups = new Map<string, Category[]>();
  const ungrouped: Category[] = [];
  for (const c of filtered) {
    if (!c.group) { ungrouped.push(c); continue; }
    const items = groups.get(c.group.name);
    if (items) items.push(c); else groups.set(c.group.name, [c]);
  }

  function toggleGroup(name: string) {
    setClosedGroups((prev) => {
      const next = new Set(prev);
      if (!next.delete(name)) next.add(name);
      return next;
    });
  }

  const item = (c: Category) => (
    <CommandItem key={c.id} value={c.id} onSelect={() => { onChange(c.id); setOpen(false); setSearch(""); }}>
      <IconTile size="sm" icon={getCategoryIcon(c.name, c.group?.name)} color={c.color} />
      <span className="truncate">{c.name}</span>
      {c.id === value && <SelectedTick />}
    </CommandItem>
  );

  return (
    <Picker
      id={id}
      className={className}
      open={open}
      onOpenChange={setOpen}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search categories…"
      selectedValue={value}
      trigger={selected ? (
        <span className="flex min-w-0 items-center gap-2">
          <IconTile size="sm" icon={getCategoryIcon(selected.name, selected.group?.name)} color={selected.color} />
          <span className="truncate">{selected.name}</span>
        </span>
      ) : <Placeholder>Select category</Placeholder>}
    >
      {[...groups].map(([name, items]) => {
        const groupOpen = searching || !closedGroups.has(name);
        return (
          <div key={name}>
            <button
              type="button"
              onClick={() => toggleGroup(name)}
              // Enter here toggles the group; cmdk would otherwise select the highlighted category.
              onKeyDown={(e) => { if (e.key === "Enter") e.stopPropagation(); }}
              disabled={searching}
              aria-expanded={groupOpen}
              className="group flex w-full items-center justify-between gap-2 px-4 pt-3 pb-1 text-left text-xs font-semibold text-muted-foreground outline-none enabled:hover:text-foreground focus-visible:text-foreground"
            >
              {name}
              <HugeiconsIcon
                icon={ArrowDown01Icon}
                className="size-4 shrink-0 transition-transform duration-300 ease-spring group-disabled:hidden group-aria-[expanded=false]:-rotate-90 motion-reduce:transition-none"
              />
            </button>
            {groupOpen && <CommandGroup className="pt-0">{items.map(item)}</CommandGroup>}
          </div>
        );
      })}
      {ungrouped.length > 0 && <CommandGroup>{ungrouped.map(item)}</CommandGroup>}
      {filtered.length === 0 && <NoMatches>No categories found</NoMatches>}
    </Picker>
  );
}

// ── Multi-select ──────────────────────────────────────────────────────────────

type PickerItem = { id: string; name: string; color?: string };

export function MultiSelect({ id, className, items, value, onChange, onCreate, placeholder = "Select…", noun = "items" }: {
  id?: string;
  className?: string;
  items: PickerItem[];
  value: string[];
  onChange: (ids: string[]) => void;
  /** When given, offers to create an item from the search text. */
  onCreate?: (name: string) => Promise<void>;
  placeholder?: string;
  /** Plural noun used in the search placeholder and empty state. */
  noun?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<unknown>(null);

  const name = search.trim();
  const q = name.toLowerCase();
  const filtered = q ? items.filter((i) => i.name.toLowerCase().includes(q)) : items;
  const canCreate = !!onCreate && !!q && !items.some((i) => i.name.toLowerCase() === q);
  const selected = items.filter((i) => value.includes(i.id));

  async function create() {
    if (!onCreate || !name || creating) return;
    setCreating(true);
    setCreateError(null);
    try {
      await onCreate(name);
      setSearch("");
    } catch (e) {
      setCreateError(e);
    } finally {
      setCreating(false);
    }
  }

  return (
    <Picker
      id={id}
      className={className}
      open={open}
      onOpenChange={setOpen}
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={onCreate ? "Search or create…" : `Search ${noun}…`}
      trigger={selected.length > 0 ? (
        <span className="flex min-w-0 flex-wrap gap-1">
          {selected.map((i) => <LabelChip key={i.id} label={i} />)}
        </span>
      ) : <Placeholder>{placeholder}</Placeholder>}
    >
      {(filtered.length > 0 || canCreate) && (
        <CommandGroup>
          {filtered.map((i) => {
            const checked = value.includes(i.id);
            return (
              <CommandItem
                key={i.id}
                value={i.id}
                onSelect={() => onChange(checked ? value.filter((v) => v !== i.id) : [...value, i.id])}
              >
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: i.color ?? "var(--muted-foreground)" }} />
                <span className="truncate">{i.name}</span>
                {checked && <SelectedTick />}
              </CommandItem>
            );
          })}
          {canCreate && (
            <CommandItem value="__create__" onSelect={() => void create()} disabled={creating}>
              {creating ? <Spinner /> : <HugeiconsIcon icon={Add01Icon} className="text-tint" />}
              <span className="truncate">{creating ? "Creating…" : `Create “${name}”`}</span>
            </CommandItem>
          )}
        </CommandGroup>
      )}
      {createError ? <div className="p-2"><ErrorBox error={createError} /></div> : null}
      {filtered.length === 0 && !canCreate && <NoMatches>No {noun} found</NoMatches>}
    </Picker>
  );
}

/** Label picker: hides archived labels unless they are already selected. */
export function LabelSelect({ labels, value, ...props }: Omit<Parameters<typeof MultiSelect>[0], "items" | "noun"> & { labels: Label[] }) {
  return (
    <MultiSelect
      items={labels.filter((l) => !l.archived || value.includes(l.id))}
      value={value}
      noun="labels"
      placeholder="Add labels"
      {...props}
    />
  );
}

