"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AdminFilePicker } from "@/components/AdminFilePicker";
import { AdminRichTextEditor } from "@/components/AdminRichTextEditor";
import { AdminSocialLinksField } from "@/components/AdminSocialLinksField";
import { ARTWORK_PRICE_HINT } from "@/lib/artworkPrice";
import { loadInlineEditDataAction, saveInlineEditAction } from "@/lib/inlineEditActions";
import type { InlineEditPayload, InlineEditTarget } from "@/lib/inlineEditTypes";

const inputClass = "mt-2 w-full border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-ink/50 focus:outline-none";

function targetKey(target: InlineEditTarget): string {
  switch (target.type) {
    case "home-section":
      return `home:${target.section}`;
    case "about-section":
      return `about:${target.section}`;
    case "about-portrait":
      return "about:portrait";
    case "contact-part":
      return `contact:${target.part}`;
    case "series":
      return `series:${target.seriesId}`;
    case "artwork":
      return `artwork:${target.artworkId}`;
    case "post-index":
      return `post-index:${target.kind}`;
    case "post":
      return `post:${target.postId}`;
  }
}

export function InlineEditDrawer({
  target,
  onClose,
  onSaved,
}: {
  target: InlineEditTarget | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const router = useRouter();
  const [payload, setPayload] = useState<InlineEditPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const key = target ? targetKey(target) : null;

  useEffect(() => {
    if (!target) {
      setPayload(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPayload(null);
    void loadInlineEditDataAction(target)
      .then((res) => {
        if (cancelled) return;
        if ("error" in res) {
          setError(res.error);
        } else {
          setPayload(res);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not load editor data. Try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed by stable targetKey

  useEffect(() => {
    if (!target) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || saving) return;
      // Let nested dialogs (e.g. ArtworkPickerDialog) close first.
      if (document.querySelectorAll('[role="dialog"]').length > 1) return;
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [target, saving, onClose]);

  if (!target) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const formData = new FormData(event.currentTarget);
      const result = await saveInlineEditAction(formData);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      router.refresh();
      onSaved();
      onClose();
    } catch {
      setError("Could not save changes. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={payload?.heading ?? "Edit section"}
      className="fixed inset-0 z-[110] flex justify-end bg-ink/45 backdrop-blur-[1px]"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-line bg-paper shadow-[-16px_0_40px_rgba(31,31,31,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line bg-white/70 px-6 py-4">
          <div className="min-w-0">
            <p className="text-[0.72rem] tracking-[0.2em] text-muted uppercase">Inline editor</p>
            <h2 className="mt-1 truncate font-serif text-2xl tracking-tight text-ink">
              {payload?.heading ?? (loading ? "Loading…" : "Edit")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close editor"
            className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center border border-line bg-paper text-lg text-ink/75 transition hover:bg-black/[0.04] hover:text-ink disabled:opacity-40"
          >
            ×
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
          {error ? (
            <div role="alert" className="mb-5 border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
              {error}
            </div>
          ) : null}

          {loading ? (
            <p className="py-12 text-center text-sm text-muted">Loading section…</p>
          ) : payload ? (
            <form
              ref={formRef}
              key={key}
              id="inline-edit-form"
              onSubmit={(e) => void handleSubmit(e)}
              className="space-y-5"
            >
              <input type="hidden" name="inlineKind" value={payload.type} />
              <InlineEditFields payload={payload} />
            </form>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white/70 px-6 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              form="inline-edit-form"
              disabled={loading || !payload || saving}
              className="focus-ring inline-flex h-10 items-center justify-center border border-ink bg-ink px-5 text-xs font-medium tracking-[0.18em] text-paper uppercase transition hover:bg-ink/90 disabled:cursor-wait disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="focus-ring inline-flex h-10 items-center justify-center border border-line bg-paper px-4 text-xs tracking-[0.16em] text-ink/80 uppercase transition hover:bg-black/[0.04] disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
          {payload?.adminHref ? (
            <Link
              href={payload.adminHref}
              onClick={onClose}
              className="focus-ring text-xs tracking-[0.14em] text-muted uppercase underline decoration-line underline-offset-4 transition hover:text-ink"
            >
              Full admin editor ↗
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function InlineEditFields({ payload }: { payload: InlineEditPayload }) {
  if (payload.type === "home-section") {
    return (
      <>
        <input type="hidden" name="section" value={payload.section} />
        <label className="flex items-center gap-3 border border-line bg-white/60 px-4 py-3 text-sm text-ink">
          <input type="checkbox" name="visible" defaultChecked={payload.visible} className="h-4 w-4 accent-ink" />
          <span>Show this section on the Home page</span>
        </label>
        {payload.section === "hero" ? (
          <label className="block text-sm text-muted">
            Eyebrow
            <input name="eyebrow" defaultValue={payload.eyebrow} className={inputClass} />
          </label>
        ) : (
          <input type="hidden" name="eyebrow" value={payload.eyebrow} />
        )}
        <label className="block text-sm text-muted">
          Title
          <input name="title" defaultValue={payload.title} className={inputClass} />
        </label>
        {payload.section === "artist_words" ? (
          <label className="block text-sm text-muted">
            Pull quote
            <input name="quote" defaultValue={payload.quote} className={inputClass} />
          </label>
        ) : (
          <input type="hidden" name="quote" value={payload.quote} />
        )}
        <div className="block text-sm text-muted">
          {payload.section === "artist_words" ? "Body" : "Body / intro text"}
          <AdminRichTextEditor
            name="body"
            defaultValue={payload.body}
            size={payload.section === "artist_words" ? "lg" : "sm"}
            ariaLabel={payload.section === "artist_words" ? "Body" : "Body / intro text"}
          />
        </div>
      </>
    );
  }

  if (payload.type === "about-section") {
    return (
      <>
        <input type="hidden" name="section" value={payload.section} />
        {payload.showEyebrow ? (
          <label className="block text-sm text-muted">
            Eyebrow
            <input name="eyebrow" defaultValue={payload.eyebrow} className={inputClass} />
          </label>
        ) : (
          <input type="hidden" name="eyebrow" value={payload.eyebrow} />
        )}
        <label className="block text-sm text-muted">
          Title
          <input name="title" defaultValue={payload.title} className={inputClass} />
        </label>
        <div className="block text-sm text-muted">
          Content
          <AdminRichTextEditor
            name="body"
            defaultValue={payload.body}
            size={payload.section === "hero" ? "sm" : "lg"}
            headings={payload.section !== "hero"}
            ariaLabel="Content"
          />
        </div>
      </>
    );
  }

  if (payload.type === "about-portrait") {
    return (
      <>
        <AdminFilePicker
          name="portrait"
          label="Portrait photo"
          buttonLabel="Upload image"
          existingValue={payload.image}
          preview="hero"
        />
        <label className="block text-sm text-muted">
          Alt text (for screen readers)
          <input name="portrait_alt" defaultValue={payload.alt} className={inputClass} />
        </label>
      </>
    );
  }

  if (payload.type === "contact-part") {
    return (
      <>
        <input type="hidden" name="part" value={payload.part} />
        {payload.part === "heading" ? (
          <>
            <label className="block text-sm text-muted">
              Eyebrow
              <input name="eyebrow" defaultValue={payload.eyebrow} className={inputClass} />
            </label>
            <label className="block text-sm text-muted">
              Title
              <input name="title" required defaultValue={payload.title} className={inputClass} />
            </label>
            <div className="block text-sm text-muted">
              Intro text
              <AdminRichTextEditor name="intro" defaultValue={payload.intro} size="sm" ariaLabel="Intro text" />
            </div>
          </>
        ) : null}

        {payload.part === "details" ? (
          <>
            <label className="block text-sm text-muted">
              Phone
              <input name="phone" defaultValue={payload.phone} className={inputClass} />
            </label>
            <label className="block text-sm text-muted">
              Studio address (one line per row)
              <textarea
                name="studio_lines"
                rows={4}
                defaultValue={payload.studioLinesText}
                className={inputClass}
              />
            </label>
          </>
        ) : null}

        {payload.part === "social" ? <AdminSocialLinksField defaultLinks={payload.socialLinks} /> : null}

        {payload.part === "directions" ? (
          <>
            <label className="block text-sm text-muted">
              Eyebrow
              <input name="directions_eyebrow" defaultValue={payload.directionsEyebrow} className={inputClass} />
            </label>
            <label className="block text-sm text-muted">
              Title
              <input name="directions_title" required defaultValue={payload.directionsTitle} className={inputClass} />
            </label>
            <div className="block text-sm text-muted">
              Intro text
              <AdminRichTextEditor
                name="directions_intro"
                defaultValue={payload.directionsIntro}
                size="sm"
                ariaLabel="Directions intro text"
              />
            </div>
          </>
        ) : null}
      </>
    );
  }

  if (payload.type === "series") {
    return (
      <>
        <input type="hidden" name="seriesId" value={payload.seriesId} />
        <p className="text-xs tracking-[0.16em] text-muted uppercase">{payload.noun}</p>
        <label className="block text-sm text-muted">
          Title
          <input name="title" required defaultValue={payload.title} className={inputClass} />
        </label>
        <div className="block text-sm text-muted">
          {payload.isExhibitionsIndex ? "Short summary" : "Listing excerpt (shown on gallery cards)"}
          <AdminRichTextEditor name="excerpt" defaultValue={payload.excerpt} size="sm" ariaLabel="Listing excerpt" />
        </div>
        <div className="block text-sm text-muted">
          About (shown at the top of the page)
          <AdminRichTextEditor name="content" defaultValue={payload.content} size="lg" headings ariaLabel="About" />
        </div>
      </>
    );
  }

  if (payload.type === "artwork") {
    return (
      <>
        <input type="hidden" name="artworkId" value={payload.artworkId} />
        {payload.places.length > 1 ? (
          <div className="border border-line bg-white/60 px-4 py-3 text-sm text-muted">
            <p className="text-ink">
              Saving updates this painting everywhere it appears:
            </p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs">
              {payload.places.map((place) => (
                <li key={place}>{place}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <AdminFilePicker
          name="image"
          label="Replace image"
          buttonLabel="Upload image"
          existingValue={payload.image}
          preview="thumb"
        />

        <label className="block text-sm text-muted">
          Title
          <input name="title" required defaultValue={payload.title} className={inputClass} />
        </label>

        <label className="block text-sm text-muted">
          Portfolio gallery
          <select name="mediumSeriesId" defaultValue={payload.mediumSeriesId ?? ""} className={inputClass}>
            <option value="">None — series/exhibition only</option>
            {payload.mediumGalleries.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-muted">
            Material
            <input name="medium" defaultValue={payload.medium} className={inputClass} />
          </label>
          <label className="block text-sm text-muted">
            Size
            <input name="size" defaultValue={payload.size} className={inputClass} />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-muted">
            Status
            <select name="status" defaultValue={payload.status} className={inputClass}>
              <option value="unknown">Unknown</option>
              <option value="available">Available</option>
              <option value="sold">Sold</option>
            </select>
          </label>
          <label className="block text-sm text-muted">
            Price
            <input
              name="price"
              inputMode="decimal"
              defaultValue={payload.price ?? ""}
              placeholder="1200"
              className={inputClass}
            />
            <span className="mt-1.5 block text-xs leading-relaxed text-muted">{ARTWORK_PRICE_HINT}</span>
          </label>
        </div>

        <div className="block text-sm text-muted">
          Description (optional)
          <AdminRichTextEditor
            name="description"
            defaultValue={payload.description}
            size="sm"
            ariaLabel="Description"
          />
        </div>

        <label className="block text-sm text-muted">
          Alt text (optional — screen readers)
          <input name="alt" defaultValue={payload.alt} className={inputClass} />
        </label>
      </>
    );
  }

  if (payload.type === "post-index") {
    return (
      <>
        <input type="hidden" name="postKind" value={payload.kind} />
        <label className="block text-sm text-muted">
          Eyebrow
          <input name="eyebrow" defaultValue={payload.eyebrow} className={inputClass} />
        </label>
        <label className="block text-sm text-muted">
          Heading
          <input name="title" defaultValue={payload.title} className={inputClass} />
        </label>
        <div className="block text-sm text-muted">
          Intro text
          <AdminRichTextEditor name="intro" defaultValue={payload.intro} size="sm" ariaLabel="Intro text" />
        </div>
      </>
    );
  }

  if (payload.type === "post") {
    return (
      <>
        <input type="hidden" name="postId" value={payload.postId} />
        <label className="block text-sm text-muted">
          Title
          <input name="title" required defaultValue={payload.title} className={inputClass} />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-muted">
            Category
            <select name="category" defaultValue={payload.category} className={inputClass}>
              {payload.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-muted">
            Tags
            <input name="tags" defaultValue={payload.tags} className={inputClass} />
          </label>
        </div>

        {payload.kind === "workshop" ? (
          <div className="space-y-4 border border-line bg-white/50 p-4">
            <label className="block text-sm text-muted">
              Price (USD)
              <input
                name="price"
                inputMode="decimal"
                defaultValue={payload.price ?? ""}
                placeholder="350"
                className={inputClass}
              />
            </label>
            <label className="block text-sm text-muted">
              Session dates
              <input name="sessionDates" defaultValue={payload.sessionDates} className={inputClass} />
            </label>
            <label className="block text-sm text-muted">
              Materials note
              <input name="materialsNote" defaultValue={payload.materialsNote} className={inputClass} />
            </label>
          </div>
        ) : null}

        <AdminFilePicker
          name="featured"
          label="Featured image"
          buttonLabel="Upload image"
          existingValue={payload.featuredImage}
          preview="thumb"
          allowClear
        />

        <div className="block text-sm text-muted">
          Summary (shown on listing card)
          <AdminRichTextEditor name="excerpt" defaultValue={payload.excerpt} size="sm" ariaLabel="Summary" />
        </div>

        <div className="block text-sm text-muted">
          Article content
          <AdminRichTextEditor
            name="content"
            defaultValue={payload.content}
            size="lg"
            headings
            ariaLabel="Article content"
          />
        </div>

        <label className="flex items-center gap-3 text-sm text-muted">
          <input type="checkbox" name="showDate" defaultChecked={payload.showDate} className="h-4 w-4 accent-ink" />
          <span>Show published date on the article page</span>
        </label>
      </>
    );
  }

  return null;
}
