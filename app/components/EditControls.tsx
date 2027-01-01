"use client";

import { useId } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { AlertCircleIcon, Tick02Icon, Wallet01Icon } from "@hugeicons/core-free-icons";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { WalletColor, WriteResult } from "../actions";

/** Turns a server action's returned error into a thrown one, so react-query's mutation error state picks it up. */
export function unwrap(result: WriteResult) {
  if (result.error) throw new Error(result.error);
}

// The API only accepts these 16 colour names on writes, but returns hex on reads.
// The hex values are close approximations, used only to draw the swatches.
export const WALLET_COLORS: { name: WalletColor; hex: string }[] = [
  { name: "Red", hex: "#f44336" },
  { name: "Pink", hex: "#e91e63" },
  { name: "Wine", hex: "#880e4f" },
  { name: "Purple", hex: "#9c27b0" },
  { name: "DarkPurple", hex: "#512da8" },
  { name: "Blue", hex: "#2196f3" },
  { name: "LightBlue", hex: "#03a9f4" },
  { name: "Turquoise", hex: "#26c6da" },
  { name: "PineGreen", hex: "#00796b" },
  { name: "Green", hex: "#4caf50" },
  { name: "Lime", hex: "#cddc39" },
  { name: "Yellow", hex: "#ffeb3b" },
  { name: "Orange", hex: "#ff9800" },
  { name: "CoffeeBrown", hex: "#795548" },
  { name: "Stone", hex: "#9e9e9e" },
  { name: "Charcoal", hex: "#455a64" },
];

const SWATCH = "flex size-8 items-center justify-center rounded-full ring-offset-2 ring-offset-background";

export function ColorPicker({ value, currentHex, onChange }: {
  value: WalletColor | undefined;
  /** The entity's colour as the API returned it, shown until a new one is picked. */
  currentHex?: string;
  onChange: (c: WalletColor) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 px-0.5 py-1">
      {!value && currentHex && (
        <span title="Current colour" className={cn(SWATCH, "ring-2 ring-foreground/60")} style={{ background: currentHex }} />
      )}
      {WALLET_COLORS.map((c) => (
        <button
          key={c.name}
          type="button"
          title={c.name.replace(/([A-Z])/g, " $1").trim()}
          aria-label={c.name}
          aria-pressed={value === c.name}
          onClick={() => onChange(c.name)}
          className={cn(SWATCH, "pressable outline-none focus-visible:ring-3 focus-visible:ring-ring", value === c.name && "ring-2 ring-foreground")}
          style={{ background: c.hex }}
        >
          {value === c.name && <HugeiconsIcon icon={Tick02Icon} strokeWidth={3} className="size-4 text-white drop-shadow-sm" />}
        </button>
      ))}
    </div>
  );
}

export function ToggleRow({ label, description, checked, onChange, disabled }: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <Field orientation="horizontal" data-disabled={disabled} className="items-center gap-3 rounded-xl bg-card px-4 py-3">
      <FieldContent className="gap-0.5">
        <FieldLabel htmlFor={id} className="w-full">{label}</FieldLabel>
        {description && <FieldDescription>{description}</FieldDescription>}
      </FieldContent>
      <Switch id={id} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </Field>
  );
}

/** Cancel and save, at the end of an edit form. */
export function FormActions({ onCancel, onSave, pending, disabled, label = "Save changes" }: {
  onCancel: () => void;
  onSave: () => void;
  pending: boolean;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      <Button onClick={onSave} disabled={pending || disabled}>
        {pending && <Spinner data-icon="inline-start" />}
        {pending ? "Saving…" : label}
      </Button>
    </div>
  );
}

/** With `onRetry`, offers to load again; use it for failed loads, not failed saves. */
export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  return (
    <Alert variant="destructive">
      <HugeiconsIcon icon={AlertCircleIcon} className="size-5" />
      <AlertDescription className="flex flex-col items-start gap-2 break-words">
        {message}
        {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
      </AlertDescription>
    </Alert>
  );
}

// ── Usage bar ─────────────────────────────────────────────────────────────────

// Colour only appears once a limit needs attention.
export function usageTextColor(pct: number) {
  return pct >= 90 ? "text-destructive" : pct >= 70 ? "text-warning" : "text-foreground";
}

/** How much of a limit is used. `pct` can go past 100; the bar stops at full. */
export function UsageBar({ pct, label }: { pct: number; label: string }) {
  return (
    <Progress
      aria-label={label}
      value={Math.min(Math.max(pct, 0), 100)}
      getValueLabel={() => `${Math.round(pct)}%`}
      indicatorClassName={pct >= 90 ? "bg-destructive" : pct >= 70 ? "bg-warning" : undefined}
    />
  );
}

/** Shown when there's no active account to display, in place of an empty page. */
export function NoAccounts({ allArchived }: { allArchived: boolean }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon"><HugeiconsIcon icon={Wallet01Icon} /></EmptyMedia>
        <EmptyTitle>{allArchived ? "All your accounts are archived" : "No accounts yet"}</EmptyTitle>
        <EmptyDescription>
          {allArchived
            ? "Unarchive one from Manage data, next to Settings, to see it here."
            : "Create an account in the Wallet app, then reload this page."}
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}

/** The label's colour is a dot, not the text: many label colours are too pale to read. */
export function LabelChip({ label }: { label: { name: string; color?: string } }) {
  return (
    <Badge variant="secondary">
      <span className="size-2 shrink-0 rounded-full" style={{ background: label.color ?? "var(--muted-foreground)" }} />
      {label.name}
    </Badge>
  );
}
