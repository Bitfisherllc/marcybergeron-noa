import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { InlineEditButton } from "@/components/InlineEditContext";
import { ProseMarkdown } from "@/components/ProseMarkdown";
import { getResolvedAboutPortrait, getResolvedAboutSections } from "@/lib/aboutPage";
import {
  ABOUT_SUBPAGES,
  aboutSectionExcerpt,
  aboutSubpageHref,
  aboutSubpageTitle,
  getAboutSubpageBySlug,
} from "@/lib/aboutSubpages";
import { SITE_IMAGE_QUALITY } from "@/lib/imageQuality";
import { STUDIO_GALLERY_SLUG } from "@/lib/mediumGalleries";
import { artSeriesHref } from "@/lib/routeSlug";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const revalidate = 300;

export function generateStaticParams() {
  return ABOUT_SUBPAGES.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const subpage = getAboutSubpageBySlug(slug);
  if (!subpage) return { title: "Not found" };

  const sections = await getResolvedAboutSections();
  const section = sections[subpage.section];
  const title = aboutSubpageTitle(subpage, sections);
  const description = aboutSectionExcerpt(section.body, 160) || `${title} — ${SITE_NAME}`;

  return {
    title: `${title} | About ${SITE_NAME}`,
    description,
    alternates: { canonical: `${SITE_URL}${aboutSubpageHref(subpage.slug)}` },
  };
}

export default async function AboutSubpage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const subpage = getAboutSubpageBySlug(slug);
  if (!subpage) notFound();

  const [sections, portrait] = await Promise.all([
    getResolvedAboutSections(),
    subpage.showPortrait ? getResolvedAboutPortrait() : Promise.resolve(null),
  ]);

  const section = sections[subpage.section];
  const title = aboutSubpageTitle(subpage, sections);
  const currentIndex = ABOUT_SUBPAGES.findIndex((p) => p.slug === subpage.slug);
  const prevDef = currentIndex > 0 ? ABOUT_SUBPAGES[currentIndex - 1]! : null;
  const nextDef = currentIndex < ABOUT_SUBPAGES.length - 1 ? ABOUT_SUBPAGES[currentIndex + 1]! : null;
  const studioHref = artSeriesHref(STUDIO_GALLERY_SLUG);

  return (
    <article>
      <header className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20">
          <Breadcrumbs
            items={[
              { label: "About", href: "/about" },
              { label: title, href: aboutSubpageHref(subpage.slug) },
            ]}
            className="mb-8"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs tracking-[0.22em] text-muted uppercase">{section.eyebrow || "About"}</p>
            <InlineEditButton target={{ type: "about-section", section: subpage.section }} label="Edit" />
          </div>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl tracking-tight md:text-5xl">{title}</h1>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-16">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
          <aside className="space-y-8 lg:col-span-4">
            {portrait ? (
              <div className="relative aspect-[3/4] overflow-hidden border border-line bg-black/[0.03]">
                <Image
                  src={portrait.image}
                  alt={portrait.alt}
                  fill
                  quality={SITE_IMAGE_QUALITY}
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 32vw"
                  priority
                />
                <InlineEditButton
                  target={{ type: "about-portrait" }}
                  label="Edit portrait"
                  variant="overlay"
                  className="absolute top-3 right-3 z-10"
                />
              </div>
            ) : null}

            <nav aria-label="About sections" className="border border-line bg-white/45 p-5">
              <p className="text-xs tracking-[0.2em] text-muted uppercase">About</p>
              <ul className="mt-4 space-y-1 text-sm">
                <li>
                  <Link
                    href="/about"
                    className="block rounded-sm px-2.5 py-2 text-ink/75 transition-colors hover:bg-black/[0.03] hover:text-ink focus-ring"
                  >
                    Overview
                  </Link>
                </li>
                {ABOUT_SUBPAGES.map((item) => {
                  const active = item.slug === subpage.slug;
                  const label = aboutSubpageTitle(item, sections);
                  return (
                    <li key={item.slug}>
                      <Link
                        href={aboutSubpageHref(item.slug)}
                        aria-current={active ? "page" : undefined}
                        className={
                          active
                            ? "block rounded-sm bg-black/[0.05] px-2.5 py-2 font-medium text-ink focus-ring"
                            : "block rounded-sm px-2.5 py-2 text-ink/75 transition-colors hover:bg-black/[0.03] hover:text-ink focus-ring"
                        }
                      >
                        {label}
                      </Link>
                    </li>
                  );
                })}
                <li className="my-2 h-px bg-line" role="separator" />
                <li>
                  <Link
                    href={studioHref}
                    className="block rounded-sm px-2.5 py-2 text-ink/75 transition-colors hover:bg-black/[0.03] hover:text-ink focus-ring"
                  >
                    The Studio
                  </Link>
                </li>
              </ul>
            </nav>
          </aside>

          <div className="lg:col-span-8">
            <ProseMarkdown content={section.body} />
          </div>
        </div>
      </section>

      <nav className="border-t border-line" aria-label="About pagination">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 text-sm text-muted md:flex-row md:items-center md:justify-between md:px-8">
          <div>
            {prevDef ? (
              <Link className="link-quiet" href={aboutSubpageHref(prevDef.slug)}>
                ← Previous: {aboutSubpageTitle(prevDef, sections)}
              </Link>
            ) : (
              <Link className="link-quiet" href="/about">
                ← Back to About
              </Link>
            )}
          </div>
          <div className="text-right">
            {nextDef ? (
              <Link className="link-quiet" href={aboutSubpageHref(nextDef.slug)}>
                Next: {aboutSubpageTitle(nextDef, sections)} →
              </Link>
            ) : (
              <Link className="link-quiet" href={studioHref}>
                Next: The Studio →
              </Link>
            )}
          </div>
        </div>
      </nav>
    </article>
  );
}
