import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { cn } from "@/lib/utils";

/** An icon on a soft tile of its own colour. Without a `color`, pass colour classes instead. */
export function IconTile({ icon, color, size = "default", className }: {
  icon: IconSvgElement;
  /** From the API (hex), for accounts and categories. */
  color?: string;
  size?: "sm" | "default" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center",
        size === "sm" && "size-6 rounded-md [&_svg]:size-3.5",
        size === "default" && "size-9 rounded-lg [&_svg]:size-4.5",
        size === "lg" && "size-14 rounded-2xl [&_svg]:size-7",
        !color && !className && "bg-accent text-muted-foreground",
        className
      )}
      style={
        color
          ? {
              background: `color-mix(in oklab, ${color} 18%, transparent)`,
              // Pulled towards the text colour, so pale yellows and deep purples both stay visible.
              color: `color-mix(in oklab, ${color} 75%, var(--foreground))`,
            }
          : undefined
      }
    >
      <HugeiconsIcon icon={icon} />
    </span>
  );
}
