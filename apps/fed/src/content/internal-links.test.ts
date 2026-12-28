// Guard for the site-internal links an author writes in a content body.
//
// The renderer adds the locale prefix (`MarkdownLink` in components/Markdown.tsx), so a body carries the
// LOGICAL path. One that carries `/pt/…` or `/en/…` renders as `/pt/pt/…`, which this site answers with
// `200` and the landing page: no status code, build step or console error reports it. That is how the
// investment-app article shipped a dead cross-reference in both editions.
import { describe, it, expect } from 'vitest';
import { LOCALES, localeFromPath, type Locale } from '../i18n/config';
import { getPostBySlug } from '../lib/content';
import { isInternalHref } from '../lib/markdownLinks';

const files = import.meta.glob(['./*.{pt,en}.md', './blog/*.{pt,en}.md', './revisions/*.{pt,en}.md'], {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

// Anchors only: the renderer localizes no image target, so `![…](/photos/x.jpg)` is out of scope.
const LINK = /(?<!!)\[[^\]]*\]\(\s*([^()\s]+)(?:\s+"[^"]*")?\s*\)/g;

const links = Object.entries(files).flatMap(([file, body]) => {
  const locale = file.endsWith('.pt.md') ? 'pt' : 'en';
  return [...body.matchAll(LINK)]
    .map((m) => m[1])
    .filter(isInternalHref)
    .map((href): { file: string; locale: Locale; href: string } => ({ file, locale, href }));
});
const articleLinks = links.filter(({ href }) => href.startsWith('/blog/'));

describe('site-internal links in content bodies', () => {
  it('finds links to check in both editions', () => {
    for (const locale of LOCALES) {
      expect(links.some((l) => l.locale === locale)).toBe(true);
      expect(articleLinks.some((l) => l.locale === locale)).toBe(true);
    }
  });

  it.each(links)('$file: $href carries no locale prefix', ({ href }) => {
    expect(localeFromPath(href)).toBeNull();
  });

  it.each(articleLinks)('$file: $href is an article of the same edition', ({ href, locale }) => {
    const slug = href.slice('/blog/'.length).replace(/[#?].*$/, '').replace(/\/$/, '');
    expect(getPostBySlug(slug, locale)).toBeDefined();
  });
});
