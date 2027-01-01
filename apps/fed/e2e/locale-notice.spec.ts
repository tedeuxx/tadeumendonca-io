import { test, expect, type Page } from '@playwright/test';
import { LOCALE_OFFER_LABEL, LOCALE_OFFER_LABELS } from './locale-offer-labels';

// The language notice (#172, #926). It compares the page with the reader's preference, the saved choice
// or else the browser's language, and a dismissal lasts for one tab.
//
// The keys are spelled here rather than imported: no E2E spec imports app code.
const CHOICE_KEY = 'locale';
const DISMISSED_KEY = 'locale-suggestion-dismissed';

const ANY_OFFER = new RegExp(LOCALE_OFFER_LABELS.join('|'));
const anyOffer = (page: Page) => page.getByRole('region', { name: ANY_OFFER });
const savedChoice = (page: Page) => page.evaluate((key) => window.localStorage.getItem(key), CHOICE_KEY);

/** Seed localStorage once, before the first navigation that matters. */
async function seed(page: Page, entries: Record<string, string>) {
  await page.goto('/favicon.svg');
  await page.evaluate((all) => {
    for (const [key, value] of Object.entries(all)) window.localStorage.setItem(key, value);
  }, entries);
}

test.describe('the notice shows when a link set the preference aside', () => {
  const ROWS = [
    { browser: 'pt-BR', saved: 'pt', link: '/en/me/', offer: LOCALE_OFFER_LABEL.pt },
    { browser: 'en-US', saved: 'pt', link: '/en/me/', offer: LOCALE_OFFER_LABEL.pt },
    { browser: 'pt-BR', saved: 'en', link: '/pt/me/', offer: LOCALE_OFFER_LABEL.en },
  ];

  for (const row of ROWS) {
    test.describe(`${row.browser} browser, saved ${row.saved}`, () => {
      test.use({ locale: row.browser });
      test(`is offered the saved choice on ${row.link}`, async ({ page }) => {
        await seed(page, { [CHOICE_KEY]: row.saved });
        await page.goto(row.link);
        await expect(page.getByRole('region', { name: row.offer })).toBeVisible();
      });
    });
  }
});

test.describe('the notice is silent when the page matches the preference', () => {
  test.describe('pt-BR browser', () => {
    test.use({ locale: 'pt-BR' });
    test('on the saved edition, whatever the browser says', async ({ page }) => {
      await seed(page, { [CHOICE_KEY]: 'en' });
      await page.goto('/en/me/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(anyOffer(page)).toHaveCount(0);
    });

    test('on the browser language with nothing saved', async ({ page }) => {
      await page.goto('/pt/me/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(anyOffer(page)).toHaveCount(0);
    });
  });
});

test.describe('a pt-BR reader with a saved pt, on English links', () => {
  test.use({ locale: 'pt-BR' });

  const offer = (page: Page) => page.getByRole('region', { name: LOCALE_OFFER_LABEL.pt });

  // A saved choice is what keeps the notice due after "stay": only the dismissal can silence it here.
  test('a dismissal lasts for the tab: other pages and a reload are silent, a new tab is not', async ({
    page,
    context,
  }) => {
    await seed(page, { [CHOICE_KEY]: 'pt' });
    await page.goto('/en/me/');
    await offer(page).getByRole('button', { name: 'Continuar em inglês' }).click();
    await expect(anyOffer(page)).toHaveCount(0);
    // Staying never overwrites a saved choice (#333).
    expect(await savedChoice(page)).toBe('pt');

    await page.goto('/en/portfolio/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(anyOffer(page)).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(anyOffer(page)).toHaveCount(0);

    const tab = await context.newPage();
    await tab.goto('/en/me/');
    await expect(offer(tab)).toBeVisible();
  });

  test('the old permanent dismissal no longer silences it', async ({ page }) => {
    await seed(page, { [CHOICE_KEY]: 'pt', [DISMISSED_KEY]: '1' });
    await page.goto('/en/me/');
    await expect(offer(page)).toBeVisible();
  });

  test('accepting changes the edition of the same page in one tap and saves the choice', async ({ page }) => {
    await page.goto('/en/me/');
    await offer(page).getByRole('button', { name: 'Ler em português' }).click();
    await expect(page).toHaveURL(/\/pt\/me\/?$/);
    expect(await savedChoice(page)).toBe('pt');
    await expect(anyOffer(page)).toHaveCount(0);
  });

  test('opening a link saves nothing', async ({ page }) => {
    for (const path of ['/en/me/', '/pt/me/', '/blog/my-commitment']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await savedChoice(page), `${path} saved a choice`).toBeNull();
    }
  });
});

// Both bars are fixed to the bottom. The article's footer share block has to be able to sit above them,
// and take a real click (Playwright hit-tests the point, so a covering bar fails it).
test.describe('with both bars up, the article footer share control is reachable', () => {
  test.use({ locale: 'pt-BR' });

  for (const width of [1280, 390]) {
    test(`at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 800 });
      await page.goto('/en/blog/my-commitment');
      const notice = page.getByRole('region', { name: LOCALE_OFFER_LABEL.pt });
      // The consent bar is written in the page's language, the notice in the reader's.
      const consent = page.getByRole('region', { name: 'Cookie notice' });
      await expect(notice).toBeVisible();
      await expect(consent).toBeVisible();

      const share = page.locator('article').getByRole('button', { name: 'More options for sharing' });
      // Put the control's lower edge just above the upper bar, the position a reader scrolls it to.
      const barsTop = (await notice.boundingBox())!.y;
      const box = (await share.boundingBox())!;
      await page.evaluate((dy) => window.scrollBy(0, dy), box.y + box.height - barsTop + 8);
      await expect
        .poll(async () => {
          const now = (await share.boundingBox())!;
          return now.y + now.height <= (await notice.boundingBox())!.y && now.y >= 0;
        })
        .toBe(true);

      const before = await page.evaluate(() => window.scrollY);
      await share.click();
      await expect(page.getByRole('dialog')).toBeVisible();
      // The click took no further scrolling: the position above is one the reader can reach and use.
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
    });
  }
});

// Storage blocked, as some privacy settings do it: reading either store throws. The choice cannot be saved,
// and the notice must still not contradict it.
test.describe('with both stores blocked, a choice made on the page stands', () => {
  const ROWS = [
    { browser: 'pt-BR', start: '/pt/me', press: 'EN', end: /\/en\/me\/?$/ },
    { browser: 'en-US', start: '/en/me', press: 'PT', end: /\/pt\/me\/?$/ },
  ];

  for (const row of ROWS) {
    test.describe(`${row.browser} browser`, () => {
      test.use({ locale: row.browser });
      test(`pressing ${row.press} on ${row.start} brings no notice`, async ({ page }) => {
        await page.addInitScript(() => {
          for (const store of ['localStorage', 'sessionStorage']) {
            Object.defineProperty(window, store, {
              get() {
                throw new DOMException('denied', 'SecurityError');
              },
            });
          }
        });
        await page.goto(row.start);
        await page.getByRole('button', { name: row.press, exact: true }).first().click();
        await expect(page).toHaveURL(row.end);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(anyOffer(page)).toHaveCount(0);
      });
    });
  }
});

// The same block on an address that names no language (#934): the language is resolved before React
// starts, so an unguarded read there leaves the reader with the English snapshot and no application.
test.describe('with both stores blocked, an address that names no language starts the site', () => {
  test.use({ locale: 'pt-BR' });

  let pageErrors: Error[];
  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error));
    await page.addInitScript(() => {
      for (const store of ['localStorage', 'sessionStorage']) {
        Object.defineProperty(window, store, {
          get() {
            throw new DOMException('denied', 'SecurityError');
          },
        });
      }
    });
  });

  const ROWS = [
    { from: '/', to: /\/pt\/?$/ },
    { from: '/me', to: /\/pt\/me\/?$/ },
    { from: '/portfolio', to: /\/pt\/portfolio\/?$/ },
    // The in-locale /blog redirects on to the landing's article list.
    { from: '/blog', to: /\/pt\/?#artigos$/ },
    { from: '/blog/my-commitment', to: /\/pt\/blog\/meu-compromisso\/?$/ },
  ];

  for (const row of ROWS) {
    test(`${row.from} reaches its Portuguese page`, async ({ page }) => {
      await page.goto(row.from);
      await expect(page).toHaveURL(row.to);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(pageErrors).toEqual([]);
    });
  }

  test('from /, Decline closes the bar and the toggle changes the edition', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/pt\/?$/);
    const decline = page.getByRole('button', { name: 'Recusar', exact: true });
    await decline.click();
    await expect(decline).toHaveCount(0);
    await page.getByRole('button', { name: 'EN', exact: true }).first().click();
    await expect(page).toHaveURL(/\/en\/?$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
