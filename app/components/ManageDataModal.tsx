"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { Add01Icon, ArrowLeft01Icon, ChevronRightIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ModalTemplate } from "@/templates/modal-template";
import {
  patchBudgets,
  patchCategories,
  createSubcategory,
  patchLabels,
  createLabel,
} from "../actions";
import type { Account, Budget, Category, Label, WalletColor } from "../actions";
import type { PatchBudgetItem, PatchCategoryItem } from "@/lib/wallet-client";
import { cn, getAccountIcon } from "@/lib/utils";
import { accountsQuery, budgetsQuery, useCategories, useLabels } from "@/hooks/use-wallet-data";
import { AccountForm } from "./AccountEditModal";
import { ColorPicker, ErrorBox, FormActions, LabelChip, ToggleRow, unwrap } from "./EditControls";
import { IconTile } from "./IconTile";
import { EmptyNote } from "./Page";
import { MultiSelect } from "./Pickers";
import { useDashboard } from "./DashboardProvider";
import { formatMoneyWhole } from "@/lib/format";
import { BUDGET_TYPE_LABELS } from "@/lib/budgets";

type Tab = "accounts" | "categories" | "labels" | "budgets";
type Cardinality = NonNullable<Category["cardinality"]>;

const CARDINALITIES: { id: Cardinality; label: string }[] = [
  { id: "none", label: "None" },
  { id: "must", label: "Must" },
  { id: "need", label: "Need" },
  { id: "want", label: "Want" },
];

/** Splits an old/new id list into the add/remove patch form the API accepts, or undefined when unchanged. */
function idsDiff(before: string[], after: string[]) {
  const add = after.filter((id) => !before.includes(id));
  const remove = before.filter((id) => !after.includes(id));
  if (add.length === 0 && remove.length === 0) return undefined;
  return { ...(add.length > 0 ? { add } : {}), ...(remove.length > 0 ? { remove } : {}) };
}

// ── Shared list pieces ────────────────────────────────────────────────────────

function ListRow({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="pressable-row flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
      >
        {children}
        <HugeiconsIcon icon={ChevronRightIcon} className="ml-auto size-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}

function ListCard({ children }: { children: React.ReactNode }) {
  return <ul className="flex flex-col divide-y overflow-hidden rounded-xl bg-card">{children}</ul>;
}

function RowTitle({ dimmed, children }: { dimmed?: boolean; children: React.ReactNode }) {
  return <span className={cn("truncate text-sm", dimmed && "text-muted-foreground")}>{children}</span>;
}

function Swatch({ color }: { color?: string }) {
  return <span className="size-3 shrink-0 rounded-full" style={{ background: color ?? "var(--muted-foreground)" }} />;
}

function ListSkeleton() {
  return <Skeleton className="h-80 w-full rounded-xl" />;
}

// ── Accounts ──────────────────────────────────────────────────────────────────

function AccountsTab({ onOpen }: { onOpen: (a: Account) => void }) {
  const { session } = useDashboard();
  const { data: accounts, isLoading, error, refetch } = useQuery(accountsQuery(session));
  if (error && !accounts) return <ErrorBox error={error} onRetry={() => void refetch()} />;
  if (isLoading || !accounts) return <ListSkeleton />;

  const sorted = [...accounts].sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name));
  return (
    <ListCard>
      {sorted.map((a) => (
        <ListRow key={a.id} onClick={() => onOpen(a)}>
          <IconTile size="sm" icon={getAccountIcon(a.accountType, a.name)} color={a.color} />
          <RowTitle dimmed={a.archived}>{a.name}</RowTitle>
          {a.archived && <Badge variant="outline">Archived</Badge>}
          {a.isBankSync && <Badge variant="outline">Bank sync</Badge>}
        </ListRow>
      ))}
    </ListCard>
  );
}

// ── Categories ────────────────────────────────────────────────────────────────

function CategoriesTab({ onOpen }: { onOpen: (c: Category) => void }) {
  const { session } = useDashboard();
  const { data: categories, isLoading, error, refetch } = useCategories(session);
  const [search, setSearch] = useState("");
  if (error && !categories) return <ErrorBox error={error} onRetry={() => void refetch()} />;
  if (isLoading || !categories) return <ListSkeleton />;

  const q = search.trim().toLowerCase();
  const filtered = q ? categories.filter((c) => c.name.toLowerCase().includes(q)) : categories;
  const groups = new Map<string, Category[]>();
  for (const c of filtered) {
    const key = c.group?.name ?? "Other";
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }

  return (
    <div className="flex flex-col gap-5">
      <InputGroup>
        <InputGroupAddon><HugeiconsIcon icon={Search01Icon} /></InputGroupAddon>
        <InputGroupInput aria-label="Search categories" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search categories" />
      </InputGroup>
      {[...groups.entries()].map(([group, items]) => (
        <div key={group} className="flex flex-col gap-2">
          <h3 className="px-1 text-sm font-semibold">{group}</h3>
          <ListCard>
            {items.map((c) => (
              <ListRow key={c.id} onClick={() => onOpen(c)}>
                <Swatch color={c.color} />
                <RowTitle>{c.name}</RowTitle>
                {c.customCategory && <Badge variant="outline">Custom</Badge>}
                {c.cardinality && c.cardinality !== "none" && <Badge variant="outline">{c.cardinality}</Badge>}
              </ListRow>
            ))}
          </ListCard>
        </div>
      ))}
      {filtered.length === 0 && <EmptyNote>No categories found</EmptyNote>}
    </div>
  );
}

function CategoryForm({ category, onDone }: { category: Category; onDone: () => void }) {
  const { invalidateAll } = useDashboard();
  const isBase = !category.customCategory;
  const [name, setName] = useState(category.name);
  const [color, setColor] = useState<WalletColor | undefined>();
  const [cardinality, setCardinality] = useState<Cardinality>(category.cardinality ?? "none");
  const [reset, setReset] = useState<Set<"name" | "color" | "cardinality">>(new Set());

  function toggleReset(field: "name" | "color" | "cardinality", on: boolean) {
    setReset((prev) => {
      const next = new Set(prev);
      if (on) next.add(field); else next.delete(field);
      return next;
    });
  }

  const { mutate: save, isPending, error } = useMutation({
    mutationFn: async () => {
      // A field can't be both set and reset in one call, so reset wins.
      const patch: PatchCategoryItem = { id: category.id };
      if (!reset.has("name") && name.trim() && name.trim() !== category.name) patch.name = name.trim();
      if (!reset.has("color") && color) patch.color = color;
      if (!reset.has("cardinality") && cardinality !== (category.cardinality ?? "none")) patch.cardinality = cardinality;
      if (reset.size > 0) patch.reset = [...reset];
      if (Object.keys(patch).length > 1) unwrap(await patchCategories([patch]));
    },
    onSuccess: () => { invalidateAll(); onDone(); },
  });

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="category-name">Name</FieldLabel>
        <Input id="category-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} disabled={reset.has("name")} />
      </Field>
      <FieldSet disabled={reset.has("color")} className="disabled:opacity-50">
        <FieldLegend variant="label">Colour</FieldLegend>
        <ColorPicker value={color} currentHex={category.color} onChange={setColor} />
      </FieldSet>
      <Field>
        <FieldLabel htmlFor="category-need-want">Need / want</FieldLabel>
        <Select value={cardinality} onValueChange={(v) => setCardinality(v as Cardinality)} disabled={reset.has("cardinality")}>
          <SelectTrigger id="category-need-want"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {CARDINALITIES.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      {isBase && (
        <FieldSet className="gap-2">
          <FieldLegend variant="label">Restore system defaults</FieldLegend>
          <ToggleRow label="Default name" checked={reset.has("name")} onChange={(v) => toggleReset("name", v)} disabled={!category.customName && !reset.has("name")} />
          <ToggleRow label="Default colour" description="Uses the colour of the category's group" checked={reset.has("color")} onChange={(v) => toggleReset("color", v)} />
          <ToggleRow label="Default need / want" checked={reset.has("cardinality")} onChange={(v) => toggleReset("cardinality", v)} />
        </FieldSet>
      )}
      {category.parentName && <FieldDescription>Subcategory of {category.parentName}</FieldDescription>}
      <ErrorBox error={error} />
      <FormActions onCancel={onDone} onSave={() => save()} pending={isPending} disabled={!name.trim() && !reset.has("name")} />
    </FieldGroup>
  );
}

function SubcategoryForm({ parent, onDone }: { parent: Category; onDone: () => void }) {
  const { invalidateAll } = useDashboard();
  const [name, setName] = useState("");
  const [color, setColor] = useState<WalletColor | undefined>();
  const [cardinality, setCardinality] = useState<Cardinality | "inherit">("inherit");

  const { mutate: save, isPending, error } = useMutation({
    mutationFn: async () => unwrap(await createSubcategory({
      parentId: parent.id,
      name: name.trim(),
      ...(color ? { color } : {}),
      ...(cardinality !== "inherit" ? { cardinality } : {}),
    })),
    onSuccess: () => { invalidateAll(); onDone(); },
  });

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="subcategory-name">Name</FieldLabel>
        <Input id="subcategory-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
      </Field>
      <FieldSet>
        <FieldLegend variant="label">Colour (defaults to the parent&apos;s)</FieldLegend>
        <ColorPicker value={color} onChange={setColor} />
      </FieldSet>
      <Field>
        <FieldLabel htmlFor="subcategory-need-want">Need / want</FieldLabel>
        <Select value={cardinality} onValueChange={(v) => setCardinality(v as Cardinality | "inherit")}>
          <SelectTrigger id="subcategory-need-want"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="inherit">Same as {parent.name}</SelectItem>
              {CARDINALITIES.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <ErrorBox error={error} />
      <FormActions onCancel={onDone} onSave={() => save()} pending={isPending} disabled={!name.trim()} label="Create" />
    </FieldGroup>
  );
}

// ── Labels ────────────────────────────────────────────────────────────────────

function LabelsTab({ onOpen }: { onOpen: (l: Label) => void }) {
  const { session } = useDashboard();
  const { data: labels, isLoading, error, refetch } = useLabels(session);
  if (error && !labels) return <ErrorBox error={error} onRetry={() => void refetch()} />;
  if (isLoading || !labels) return <ListSkeleton />;
  if (labels.length === 0) return <EmptyNote>No labels yet</EmptyNote>;

  const sorted = [...labels].sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name));
  return (
    <ListCard>
      {sorted.map((l) => (
        <ListRow key={l.id} onClick={() => onOpen(l)}>
          <LabelChip label={l} />
          {l.archived && <Badge variant="outline">Archived</Badge>}
        </ListRow>
      ))}
    </ListCard>
  );
}

function LabelForm({ label, onDone }: { label?: Label; onDone: () => void }) {
  const { invalidateAll } = useDashboard();
  const [name, setName] = useState(label?.name ?? "");
  const [color, setColor] = useState<WalletColor | undefined>();
  const [archived, setArchived] = useState(label?.archived ?? false);

  const { mutate: save, isPending, error } = useMutation({
    mutationFn: async () => {
      if (!label) {
        unwrap(await createLabel({ name: name.trim(), ...(color ? { color } : {}) }));
        return;
      }
      const patch = {
        id: label.id,
        ...(name.trim() !== label.name ? { name: name.trim() } : {}),
        ...(color ? { color } : {}),
        ...(archived !== label.archived ? { archived } : {}),
      };
      if (Object.keys(patch).length > 1) unwrap(await patchLabels([patch]));
    },
    onSuccess: () => { invalidateAll(); onDone(); },
  });

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="label-name">Name</FieldLabel>
        <Input id="label-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus={!label} />
      </Field>
      <FieldSet>
        <FieldLegend variant="label">Colour{label ? "" : " (random if not picked)"}</FieldLegend>
        <ColorPicker value={color} currentHex={label?.color} onChange={setColor} />
      </FieldSet>
      {label && (
        <ToggleRow label="Archived" description="Hidden from label pickers" checked={archived} onChange={setArchived} />
      )}
      <ErrorBox error={error} />
      <FormActions onCancel={onDone} onSave={() => save()} pending={isPending} disabled={!name.trim()} label={label ? "Save changes" : "Create"} />
    </FieldGroup>
  );
}

// ── Budgets ───────────────────────────────────────────────────────────────────

function BudgetsTab({ onOpen }: { onOpen: (b: Budget) => void }) {
  const { session } = useDashboard();
  const { data: budgets, isLoading, error, refetch } = useQuery(budgetsQuery(session));
  if (error && !budgets) return <ErrorBox error={error} onRetry={() => void refetch()} />;
  if (isLoading || !budgets) return <ListSkeleton />;
  if (budgets.length === 0) return <EmptyNote>No budgets yet</EmptyNote>;

  const sorted = [...budgets].sort((a, b) => Number(a.closed) - Number(b.closed) || a.name.localeCompare(b.name));
  return (
    <ListCard>
      {sorted.map((b) => (
        <ListRow key={b.id} onClick={() => onOpen(b)}>
          <span className="flex min-w-0 flex-col">
            <RowTitle dimmed={b.closed}>{b.name}</RowTitle>
            <span className="truncate text-xs text-muted-foreground">{BUDGET_TYPE_LABELS[b.type]} · {formatMoneyWhole(b.limit, b.currencyCode)}</span>
          </span>
          {b.closed && <Badge variant="outline">Closed</Badge>}
        </ListRow>
      ))}
    </ListCard>
  );
}

function BudgetForm({ budget, onDone }: { budget: Budget; onDone: () => void }) {
  const { session, invalidateBudgets } = useDashboard();
  const { data: accounts = [] } = useQuery(accountsQuery(session));
  const { data: categories = [] } = useCategories(session);
  const { data: labels = [] } = useLabels(session);

  const isCustom = budget.type === "BUDGET_CUSTOM";
  const readOnly = budget.type === "BUDGET_ALL";
  const [name, setName] = useState(budget.name);
  const [limit, setLimit] = useState(budget.limit == null ? "" : String(budget.limit));
  const [closed, setClosed] = useState(budget.closed);
  const [startDate, setStartDate] = useState(budget.startDate ?? "");
  const [endDate, setEndDate] = useState(budget.endDate ?? "");
  const [accountIds, setAccountIds] = useState(budget.accountIds);
  const [categoryIds, setCategoryIds] = useState(budget.categoryIds);
  const [labelIds, setLabelIds] = useState(budget.labelIds);

  const limitValue = Number(limit);
  const limitChanged = limit.trim() !== "" && limitValue !== budget.limit;
  const limitInvalid = limitChanged && !(limitValue > 0);

  const { mutate: save, isPending, error } = useMutation({
    mutationFn: async () => {
      const patch: PatchBudgetItem = { id: budget.id };
      if (name.trim() && name.trim() !== budget.name) patch.name = name.trim();
      // resetLimit is the only way to change the base limit; it also clears every period override.
      if (limitChanged) patch.resetLimit = limitValue;
      if (closed !== budget.closed) patch.closed = closed;
      if (isCustom && startDate && startDate !== budget.startDate) patch.startDate = startDate;
      if (isCustom && endDate && endDate !== budget.endDate) patch.endDate = endDate;
      const accountDiff = idsDiff(budget.accountIds, accountIds);
      const categoryDiff = idsDiff(budget.categoryIds, categoryIds);
      const labelDiff = idsDiff(budget.labelIds, labelIds);
      if (accountDiff) patch.accountIds = accountDiff;
      if (categoryDiff) patch.categoryIds = categoryDiff;
      if (labelDiff) patch.labelIds = labelDiff;
      if (Object.keys(patch).length > 1) unwrap(await patchBudgets([patch]));
    },
    onSuccess: () => { invalidateBudgets(); onDone(); },
  });

  if (readOnly) {
    return (
      <div className="flex flex-col gap-5">
        <p className="text-sm text-muted-foreground">&ldquo;{budget.name}&rdquo; is a legacy all-time budget, which the API treats as read-only.</p>
        <Button variant="secondary" onClick={onDone}>Back</Button>
      </div>
    );
  }

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="budget-name">Name</FieldLabel>
        <Input id="budget-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
      </Field>
      <Field data-invalid={limitInvalid}>
        <FieldLabel htmlFor="budget-limit">Limit ({budget.currencyCode})</FieldLabel>
        <Input id="budget-limit" type="number" min={0} step="0.01" value={limit} onChange={(e) => setLimit(e.target.value)} aria-invalid={limitInvalid} />
        {limitInvalid
          ? <FieldError>The limit must be greater than zero.</FieldError>
          : <FieldDescription>Changing it sets one limit for every period and removes per-period overrides.</FieldDescription>}
      </Field>
      {isCustom && (
        <div className="grid grid-cols-2 gap-2">
          <Field>
            <FieldLabel htmlFor="budget-start">Start</FieldLabel>
            <Input id="budget-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="budget-end">End</FieldLabel>
            <Input id="budget-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
        </div>
      )}
      <Field>
        <FieldLabel htmlFor="budget-accounts">Accounts</FieldLabel>
        <MultiSelect
          id="budget-accounts"
          items={accounts.filter((a) => !a.archived || accountIds.includes(a.id))}
          value={accountIds}
          onChange={setAccountIds}
          placeholder="All accounts"
          noun="accounts"
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="budget-categories">Categories</FieldLabel>
        <MultiSelect id="budget-categories" items={categories} value={categoryIds} onChange={setCategoryIds} placeholder="All categories" noun="categories" />
      </Field>
      <Field>
        <FieldLabel htmlFor="budget-labels">Labels</FieldLabel>
        <MultiSelect
          id="budget-labels"
          items={labels.filter((l) => !l.archived || labelIds.includes(l.id))}
          value={labelIds}
          onChange={setLabelIds}
          placeholder="Any label"
          noun="labels"
        />
      </Field>
      <ToggleRow label="Closed" description="Closing stamps today's date; reopening clears it" checked={closed} onChange={setClosed} />
      <FieldDescription>Type ({BUDGET_TYPE_LABELS[budget.type]}) and currency can&apos;t be changed.</FieldDescription>
      <ErrorBox error={error} />
      <FormActions onCancel={onDone} onSave={() => save()} pending={isPending} disabled={!name.trim() || limitInvalid} />
    </FieldGroup>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────

const SCROLL_BODY = "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5";

type Detail =
  | { kind: "account"; item: Account }
  | { kind: "category"; item: Category }
  | { kind: "subcategory"; parent: Category }
  | { kind: "label"; item?: Label }
  | { kind: "budget"; item: Budget };

function detailTitle(d: Detail) {
  switch (d.kind) {
    case "account": return `Edit ${d.item.name}`;
    case "category": return `Edit ${d.item.name}`;
    case "subcategory": return `New subcategory of ${d.parent.name}`;
    case "label": return d.item ? `Edit ${d.item.name}` : "New label";
    case "budget": return `Edit ${d.item.name}`;
  }
}

/** Opened from the sidebar's Manage data button (AccountSidebarList.tsx), which loads this module on demand. */
export function ManageDataModal({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [tab, setTab] = useState<Tab>("accounts");
  const [detail, setDetail] = useState<Detail | null>(null);
  // Set after going back once, so the list slides in from the left only then, not as the modal opens.
  const [returned, setReturned] = useState(false);
  const back = () => { setDetail(null); setReturned(true); };

  return (
    <ModalTemplate
      open={open}
      onOpenChange={(o) => { onOpenChange(o); if (o) { setDetail(null); setReturned(false); } }}
      title={detail ? detailTitle(detail) : "Manage data"}
      className="h-[min(44rem,88dvh)] max-w-lg"
      flush
    >
      {detail ? (
        <div
          key={detail.kind}
          className="flex min-h-0 flex-1 transition-none animate-in flex-col duration-300 ease-spring fade-in-0 slide-in-from-right-8 max-md:h-[75dvh]"
        >
          <div className="shrink-0 px-3 pb-2">
            <Button variant="ghost" size="sm" className="text-tint" onClick={back}>
              <HugeiconsIcon icon={ArrowLeft01Icon} data-icon="inline-start" />
              Back
            </Button>
          </div>
          <div className={SCROLL_BODY}>
            {detail.kind === "account" && <AccountForm account={detail.item} onDone={back} onCancel={back} />}
            {detail.kind === "category" && (
              <div className="flex flex-col gap-4">
                <CategoryForm category={detail.item} onDone={back} />
                {!detail.item.customCategory && (
                  <Button variant="ghost" onClick={() => setDetail({ kind: "subcategory", parent: detail.item })}>
                    <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                    Add subcategory
                  </Button>
                )}
              </div>
            )}
            {detail.kind === "subcategory" && <SubcategoryForm parent={detail.parent} onDone={back} />}
            {detail.kind === "label" && <LabelForm label={detail.item} onDone={back} />}
            {detail.kind === "budget" && <BudgetForm budget={detail.item} onDone={back} />}
          </div>
        </div>
      ) : (
        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as Tab)}
          className={cn(
            "flex min-h-0 flex-1 flex-col max-md:h-[75dvh]",
            returned && "transition-none animate-in duration-300 ease-spring fade-in-0 slide-in-from-left-8"
          )}
        >
          <div className="shrink-0 px-5 pb-4">
            <TabsList className="w-full">
              <TabsTrigger value="accounts">Accounts</TabsTrigger>
              <TabsTrigger value="categories">Categories</TabsTrigger>
              <TabsTrigger value="labels">Labels</TabsTrigger>
              <TabsTrigger value="budgets">Budgets</TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="accounts" className={SCROLL_BODY}>
            <AccountsTab onOpen={(item) => setDetail({ kind: "account", item })} />
          </TabsContent>
          <TabsContent value="categories" className={SCROLL_BODY}>
            <CategoriesTab onOpen={(item) => setDetail({ kind: "category", item })} />
          </TabsContent>
          <TabsContent value="labels" className={SCROLL_BODY}>
            <div className="flex flex-col gap-3">
              <Button variant="secondary" size="sm" className="self-end" onClick={() => setDetail({ kind: "label" })}>
                <HugeiconsIcon icon={Add01Icon} data-icon="inline-start" />
                New label
              </Button>
              <LabelsTab onOpen={(item) => setDetail({ kind: "label", item })} />
            </div>
          </TabsContent>
          <TabsContent value="budgets" className={SCROLL_BODY}>
            <BudgetsTab onOpen={(item) => setDetail({ kind: "budget", item })} />
          </TabsContent>
        </Tabs>
      )}
    </ModalTemplate>
  );
}
