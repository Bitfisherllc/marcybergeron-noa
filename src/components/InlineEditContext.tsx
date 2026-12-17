"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { InlineEditDrawer } from "@/components/InlineEditDrawer";
import type { InlineEditTarget } from "@/lib/inlineEditTypes";
import { useAdminLoggedIn } from "@/lib/useAdminLoggedIn";

type InlineEditContextValue = {
  loggedIn: boolean;
  openEditor: (target: InlineEditTarget) => void;
  showSavedToast: (message?: string) => void;
};

const InlineEditContext = createContext<InlineEditContextValue>({
  loggedIn: false,
  openEditor: () => {},
  showSavedToast: () => {},
});

export function useInlineEdit() {
  return useContext(InlineEditContext);
}

export function InlineEditProvider({ children }: { children: ReactNode }) {
  const loggedIn = useAdminLoggedIn();
  const [activeTarget, setActiveTarget] = useState<InlineEditTarget | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const openEditor = useCallback((target: InlineEditTarget) => {
    setActiveTarget(target);
  }, []);

  const closeEditor = useCallback(() => {
    setActiveTarget(null);
  }, []);

  const showSavedToast = useCallback((message = "Saved ✓") => {
    setToastMessage(message);
  }, []);

  const handleSaved = useCallback(() => {
    setToastMessage("Saved ✓");
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  return (
    <InlineEditContext.Provider value={{ loggedIn, openEditor, showSavedToast }}>
      {children}
      {loggedIn ? (
        <>
          <InlineEditDrawer target={activeTarget} onClose={closeEditor} onSaved={handleSaved} />
          {toastMessage ? (
            <div
              role="status"
              className="fixed right-5 bottom-5 z-[115] border border-green-700 bg-green-600 px-4 py-2.5 text-xs font-medium tracking-[0.16em] text-white uppercase shadow-lg"
            >
              {toastMessage}
            </div>
          ) : null}
        </>
      ) : null}
    </InlineEditContext.Provider>
  );
}

const pillClass =
  "focus-ring inline-flex items-center gap-1.5 border border-green-700 bg-green-600 px-3 py-1.5 text-[0.72rem] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:border-green-800 hover:bg-green-700";

const overlayClass =
  "focus-ring inline-flex items-center gap-1.5 border border-green-700 bg-green-600/95 px-3 py-1.5 text-[0.72rem] font-medium tracking-[0.16em] text-white uppercase shadow-sm backdrop-blur-[2px] transition hover:border-green-800 hover:bg-green-700";

function PencilIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 20h9" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Renders an Edit button on the live site only when signed in as admin.
 * Clicking opens the slide-over inline editor without leaving the page.
 */
export function InlineEditButton({
  target,
  label = "Edit",
  variant = "pill",
  className = "",
}: {
  target: InlineEditTarget;
  label?: string;
  variant?: "pill" | "overlay";
  className?: string;
}) {
  const { loggedIn, openEditor } = useContext(InlineEditContext);
  if (!loggedIn) return null;

  return (
    <button
      type="button"
      data-inline-edit-control=""
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        openEditor(target);
      }}
      className={`${variant === "overlay" ? overlayClass : pillClass} ${className}`.trim()}
    >
      <PencilIcon />
      <span>{label}</span>
    </button>
  );
}

/** Admin-only Edit link for complex multi-slot sections (like the Home slideshow). */
export function InlineEditLink({
  href,
  label = "Edit",
  variant = "pill",
  className = "",
}: {
  href: string;
  label?: string;
  variant?: "pill" | "overlay";
  className?: string;
}) {
  const { loggedIn } = useContext(InlineEditContext);
  if (!loggedIn) return null;

  return (
    <Link
      href={href}
      onClick={(event) => event.stopPropagation()}
      className={`${variant === "overlay" ? overlayClass : pillClass} ${className}`.trim()}
    >
      <PencilIcon />
      <span>{label}</span>
    </Link>
  );
}
