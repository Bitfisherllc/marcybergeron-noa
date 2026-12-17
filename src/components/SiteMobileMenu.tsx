"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { AdminWorkshopsNavItem } from "@/components/AdminOnly";
import { SocialIcon } from "@/components/SocialIcon";
import { socialLinkLabel, type SocialLink } from "@/lib/socialLinks";

type NavItem = { href: string; label: string };

function HamburgerIcon() {
  return (
    <span className="relative block h-3.5 w-[18px]" aria-hidden>
      <span className="absolute top-0 left-0 block h-px w-full bg-current" />
      <span className="absolute top-1.5 left-0 block h-px w-full bg-current" />
      <span className="absolute top-[14px] left-0 block h-px w-full bg-current" />
    </span>
  );
}

function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

function PlusMinusIcon({ open }: { open: boolean }) {
  return (
    <span className="text-lg leading-none font-light text-ink/55" aria-hidden>
      {open ? "−" : "+"}
    </span>
  );
}

function MobileNavSection({
  title,
  overviewHref,
  overviewLabel,
  items,
  trailingItems,
  expanded,
  onToggle,
  onNavigate,
}: {
  title: string;
  overviewHref?: string;
  overviewLabel?: string;
  items: NavItem[];
  trailingItems?: NavItem[];
  expanded: boolean;
  onToggle: () => void;
  onNavigate: () => void;
}) {
  const listId = useId();

  return (
    <li className="border-b border-line/60">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 rounded-sm px-1 py-3 text-left text-sm text-ink hover:bg-black/[0.03] focus-ring"
        aria-expanded={expanded}
        aria-controls={listId}
        onClick={onToggle}
      >
        {title}
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-ink/70" aria-hidden>
          <PlusMinusIcon open={expanded} />
        </span>
      </button>
      <ul
        id={listId}
        hidden={!expanded}
        className="space-y-0.5 pb-3"
      >
        {overviewHref && overviewLabel ? (
          <li>
            <Link
              className="block rounded-sm px-1 py-2.5 text-sm text-ink hover:bg-black/[0.03]"
              href={overviewHref}
              onClick={onNavigate}
            >
              {overviewLabel}
            </Link>
          </li>
        ) : null}
        {items.map((item) => (
          <li key={item.href}>
            <Link
              className="block rounded-sm px-1 py-2.5 text-sm text-ink/85 hover:bg-black/[0.03] hover:text-ink"
              href={item.href}
              onClick={onNavigate}
            >
              {item.label}
            </Link>
          </li>
        ))}
        {trailingItems?.length ? (
          <>
            <li className="mx-1 my-1.5 h-px bg-line" role="separator" />
            {trailingItems.map((item) => (
              <li key={item.href}>
                <Link
                  className="block rounded-sm px-1 py-2.5 text-sm text-ink/85 hover:bg-black/[0.03] hover:text-ink"
                  href={item.href}
                  onClick={onNavigate}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </>
        ) : null}
      </ul>
    </li>
  );
}

export function SiteMobileMenu({
  homeLink,
  portfolioHref = "/medium",
  portfolioOverviewLabel = "View portfolio",
  portfolioItems,
  aboutHref = "/about",
  aboutOverviewLabel = "About Marcy",
  aboutItems,
  aboutTrailingItems,
  workshopsLink,
  navLinks,
  socialLinks,
}: {
  homeLink?: NavItem;
  portfolioHref?: string;
  portfolioOverviewLabel?: string;
  portfolioItems: NavItem[];
  aboutHref?: string;
  aboutOverviewLabel?: string;
  aboutItems: NavItem[];
  aboutTrailingItems?: NavItem[];
  workshopsLink: NavItem | null;
  navLinks: readonly NavItem[];
  socialLinks: SocialLink[];
}) {
  const pathname = usePathname();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  function close() {
    setOpen(false);
    setExpanded({});
  }

  function toggleSection(key: string) {
    setExpanded((current) => ({ ...current, [key]: !current[key] }));
  }

  useEffect(() => {
    close();
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        className={`relative z-[90] inline-flex h-10 w-10 items-center justify-center rounded-sm text-ink/80 transition-opacity duration-200 focus-ring ${
          open ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Open menu"
        onClick={() => setOpen(true)}
      >
        <HamburgerIcon />
      </button>

      <div
        className={`fixed inset-0 z-[80] bg-ink/45 transition-opacity duration-300 ease-out motion-reduce:transition-none ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden={!open}
        aria-label="Close menu"
        onClick={close}
      />

      <nav
        id={panelId}
        aria-label="Mobile"
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-y-0 right-0 z-[81] flex w-[min(20rem,86vw)] flex-col border-l border-line bg-paper shadow-[-16px_0_40px_rgba(31,31,31,0.12)] transition-transform duration-300 ease-out motion-reduce:transition-none ${
          open ? "translate-x-0" : "pointer-events-none translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <p className="text-xs tracking-[0.2em] text-muted uppercase">Menu</p>
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm text-ink/75 transition hover:bg-black/[0.03] hover:text-ink focus-ring"
            aria-label="Close menu"
            onClick={close}
          >
            <CloseIcon />
          </button>
        </div>
        <ul className="flex-1 overflow-y-auto px-5 py-4 text-sm">
          {homeLink ? (
            <li>
              <Link className="block rounded-sm px-1 py-2.5 hover:bg-black/[0.03]" href={homeLink.href} onClick={close}>
                {homeLink.label}
              </Link>
            </li>
          ) : null}
          <MobileNavSection
            title="Portfolio"
            overviewHref={portfolioHref}
            overviewLabel={portfolioOverviewLabel}
            items={portfolioItems}
            expanded={Boolean(expanded.portfolio)}
            onToggle={() => toggleSection("portfolio")}
            onNavigate={close}
          />
          {workshopsLink ? (
            <li>
              <Link
                className="block rounded-sm px-1 py-2.5 hover:bg-black/[0.03]"
                href={workshopsLink.href}
                onClick={close}
              >
                {workshopsLink.label}
              </Link>
            </li>
          ) : (
            <AdminWorkshopsNavItem className="block rounded-sm px-1 py-2.5 hover:bg-black/[0.03]" onClick={close} />
          )}
          <MobileNavSection
            title="About"
            overviewHref={aboutHref}
            overviewLabel={aboutOverviewLabel}
            items={aboutItems}
            trailingItems={aboutTrailingItems}
            expanded={Boolean(expanded.about)}
            onToggle={() => toggleSection("about")}
            onNavigate={close}
          />
          {navLinks.map((link) => (
            <li key={link.href}>
              <Link
                className="block rounded-sm px-1 py-2.5 hover:bg-black/[0.03]"
                href={link.href}
                onClick={close}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        {socialLinks.length > 0 ? (
          <div className="flex flex-wrap gap-1 border-t border-line px-5 py-4">
            {socialLinks.map((link) => (
              <a
                key={link.url}
                className="inline-flex h-10 w-10 items-center justify-center rounded-sm text-muted hover:bg-black/[0.03] hover:text-ink focus-ring"
                href={link.url}
                rel="me noreferrer"
                target="_blank"
                aria-label={socialLinkLabel(link)}
                onClick={close}
              >
                <SocialIcon url={link.url} className="block opacity-80" />
              </a>
            ))}
          </div>
        ) : null}
      </nav>
    </div>
  );
}
