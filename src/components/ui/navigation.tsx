import * as React from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"

const NavigationMenu = React.forwardRef<HTMLElement, React.HTMLAttributes<HTMLElement>>(
  ({ className, ...props }, ref) => (
    <nav
      ref={ref}
      className={cn("flex flex-col gap-1", className)}
      {...props}
    />
  )
)
NavigationMenu.displayName = "NavigationMenu"

const NavigationItem = React.forwardRef<
  HTMLAnchorElement,
  React.ComponentPropsWithoutRef<typeof Link> & { active?: boolean; icon?: React.ReactNode; disabled?: boolean; badge?: string; isSidebarOpen?: boolean }
>(({ className, active, icon, children, href, disabled, badge, isSidebarOpen, onClick, ...props }, ref) => {
  
  const content = (
    <>
      {icon && (
        <span
          className={cn(
            "flex size-4 items-center justify-center shrink-0 transition-colors",
            active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
            disabled && "opacity-50"
          )}
        >
          {icon}
        </span>
      )}
      {isSidebarOpen && (
        <div className="flex flex-1 items-center justify-between overflow-hidden">
          {children}
          {badge && (
            <span className="ml-2 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-primary shrink-0">
              {badge}
            </span>
          )}
        </div>
      )}
    </>
  );

  const baseClasses = cn(
    "group flex items-center rounded-md py-1.5 text-sm font-medium transition-all duration-[var(--animate-duration-hover)] ease-[var(--animate-ease-smooth)] outline-none",
    isSidebarOpen ? "gap-2.5 px-2.5 justify-start" : "justify-center px-0",
    active
      ? "bg-surface-active text-foreground shadow-sm"
      : disabled
        ? "text-muted-foreground/60 cursor-not-allowed"
        : "text-muted-foreground hover:bg-surface-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
    className
  );

  if (disabled) {
    return (
      <div className={baseClasses} aria-disabled="true">
        {content}
      </div>
    );
  }

  return (
    <Link
      ref={ref}
      href={href}
      className={baseClasses}
      onClick={onClick}
      {...props}
    >
      {content}
    </Link>
  );
})
NavigationItem.displayName = "NavigationItem"

export { NavigationMenu, NavigationItem }
