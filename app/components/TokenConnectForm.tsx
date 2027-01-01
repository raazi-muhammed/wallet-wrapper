"use client";

import { useState, useTransition } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Wallet01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export function TokenConnectForm({ onSave }: { onSave: (t: string) => Promise<void> }) {
  const [draft, setDraft] = useState("");
  // Saving round-trips to the server, which sets the cookie and sends back the dashboard.
  const [connecting, startConnecting] = useTransition();

  return (
    <form
      className="mx-auto flex min-h-[80dvh] w-full max-w-sm flex-col justify-center gap-8 px-5 py-12"
      onSubmit={(e) => {
        e.preventDefault();
        if (draft && !connecting) startConnecting(() => onSave(draft));
      }}
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex size-18 items-center justify-center rounded-3xl bg-primary text-primary-foreground shadow-lg">
          <HugeiconsIcon icon={Wallet01Icon} className="size-9" />
        </span>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold">Connect your Wallet</h1>
          <p className="text-base text-muted-foreground">See your accounts, budgets and planned payments in one place.</p>
        </div>
      </div>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="wallet-token">API token</FieldLabel>
          <Input
            id="wallet-token"
            type="password"
            autoComplete="off"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Paste your bearer token"
            autoFocus
          />
          <FieldDescription>It&apos;s kept in a cookie that page scripts can&apos;t read.</FieldDescription>
        </Field>
        <Button type="submit" size="lg" disabled={!draft || connecting}>
          {connecting && <Spinner data-icon="inline-start" />}
          {connecting ? "Connecting…" : "Connect"}
        </Button>
      </FieldGroup>
    </form>
  );
}
