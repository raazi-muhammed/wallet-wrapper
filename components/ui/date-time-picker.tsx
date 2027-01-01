"use client";

import * as React from "react";
import { format } from "date-fns";
import { HugeiconsIcon } from "@hugeicons/react";
import { Calendar03Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** How the picker shows its value; for read-only dates that should match it. */
export function formatDateTime(date: Date) {
  return format(date, "dd MMM yyyy, hh:mm a");
}

interface DateTimePickerProps {
  id?: string;
  value: Date;
  onChange: (date: Date) => void;
  className?: string;
}

export function DateTimePicker({ id, value, onChange, className }: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false);

  function handleDaySelect(day: Date | undefined) {
    if (!day) return;
    const next = new Date(day);
    next.setHours(value.getHours(), value.getMinutes());
    onChange(next);
  }

  function handleHours(e: React.ChangeEvent<HTMLInputElement>) {
    const v = Math.min(23, Math.max(0, parseInt(e.target.value, 10) || 0));
    const next = new Date(value);
    next.setHours(v);
    onChange(next);
  }

  function handleMinutes(e: React.ChangeEvent<HTMLInputElement>) {
    const v = Math.min(59, Math.max(0, parseInt(e.target.value, 10) || 0));
    const next = new Date(value);
    next.setMinutes(v);
    onChange(next);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          className={cn(
            "flex h-10 w-full items-center gap-2 rounded-lg bg-input px-3 text-left text-base outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11 md:text-sm",
            className
          )}
        >
          <HugeiconsIcon icon={Calendar03Icon} className="size-4 shrink-0 text-muted-foreground" />
          <span className="tabular-nums">{formatDateTime(value)}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-auto p-0"
        align="start"
      >
        <Calendar
          mode="single"
          selected={value}
          onSelect={handleDaySelect}
          defaultMonth={value}
          captionLayout="dropdown"
          autoFocus
        />
        <div className="flex items-center gap-2 border-t px-4 py-3">
          <span className="text-sm text-muted-foreground">Time</span>
          <div className="flex items-center gap-1 ml-auto">
            <Input
              type="number"
              min={0}
              max={23}
              value={String(value.getHours()).padStart(2, "0")}
              aria-label="Hours"
              onChange={handleHours}
              className="w-12 px-0 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <span className="text-muted-foreground">:</span>
            <Input
              type="number"
              min={0}
              max={59}
              value={String(value.getMinutes()).padStart(2, "0")}
              aria-label="Minutes"
              onChange={handleMinutes}
              className="w-12 px-0 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
          </div>
          <Button size="sm" className="ml-2" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
