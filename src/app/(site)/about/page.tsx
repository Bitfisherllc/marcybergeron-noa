import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { InlineEditButton } from "@/components/InlineEditContext";
import { ProseMarkdown } from "@/components/ProseMarkdown";
import { RichText } from "@/components/RichText";
import { getResolvedAboutPortrait, getResolvedAboutSections } from "@/lib/aboutPage";
import {
  ABOUT_SUBPAGES,
  aboutSectionExcerpt,
  aboutSubpageHref,
  aboutSubpageTitle,
} from "@/lib/aboutSubpages";
import { SITE_IMAGE_QUALITY } from "@/lib/imageQuality";
import { STUDIO_GALLERY_SLUG } from "@/lib/mediumGalleries";
import { artSeriesHref } from "@/lib/routeSlug";
import { SITE_URL } from "@/lib/site";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "About Marcy Bergeron-Noa",
  description:
    "Biography, artist statement, resume, selected exhibitions, affiliations, and studio for abstract painter Marcy Bergeron-Noa.",
  alternates: { canonical: `${SITE_URL}/about` },
};

export default async function AboutPage() {
  const [sections, portrait] = await Promise.all([getResolvedAboutSections(), getResolvedAboutPortrait()]);
  const hero = sections.hero;
  const studio = sections.studio;

  return (
    <div>
      <section className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {hero.eyebrow ? (
              <p className="text-xs tracking-[0.22em] text-muted uppercase">{hero.eyebrow}</p>
            ) : (
              <span />
            )}
            <InlineEditButton target={{ type: "about-section", section: "hero" }} label="Edit header" />
          </div>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl tracking-tight md:text-5xl">{hero.title}</h1>
          {hero.body ? (
            <RichText content={hero.body} className="mt-6 max-w-2xl text-base leading-relaxed text-muted" />
          ) : null}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-16">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <div className="relative aspect-[3/4] overflow-hidden border border-line bg-black/[0.03]">
              <Image
                src={portrait.image}
                alt={portrait.alt}
                fill
                quality={SITE_IMAGE_QUALITY}
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 40vw"
                priority
              />
              <InlineEditButton
                target={{ type: "about-portrait" }}
                label="Edit portrait"
                variant="overlay"
                className="absolute top-3 right-3 z-10"
              />
            </div>
            <Link
              href={artSeriesHref(STUDIO_GALLERY_SLUG)}
              className="focus-ring mt-6 inline-flex w-full items-center justify-center border border-line bg-transparent px-5 py-3 text-xs tracking-[0.18em] text-ink uppercase transition-colors hover:bg-black/[0.03]"
            >
              View The Studio →
            </Link>

            <div className="mt-10 border-t border-line pt-8 text-sm leading-relaxed text-muted">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="font-medium text-ink">{studio.title}</div>
                <InlineEditButton target={{ type: "about-section", section: "studio" }} label="Edit" />
              </div>
              <div className="mt-3">
                <ProseMarkdown content={studio.body} />
              </div>
            </div>
          </div>

          <div className="divide-y divide-line border-y border-line lg:col-span-7">
            {ABOUT_SUBPAGES.map((subpage) => {
              const section = sections[subpage.section];
              const title = aboutSubpageTitle(subpage, sections);
              const excerpt = aboutSectionExcerpt(section.body);
              const href = aboutSubpageHref(subpage.slug);
              return (
                <div key={subpage.slug} className="py-8 first:pt-2 last:pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-serif text-2xl tracking-tight md:text-3xl">
                      <Link href={href} className="transition-colors hover:text-ink/75 focus-ring rounded-sm">
                        {title}
                      </Link>
                    </h2>
                    <InlineEditButton target={{ type: "about-section", section: subpage.section }} label="Edit" />
                  </div>
                  {excerpt ? <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">{excerpt}</p> : null}
                  <div className="mt-4">
                    <Link href={href} className="link-quiet text-sm tracking-wide">
                      Read {title.toLowerCase()} →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
