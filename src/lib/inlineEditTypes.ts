import type { AboutSectionKey } from "@/lib/aboutDefaults";
import type { ContactPagePart } from "@/lib/contactDefaults";
import type { HomeSectionKey } from "@/lib/homeDefaults";
import type { PostKind } from "@/lib/postKind";
import type { SocialLink } from "@/lib/socialLinks";

export type InlineEditTarget =
  | { type: "home-section"; section: HomeSectionKey }
  | { type: "about-section"; section: AboutSectionKey }
  | { type: "about-portrait" }
  | { type: "contact-part"; part: ContactPagePart }
  | { type: "series"; seriesId: string }
  | { type: "artwork"; artworkId: string }
  | { type: "post-index"; kind: PostKind }
  | { type: "post"; postId: string };

export type InlineMediumGalleryOption = {
  id: string;
  title: string;
};

export type InlineEditPayload =
  | {
      type: "home-section";
      section: HomeSectionKey;
      heading: string;
      eyebrow: string;
      title: string;
      quote: string;
      body: string;
      visible: boolean;
      adminHref: string;
    }
  | {
      type: "about-section";
      section: AboutSectionKey;
      heading: string;
      showEyebrow: boolean;
      eyebrow: string;
      title: string;
      body: string;
      adminHref: string;
    }
  | {
      type: "about-portrait";
      heading: string;
      image: string;
      alt: string;
      adminHref: string;
    }
  | {
      type: "contact-part";
      part: ContactPagePart;
      heading: string;
      eyebrow: string;
      title: string;
      intro: string;
      phone: string;
      studioLinesText: string;
      socialLinks: SocialLink[];
      directionsEyebrow: string;
      directionsTitle: string;
      directionsIntro: string;
      adminHref: string;
    }
  | {
      type: "series";
      seriesId: string;
      heading: string;
      noun: string;
      title: string;
      excerpt: string;
      content: string;
      isExhibitionsIndex: boolean;
      adminHref: string;
    }
  | {
      type: "artwork";
      artworkId: string;
      heading: string;
      title: string;
      medium: string;
      size: string;
      alt: string;
      description: string;
      status: string;
      price: number | null;
      image: string;
      mediumSeriesId: string | null;
      mediumGalleries: InlineMediumGalleryOption[];
      places: string[];
      adminHref: string;
    }
  | {
      type: "post-index";
      kind: PostKind;
      heading: string;
      eyebrow: string;
      title: string;
      intro: string;
      adminHref: string;
    }
  | {
      type: "post";
      postId: string;
      kind: PostKind;
      heading: string;
      title: string;
      excerpt: string;
      content: string;
      category: string;
      categories: string[];
      tags: string;
      showDate: boolean;
      featuredImage: string;
      price: number | null;
      sessionDates: string;
      materialsNote: string;
      adminHref: string;
    };
