import type { AboutSectionKey } from "@/lib/aboutDefaults";
import type { AboutSectionResolved } from "@/lib/aboutPage";

export type AboutSubpageSectionKey = Exclude<AboutSectionKey, "hero" | "studio">;

export type AboutSubpageDef = {
  slug: string;
  section: AboutSubpageSectionKey;
  fallbackTitle: string;
  showPortrait: boolean;
};

export const ABOUT_SUBPAGES: readonly AboutSubpageDef[] = [
  { slug: "artist-statement", section: "artist_statement", fallbackTitle: "Artist statement", showPortrait: true },
  { slug: "biography", section: "biography", fallbackTitle: "Biography", showPortrait: true },
  { slug: "resume", section: "education", fallbackTitle: "Resume", showPortrait: false },
  {
    slug: "selected-exhibitions",
    section: "exhibitions",
    fallbackTitle: "Selected exhibitions",
    showPortrait: false,
  },
  { slug: "affiliations", section: "affiliations", fallbackTitle: "Affiliations", showPortrait: false },
] as const;

export function aboutSubpageHref(slug: string): string {
  return `/about/${slug}`;
}

export function getAboutSubpageBySlug(slug: string): AboutSubpageDef | null {
  const normalized = slug.trim().toLowerCase();
  return ABOUT_SUBPAGES.find((p) => p.slug === normalized) ?? null;
}

export function getAboutSubpageBySection(section: AboutSectionKey): AboutSubpageDef | null {
  return ABOUT_SUBPAGES.find((p) => p.section === section) ?? null;
}

export function aboutSubpageTitle(
  def: AboutSubpageDef,
  sections?: Partial<Record<AboutSectionKey, AboutSectionResolved>>,
): string {
  const title = sections?.[def.section]?.title?.trim();
  return title || def.fallbackTitle;
}

/** Build a clean plain-text preview snippet from markdown/HTML section content. */
export function aboutSectionExcerpt(content: string, maxLength = 210): string {
  const plain = content
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, "—")
    .replace(/&ndash;/gi, "–")
    .replace(/&rsquo;|&lsquo;/gi, "’")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`#>]+/g, " ")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= maxLength) return plain;
  const cut = plain.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
