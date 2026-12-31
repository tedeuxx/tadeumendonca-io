// Per-route document head — title, meta description, canonical, Open Graph, Twitter card + optional
// JSON-LD. Imperative (upserts into document.head via an effect), which is exactly what the build-time
// snapshot prerender captures per route: the crawler reads these tags from the static HTML. On the live
// SPA it also keeps the head correct across client-side navigation.
import { useEffect } from 'react';
import {
  SITE_NAME,
  defaultOgImage,
  ogImageAlt,
  isGeneratedCard,
  OG_IMAGE_WIDTH,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_TYPE,
  absoluteUrl,
} from '../lib/site';
import { localePath, ogLocale, useLocale, type Locale } from '../i18n';

// The hreflang alternates a locale-prefixed logical path exposes: the pt + en editions plus x-default.
// Both editions of a page advertise the SAME set, so a crawler sees reciprocal alternates and a self
// canonical, never a cross-locale one.
//
// INVARIANT (#200): x-default must point at a URL the build actually PRERENDERS. This previously pointed
// at the bare, unprefixed URL for every route, on the reasoning that the client-side redirect resolves it
// per visitor. But only the locale-prefixed routes plus the bare ROOT are snapshotted, and CloudFront maps
// 404 → /index.html with response code 200 — so five of the six advertised x-defaults answered 200
// carrying the HOME page's OG card, which a scraper pins permanently (ADR-0005).
//
// Kept BYTE-IDENTICAL in behaviour to scripts/routes.mjs's alternatesFor: this hook emits the runtime
// <link> tags while that module feeds the sitemap and prerender, so if the two disagree the served HTML
// and the sitemap advertise different things. (The duplication itself is tracked separately.)
function alternatesFor(logicalPath: string): Record<'pt' | 'en' | 'x-default', string> {
  const en = absoluteUrl(localePath('en', logicalPath));
  return {
    pt: absoluteUrl(localePath('pt', logicalPath)),
    en,
    // The bare origin is the ONE unprefixed URL the prerender snapshots.
    'x-default': logicalPath === '/' ? absoluteUrl('/') : en,
  };
}

export interface DocumentHead {
  /** Page title; the site name is appended unless it's already present. */
  title: string;
  description?: string;
  /** Canonical path or absolute URL (e.g. '/blog/slug'). */
  canonicalPath?: string;
  /** OG image path or absolute URL; falls back to the locale's default card. */
  image?: string;
  /**
   * Alt text for `image`, when the caller has one.
   *
   * Required in practice for any custom card, because the alternative is worse than silence: the
   * default card's alt describes the DEFAULT card ("let’s learn in public…" since #688), so reusing it on an
   * article would tell a screen-reader user they are being shown a picture they are not being shown.
   * Falls back to the locale's default-card alt, which is only correct when the image IS that card.
   */
  imageAlt?: string;
  type?: 'website' | 'article';
  /** ISO date for article:published_time (articles only). */
  publishedTime?: string;
  /** JSON-LD structured data. */
  jsonLd?: Record<string, unknown>;
  /**
   * Per-locale LOGICAL paths for hreflang, when a route's path DIFFERS across locales (article slugs are
   * per-locale, ADR-0036, *Localized article slugs* — EN `/blog/my-commitment`, PT `/blog/meu-compromisso`). When given, the pt/en
   * alternates prefix these localized paths and x-default is the NEUTRAL, UNPREFIXED English URL (#660, ADR-0036, *A neutral, self-canonical share URL per article*).
   * When absent (the shared-slug routes), the alternates re-prefix `canonicalPath` for both locales and
   * x-default stays the PREFIXED English URL (#200), which is what those routes still snapshot.
   *
   * ~~x-default is the PREFIXED English URL (#200)~~ in this branch too — struck: it was right while the
   * bare article URL was a soft-404, and #660 made that URL a prerendered document. The field is only
   * ever passed by an article, which is why the neutral rule can key off it.
   */
  alternates?: Record<Locale, string>;
  /**
   * Emit `canonical` and `og:url` WITHOUT the locale prefix — i.e. `canonicalPath` verbatim (#660).
   * The ONE page class that needs it is the neutral share address `/blog/<en-slug>`: it is
   * the advertised `x-default` and the owner ruled it SELF-canonical, so a document served there must
   * name that address rather than the prefixed English edition.
   *
   * A boolean rather than a `canonicalUrl` escape hatch, deliberately: an arbitrary override would let
   * any caller point the canonical anywhere, and the only thing this site's canonical rule has ever
   * needed is "self, with or without the prefix". The cost, recorded rather than discovered: the same
   * English text is now reachable at two self-canonical addresses, which is duplicate content by
   * construction and is disambiguated only by hreflang reciprocity. The owner accepted that against the
   * alternative — an x-default page canonicalising elsewhere, a self-contradicting signal whose losing
   * resolution drops the one URL future LinkedIn and X posts carry.
   */
  unprefixedCanonical?: boolean;
  /**
   * `<meta name="robots">`, for the one page class that must not be indexed: a HELD article (#510),
   * which is reachable at its final URL and deliberately absent from the sitemap.
   *
   * Belt and braces, and the braces are the ones that work. The hold's real protection is that the route
   * is neither prerendered nor listed, so a crawler has nothing to follow; this tag only covers the case
   * where a URL reaches a crawler by another path — the owner pasting it somewhere, a browser extension,
   * a referrer log. It is emitted from the CLIENT head, so a JS-less crawler never sees it, which is
   * precisely why it is the weaker half rather than the mechanism.
   *
   * Absent by default and REMOVED when absent, not merely unwritten: `upsertMeta` only ever writes, so a
   * lingering `noindex` from a previously-viewed held article would silently de-index the next article
   * the reader navigates to — a client-side-navigation-only defect, invisible on every hard load.
   */
  robots?: string;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/** Drop a meta tag entirely. Needed because upsertMeta only ever writes: on client-side navigation a
 *  tag that no longer applies would otherwise linger and describe the previous page. */
function removeMeta(attr: 'name' | 'property', key: string) {
  document.head.querySelector(`meta[${attr}="${key}"]`)?.remove();
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

// Upsert a <link rel="alternate" hreflang="…">. Keyed by hreflang (not just rel) so the pt/en/x-default
// trio coexist; the set is stable across navigation, so only the href is ever rewritten.
function upsertAlternate(hreflang: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="alternate"][hreflang="${hreflang}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'alternate');
    el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function setJsonLd(json: string | undefined) {
  const existing = document.head.querySelector<HTMLScriptElement>('script[type="application/ld+json"][data-head]');
  if (!json) {
    existing?.remove();
    return;
  }
  const el = existing ?? document.createElement('script');
  el.type = 'application/ld+json';
  el.setAttribute('data-head', '');
  el.textContent = json;
  if (!existing) document.head.appendChild(el);
}

export function useDocumentHead({ title, description, canonicalPath, image, imageAlt, type = 'website', publishedTime, jsonLd, alternates, robots, unprefixedCanonical = false }: DocumentHead) {
  const { locale } = useLocale();
  // Serialize JSON-LD so the effect depends on its value, not object identity.
  const jsonLdStr = jsonLd ? JSON.stringify(jsonLd) : undefined;
  // Depend on the primitive localized paths (not the object identity) so a fresh `alternates` each render
  // doesn't re-run the effect needlessly.
  const altPt = alternates?.pt;
  const altEn = alternates?.en;

  useEffect(() => {
    const fullTitle = title.includes(SITE_NAME) ? title : `${title} · ${SITE_NAME}`;
    // Per-locale URLs (ADR-0036): the canonical is SELF — the current locale's prefixed URL — never
    // cross-locale. The reciprocal editions are advertised via hreflang alternates below. On the neutral
    // share address (#660) "self" is the UNPREFIXED path, which is what `unprefixedCanonical` selects;
    // it is still self, so nothing here ever points at another page.
    const url = canonicalPath
      ? absoluteUrl(unprefixedCanonical ? canonicalPath : localePath(locale, canonicalPath))
      : undefined;
    const img = image ? absoluteUrl(image) : defaultOgImage(locale);

    document.title = fullTitle;
    if (description) upsertMeta('name', 'description', description);
    if (url) upsertLink('canonical', url);
    // Written OR removed on every route, never left behind — see the field's own note: a stale `noindex`
    // carried from a held article into the next client-side navigation de-indexes a published page.
    if (robots) upsertMeta('name', 'robots', robots);
    else removeMeta('name', 'robots');

    // hreflang alternates (pt · en · x-default). Emitted for every real route so both editions point at
    // the same set — the reciprocity a crawler needs to pair them. When the route's path is per-locale
    // (article slugs, ADR-0036, *Localized article slugs*), `alternates` carries the two localized logical paths; otherwise the
    // shared `canonicalPath` re-prefixes for both.
    //
    // x-default DIFFERS between the two branches since #660, and the asymmetry is the decision rather
    // than an oversight. Articles advertise the NEUTRAL unprefixed URL; every shared-slug route keeps
    // the PREFIXED English one. #200's two reasons for taking the bare URL away are both discharged for
    // articles and for nothing else: the neutral article URL is prerendered now, and the pt-BR dead end
    // (`/pt/blog/<en-slug>`, a route that does not exist) was fixed at its source by #204. Neither is
    // true of `/me` or `/library`, so neither moves.
    if (canonicalPath) {
      const alt =
        altPt !== undefined && altEn !== undefined
          ? {
              pt: absoluteUrl(localePath('pt', altPt)),
              en: absoluteUrl(localePath('en', altEn)),
              // ARTICLES ONLY (#660) — and `alternates` is only ever passed by an article, which
              // is why the condition is this branch rather than a second flag. The x-default is the
              // NEUTRAL, unprefixed English-slug URL: the address belonging to no edition, which is what
              // x-default means and what the build now snapshots. All three addresses of an article emit
              // this identical trio, so the served HTML and the sitemap describe one set.
              'x-default': absoluteUrl(altEn),
            }
          : alternatesFor(canonicalPath);
      upsertAlternate('pt', alt.pt);
      upsertAlternate('en', alt.en);
      upsertAlternate('x-default', alt['x-default']);
    }

    upsertMeta('property', 'og:site_name', SITE_NAME);
    upsertMeta('property', 'og:locale', ogLocale(locale));
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:image', img);
    // Declaring the size is what makes WhatsApp/LinkedIn render the WIDE card. Without it they fetch
    // first and guess, and the fallback guess is the small square thumbnail.
    //
    // The condition is "did THIS BUILD generate the card", not "is it the default one" (#167). The old
    // test was written when a custom image meant an unknown size, and #269 falsified that premise the
    // day it gave every article its own 1200×630 card: the article card lost the whole block, so it
    // became distinctive and started unfurling small in the same commit. Both defaults and every
    // article card come out of the same Playwright viewport, so the size is a fact about all of them.
    //
    // `alt` does NOT come from the same place, and that asymmetry is the point. Size is shared; the
    // description of the picture is not. The default card's alt describes the default card, so emitting
    // it over an article's title card would misdescribe the image to the one reader who cannot check.
    if (isGeneratedCard(img)) {
      upsertMeta('property', 'og:image:width', OG_IMAGE_WIDTH);
      upsertMeta('property', 'og:image:height', OG_IMAGE_HEIGHT);
      upsertMeta('property', 'og:image:type', OG_IMAGE_TYPE);
      // Keyed on whether the image is CUSTOM, not on `imageAlt ?? default`, and the difference is the
      // failure mode. The default alt is only ever correct for the DEFAULT card, so falling back to it
      // for a custom card would reintroduce exactly the misdescription this change removes — silently,
      // the first time a caller passes a card without an alt. Here that caller gets NO alt: a gap a
      // reader can notice, rather than a confident sentence about a different picture.
      const alt = image ? imageAlt : ogImageAlt(locale);
      if (alt) upsertMeta('property', 'og:image:alt', alt);
      else removeMeta('property', 'og:image:alt');
    } else {
      // An image from outside the build is a different, unknown size — carrying our dimensions over
      // from a previous route would actively lie about it.
      removeMeta('property', 'og:image:width');
      removeMeta('property', 'og:image:height');
      removeMeta('property', 'og:image:type');
      removeMeta('property', 'og:image:alt');
    }
    if (description) upsertMeta('property', 'og:description', description);
    if (url) upsertMeta('property', 'og:url', url);
    if (publishedTime) upsertMeta('property', 'article:published_time', publishedTime);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:image', img);
    if (description) upsertMeta('name', 'twitter:description', description);

    setJsonLd(jsonLdStr);
    // `unprefixedCanonical` is in the list for the reason `robots` is: this effect only ever WRITES the
    // canonical, so a value left behind by a previous route survives a client-side navigation. It is
    // constant per mount today — nothing toggles it — which is exactly why omitting it would have been
    // invisible until the day something did.
  }, [locale, title, description, canonicalPath, image, imageAlt, type, publishedTime, jsonLdStr, altPt, altEn, robots, unprefixedCanonical]);
}
