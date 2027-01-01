"use client"

import * as React from "react"

import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"

/** A dialog on desktop, and on phones a sheet that can be dragged down to close. */
function ModalTemplate({
  open,
  onOpenChange,
  trigger,
  title,
  className,
  flush = false,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger?: React.ReactNode
  title: string
  /** Applies to the desktop dialog, e.g. its max width. */
  className?: string
  /** Leaves padding and scrolling to the children, e.g. a form with a fixed footer. */
  flush?: boolean
  children: React.ReactNode
}) {
  const isMobile = useIsMobile()
  // Only switches while closed: rotating a phone would otherwise remount the
  // children and lose what was typed.
  const [asSheet, setAsSheet] = React.useState(isMobile)
  if (!open && asSheet !== isMobile) setAsSheet(isMobile)

  const body = (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        !flush && "gap-5 overflow-y-auto overscroll-contain px-5 pt-1 pb-5"
      )}
    >
      {children}
    </div>
  )

  if (asSheet) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        {trigger && <DrawerTrigger asChild>{trigger}</DrawerTrigger>}
        <DrawerContent aria-describedby={undefined}>
          <DrawerHeader className="shrink-0">
            <DrawerTitle className="truncate">{title}</DrawerTitle>
          </DrawerHeader>
          {body}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent aria-describedby={undefined} className={cn("max-w-md", className)}>
        <DialogHeader className="shrink-0 px-5 pt-4 pr-14 pb-3">
          <DialogTitle className="truncate">{title}</DialogTitle>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  )
}

export { ModalTemplate }
