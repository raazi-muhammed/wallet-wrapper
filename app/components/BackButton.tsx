"use client";

import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";

/** Returns to the account list on phones, where only one pane shows at a time. */
export function BackButton() {
  const router = useRouter();
  return (
    <button
      onClick={() => router.push("/")}
      aria-label="Back"
      className="touch-target relative md:hidden flex items-center justify-center size-8 -ml-2 rounded-full text-muted hover:text-foreground hover:bg-default transition-colors shrink-0"
    >
      <HugeiconsIcon icon={ArrowLeft01Icon} className="size-5" />
    </button>
  );
}
