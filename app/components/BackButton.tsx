"use client";

import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";

/** Returns to the account list on phones, where only one pane shows at a time. */
export function BackButton() {
  const router = useRouter();
  return (
    <Button variant="ghost" size="icon" aria-label="Back to accounts" onClick={() => router.push("/")} className="-ml-1.5 text-tint md:hidden">
      <HugeiconsIcon icon={ArrowLeft01Icon} />
    </Button>
  );
}
