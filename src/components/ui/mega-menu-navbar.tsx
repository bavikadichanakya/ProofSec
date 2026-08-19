"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  ChevronDown,
  Code2,
  FileText,
  GraduationCap,
  Menu,
  MessagesSquare,
  MoveRight,
  Rocket,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

export interface MegaMenuItem {
  title: string;
  description?: string;
  href: string;
  icon?: LucideIcon;
  iconClassName?: string;
  badge?: string;
}

export interface MegaMenuResourceGroup {
  title: string;
  links: MegaMenuItem[];
}

export interface MegaMenuNavbarProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
  brandName?: string;
  brandHref?: string;
  logo?: React.ReactNode;
  features?: MegaMenuItem[];
  useCases?: MegaMenuItem[];
  resourceGroups?: MegaMenuResourceGroup[];
  rightContent?: React.ReactNode;
}

type DesktopMenu = "features" | "use-cases" | "resources" | null;
type MobileSection = Exclude<DesktopMenu, null>;

function NavAction({
  href,
  children,
  variant = "primary",
  className,
  onClick,
}: {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "ghost" | "outline";
  className?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center justify-center rounded-lg px-3 text-[13px] font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2",
        variant === "primary" &&
          "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200",
        variant === "ghost" &&
          "text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white",
        variant === "outline" &&
          "border border-zinc-200 bg-white text-zinc-900 shadow-sm hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800",
        className,
      )}
    >
      {children}
    </Link>
  );
}

function Brand({
  brandName,
  brandHref,
  logo,
  onNavigate,
}: {
  brandName: string;
  brandHref: string;
  logo?: React.ReactNode;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={brandHref}
      onClick={onNavigate as any}
      className="relative z-10 flex shrink-0 items-center gap-2 text-[15px] font-semibold tracking-[-0.02em] text-zinc-950 dark:text-zinc-50"
    >
      {logo ?? (
        <ShieldCheck className="size-5 text-[var(--accent-info)] dark:text-zinc-100" />
      )}
      <span>{brandName}</span>
    </Link>
  );
}

function MenuTrigger({
  id,
  label,
  isOpen,
  isActive,
  onToggle,
  onOpen,
}: {
  id: string;
  label: string;
  isOpen: boolean;
  isActive?: boolean;
  onToggle: () => void;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-controls={id}
      onClick={onToggle}
      onFocus={onOpen}
      className={cn(
        "flex items-center gap-1 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400",
        isOpen || isActive
          ? "bg-zinc-100 text-zinc-950 dark:bg-white/[0.08] dark:text-zinc-100"
          : "text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
      )}
    >
      {label}
      <ChevronDown
        className={cn(
          "size-3.5 opacity-60 transition-transform duration-200",
          isOpen && "rotate-180",
        )}
      />
    </button>
  );
}

function FeatureGrid({ items, currentPath }: { items: MegaMenuItem[], currentPath: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = currentPath === item.href || (currentPath.startsWith(item.href) && item.href !== '/dashboard');

        return (
          <Link
            key={item.title}
            href={item.href}
            className={cn(
              "group/item flex items-start gap-3 rounded-lg p-3 transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300 dark:focus-visible:ring-zinc-700",
              isActive 
                ? "bg-zinc-100 dark:bg-white/[0.08]" 
                : "hover:bg-zinc-100/70 dark:hover:bg-white/[0.05]"
            )}
          >
            {Icon ? (
              <span className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-md border transition-colors",
                isActive 
                  ? "border-zinc-300 bg-white dark:border-white/[0.15] dark:bg-white/[0.1]" 
                  : "border-zinc-200/80 bg-zinc-50 group-hover/item:bg-white dark:border-white/[0.08] dark:bg-white/[0.04] dark:group-hover/item:bg-white/[0.08]"
              )}>
                <Icon className={cn("size-4", isActive ? "text-[var(--accent-info)] dark:text-zinc-100" : (item.iconClassName ?? "text-zinc-600 dark:text-zinc-300"))} />
              </span>
            ) : null}

            <span className="min-w-0">
              <span className="flex items-center gap-2">
                <span className="text-sm font-medium text-zinc-950 dark:text-zinc-100">
                  {item.title}
                </span>
                {item.badge ? (
                  <span className="rounded-full border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-zinc-300">
                    {item.badge}
                  </span>
                ) : null}
              </span>
              {item.description ? (
                <span className="mt-1 block text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {item.description}
                </span>
              ) : null}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function DesktopDropdown({
  id,
  open,
  className,
  children,
}: {
  id: string;
  open: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      id={id}
      aria-hidden={!open}
      className={cn(
        "absolute left-0 top-full z-50 pt-2 transition-all duration-150",
        open
          ? "visible translate-y-0 opacity-100"
          : "invisible translate-y-2 opacity-0 pointer-events-none",
        className,
      )}
    >
      {children}
    </div>
  );
}

function MobileAccordion({
  title,
  value,
  openSection,
  onToggle,
  children,
}: {
  title: string;
  value: MobileSection;
  openSection: MobileSection | null;
  onToggle: (value: MobileSection) => void;
  children: React.ReactNode;
}) {
  const isOpen = openSection === value;
  const contentId = `mobile-${value}-content`;

  return (
    <div className="border-b border-zinc-200 dark:border-zinc-800">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => onToggle(value)}
        className="flex w-full items-center justify-between py-4 text-sm font-medium text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 dark:text-zinc-100"
      >
        {title}
        <ChevronDown
          className={cn(
            "size-4 text-zinc-500 transition-transform duration-200",
            isOpen && "rotate-180",
          )}
        />
      </button>

      <div
        id={contentId}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
          isOpen ? "grid-rows-[1fr] pb-4 opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="ml-2 flex flex-col gap-1 border-l-2 border-zinc-100 pl-3 dark:border-zinc-800">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function MobileMenuItem({ item, currentPath, onNavigate }: { item: MegaMenuItem; currentPath: string; onNavigate: () => void }) {
  const Icon = item.icon;
  const isActive = currentPath === item.href || (currentPath.startsWith(item.href) && item.href !== '/dashboard');

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm transition-colors",
        isActive 
          ? "bg-zinc-100 text-[var(--accent-info)] font-semibold dark:bg-zinc-900 dark:text-white" 
          : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
      )}
    >
      {Icon ? <Icon className={cn("size-4", item.iconClassName, isActive && "text-[var(--accent-info)] dark:text-white")} /> : null}
      <span>{item.title}</span>
    </Link>
  );
}

export function MegaMenuNavbar({
  brandName = "ProofSec XAI",
  brandHref = "/dashboard",
  logo,
  features = [],
  useCases = [],
  resourceGroups = [],
  rightContent,
  className,
  ...props
}: MegaMenuNavbarProps) {
  const pathname = usePathname() || "";
  const [openMenu, setOpenMenu] = React.useState<DesktopMenu>(null);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [mobileSection, setMobileSection] = React.useState<MobileSection | null>(null);
  const navRef = React.useRef<HTMLElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpenMenu(null);
      setMobileOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  React.useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  const closeMobile = () => {
    setMobileOpen(false);
    setMobileSection(null);
  };

  const toggleDesktopMenu = (menu: Exclude<DesktopMenu, null>) => {
    setOpenMenu((current) => (current === menu ? null : menu));
  };

  const toggleMobileSection = (section: MobileSection) => {
    setMobileSection((current) => (current === section ? null : section));
  };

  return (
    <header
      {...props}
      ref={navRef}
      className={cn(
        "sticky top-0 z-50 w-full border-b border-border-subtle bg-background/85 backdrop-blur-xl",
        className,
      )}
      onMouseLeave={(event) => {
        setOpenMenu(null);
        props.onMouseLeave?.(event);
      }}
    >
      <div className="mx-auto w-full px-4 md:px-6">
        <div className="flex h-14 items-center justify-between">
          <div className="flex items-center gap-6">
            <Brand brandName={brandName} brandHref={brandHref} logo={logo} />

            <nav aria-label="Primary navigation" className="hidden items-center lg:flex">
              <ul className="flex items-center gap-1">
                {features.length > 0 && (
                  <li className="relative" onMouseEnter={() => setOpenMenu("features")}>
                    <MenuTrigger
                      id="features-mega-menu"
                      label="Security"
                      isOpen={openMenu === "features"}
                      isActive={features.some(f => pathname === f.href || (pathname.startsWith(f.href) && f.href !== '/dashboard'))}
                      onToggle={() => toggleDesktopMenu("features")}
                      onOpen={() => setOpenMenu("features")}
                    />
                    <DesktopDropdown id="features-mega-menu" open={openMenu === "features"} className="w-[450px]">
                      <div className="rounded-xl border border-zinc-200/80 bg-white p-3 shadow-lg dark:border-white/[0.1] dark:bg-zinc-950">
                        <FeatureGrid items={features} currentPath={pathname} />
                      </div>
                    </DesktopDropdown>
                  </li>
                )}

                {useCases.length > 0 && (
                  <li className="relative" onMouseEnter={() => setOpenMenu("use-cases")}>
                    <MenuTrigger
                      id="use-cases-mega-menu"
                      label="Workspace"
                      isOpen={openMenu === "use-cases"}
                      isActive={useCases.some(u => pathname === u.href || (pathname.startsWith(u.href) && u.href !== '/dashboard'))}
                      onToggle={() => toggleDesktopMenu("use-cases")}
                      onOpen={() => setOpenMenu("use-cases")}
                    />
                    <DesktopDropdown id="use-cases-mega-menu" open={openMenu === "use-cases"} className="w-[390px]">
                      <div className="rounded-xl border border-zinc-200/80 bg-white p-2 shadow-lg dark:border-white/[0.1] dark:bg-zinc-950">
                        <div className="flex flex-col gap-1">
                          {useCases.map((item) => {
                            const Icon = item.icon;
                            const isActive = pathname === item.href || (pathname.startsWith(item.href) && item.href !== '/dashboard');

                            return (
                              <Link
                                key={item.title}
                                href={item.href}
                                className={cn(
                                  "flex items-center gap-3 rounded-lg p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300 dark:focus-visible:ring-zinc-700",
                                  isActive 
                                    ? "bg-zinc-100 dark:bg-white/[0.08]" 
                                    : "hover:bg-zinc-100/70 dark:hover:bg-white/[0.05]"
                                )}
                              >
                                {Icon ? (
                                  <span className={cn(
                                    "flex size-9 shrink-0 items-center justify-center rounded-md border",
                                    isActive 
                                      ? "border-zinc-300 bg-white dark:border-white/[0.15] dark:bg-white/[0.1]" 
                                      : "border-zinc-200/80 bg-zinc-50 dark:border-white/[0.08] dark:bg-white/[0.04]"
                                  )}>
                                    <Icon className={cn("size-4", isActive ? "text-[var(--accent-info)] dark:text-zinc-100" : "text-zinc-600 dark:text-zinc-300")} />
                                  </span>
                                ) : null}
                                <span>
                                  <span className={cn(
                                    "block text-sm font-medium",
                                    isActive ? "text-[var(--accent-info)] dark:text-white" : "text-zinc-950 dark:text-zinc-100"
                                  )}>
                                    {item.title}
                                  </span>
                                  {item.description ? (
                                    <span className="mt-0.5 block text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                                      {item.description}
                                    </span>
                                  ) : null}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </DesktopDropdown>
                  </li>
                )}

                {resourceGroups.length > 0 && (
                  <li className="relative" onMouseEnter={() => setOpenMenu("resources")}>
                    <MenuTrigger
                      id="resources-mega-menu"
                      label="Administration"
                      isOpen={openMenu === "resources"}
                      isActive={resourceGroups.some(g => g.links.some(l => pathname === l.href || (pathname.startsWith(l.href) && l.href !== '/dashboard')))}
                      onToggle={() => toggleDesktopMenu("resources")}
                      onOpen={() => setOpenMenu("resources")}
                    />
                    <DesktopDropdown
                      id="resources-mega-menu"
                      open={openMenu === "resources"}
                      className="w-[390px]"
                    >
                      <div className="rounded-xl border border-zinc-200/80 bg-white p-4 shadow-lg dark:border-white/[0.1] dark:bg-zinc-950">
                        <div className="grid grid-cols-1 gap-5">
                          {resourceGroups.map((group) => (
                            <div key={group.title} className="flex flex-col gap-1">
                              {group.title && (
                                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                                  {group.title}
                                </h4>
                              )}
                              {group.links.map((item) => {
                                const Icon = item.icon;
                                const isActive = pathname === item.href || (pathname.startsWith(item.href) && item.href !== '/dashboard');

                                return (
                                  <Link
                                    key={item.title}
                                    href={item.href}
                                    className={cn(
                                      "flex items-center gap-2 rounded-md p-2 text-sm transition-colors",
                                      isActive 
                                        ? "bg-zinc-100 text-[var(--accent-info)] font-semibold dark:bg-white/[0.08] dark:text-white" 
                                        : "text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-zinc-100"
                                    )}
                                  >
                                    {Icon ? <Icon className={cn("size-4", isActive ? "text-[var(--accent-info)] dark:text-white" : "text-zinc-400")} /> : null}
                                    {item.title}
                                  </Link>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </div>
                    </DesktopDropdown>
                  </li>
                )}
              </ul>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-2 lg:flex">
              {rightContent}
            </div>

            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className="flex size-10 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 dark:text-zinc-400 dark:hover:bg-zinc-800 lg:hidden"
            >
              <Menu className="size-6" />
            </button>
          </div>
        </div>
      </div>

      <div
        aria-hidden={!mobileOpen}
        onClick={closeMobile}
        className={cn(
          "fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition-opacity duration-300 lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-hidden={!mobileOpen}
        inert={!mobileOpen ? true : undefined}
        aria-label="Mobile navigation"
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-white p-6 shadow-2xl transition-transform duration-300 ease-out dark:bg-zinc-950 lg:hidden",
          mobileOpen ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="mb-8 flex items-center justify-between">
          <Brand brandName={brandName} brandHref={brandHref} logo={logo} onNavigate={closeMobile} />
          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeMobile}
            aria-label="Close navigation menu"
            className="flex size-10 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav aria-label="Mobile navigation" className="-mx-6 flex-1 overflow-y-auto px-6">
          {features.length > 0 && (
            <MobileAccordion
              title="Security"
              value="features"
              openSection={mobileSection}
              onToggle={toggleMobileSection}
            >
              {features.map((item) => (
                <MobileMenuItem key={item.title} item={item} currentPath={pathname} onNavigate={closeMobile} />
              ))}
            </MobileAccordion>
          )}

          {useCases.length > 0 && (
            <MobileAccordion
              title="Workspace"
              value="use-cases"
              openSection={mobileSection}
              onToggle={toggleMobileSection}
            >
              {useCases.map((item) => (
                <MobileMenuItem key={item.title} item={item} currentPath={pathname} onNavigate={closeMobile} />
              ))}
            </MobileAccordion>
          )}

          {resourceGroups.length > 0 && (
            <MobileAccordion
              title="Administration"
              value="resources"
              openSection={mobileSection}
              onToggle={toggleMobileSection}
            >
              {resourceGroups.flatMap((group) =>
                group.links.map((item) => (
                  <MobileMenuItem key={`${group.title}-${item.title}`} item={item} currentPath={pathname} onNavigate={closeMobile} />
                )),
              )}
            </MobileAccordion>
          )}
        </nav>

        <div className="mt-auto grid grid-cols-1 gap-3 pt-6">
          {rightContent}
        </div>
      </aside>
    </header>
  );
}

export default MegaMenuNavbar;
