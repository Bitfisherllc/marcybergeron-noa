import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { GalleryLightboxProvider, GalleryLightboxTrigger } from "@/components/GalleryLightbox";
import { HeroSlideshow } from "@/components/HeroSlideshow";
import { HomeJournalSlider } from "@/components/HomeJournalSlider";
import { HomeMarkdown } from "@/components/HomeMarkdown";
import { InlineEditButton, InlineEditLink } from "@/components/InlineEditContext";
import { RichText } from "@/components/RichText";
import { SeriesCard } from "@/components/SeriesCard";
import { getPublicHomePayload } from "@/lib/homePage";
import { listMediumGalleries } from "@/lib/queries";
import { postCategoryLine } from "@/lib/postDisplay";
import { toHeroSlide } from "@/lib/heroSlides";
import { postPublicHref } from "@/lib/postKind";
import { SITE_IMAGE_QUALITY } from "@/lib/imageQuality";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Marcy Bergeron-Noa | Abstract Artist Portfolio",
  description:
    "Paintings that listen beneath the surface—abstract work by Marcy Bergeron-Noa, organized in series and shown with quiet, gallery-like spacing.",
};

export default async function HomePage() {
  const [{ sections, featuredSeries, journalPosts: journalPostsRaw, selectedPicks, slides, slideshowVisible }, mediums] = await Promise.all([
    getPublicHomePayload(),
    listMediumGalleries(),
  ]);
  const mediumTitleById = new Map(mediums.map((m) => [m.id, m.title]));

  const {
    hero,
    featured_series: featuredSec,
    journal: journalSec,
    artist_words: artistSec,
    selected_works: selectedSec,
  } = sections;

  const journalPosts = journalPostsRaw.map((p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    category: postCategoryLine(p, "short"),
    featuredImage: p.featuredImage,
    href: postPublicHref("news", p.slug),
  }));

  let heroSlides = slides;
  if (heroSlides.length === 0) {
    heroSlides = [
      toHeroSlide(
        featuredSeries[0]?.cardImage ?? "/images/logo.svg",
        featuredSeries[0]?.title ?? "",
        "Featured abstract painting",
      ),
    ];
  }

  const showHeroText = hero.visible;
  const showSlideshow = slideshowVisible;

  return (
    <div>
      {showHeroText || showSlideshow ? (
        <section className="border-b border-line">
          <div
            className={`mx-auto grid max-w-6xl gap-10 px-5 py-14 md:items-center md:gap-16 md:px-8 md:py-20 ${
              showHeroText && showSlideshow ? "md:grid-cols-2" : ""
            }`}
          >
            {showHeroText ? (
              <div className="order-2 md:order-1">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {hero.eyebrow ? (
                    <p className="text-xs tracking-[0.22em] text-muted uppercase">{hero.eyebrow}</p>
                  ) : (
                    <span />
                  )}
                  <InlineEditButton target={{ type: "home-section", section: "hero" }} label="Edit hero" />
                </div>
                <h1 className="mt-4 font-serif text-4xl leading-[1.05] tracking-tight md:text-5xl">{hero.title}</h1>
                <RichText content={hero.body} className="mt-6 max-w-prose text-base leading-relaxed text-muted" />
                <div className="mt-8 flex flex-wrap gap-4">
                  <Link
                    href="/medium"
                    className="inline-flex items-center border border-ink bg-ink px-5 py-3 text-xs tracking-[0.18em] text-paper uppercase hover:bg-ink/90 focus-ring"
                  >
                    View portfolio
                  </Link>
                </div>
              </div>
            ) : null}
            {showSlideshow ? (
              <div className={`relative order-1 md:order-2 ${showHeroText ? "" : "mx-auto w-full max-w-2xl"}`}>
                <InlineEditLink
                  href="/admin/home#home-slideshow"
                  label="Edit slideshow"
                  variant="overlay"
                  className="absolute top-3 right-3 z-10"
                />
                <HeroSlideshow slides={heroSlides} />
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {featuredSec.visible && featuredSeries.length > 0 ? (
        <section className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <h2 className="font-serif text-3xl tracking-tight">{featuredSec.title}</h2>
            <div className="mx-auto mt-5 h-px w-16 bg-line" />
            <RichText content={featuredSec.body} className="mt-6 text-sm leading-relaxed text-muted" />
            <div className="mt-4 flex justify-center">
              <InlineEditButton target={{ type: "home-section", section: "featured_series" }} label="Edit section" />
            </div>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {featuredSeries.map((s) => (
              <SeriesCard
                key={s.id}
                s={s}
                image={s.cardImage}
                alt={s.cardAlt}
                portfolioType={s.parentSeriesId ? mediumTitleById.get(s.parentSeriesId) : null}
              />
            ))}
          </div>
        </section>
      ) : null}

      {journalSec.visible && journalPosts.length > 0 ? (
        <section className="border-t border-line bg-white/35">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20">
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-serif text-3xl tracking-tight">{journalSec.title}</h2>
                  <InlineEditButton target={{ type: "home-section", section: "journal" }} label="Edit section" />
                </div>
                <RichText content={journalSec.body} className="mt-3 max-w-prose text-sm leading-relaxed text-muted" />
              </div>
              <Link href="/news" className="link-quiet shrink-0 text-sm tracking-wide">
                View all posts →
              </Link>
            </div>
            <div className="-mx-5 md:-mx-8">
              <HomeJournalSlider posts={journalPosts} />
            </div>
          </div>
        </section>
      ) : null}

      {artistSec.visible ? (
        <section className="border-y border-line bg-white/35">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2 md:items-start md:gap-16 md:px-8 md:py-20">
            <div>
              <Image
                src="/images/logo.svg"
                alt="Marcy Bergeron-Noa — hand-drawn studio mark"
                width={512}
                height={1254}
                className="mb-6 h-[6.75rem] w-auto max-w-[16.5rem] object-contain brightness-0 sm:mb-8 sm:h-[7.5rem] sm:max-w-[19.5rem]"
              />
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="font-serif text-3xl tracking-tight">{artistSec.title}</h2>
                <InlineEditButton target={{ type: "home-section", section: "artist_words" }} label="Edit section" />
              </div>
              <div className="mt-5 h-px w-16 bg-line" />
              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/about"
                  className="inline-flex items-center border border-ink bg-ink px-5 py-3 text-xs tracking-[0.18em] text-paper uppercase hover:bg-ink/90 focus-ring"
                >
                  About Marcy
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center border border-line bg-transparent px-5 py-3 text-xs tracking-[0.18em] text-ink uppercase hover:bg-black/[0.03] focus-ring"
                >
                  Studio &amp; contact
                </Link>
              </div>
            </div>
            <blockquote className="space-y-6">
              {artistSec.quote ? (
                <p className="font-serif text-2xl leading-snug tracking-tight text-ink/90">“{artistSec.quote}”</p>
              ) : null}
              <HomeMarkdown markdown={artistSec.body} />
              <div className="pt-2">
                <Image
                  src="/images/sig.svg"
                  alt="Signature — Marcy Bergeron-Noa"
                  width={1448}
                  height={385}
                  className="h-auto w-full max-w-[16rem] object-contain object-left opacity-[0.78]"
                />
              </div>
            </blockquote>
          </div>
        </section>
      ) : null}

      {selectedSec.visible && selectedPicks.length > 0 ? (
        <section className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-20">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-serif text-3xl tracking-tight">{selectedSec.title}</h2>
              <InlineEditButton target={{ type: "home-section", section: "selected_works" }} label="Edit section" />
            </div>
            <RichText content={selectedSec.body} className="mt-3 max-w-prose text-sm leading-relaxed text-muted" />
          </div>
          <GalleryLightboxProvider
            slides={selectedPicks.map(({ piece }) => ({
              id: piece.id,
              src: piece.image,
              alt: piece.alt || "Selected work",
              title: "",
              subtitle: "",
              hideTitle: true,
              width: piece.imageWidth ?? undefined,
              height: piece.imageHeight ?? undefined,
            }))}
          >
            <div className="mt-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {selectedPicks.map(({ piece }, index) => (
                <figure key={piece.id} className="relative border border-line bg-white/30 p-4">
                  <InlineEditButton
                    target={{ type: "artwork", artworkId: piece.id }}
                    label="Edit painting"
                    variant="overlay"
                    className="absolute top-6 right-6 z-10"
                  />
                  <GalleryLightboxTrigger index={index} label="Enlarge image">
                    <div className="relative aspect-[3/4] overflow-hidden bg-black/[0.03]">
                      <Image
                        src={piece.image}
                        alt={piece.alt || ""}
                        fill
                        quality={SITE_IMAGE_QUALITY}
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 33vw"
                      />
                    </div>
                  </GalleryLightboxTrigger>
                </figure>
              ))}
            </div>
          </GalleryLightboxProvider>
        </section>
      ) : null}
    </div>
  );
}
