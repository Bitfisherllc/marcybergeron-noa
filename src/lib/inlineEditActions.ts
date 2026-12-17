"use server";

import { revalidatePath, updateTag } from "next/cache";
import { asc, eq, inArray, sql } from "drizzle-orm";
import {
  aboutPortrait,
  aboutSection,
  artwork,
  artworkSeries,
  contactPage,
  homeSection,
  post,
  postIndexCopy,
  series,
} from "@/db/schema";
import { getDb } from "@/db";
import { ABOUT_SECTION_KEYS, type AboutSectionKey } from "@/lib/aboutDefaults";
import { getAboutPortraitForAdmin, listAboutSectionsForAdmin } from "@/lib/aboutPage";
import {
  getArtworkPortfolioOnlySeriesIds,
  getArtworkPortfolioSeriesIds,
  partitionExhibitionSeriesIds,
  resolveArtworkAssignment,
  setArtworkPortfolioSeriesIds,
} from "@/lib/artworkMembership";
import { parseArtworkPrice } from "@/lib/artworkPrice";
import { requireAdminSession } from "@/lib/auth";
import { CACHE_TAGS } from "@/lib/cacheConfig";
import { CONTACT_PAGE_ID, CONTACT_PAGE_PARTS, type ContactPagePart } from "@/lib/contactDefaults";
import { getSiteContactForAdmin, splitStudioLines } from "@/lib/contactPage";
import { adminPathForSeriesId, exhibitionPublicHref, isExhibitionsParentSlug } from "@/lib/exhibitions";
import { HOME_SECTION_KEYS, type HomeSectionKey } from "@/lib/homeDefaults";
import { listHomeSectionsForAdmin } from "@/lib/homePage";
import { measureImageBuffer, measureImageSrc } from "@/lib/imageDimensions";
import type { InlineEditPayload, InlineEditTarget } from "@/lib/inlineEditTypes";
import { isMediumGallerySlug, resolveMediumSeriesId } from "@/lib/mediumGalleries";
import { getResolvedPostIndexCopy } from "@/lib/postIndexCopy";
import { parsePostKind, postAdminBasePath, postPublicBasePath, postPublicHref, type PostKind } from "@/lib/postKind";
import { getArtwork, getSeriesById, listMediumGalleries, listPostCategories } from "@/lib/queries";
import { readExistingImageField } from "@/lib/resolveAdminImage";
import { saveUpload } from "@/lib/save-upload";
import { normalizeSocialUrl, type SocialLink } from "@/lib/socialLinks";
import { artSeriesHref } from "@/lib/routeSlug";
import { parseWorkshopPrice } from "@/lib/workshopPrice";

const ABOUT_PORTRAIT_ID = "default";

const HOME_HEADINGS: Record<HomeSectionKey, string> = {
  hero: "Home hero",
  featured_series: "Featured series heading",
  journal: "News section heading",
  artist_words: "About Marcy section",
  selected_works: "Selected works heading",
};

const ABOUT_HEADINGS: Record<AboutSectionKey, string> = {
  hero: "About header",
  artist_statement: "Artist statement",
  biography: "Biography",
  education: "Education, workshops, and classes",
  exhibitions: "Selected exhibitions",
  affiliations: "Affiliations",
  studio: "Studio",
};

const CONTACT_HEADINGS: Record<ContactPagePart, string> = {
  heading: "Contact page title and text",
  details: "Phone and studio address",
  social: "Social links",
  directions: "Directions page heading",
};

function now() {
  return new Date();
}

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

async function revalidateArtworkPathsImmediate(
  portfolioSeriesIds: string[],
  mediumSeriesId: string | null,
  previousMediumSeriesId?: string | null,
  previousPortfolioSeriesIds?: string[],
) {
  updateTag(CACHE_TAGS.series);
  updateTag(CACHE_TAGS.artwork);
  updateTag(CACHE_TAGS.home);
  revalidatePath("/");
  revalidatePath("/medium");
  revalidatePath("/series");
  revalidatePath("/exhibitions");

  const portfolioIds = new Set([...portfolioSeriesIds, ...(previousPortfolioSeriesIds ?? [])]);
  for (const id of portfolioIds) {
    const s = await getSeriesById(id);
    if (!s) continue;
    revalidatePath(`/art/${s.slug}`);
    if (s.parentSeriesId) {
      const parent = await getSeriesById(s.parentSeriesId);
      if (parent && isExhibitionsParentSlug(parent.slug)) {
        revalidatePath(exhibitionPublicHref(s.slug));
      }
    }
  }

  const mediumIds = new Set<string>();
  if (mediumSeriesId) mediumIds.add(mediumSeriesId);
  if (previousMediumSeriesId) mediumIds.add(previousMediumSeriesId);
  for (const id of mediumIds) {
    const m = await getSeriesById(id);
    if (m) revalidatePath(`/art/${m.slug}`);
  }
}

export async function loadInlineEditDataAction(
  target: InlineEditTarget,
): Promise<InlineEditPayload | { error: string }> {
  await requireAdminSession();

  if (target.type === "home-section") {
    if (!HOME_SECTION_KEYS.includes(target.section)) return { error: "Unknown section." };
    const sections = await listHomeSectionsForAdmin();
    const row = sections[target.section];
    return {
      type: "home-section",
      section: target.section,
      heading: HOME_HEADINGS[target.section],
      eyebrow: row.eyebrow,
      title: row.title,
      quote: row.quote,
      body: row.body,
      visible: row.visible,
      adminHref: `/admin/home#home-section-${target.section}`,
    };
  }

  if (target.type === "about-section") {
    if (!ABOUT_SECTION_KEYS.includes(target.section)) return { error: "Unknown section." };
    const sections = await listAboutSectionsForAdmin();
    const row = sections[target.section];
    return {
      type: "about-section",
      section: target.section,
      heading: ABOUT_HEADINGS[target.section],
      showEyebrow: target.section === "hero",
      eyebrow: row.eyebrow,
      title: row.title,
      body: row.body,
      adminHref: `/admin/about#about-section-${target.section}`,
    };
  }

  if (target.type === "about-portrait") {
    const portrait = await getAboutPortraitForAdmin();
    return {
      type: "about-portrait",
      heading: "Portrait photo",
      image: portrait.image,
      alt: portrait.alt,
      adminHref: "/admin/about#about-portrait",
    };
  }

  if (target.type === "contact-part") {
    if (!CONTACT_PAGE_PARTS.includes(target.part)) return { error: "Unknown section." };
    const c = await getSiteContactForAdmin();
    const anchor =
      target.part === "heading"
        ? "contact-heading"
        : target.part === "details"
          ? "contact-details"
          : target.part === "social"
            ? "contact-social"
            : "contact-directions";
    return {
      type: "contact-part",
      part: target.part,
      heading: CONTACT_HEADINGS[target.part],
      eyebrow: c.eyebrow,
      title: c.title,
      intro: c.intro,
      phone: c.phone,
      studioLinesText: c.studioLines.join("\n"),
      socialLinks: c.socialLinks,
      directionsEyebrow: c.directionsEyebrow,
      directionsTitle: c.directionsTitle,
      directionsIntro: c.directionsIntro,
      adminHref: `/admin/contact-page#${anchor}`,
    };
  }

  if (target.type === "series") {
    const s = await getSeriesById(target.seriesId);
    if (!s) return { error: "Gallery not found." };
    const isExhibitionsIndex = isExhibitionsParentSlug(s.slug);
    const parent = s.parentSeriesId ? await getSeriesById(s.parentSeriesId) : null;
    const isExhibition = Boolean(parent && isExhibitionsParentSlug(parent.slug));
    const isChildSeries = Boolean(s.parentSeriesId) && !isExhibition;
    const noun = isExhibitionsIndex
      ? "Exhibitions page"
      : isExhibition
        ? "Exhibition"
        : isChildSeries
          ? "Series"
          : "Portfolio gallery";
    const adminHref = (await adminPathForSeriesId(s.id)) ?? `/admin/series/${s.id}`;
    return {
      type: "series",
      seriesId: s.id,
      heading: isExhibitionsIndex ? "Exhibitions page" : `Edit ${s.title}`,
      noun,
      title: s.title,
      excerpt: s.excerpt,
      content: s.content,
      isExhibitionsIndex,
      adminHref,
    };
  }

  if (target.type === "artwork") {
    const a = await getArtwork(target.artworkId);
    if (!a) return { error: "Painting not found." };
    const [mediumGalleries, storageSeries] = await Promise.all([listMediumGalleries(), getSeriesById(a.seriesId)]);
    const mediumAssignment = resolveMediumSeriesId(
      a,
      storageSeries && isMediumGallerySlug(storageSeries.slug) ? null : (storageSeries ?? null),
    );
    const portfolioGallery = mediumGalleries.find((g) => g.id === mediumAssignment);
    const db = getDb();
    const memberships = await db
      .select({ id: series.id, title: series.title, parentSeriesId: series.parentSeriesId })
      .from(artworkSeries)
      .innerJoin(series, eq(artworkSeries.seriesId, series.id))
      .where(eq(artworkSeries.artworkId, a.id))
      .orderBy(asc(series.title));
    const parentIds = [...new Set(memberships.map((r) => r.parentSeriesId).filter((id): id is string => Boolean(id)))];
    const parents =
      parentIds.length === 0
        ? []
        : await db.select({ id: series.id, slug: series.slug }).from(series).where(inArray(series.id, parentIds));
    const exhibitionParents = new Set(
      parents.filter((p) => isExhibitionsParentSlug(p.slug)).map((p) => p.id),
    );
    const places = [
      ...(portfolioGallery ? [`Portfolio: ${portfolioGallery.title}`] : []),
      ...memberships
        .filter((row) => row.id !== portfolioGallery?.id)
        .map((row) =>
          row.parentSeriesId && exhibitionParents.has(row.parentSeriesId)
            ? `Exhibition: ${row.title}`
            : `Series: ${row.title}`,
        ),
    ];

    return {
      type: "artwork",
      artworkId: a.id,
      heading: a.title,
      title: a.title,
      medium: a.medium,
      size: a.size,
      alt: a.alt,
      description: a.description,
      status: a.status,
      price: a.price,
      image: a.image,
      mediumSeriesId: mediumAssignment,
      mediumGalleries: mediumGalleries.map((g) => ({ id: g.id, title: g.title })),
      places,
      adminHref: `/admin/artworks/${a.id}`,
    };
  }

  if (target.type === "post-index") {
    const kind = parsePostKind(target.kind);
    const header = await getResolvedPostIndexCopy(kind);
    return {
      type: "post-index",
      kind,
      heading: kind === "workshop" ? "Workshops page heading" : "News page heading",
      eyebrow: header.eyebrow,
      title: header.heading,
      intro: header.intro,
      adminHref: postAdminBasePath(kind),
    };
  }

  if (target.type === "post") {
    const db = getDb();
    const row = await db
      .select()
      .from(post)
      .where(eq(post.id, target.postId))
      .then((r) => r[0]);
    if (!row) return { error: "Post not found." };
    const kind = parsePostKind(row.kind);
    const categories = await listPostCategories(kind);
    return {
      type: "post",
      postId: row.id,
      kind,
      heading: kind === "workshop" ? `Edit workshop` : `Edit post`,
      title: row.title,
      excerpt: row.excerpt,
      content: row.content,
      category: row.category,
      categories: categories.map((c) => c.name),
      tags: row.tags,
      showDate: row.showDate,
      featuredImage: row.featuredImage ?? "",
      price: row.price,
      sessionDates: row.sessionDates,
      materialsNote: row.materialsNote,
      adminHref: `${postAdminBasePath(kind)}/${row.id}`,
    };
  }

  return { error: "Unsupported edit target." };
}

function readSocialLinks(formData: FormData): { links: SocialLink[]; invalid: number } {
  const indexes = [...formData.keys()]
    .map((key) => key.match(/^social_url_(\d+)$/)?.[1])
    .filter((i): i is string => i !== undefined)
    .map(Number)
    .sort((a, b) => a - b);
  let invalid = 0;
  const links: SocialLink[] = [];
  for (const i of indexes) {
    const raw = text(formData, `social_url_${i}`);
    if (!raw) continue;
    const url = normalizeSocialUrl(raw);
    if (!url) {
      invalid += 1;
      continue;
    }
    links.push({ url, label: text(formData, `social_label_${i}`) });
  }
  return { links, invalid };
}

export async function saveInlineEditAction(formData: FormData): Promise<{ ok: true } | { error: string }> {
  await requireAdminSession();
  const kind = String(formData.get("inlineKind") ?? "");
  const db = getDb();
  const t = now();

  try {
    if (kind === "home-section") {
      const key = String(formData.get("section") ?? "") as HomeSectionKey;
      if (!HOME_SECTION_KEYS.includes(key)) return { error: "Unknown home section." };
      const eyebrow = String(formData.get("eyebrow") ?? "");
      const title = String(formData.get("title") ?? "");
      const quote = String(formData.get("quote") ?? "");
      const body = String(formData.get("body") ?? "");
      const visible = String(formData.get("visible") ?? "") === "on";
      await db
        .insert(homeSection)
        .values({ section: key, eyebrow, title, quote, body, visible, updatedAt: t })
        .onConflictDoUpdate({
          target: homeSection.section,
          set: { eyebrow, title, quote, body, visible, updatedAt: t },
        });
      updateTag(CACHE_TAGS.home);
      revalidatePath("/");
      return { ok: true };
    }

    if (kind === "about-section") {
      const key = String(formData.get("section") ?? "") as AboutSectionKey;
      if (!ABOUT_SECTION_KEYS.includes(key)) return { error: "Unknown about section." };
      const eyebrow = String(formData.get("eyebrow") ?? "");
      const title = String(formData.get("title") ?? "");
      const body = String(formData.get("body") ?? "");
      await db
        .insert(aboutSection)
        .values({ section: key, eyebrow, title, body, updatedAt: t })
        .onConflictDoUpdate({
          target: aboutSection.section,
          set: { eyebrow, title, body, updatedAt: t },
        });
      updateTag(CACHE_TAGS.site);
      revalidatePath("/about", "layout");
      return { ok: true };
    }

    if (kind === "about-portrait") {
      const portraitFile = formData.get("portrait") as File | null;
      const portraitAlt = text(formData, "portrait_alt");
      const portraitExisting = readExistingImageField(formData, "portraitExisting");
      const portraitImage =
        (portraitFile && portraitFile.size > 0 ? await saveUpload(portraitFile, "about-portrait") : null) ||
        portraitExisting;
      if (portraitImage) {
        const rows = await db.select().from(aboutPortrait).where(eq(aboutPortrait.id, ABOUT_PORTRAIT_ID));
        const alt = portraitAlt || rows[0]?.alt || "Portrait of Marcy Bergeron-Noa";
        await db
          .insert(aboutPortrait)
          .values({ id: ABOUT_PORTRAIT_ID, image: portraitImage, alt, updatedAt: t })
          .onConflictDoUpdate({
            target: aboutPortrait.id,
            set: { image: portraitImage, alt, updatedAt: t },
          });
      } else if (portraitAlt) {
        const rows = await db.select().from(aboutPortrait).where(eq(aboutPortrait.id, ABOUT_PORTRAIT_ID));
        if (rows[0]) {
          await db
            .update(aboutPortrait)
            .set({ alt: portraitAlt, updatedAt: t })
            .where(eq(aboutPortrait.id, ABOUT_PORTRAIT_ID));
        } else {
          return { error: "Please choose or upload a portrait image first." };
        }
      }
      updateTag(CACHE_TAGS.site);
      revalidatePath("/about", "layout");
      return { ok: true };
    }

    if (kind === "contact-part") {
      const part = String(formData.get("part") ?? "") as ContactPagePart;
      if (!CONTACT_PAGE_PARTS.includes(part)) return { error: "Unknown contact section." };
      const next = await getSiteContactForAdmin();
      if (part === "heading") {
        next.eyebrow = text(formData, "eyebrow");
        next.title = text(formData, "title");
        next.intro = String(formData.get("intro") ?? "");
        if (!next.title) return { error: "Title is required." };
      } else if (part === "details") {
        next.phone = text(formData, "phone");
        next.studioLines = splitStudioLines(String(formData.get("studio_lines") ?? ""));
      } else if (part === "social") {
        const { links, invalid } = readSocialLinks(formData);
        if (invalid > 0) return { error: "One of the social links does not look like a valid web address." };
        next.socialLinks = links;
      } else {
        next.directionsEyebrow = text(formData, "directions_eyebrow");
        next.directionsTitle = text(formData, "directions_title");
        next.directionsIntro = String(formData.get("directions_intro") ?? "");
        if (!next.directionsTitle) return { error: "Title is required." };
      }
      const values = {
        eyebrow: next.eyebrow,
        title: next.title,
        intro: next.intro,
        phone: next.phone,
        studioLines: next.studioLines.join("\n"),
        socialLinks: next.socialLinks,
        directionsEyebrow: next.directionsEyebrow,
        directionsTitle: next.directionsTitle,
        directionsIntro: next.directionsIntro,
        updatedAt: t,
      };
      await db
        .insert(contactPage)
        .values({ id: CONTACT_PAGE_ID, ...values })
        .onConflictDoUpdate({ target: contactPage.id, set: values });
      updateTag(CACHE_TAGS.site);
      revalidatePath("/contact");
      revalidatePath("/directions");
      revalidatePath("/");
      return { ok: true };
    }

    if (kind === "series") {
      const seriesId = text(formData, "seriesId");
      const title = text(formData, "title");
      const excerpt = String(formData.get("excerpt") ?? "").trim();
      const content = String(formData.get("content") ?? "").trim();
      if (!seriesId || !title) return { error: "Title is required." };
      const existing = await getSeriesById(seriesId);
      if (!existing) return { error: "Gallery not found." };

      await db
        .update(series)
        .set({ title, excerpt, content, updatedAt: t })
        .where(eq(series.id, seriesId));

      updateTag(CACHE_TAGS.series);
      updateTag(CACHE_TAGS.home);
      revalidatePath("/");
      revalidatePath("/medium");
      revalidatePath("/series");
      revalidatePath("/exhibitions");
      revalidatePath(`/art/${existing.slug}`);
      revalidatePath(exhibitionPublicHref(existing.slug));
      if (existing.parentSeriesId) {
        const parent = await getSeriesById(existing.parentSeriesId);
        if (parent) {
          revalidatePath(`/art/${parent.slug}`);
          if (isExhibitionsParentSlug(parent.slug)) {
            revalidatePath("/exhibitions");
          }
        }
      }
      return { ok: true };
    }

    if (kind === "artwork") {
      const id = text(formData, "artworkId");
      const title = text(formData, "title");
      if (!id || !title) return { error: "Title is required." };

      const existing = await getArtwork(id);
      if (!existing) return { error: "Painting not found." };

      const medium = text(formData, "medium");
      const size = text(formData, "size");
      const description = String(formData.get("description") ?? "").trim();
      const status = text(formData, "status") || "unknown";
      const price = parseArtworkPrice(formData.get("price"));
      const mediumSeriesIdRaw = text(formData, "mediumSeriesId");
      let mediumSeriesId: string | null = null;
      if (mediumSeriesIdRaw) {
        const m = await getSeriesById(mediumSeriesIdRaw);
        if (m && isMediumGallerySlug(m.slug)) mediumSeriesId = m.id;
      }

      const existingMembershipIds = await getArtworkPortfolioOnlySeriesIds(id);
      const { exhibitionIds, otherIds } = await partitionExhibitionSeriesIds(existingMembershipIds);
      const assignmentSource = otherIds.length > 0 ? otherIds : mediumSeriesId ? [] : exhibitionIds;
      const assignment = await resolveArtworkAssignment(assignmentSource, mediumSeriesId);
      if (!assignment) {
        return { error: "Choose a Portfolio gallery so this painting has a home on the site." };
      }
      const membershipIds = [...new Set([...assignment.portfolioSeriesIds, ...exhibitionIds])];
      const previousPortfolioSeriesIds = await getArtworkPortfolioSeriesIds(id);

      const imageFile = formData.get("image") as File | null;
      const existingImage = readExistingImageField(formData, "imageExisting");
      const image =
        (imageFile && imageFile.size > 0 ? await saveUpload(imageFile, assignment.uploadSlug) : null) ||
        existingImage ||
        existing.image;

      let imageWidth: number | null = existing.imageWidth;
      let imageHeight: number | null = existing.imageHeight;
      if (imageFile && imageFile.size > 0) {
        const dim = measureImageBuffer(Buffer.from(await imageFile.arrayBuffer()));
        imageWidth = dim?.width ?? null;
        imageHeight = dim?.height ?? null;
      } else if (image !== existing.image && image.startsWith("/")) {
        const dim = await measureImageSrc(image);
        imageWidth = dim?.width ?? null;
        imageHeight = dim?.height ?? null;
      }

      const alt = text(formData, "alt") || `${title} — ${[medium, size].filter(Boolean).join(" · ")}`;

      await db
        .update(artwork)
        .set({
          seriesId: assignment.storageSeriesId,
          mediumSeriesId: assignment.mediumSeriesId,
          title,
          medium,
          size,
          description,
          image,
          alt,
          imageWidth,
          imageHeight,
          status,
          price,
          updatedAt: t,
        })
        .where(eq(artwork.id, id));

      await setArtworkPortfolioSeriesIds(id, membershipIds);
      await revalidateArtworkPathsImmediate(
        membershipIds,
        assignment.mediumSeriesId,
        existing.mediumSeriesId,
        previousPortfolioSeriesIds,
      );
      return { ok: true };
    }

    if (kind === "post-index") {
      const postKind: PostKind = parsePostKind(formData.get("postKind"));
      const eyebrow = text(formData, "eyebrow");
      const title = text(formData, "title");
      const intro = String(formData.get("intro") ?? "").trim();
      await db
        .insert(postIndexCopy)
        .values({ kind: postKind, eyebrow, title, intro, updatedAt: t })
        .onConflictDoUpdate({
          target: postIndexCopy.kind,
          set: { eyebrow, title, intro, updatedAt: t },
        });
      updateTag(CACHE_TAGS.posts);
      revalidatePath(postPublicBasePath(postKind));
      return { ok: true };
    }

    if (kind === "post") {
      const id = text(formData, "postId");
      const title = text(formData, "title");
      const excerpt = String(formData.get("excerpt") ?? "").trim();
      const content = String(formData.get("content") ?? "").trim();
      const category = text(formData, "category");
      const tags = text(formData, "tags");
      const showDate = String(formData.get("showDate") ?? "") === "on";
      if (!id || !title || !excerpt || !content) {
        return { error: "Title, summary, and content are required." };
      }

      const existing = await db
        .select()
        .from(post)
        .where(eq(post.id, id))
        .then((r) => r[0]);
      if (!existing) return { error: "Post not found." };
      const postKind = parsePostKind(existing.kind);

      const knownCategories = await listPostCategories(postKind);
      const nextCategory = knownCategories.some((c) => c.name === category) ? category : existing.category;

      const featured = formData.get("featured") as File | null;
      const featuredExisting = readExistingImageField(formData, "featuredExisting");
      const featuredImage =
        (featured && featured.size > 0 ? await saveUpload(featured) : null) ||
        (featuredExisting.trim() ? featuredExisting : null);

      const price = postKind === "workshop" ? parseWorkshopPrice(formData.get("price")) : existing.price;
      const sessionDates = postKind === "workshop" ? text(formData, "sessionDates") : existing.sessionDates;
      const materialsNote = postKind === "workshop" ? text(formData, "materialsNote") : existing.materialsNote;

      await db
        .update(post)
        .set({
          title,
          excerpt,
          content,
          category: nextCategory,
          tags,
          showDate,
          featuredImage,
          price,
          sessionDates,
          materialsNote,
          updatedAt: t,
        })
        .where(eq(post.id, id));

      updateTag(CACHE_TAGS.posts);
      updateTag(CACHE_TAGS.home);
      revalidatePath("/");
      revalidatePath(postPublicBasePath(postKind));
      revalidatePath(postPublicHref(postKind, existing.slug));
      return { ok: true };
    }

    return { error: "Unsupported edit target." };
  } catch (e) {
    console.error("[saveInlineEditAction]", e);
    return { error: e instanceof Error ? e.message : "Could not save changes. Try again." };
  }
}

/**
 * Persist a gallery's painting order from the front-end inline photo organizer.
 * Matches `listArtworksForPublicGallery` membership rules and preserves any hidden
 * artworks that aren't displayed in a public gallery grid.
 */
export async function saveInlineGalleryOrderAction(
  seriesId: string,
  orderedIds: string[],
): Promise<{ ok: true } | { error: string }> {
  await requireAdminSession();
  const db = getDb();
  const gallery = await db
    .select({
      slug: series.slug,
      parentSeriesId: series.parentSeriesId,
      accessToken: series.accessToken,
    })
    .from(series)
    .where(eq(series.id, seriesId))
    .then((r) => r[0]);
  if (!gallery) return { error: "Gallery not found." };

  const currentRows =
    !gallery.parentSeriesId && isMediumGallerySlug(gallery.slug)
      ? await (async () => {
          const [byHome, byLink] = await Promise.all([
            db
              .select({ id: artwork.id, sortOrder: artwork.sortOrder, title: artwork.title })
              .from(artwork)
              .where(eq(artwork.mediumSeriesId, seriesId)),
            db
              .select({ id: artwork.id, sortOrder: artwork.sortOrder, title: artwork.title })
              .from(artwork)
              .innerJoin(artworkSeries, eq(artworkSeries.artworkId, artwork.id))
              .where(eq(artworkSeries.seriesId, seriesId)),
          ]);
          const map = new Map<string, { id: string; sortOrder: number; title: string }>();
          for (const r of byHome) map.set(r.id, r);
          for (const r of byLink) map.set(r.id, r);
          return [...map.values()].sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
        })()
      : await db
          .select({ id: artwork.id, sortOrder: artwork.sortOrder, title: artwork.title })
          .from(artwork)
          .innerJoin(artworkSeries, eq(artworkSeries.artworkId, artwork.id))
          .where(eq(artworkSeries.seriesId, seriesId))
          .orderBy(asc(artwork.sortOrder), asc(artwork.title));

  const currentIds = new Set(currentRows.map((r) => r.id));
  const requested = [...new Set(orderedIds)];
  if (requested.length === 0 || requested.some((id) => !currentIds.has(id))) {
    return { error: "Gallery paintings changed. Refresh the page and try again." };
  }

  // Keep any hidden/omitted gallery artworks appended in their existing relative order.
  const requestedSet = new Set(requested);
  const fullOrder = [...requested, ...currentRows.map((r) => r.id).filter((id) => !requestedSet.has(id))];

  const cases = sql.join(
    fullOrder.map((id, i) => sql`when ${id} then ${i}::integer`),
    sql` `,
  );
  await db
    .update(artwork)
    .set({ sortOrder: sql`case ${artwork.id} ${cases} end`, updatedAt: now() })
    .where(inArray(artwork.id, fullOrder));

  updateTag(CACHE_TAGS.artwork);
  revalidatePath(`/art/${gallery.slug}`);
  revalidatePath(artSeriesHref(gallery.slug));
  if (gallery.parentSeriesId) {
    const parent = await getSeriesById(gallery.parentSeriesId);
    if (parent && isExhibitionsParentSlug(parent.slug)) {
      revalidatePath("/exhibitions");
      revalidatePath(exhibitionPublicHref(gallery.slug));
    }
  }
  if (gallery.accessToken) {
    revalidatePath(`/private/${gallery.accessToken}`);
  }
  revalidatePath("/medium");
  revalidatePath("/");
  return { ok: true };
}
