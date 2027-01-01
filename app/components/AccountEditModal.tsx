"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { ModalTemplate } from "@/templates/modal-template";
import { patchAccounts } from "../actions";
import type { Account, WalletColor } from "../actions";
import type { PatchAccountItem } from "@/lib/wallet-client";
import { ColorPicker, ErrorBox, FormActions, ToggleRow, unwrap } from "./EditControls";
import { useDashboard } from "./DashboardProvider";

/** Account fields the API accepts on PATCH. Type and currency are fixed at creation. */
export function AccountForm({ account, onDone, onCancel }: {
  account: Account;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { invalidateRecords } = useDashboard();
  const [name, setName] = useState(account.name);
  const [color, setColor] = useState<WalletColor | undefined>();
  const [archived, setArchived] = useState(account.archived);
  const [excludeFromStats, setExcludeFromStats] = useState(account.excludeFromStats);
  // The API may return a masked number, which it rejects on write, so the field
  // starts empty and is only sent when the user types a new value or clears it.
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [clearBankNumber, setClearBankNumber] = useState(false);
  const [initialBalance, setInitialBalance] = useState(String(account.balance.initial));

  const { mutate: save, isPending, error } = useMutation({
    mutationFn: async () => {
      const patch: PatchAccountItem = { id: account.id };
      if (name.trim() && name.trim() !== account.name) patch.name = name.trim();
      if (color) patch.color = color;
      if (archived !== account.archived) patch.archived = archived;
      if (excludeFromStats !== account.excludeFromStats) patch.excludeFromStats = excludeFromStats;
      if (clearBankNumber) patch.bankAccountNumber = "";
      else if (bankAccountNumber.trim()) patch.bankAccountNumber = bankAccountNumber.trim();
      const balance = Number(initialBalance);
      if (initialBalance.trim() !== "" && Number.isFinite(balance) && balance !== account.balance.initial) patch.initialBalance = balance;
      if (Object.keys(patch).length > 1) unwrap(await patchAccounts([patch]));
    },
    onSuccess: () => { invalidateRecords(); onDone(); },
  });

  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="account-name">Name</FieldLabel>
        <Input id="account-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
      </Field>

      <FieldSet>
        <FieldLegend variant="label">Colour</FieldLegend>
        <ColorPicker value={color} currentHex={account.color} onChange={setColor} />
      </FieldSet>

      <Field>
        <FieldLabel htmlFor="account-balance">Initial balance ({account.balance.currencyCode})</FieldLabel>
        <Input
          id="account-balance"
          type="number"
          step="0.01"
          value={initialBalance}
          onChange={(e) => setInitialBalance(e.target.value)}
        />
      </Field>

      <Field data-disabled={clearBankNumber}>
        <FieldLabel htmlFor="account-number">Bank account number / IBAN</FieldLabel>
        <InputGroup>
          <InputGroupInput
            id="account-number"
            value={bankAccountNumber}
            onChange={(e) => { setBankAccountNumber(e.target.value); setClearBankNumber(false); }}
            maxLength={80}
            placeholder={clearBankNumber ? "Will be removed" : account.bankAccountNumber ? `Current: ${account.bankAccountNumber}` : "Not set"}
            disabled={clearBankNumber}
          />
          {account.bankAccountNumber && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton onClick={() => { setClearBankNumber((v) => !v); setBankAccountNumber(""); }}>
                {clearBankNumber ? "Keep" : "Remove"}
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      </Field>

      <div className="flex flex-col gap-2">
        <ToggleRow
          label="Exclude from statistics"
          checked={excludeFromStats}
          onChange={setExcludeFromStats}
        />
        <ToggleRow
          label="Archived"
          description="Hidden from the sidebar and account pickers"
          checked={archived}
          onChange={setArchived}
        />
      </div>

      <FieldDescription>
        Type ({account.accountType.replace(/([A-Z])/g, " $1").trim()}) and currency ({account.balance.currencyCode}) can&apos;t be changed after creation.
      </FieldDescription>

      <ErrorBox error={error} />
      <FormActions onCancel={onCancel} onSave={() => save()} pending={isPending} disabled={!name.trim()} />
    </FieldGroup>
  );
}

export function AccountEditModal({ account, isOpen, onClose }: {
  account: Account;
  isOpen: boolean;
  onClose: () => void;
}) {
  return (
    <ModalTemplate
      open={isOpen}
      onOpenChange={(o) => { if (!o) onClose(); }}
      title="Edit account"
    >
      <AccountForm account={account} onDone={onClose} onCancel={onClose} />
    </ModalTemplate>
  );
}
