"use client";

import { useState } from "react";
import { useTheme } from "next-themes";
import { HugeiconsIcon } from "@hugeicons/react";
import { ComputerIcon, Moon02Icon, Settings01Icon, Sun03Icon } from "@hugeicons/core-free-icons";
import type { ApiStats } from "../actions";
import type { Period } from "@/hooks/use-wallet-data";
import { Button } from "@/components/ui/button";
import { ModalTemplate } from "@/templates/modal-template";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { UsageBar } from "./EditControls";

function fmtRelative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const PERIODS: { id: Period; label: string }[] = [
  { id: "3m", label: "3 mo" },
  { id: "6m", label: "6 mo" },
  { id: "1y", label: "1 year" },
  { id: "all", label: "All" },
];

const THEMES = [
  { id: "system", label: "System", icon: ComputerIcon },
  { id: "light", label: "Light", icon: Sun03Icon },
  { id: "dark", label: "Dark", icon: Moon02Icon },
];

// ── Settings Popover ──────────────────────────────────────────────────────────

export function SettingsPopover({
  connected,
  maskedToken,
  stats,
  period,
  setPeriod,
  onSave,
  onDisconnect,
}: {
  connected: boolean;
  maskedToken: string;
  stats: ApiStats | null;
  period: Period;
  setPeriod: (p: Period) => void;
  onSave: (t: string) => void;
  onDisconnect: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const { theme, setTheme } = useTheme();

  const used = stats ? stats.rateLimit - stats.rateLimitRemaining : 0;
  const pct = stats && stats.rateLimit > 0 ? (used / stats.rateLimit) * 100 : 0;

  function handleSaveAndClose(t: string) {
    onSave(t);
    setDraft("");
    setOpen(false);
  }

  function handleDisconnectAndClose() {
    onDisconnect();
    setOpen(false);
  }

  return (
    <ModalTemplate
      open={open}
      onOpenChange={setOpen}
      title="Settings"
      trigger={
        <Button
          variant="ghost"
          size="icon"
          aria-label="Settings"
          className="text-muted-foreground"
        >
          <HugeiconsIcon icon={Settings01Icon} />
        </Button>
      }
    >
      <FieldGroup>
        <FieldSet className="gap-2">
          <FieldLegend variant="label">Connection</FieldLegend>
          {connected ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-card px-4 py-3">
              <div className="flex min-w-0 flex-col">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <span className="size-2 rounded-full bg-success" />
                  Connected
                </span>
                <span className="truncate font-mono text-xs text-muted-foreground">{maskedToken}</span>
              </div>
              <Button variant="destructive" size="sm" onClick={handleDisconnectAndClose}>Disconnect</Button>
            </div>
          ) : (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => { e.preventDefault(); if (draft) handleSaveAndClose(draft); }}
            >
              <Field>
                <FieldLabel htmlFor="settings-token">API token</FieldLabel>
                <Input
                  id="settings-token"
                  type="password"
                  autoComplete="off"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Paste your bearer token"
                />
              </Field>
              <Button type="submit" disabled={!draft}>Connect</Button>
            </form>
          )}
        </FieldSet>

        <FieldSet className="gap-2">
          <FieldLegend variant="label">Show records from</FieldLegend>
          <ToggleGroup
            type="single"
            variant="segmented"
            aria-label="Show records from"
            value={period}
            // Radix sends "" when the selected item is pressed again; one is always chosen here.
            onValueChange={(v) => { if (v) setPeriod(v as Period); }}
          >
            {PERIODS.map((p) => <ToggleGroupItem key={p.id} value={p.id}>{p.label}</ToggleGroupItem>)}
          </ToggleGroup>
        </FieldSet>

        <FieldSet className="gap-2">
          <FieldLegend variant="label">Appearance</FieldLegend>
          <ToggleGroup
            type="single"
            variant="segmented"
            aria-label="Appearance"
            value={theme}
            onValueChange={(v) => { if (v) setTheme(v); }}
          >
            {THEMES.map((t) => (
              <ToggleGroupItem key={t.id} value={t.id}>
                <HugeiconsIcon icon={t.icon} />
                {t.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </FieldSet>

        {stats && (
          <FieldSet className="gap-2">
            <FieldLegend variant="label">API usage</FieldLegend>
            <dl className="flex flex-col divide-y rounded-xl bg-card px-4 text-sm">
              <div className="flex flex-col gap-2 py-3">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Requests this hour</dt>
                  <dd className="tabular-nums">{used} of {stats.rateLimit}</dd>
                </div>
                <UsageBar pct={pct} label="Hourly request limit used" />
              </div>
              <StatRow label="Last change">{stats.lastDataChangeAt ? fmtRelative(stats.lastDataChangeAt) : "—"}</StatRow>
              <StatRow label="Revision"><span className="font-mono">{stats.lastDataChangeRev ?? "—"}</span></StatRow>
              <StatRow label="Sync">
                {stats.syncInProgress && <Spinner />}
                {stats.syncInProgress ? "Syncing…" : "Up to date"}
              </StatRow>
            </dl>
          </FieldSet>
        )}
      </FieldGroup>
    </ModalTemplate>
  );
}

function StatRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1.5 truncate">{children}</dd>
    </div>
  );
}
