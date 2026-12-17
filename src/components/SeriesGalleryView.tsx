import Link from "next/link";
import { deleteSeries } from "@/app/admin/actions";
import type { Series } from "@/db";
import { AdminArtworkSiteEdit } from "@/components/AdminArtworkSiteEdit";
import { ArtworkGalleryCaption } from "@/components/ArtworkGalleryCaption";
import { AdminHideArtworkForm } from "@/components/AdminHideArtworkForm";
import { AdminDeleteSeriesForm } from "@/components/AdminDeleteSeriesForm";
import { Breadcrumbs, type Crumb } from "@/components/Breadcrumbs";
import { ExhibitionPriceGate } from "@/components/ExhibitionPriceGate";
import { GalleryIndexCards } from "@/components/GalleryIndexCards";
import { GalleryLightboxProvider, GalleryLightboxTrigger } from "@/components/GalleryLightbox";
import { InlineEditButton } from "@/components/InlineEditContext";
import { InlineGalleryGrid } from "@/components/InlineGalleryGrid";
import { IntrinsicGalleryImage } from "@/components/IntrinsicGalleryImage";
import { ProseMarkdown } from "@/components/ProseMarkdown";
import { RichText } from "@/components/RichText";
import { StatementSlideshow } from "@/components/StatementSlideshow";
import { getAdminSession } from "@/lib/auth";
import { exhibitionPublicHref } from "@/lib/exhibitions";
import { resolveInteriorHeroSlides } from "@/lib/featuredArtwork";
import { slideFromArtwork, slideFromArtworkCached, slideFromSeriesHero, type GallerySlide } from "@/lib/gallerySlides";
import { artworkStoredDimensions } from "@/lib/imageDimensions";
import { isMediumGallerySlug, isStudioGallerySlug } from "@/lib/mediumGalleries";
import { isOilColdWaxParentSlug } from "@/lib/oilColdWaxSeries";
import { isPrivateGallery } from "@/lib/privateGalleries";
import { getSeriesDeleteImpact } from "@/lib/seriesDelete";
import {
  getArtworkGalleryMeta,
  getChildSeriesNeighbors,
  getExhibitionNeighbors,
  getSeriesById,
  getSeriesNeighbors,
  listAdminSeriesMembershipOptions,
  listArtworksForPublicGallery,
  listHeroSlideshowSlots,
  listMediumGalleries,
  listSeriesIndexCards,
} from "@/lib/queries";
import { artSeriesHref } from "@/lib/routeSlug";
import { publicGalleryExcerpt, publicGalleryStatement } from "@/lib/galleryCopy";
import { mediumGalleryAbout } from "@/lib/mediumGalleryCopy";
import { seriesInquiryHref } from "@/lib/seriesInquiry";

type SeriesGalleryViewProps = {
  series: Series;
  variant: "public" | "private";
  /** Exhibition pages use the series gallery layout with Exhibitions navigation. */
  surface?: "exhibition";
  /** Exhibition prices stay off the page until this is true. */
  showPrices?: boolean;
  priceLoginError?: boolean;
};

function GalleryAbout({
  heading,
  content,
  inquireHref,
  inquireLabel,
}: {
  heading: string;
  content: string;
  inquireHref?: string;
  inquireLabel?: string;
}) {
  const statement = publicGalleryStatement(content);
  if (!statement && !inquireHref) return null;

  return (
    <div className="space-y-6">
      {statement ? (
        <>
          <h2 className="font-serif text-2xl tracking-tight">{heading}</h2>
          <ProseMarkdown content={statement} />
        </>
      ) : null}
      {inquireHref ? (
        <div className={statement ? "border-t border-line pt-6" : ""}>
          <Link href={inquireHref} className="link-quiet text-sm tracking-wide">
            {inquireLabel ?? "Contact Marcy to learn more →"}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

export async function SeriesGalleryView({
  series: s,
  variant,
  surface,
  showPrices = false,
  priceLoginError = false,
}: SeriesGalleryViewProps) {
  const isExhibition = surface === "exhibition";
  const isStudioGallery = isStudioGallerySlug(s.slug);
  const isOcwOverview = variant === "public" && isOilColdWaxParentSlug(s.slug);
  const isChildSeries = Boolean(s.parentSeriesId);
  const listsSeries = variant === "public" && isMediumGallerySlug(s.slug) && !isStudioGallery;
  const showSlideshow = isStudioGallery || s.showHeroSlideshow;
  const [pieces, heroSlots, seriesCards, parentMedium] = await Promise.all([
    isOcwOverview && !showSlideshow ? Promise.resolve([]) : listArtworksForPublicGallery(s),
    showSlideshow ? listHeroSlideshowSlots(s.id) : Promise.resolve([]),
    listsSeries ? listSeriesIndexCards(s.id) : Promise.resolve([]),
    s.parentSeriesId ? getSeriesById(s.parentSeriesId) : Promise.resolve(null),
  ]);
  const parentHref = isExhibition ? "/exhibitions" : parentMedium ? artSeriesHref(parentMedium.slug) : "/medium";
  const parentTitle = isExhibition ? "Exhibitions" : (parentMedium?.title ?? "portfolio");
  const pageHref = isExhibition ? exhibitionPublicHref(s.slug) : artSeriesHref(s.slug);
  const isDeletableGallery = isPrivateGallery(s);
  const session = await getAdminSession();
  const visiblePieces = pieces.filter((piece) => !piece.hidden);
  /** Hide stays in admin. Public pages, including a signed-in price guide, never show it. */
  const showHideOnPage = variant === "private" && Boolean(session);
  const gridPieces = showHideOnPage ? pieces : visiblePieces;
  const hiddenImages = new Set(pieces.filter((piece) => piece.hidden).map((piece) => piece.image));
  const visibleSlots = heroSlots.filter((slot) => {
    if (slot.artworkId && pieces.some((piece) => piece.id === slot.artworkId && piece.hidden)) return false;
    if (slot.image && hiddenImages.has(slot.image)) return false;
    return true;
  });
  const galleryMeta = await getArtworkGalleryMeta(pieces.map((p) => p.id));
  const manageOnPage = variant === "private" && Boolean(session);
  const adminLists = manageOnPage
    ? await Promise.all([listMediumGalleries(), listAdminSeriesMembershipOptions()])
    : null;
  const deleteImpact = manageOnPage && isDeletableGallery ? await getSeriesDeleteImpact(s.id) : null;
  const { prev, next } =
    variant === "public"
      ? isExhibition
        ? await getExhibitionNeighbors(s)
        : isChildSeries
          ? await getChildSeriesNeighbors(s)
          : isMediumGallerySlug(s.slug)
            ? await getSeriesNeighbors(s.slug)
            : { prev: null, next: null }
      : { prev: null, next: null };
  const returnPath = variant === "private" && s.accessToken ? `/private/${s.accessToken}` : pageHref;

  const aboutHeading = "About";
  const aboutContent = publicGalleryStatement(s.content) ?? mediumGalleryAbout(s.slug) ?? s.content;
  const statement = publicGalleryStatement(aboutContent);
  const publicExcerpt = statement ? null : publicGalleryExcerpt(s.excerpt);
  const inquireHref = isStudioGallery ? undefined : seriesInquiryHref(s.slug);
  const inquireLabel = isExhibition
    ? "Contact Marcy to learn more about this exhibition and how to purchase →"
    : isChildSeries
      ? "Contact Marcy to learn more about this series and how to purchase →"
      : "Contact Marcy to learn more about this medium and how to purchase →";
  const heroResolved = showSlideshow ? resolveInteriorHeroSlides(s, visiblePieces, visibleSlots) : [];
  const lightboxByArtworkId = new Map<string, number>();
  const lightboxSlides: GallerySlide[] = [];
  const heroLightboxIndex: number[] = [];
  const pushArtworkSlide = async (piece: (typeof pieces)[number]) => {
    if (lightboxByArtworkId.has(piece.id)) return;
    const meta = galleryMeta.get(piece.id);
    const slideMeta = {
      portfolioSeries: meta?.portfolioSeries ?? [],
      mediumGallery: meta?.mediumSeries ?? null,
    };
    const slide = artworkStoredDimensions(piece)
      ? slideFromArtworkCached(piece, slideMeta)
      : await slideFromArtwork(piece, slideMeta);
    lightboxByArtworkId.set(piece.id, lightboxSlides.length);
    lightboxSlides.push(
      isStudioGallery
        ? { ...slide, hideTitle: true, title: "", portfolioSeries: [], mediumGallery: null }
        : {
            ...slide,
            ...(isExhibition ? { showAvailability: true, ...(showPrices ? { price: piece.price } : {}) } : {}),
          },
    );
  };
  for (const [slot, hero] of heroResolved.entries()) {
    if (hero.artwork) {
      await pushArtworkSlide(hero.artwork);
      heroLightboxIndex.push(lightboxByArtworkId.get(hero.artwork.id) ?? 0);
    } else {
      heroLightboxIndex.push(lightboxSlides.length);
      lightboxSlides.push({
        ...(await slideFromSeriesHero(s, { subtitle: "Featured work", image: hero.image, slot })),
        ...(isStudioGallery ? { hideTitle: true, subtitle: "" } : {}),
      });
    }
  }
  if (!isOcwOverview) {
    for (const piece of gridPieces) {
      await pushArtworkSlide(piece);
    }
  }
  const slideshowSlides = heroResolved.map((hero, i) => {
    const standalone = hero.artwork ? null : lightboxSlides[heroLightboxIndex[i] ?? -1];
    return {
      src: hero.image,
      alt: hero.alt,
      title: hero.title,
      width: hero.artwork?.imageWidth ?? standalone?.width,
      height: hero.artwork?.imageHeight ?? standalone?.height,
      lightboxIndex: heroLightboxIndex[i] ?? 0,
    };
  });

  const crumbs: Crumb[] = isExhibition
    ? [{ label: "Exhibitions", href: "/exhibitions" }]
    : isStudioGallery
      ? [{ label: "About", href: "/about" }]
      : [
          { label: "Portfolio", href: "/medium" },
          ...(parentMedium ? [{ label: parentMedium.title, href: parentHref }] : []),
        ];
  const breadcrumbs =
    variant === "public" ? (
      <Breadcrumbs items={[...crumbs, { label: s.title, href: pageHref }]} className="mb-8" />
    ) : null;

  const heroSlideshow = showSlideshow && slideshowSlides.length > 0;
  const measure = heroSlideshow ? "" : "max-w-3xl";
  const intro = (
    <>
      <div className={`flex flex-wrap items-center justify-between gap-3 ${measure}`}>
        <p className="text-xs tracking-[0.22em] text-muted uppercase">
          {isStudioGallery
            ? "Studio"
            : variant === "private"
              ? "Private gallery"
              : isExhibition
                ? "Exhibition"
                : isChildSeries
                  ? "Series"
                  : "Portfolio"}
        </p>
        <InlineEditButton
          target={{ type: "series", seriesId: s.id }}
          label={isExhibition ? "Edit exhibition" : isChildSeries ? "Edit series" : "Edit gallery"}
        />
      </div>
      <h1 className={`mt-4 ${measure} font-serif text-4xl tracking-tight md:text-5xl`}>{s.title}</h1>
      {publicExcerpt ? (
        <RichText content={publicExcerpt} className={`mt-6 ${measure} text-base leading-relaxed text-muted`} />
      ) : null}
      {variant === "private" ? (
        <p className={`mt-4 ${measure} text-sm text-muted`}>
          This gallery is shared privately for review—it is not listed on the public portfolio.
        </p>
      ) : null}
      <div className={`mt-10 ${measure}`}>
        <GalleryAbout
          heading={aboutHeading}
          content={aboutContent}
          inquireHref={inquireHref}
          inquireLabel={inquireLabel}
        />
      </div>
    </>
  );
  const seriesList = (
    <>
      <h2 className="font-serif text-3xl tracking-tight">Series</h2>
      <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">
        Distinct bodies of work within {s.title.toLowerCase()}.
      </p>
      <div className="mt-12">
        {seriesCards.length === 0 ? (
          <p className="text-sm text-muted">Series will appear here once they are published.</p>
        ) : (
          <GalleryIndexCards cards={seriesCards} cta="View series →" />
        )}
      </div>
    </>
  );

  return (
    <article>
      <GalleryLightboxProvider slides={lightboxSlides}>
      <header className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-16">
          {breadcrumbs}
          {heroSlideshow ? (
            <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
              <div>{intro}</div>
              <StatementSlideshow slides={slideshowSlides} frame={isStudioGallery ? "landscape" : "column"} />
            </div>
          ) : (
            intro
          )}
        </div>
      </header>

        <section className="bg-white/35">
          <div className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-16">
            {isOcwOverview ? (
              seriesList
            ) : (
              <InlineGalleryGrid
                seriesId={s.id}
                heading={s.title}
                subtitle="Click an image to view it larger, with title and details."
                headerExtra={
                  isExhibition && visiblePieces.some((p) => p.price != null) ? (
                    <ExhibitionPriceGate returnTo={pageHref} signedIn={showPrices} error={priceLoginError} />
                  ) : null
                }
                items={gridPieces.map((p) => ({
                  id: p.id,
                  title: p.title,
                  node: (
                    <figure className={`relative ${p.hidden ? "opacity-60" : ""}`.trim()}>
                      {!manageOnPage ? (
                        <InlineEditButton
                          target={{ type: "artwork", artworkId: p.id }}
                          label="Edit"
                          variant="overlay"
                          className="absolute top-3 right-3 z-10"
                        />
                      ) : null}
                      <GalleryLightboxTrigger
                        index={lightboxByArtworkId.get(p.id) ?? 0}
                        label={`Enlarge: ${p.title}`}
                      >
                        <IntrinsicGalleryImage
                          src={p.image}
                          alt={p.alt}
                          width={p.imageWidth}
                          height={p.imageHeight}
                          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          frame="portrait"
                        />
                      </GalleryLightboxTrigger>
                      {isExhibition ? (
                        <ArtworkGalleryCaption
                          title={p.title}
                          medium={p.medium}
                          size={p.size}
                          description={p.description || undefined}
                          status={p.status}
                          showStatus
                          price={showPrices ? p.price : undefined}
                          artworkId={p.id}
                          portfolioSeries={galleryMeta.get(p.id)?.portfolioSeries ?? []}
                          mediumGallery={galleryMeta.get(p.id)?.mediumSeries ?? null}
                        />
                      ) : null}
                      {showHideOnPage ? (
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <AdminHideArtworkForm artworkId={p.id} hidden={p.hidden} returnPath={pageHref} seriesId={s.id} />
                          {p.hidden ? <p className="text-sm text-muted">Hidden. It can be shown again.</p> : null}
                        </div>
                      ) : null}
                      {manageOnPage && adminLists ? (
                        <AdminArtworkSiteEdit
                          artworkId={p.id}
                          title={p.title}
                          mediumSeriesId={p.mediumSeriesId}
                          mediumGalleries={adminLists[0]}
                          status={p.status}
                          price={isExhibition ? p.price : undefined}
                          returnPath={returnPath}
                          seriesId={s.id}
                        />
                      ) : null}
                    </figure>
                  ),
                }))}
              />
            )}
          </div>
        </section>

        {!isOcwOverview && seriesCards.length > 0 ? (
          <section className="border-t border-line">
            <div className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-16">{seriesList}</div>
          </section>
        ) : null}
      </GalleryLightboxProvider>

      {variant === "public" && (prev || next) ? (
        <nav className="border-t border-line" aria-label={isExhibition ? "Exhibition pagination" : "Series pagination"}>
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 text-sm text-muted md:flex-row md:items-center md:justify-between md:px-8">
            <div>
              {prev ? (
                <Link className="link-quiet" href={isExhibition ? exhibitionPublicHref(prev.slug) : artSeriesHref(prev.slug)}>
                  ← Previous: {prev.title}
                </Link>
              ) : (
                <span />
              )}
            </div>
            <div className="text-right">
              {next ? (
                <Link className="link-quiet" href={isExhibition ? exhibitionPublicHref(next.slug) : artSeriesHref(next.slug)}>
                  Next: {next.title} →
                </Link>
              ) : (
                <span />
              )}
            </div>
          </div>
        </nav>
      ) : null}

      {manageOnPage && deleteImpact && adminLists ? (
        <section className="border-t border-red-200/80 bg-red-50/30">
          <div className="mx-auto max-w-6xl px-5 py-10 md:px-8">
            <p className="text-xs tracking-[0.18em] text-red-900/70 uppercase">Admin</p>
            <h2 className="mt-2 font-serif text-2xl tracking-tight text-ink">Delete this gallery</h2>
            <div className="mt-6 max-w-xl">
              <AdminDeleteSeriesForm
                action={deleteSeries}
                impact={deleteImpact}
                portfolioOptions={adminLists[1]
                  .filter((row) => row.id !== s.id)
                  .map((row) => ({ id: row.id, title: row.title }))}
                mediumOptions={adminLists[0]
                  .filter((row) => row.id !== s.id)
                  .map((row) => ({ id: row.id, title: row.title }))}
                returnTo={returnPath}
                redirectAfter={variant === "private" ? "/admin/series" : "/medium"}
                explainBelow
              />
            </div>
          </div>
        </section>
      ) : null}

      {variant === "public" ? (
        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-10 md:px-8">
            {isExhibition || isChildSeries ? (
              <Link href={parentHref} className="text-sm tracking-wide text-muted hover:text-ink">
                ← Back to {parentTitle}
              </Link>
            ) : isStudioGallery ? (
              <Link href="/about" className="text-sm tracking-wide text-muted hover:text-ink">
                ← Back to About
              </Link>
            ) : (
              <Link href="/medium" className="text-sm tracking-wide text-muted hover:text-ink">
                ← Back to portfolio
              </Link>
            )}
          </div>
        </section>
      ) : null}
    </article>
  );
}
