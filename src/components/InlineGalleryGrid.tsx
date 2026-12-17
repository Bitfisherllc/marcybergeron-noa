"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type DragEvent, type ReactNode } from "react";
import { useInlineEdit } from "@/components/InlineEditContext";
import { saveInlineGalleryOrderAction } from "@/lib/inlineEditActions";

export type InlineGalleryGridItem = {
  id: string;
  title: string;
  node: ReactNode;
};

type InlineGalleryGridProps = {
  seriesId: string;
  heading: string;
  subtitle?: string;
  headerExtra?: ReactNode;
  items: InlineGalleryGridItem[];
};

function GripIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="shrink-0 opacity-70">
      <circle cx="5.5" cy="3.5" r="1.25" />
      <circle cx="10.5" cy="3.5" r="1.25" />
      <circle cx="5.5" cy="8" r="1.25" />
      <circle cx="10.5" cy="8" r="1.25" />
      <circle cx="5.5" cy="12.5" r="1.25" />
      <circle cx="10.5" cy="12.5" r="1.25" />
    </svg>
  );
}

function ReorderIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M7 16V4m0 0L3 8m4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 8v12m0 0 4-4m-4 4-4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function InlineGalleryGrid({ seriesId, heading, subtitle, headerExtra, items }: InlineGalleryGridProps) {
  const router = useRouter();
  const { loggedIn, showSavedToast } = useInlineEdit();
  const [reordering, setReordering] = useState(false);
  const [orderedIds, setOrderedIds] = useState<string[] | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const draggedIdRef = useRef<string | null>(null);

  const serverIds = useMemo(() => items.map((item) => item.id), [items]);
  const serverKey = serverIds.join(",");
  const prevServerKeyRef = useRef(serverKey);

  // When refreshed server items arrive outside active reorder mode, clear optimistic override.
  useEffect(() => {
    if (prevServerKeyRef.current !== serverKey) {
      prevServerKeyRef.current = serverKey;
      if (!reordering) {
        setOrderedIds(null);
      }
    }
  }, [serverKey, reordering]);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const displayedItems = useMemo(() => {
    if (!orderedIds) return items;
    const seen = new Set<string>();
    const list: InlineGalleryGridItem[] = [];
    for (const id of orderedIds) {
      const found = itemById.get(id);
      if (found) {
        list.push(found);
        seen.add(id);
      }
    }
    for (const item of items) {
      if (!seen.has(item.id)) list.push(item);
    }
    return list;
  }, [items, itemById, orderedIds]);

  const isDirty = useMemo(() => {
    if (!orderedIds || orderedIds.length !== serverIds.length) return false;
    return orderedIds.some((id, idx) => id !== serverIds[idx]);
  }, [orderedIds, serverIds]);

  useEffect(() => {
    if (!reordering || !isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [reordering, isDirty]);

  function startReordering() {
    setError(null);
    setOrderedIds(displayedItems.map((item) => item.id));
    setReordering(true);
  }

  function cancelReordering() {
    draggedIdRef.current = null;
    setDraggedId(null);
    setError(null);
    setOrderedIds(null);
    setReordering(false);
  }

  function moveBy(index: number, delta: -1 | 1) {
    setOrderedIds((prev) => {
      const current = prev ?? items.map((i) => i.id);
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target]!, next[index]!];
      return next;
    });
  }

  function handleDragStart(id: string, e: DragEvent<HTMLDivElement>) {
    draggedIdRef.current = id;
    setDraggedId(id);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
  }

  function handleDragOver(targetId: string, e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const activeId = draggedIdRef.current;
    if (!activeId || activeId === targetId) return;
    setOrderedIds((prev) => {
      const current = prev ?? items.map((i) => i.id);
      const fromIndex = current.indexOf(activeId);
      const toIndex = current.indexOf(targetId);
      if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return current;
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved!);
      return next;
    });
  }

  function handleDragEnd() {
    draggedIdRef.current = null;
    setDraggedId(null);
  }

  function handleSave() {
    const idsToSave = orderedIds ?? serverIds;
    setError(null);
    startTransition(async () => {
      const res = await saveInlineGalleryOrderAction(seriesId, idsToSave);
      if ("error" in res) {
        setError(res.error);
        return;
      }
      setReordering(false);
      showSavedToast("Order saved ✓");
      router.refresh();
    });
  }

  const canReorder = loggedIn && items.length > 1;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-serif text-3xl tracking-tight">{heading}</h2>
        {canReorder && !reordering ? (
          <button
            type="button"
            onClick={startReordering}
            className="focus-ring inline-flex items-center gap-1.5 border border-green-700 bg-green-600 px-3 py-1.5 text-[0.72rem] font-medium tracking-[0.16em] text-white uppercase shadow-xs transition hover:border-green-800 hover:bg-green-700"
          >
            <ReorderIcon />
            <span>Reorder photos</span>
          </button>
        ) : null}
      </div>

      {subtitle ? <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">{subtitle}</p> : null}
      {headerExtra}

      {reordering ? (
        <div
          role="region"
          aria-label="Reorder gallery photos"
          className="sticky top-14 z-30 mt-6 flex flex-wrap items-center justify-between gap-3 border border-green-700/40 bg-paper/95 px-4 py-3 shadow-sm backdrop-blur-xs"
        >
          <div className="min-w-0 text-sm text-ink">
            <p className="font-medium">Drag photos into a new order, or use the ← / → arrows on any photo.</p>
            {error ? (
              <p role="alert" className="mt-1 text-xs text-red-700">
                {error}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={!isDirty || isPending}
              onClick={handleSave}
              className="focus-ring inline-flex items-center border border-green-700 bg-green-600 px-4 py-2 text-xs font-medium tracking-[0.16em] text-white uppercase transition hover:border-green-800 hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isPending ? "Saving…" : "Save order"}
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={cancelReordering}
              className="focus-ring inline-flex items-center border border-line bg-paper px-4 py-2 text-xs tracking-[0.16em] text-ink uppercase transition hover:bg-black/[0.03] disabled:opacity-50"
            >
              {isDirty ? "Cancel" : "Done"}
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-12 grid grid-cols-1 items-start gap-8 md:grid-cols-2 lg:grid-cols-3">
        {displayedItems.map((item, idx) =>
          reordering ? (
            <div
              key={item.id}
              draggable={!isPending}
              onDragStart={(e) => handleDragStart(item.id, e)}
              onDragOver={(e) => handleDragOver(item.id, e)}
              onDrop={(e) => {
                e.preventDefault();
                handleDragEnd();
              }}
              onDragEnd={handleDragEnd}
              className={`cursor-grab border-2 border-dashed bg-white/85 p-2.5 transition active:cursor-grabbing ${
                draggedId === item.id
                  ? "scale-[0.98] border-green-600 opacity-50 ring-2 ring-green-600/40"
                  : "border-green-700/40 hover:border-green-600"
              }`}
            >
              <div className="mb-2 flex items-center justify-between gap-2 border-b border-line pb-2">
                <div className="flex min-w-0 items-center gap-1.5 text-ink">
                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center bg-green-600 px-1.5 text-[0.7rem] font-semibold text-white">
                    {idx + 1}
                  </span>
                  <GripIcon />
                  <span className="truncate text-xs font-medium" title={item.title}>
                    {item.title}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    draggable={false}
                    disabled={idx === 0 || isPending}
                    aria-label={`Move ${item.title} earlier`}
                    title="Move earlier"
                    onClick={(e) => {
                      e.stopPropagation();
                      moveBy(idx, -1);
                    }}
                    className="focus-ring inline-flex h-7 w-7 items-center justify-center border border-line bg-paper text-xs font-medium text-ink transition hover:border-green-700 hover:bg-green-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    draggable={false}
                    disabled={idx === displayedItems.length - 1 || isPending}
                    aria-label={`Move ${item.title} later`}
                    title="Move later"
                    onClick={(e) => {
                      e.stopPropagation();
                      moveBy(idx, 1);
                    }}
                    className="focus-ring inline-flex h-7 w-7 items-center justify-center border border-line bg-paper text-xs font-medium text-ink transition hover:border-green-700 hover:bg-green-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    →
                  </button>
                </div>
              </div>
              <div className="pointer-events-none select-none [&_[data-inline-edit-control]]:hidden">{item.node}</div>
            </div>
          ) : (
            <div key={item.id}>{item.node}</div>
          ),
        )}
      </div>
    </>
  );
}
