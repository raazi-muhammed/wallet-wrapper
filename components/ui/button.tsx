import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button pressable relative inline-flex shrink-0 items-center justify-center rounded-full text-sm font-medium whitespace-nowrap outline-none select-none focus-visible:ring-3 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-destructive/50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        outline: "border bg-transparent hover:bg-accent aria-expanded:bg-accent",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/75 aria-expanded:bg-secondary/75",
        ghost: "hover:bg-accent active:bg-accent aria-expanded:bg-accent aria-pressed:bg-accent",
        destructive: "bg-destructive/12 text-destructive hover:bg-destructive/20",
        link: "text-tint underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-10 gap-1.5 px-4.5 pointer-coarse:h-11 has-[[data-icon=inline-end]]:pr-4 has-[[data-icon=inline-start]]:pl-3.5",
        sm: "touch-target h-8 gap-1 px-3.5 has-[[data-icon=inline-end]]:pr-2.5 has-[[data-icon=inline-start]]:pl-2.5",
        lg: "h-12 gap-2 px-6 text-base",
        icon: "size-10 pointer-coarse:size-11 [&_svg:not([class*='size-'])]:size-5",
        "icon-sm": "touch-target size-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"

    return (
      <Comp
        ref={ref}
        data-slot="button"
        data-variant={variant}
        data-size={size}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
export type { ButtonProps }
