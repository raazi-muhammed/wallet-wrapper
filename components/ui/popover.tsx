"use client"

import * as React from "react"
import * as PopoverPrimitive from "@radix-ui/react-popover"

import { cn } from "@/lib/utils"

const Popover = PopoverPrimitive.Root

const PopoverTrigger = PopoverPrimitive.Trigger

const PopoverContent = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>
>(({ className, align = "center", sideOffset = 6, onWheel, onTouchMove, ...props }, ref) => (
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      data-slot="popover-content"
      // Inside a modal or sheet: keep list scrolling away from the dialog's
      // scroll lock, and drags away from the sheet's swipe-to-close.
      data-vaul-no-drag=""
      onWheel={(e) => { onWheel?.(e); e.stopPropagation() }}
      onTouchMove={(e) => { onTouchMove?.(e); e.stopPropagation() }}
      className={cn(
        "material-popover pointer-events-auto z-50 w-72 max-w-[calc(100vw-1rem)] max-h-(--radix-popover-content-available-height) origin-(--radix-popover-content-transform-origin) overflow-y-auto rounded-xl p-4 text-popover-foreground outline-none transition-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-90 data-[state=open]:blur-in-[4px] data-[state=open]:duration-200 data-[state=open]:ease-spring data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:blur-out-[4px] data-[state=closed]:duration-150",
        className
      )}
      {...props}
    />
  </PopoverPrimitive.Portal>
))
PopoverContent.displayName = PopoverPrimitive.Content.displayName

export { Popover, PopoverTrigger, PopoverContent }
