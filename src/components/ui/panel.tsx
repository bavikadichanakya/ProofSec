import * as React from "react"
import { cn } from "@/lib/utils"

const Panel = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex flex-col bg-surface/50 backdrop-blur-md border border-border-subtle rounded-2xl overflow-hidden",
        className
      )}
      {...props}
    />
  )
)
Panel.displayName = "Panel"

const PanelHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex items-center justify-between px-4 py-3 border-b border-border-subtle bg-surface-active/30",
        className
      )}
      {...props}
    />
  )
)
PanelHeader.displayName = "PanelHeader"

const PanelTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn(
        "text-sm font-semibold tracking-tight text-foreground",
        className
      )}
      {...props}
    />
  )
)
PanelTitle.displayName = "PanelTitle"

const PanelContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "flex-1 overflow-auto p-4",
        className
      )}
      {...props}
    />
  )
)
PanelContent.displayName = "PanelContent"

export { Panel, PanelHeader, PanelTitle, PanelContent }
