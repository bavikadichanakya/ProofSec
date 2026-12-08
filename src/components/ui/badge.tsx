import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-6 w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide whitespace-nowrap transition-all duration-[var(--animate-duration-hover)] ease-[var(--animate-ease-smooth)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&>svg]:pointer-events-none [&>svg]:size-3.5",
  {
    variants: {
      variant: {
        default: "bg-surface border-border text-foreground hover:bg-surface-hover shadow-sm",
        verified: "bg-[var(--accent-verified)]/10 border-[var(--accent-verified)]/20 text-[var(--accent-verified)] hover:bg-[var(--accent-verified)]/20",
        warning: "bg-[var(--accent-warning)]/10 border-[var(--accent-warning)]/20 text-[var(--accent-warning)] hover:bg-[var(--accent-warning)]/20",
        critical: "bg-[var(--accent-critical)]/10 border-[var(--accent-critical)]/20 text-[var(--accent-critical)] hover:bg-[var(--accent-critical)]/20",
        info: "bg-[var(--accent-info)]/10 border-[var(--accent-info)]/20 text-[var(--accent-info)] hover:bg-[var(--accent-info)]/20",
        outline: "border-border text-muted-foreground hover:text-foreground hover:bg-surface",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
