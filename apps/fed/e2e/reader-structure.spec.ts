import { test, expect, type Page } from '@playwright/test';
import { strings } from '../src/i18n/messages';
import { LOCALES, canonicalFor, localizedRoutes } from '../scripts/routes.mjs';

// What a reader meets on every page (#907): Markdown lists carry their markers, repository cards carry no
// literal backtick, and the page has one h1. The routes come from `scripts/routes.mjs`, so a new page or
// article is covered without touching this file.
//
// Each sweep also counts what it looked at: a selector that matches nothing would otherwise pass.
type Target = ReturnType<typeof localizedRoutes>[number];
const routesOf = (locale: Target['locale']) => localizedRoutes().filter((r) => r.locale === locale);

// The directory form serves the PRERENDERED document under `vite preview`; the canonical confirms the
// route's own head applied, so nothing is read off a page that is still another route.
async function visit(page: Page, { locale, route, url }: Target) {
  await page.goto(`${url}/`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonicalFor(locale, route));
}

test.describe('reader-facing structure, every route', () => {
  for (const locale of LOCALES) {
    test(`${locale}: Markdown lists show their markers`, async ({ page }) => {
      const seen = { ul: 0, ol: 0 };
      for (const target of routesOf(locale)) {
        await visit(page, target);
        const lists = await page.locator('.markdown :is(ul, ol)').evaluateAll((nodes) =>
          nodes.map((node) => ({
            tag: node.tagName.toLowerCase() as 'ul' | 'ol',
            economics: node.closest('[data-economics]') !== null,
            marker: getComputedStyle(node).listStyleType,
          })),
        );
        for (const { tag, economics, marker } of lists) {
          const expected = economics ? 'none' : tag === 'ol' ? 'decimal' : 'disc';
          expect.soft(marker, `${target.url}: <${tag}>${economics ? ' in DeliveryEconomics' : ''}`).toBe(expected);
          if (!economics) seen[tag] += 1;
        }
      }
      expect(seen.ul, 'no Markdown <ul> was examined').toBeGreaterThan(0);
      expect(seen.ol, 'no Markdown <ol> was examined').toBeGreaterThan(0);
    });

    // The published snapshot reports no metric yet, so DeliveryEconomics renders no list to read. The two
    // it can render carry `list-none` (asserted in its unit test); what only a browser can prove is that
    // the class beats the Markdown marker rule from inside a body, so one is placed where they would be.
    test(`${locale}: a list-none list inside DeliveryEconomics stays without markers`, async ({ page }) => {
      const target = routesOf(locale).find((r) => r.route === '/architecture')!;
      await visit(page, target);
      const section = page.locator('.markdown [data-economics]');
      await expect(section).toBeVisible();
      const markers = await section.evaluate((host) =>
        ['list-none', ''].map((className) => {
          const list = host.appendChild(document.createElement('ul'));
          list.className = className;
          return getComputedStyle(list).listStyleType;
        }),
      );
      // The second, unclassed list is the control: it shows this spot IS under the marker rule.
      expect(markers).toEqual(['none', 'disc']);
    });

    test(`${locale}: no repository card shows a backtick`, async ({ page }) => {
      let cards = 0;
      for (const target of routesOf(locale)) {
        await visit(page, target);
        for (const text of await page.getByTestId('repo-card').allInnerTexts()) {
          expect.soft(text, target.url).not.toContain('`');
          cards += 1;
        }
      }
      expect(cards, 'no repository card was examined').toBeGreaterThan(0);
    });

    test(`${locale}: every page has at most one h1, and the landing, the portfolio and the articles have one`, async ({
      page,
    }) => {
      const routes = routesOf(locale);
      const required = routes.filter((r) => r.route === '/' || r.route === '/portfolio' || r.route.startsWith('/blog/'));
      // Landing, portfolio and at least one article.
      expect(required.length).toBeGreaterThan(2);
      for (const target of routes) {
        await visit(page, target);
        const count = await page.locator('h1').count();
        if (required.includes(target)) expect.soft(count, `${target.url}: h1 elements`).toBe(1);
        else expect.soft(count, `${target.url}: h1 elements`).toBeLessThanOrEqual(1);
        if (target.route === '/portfolio') {
          await expect.soft(page.locator('h1')).toHaveText(strings.portfolio.heading[locale]);
        }
        if (target.route.startsWith('/blog/')) {
          await expect.soft(page.locator('article > header > h1'), `${target.url}: the h1 is the title`).toHaveCount(1);
        }
      }
    });
  }
});
