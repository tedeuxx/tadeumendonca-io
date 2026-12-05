import { test, expect, type Page } from '@playwright/test';

// #789 — the reader's share-to-Story, against the BUILT site.
//
// What only this suite can say: that the served (prerendered) HTML carries no Instagram control, and that
// the real components, in a real browser, hand the real committed card to `navigator.share` and emit the
// real GA event under consent. What it cannot say is anything about the OS share sheet or Instagram:
// both `canShare` and `share` are STUBBED here, because no CI browser has a share sheet. The device half
// is the owner's protocol on the Issue (criterion 5), and a green here is not evidence for it.
//
// Feature detection is driven BOTH ways with an init script, rather than trusting whatever the CI
// Chromium happens to expose: one context says it can share files, the other has no `canShare` at all.
test.use({ locale: 'en-US' });

const ARTICLE = { en: '/en/blog/my-commitment', pt: '/pt/blog/meu-compromisso' } as const;
const CONTROL = { en: 'Share to an Instagram Story: My Commitment', pt: /^Compartilhar no Story do Instagram: / } as const;

type ShareCall = { keys: string[]; files: { name: string; type: string; size: number }[] };

/** A phone, as far as the page can tell: it can share files, and `share` resolves and records its call. */
async function capablePhone(page: Page) {
  await page.addInitScript(() => {
    const calls: unknown[] = [];
    (window as unknown as { __shareCalls: unknown[] }).__shareCalls = calls;
    Object.defineProperty(Navigator.prototype, 'canShare', {
      configurable: true,
      value: (data: ShareData) => Array.isArray(data?.files) && data.files.length > 0,
    });
    Object.defineProperty(Navigator.prototype, 'share', {
      configurable: true,
      value: (data: ShareData) => {
        calls.push({
          keys: Object.keys(data),
          files: (data.files ?? []).map((f) => ({ name: f.name, type: f.type, size: f.size })),
        });
        return Promise.resolve();
      },
    });
  });
}

/** A desktop browser without Web Share Level 2. */
async function noFileShare(page: Page) {
  await page.addInitScript(() => {
    for (const name of ['canShare', 'share']) {
      try {
        delete (Navigator.prototype as unknown as Record<string, unknown>)[name];
      } catch {
        /* not configurable: leave it, the absence case below then reddens rather than passing */
      }
    }
  });
}

async function events(page: Page, name: string) {
  return page.evaluate(
    (wanted) =>
      (window.dataLayer ?? [])
        .map((entry) => Array.from(entry as ArrayLike<unknown>))
        .filter((args) => args[0] === 'event' && args[1] === wanted)
        .map((args) => args[2]),
    name,
  );
}

const shareCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __shareCalls: ShareCall[] }).__shareCalls);

test.beforeEach(async ({ context }) => {
  await context.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
  await context.route(/linkedin\.com|x\.com|wa\.me|github\.com/, (route) => route.abort());
});

test.describe('the Instagram Story control', () => {
  test('is not in the served HTML of an article, in either locale', async ({ request }) => {
    for (const locale of ['en', 'pt'] as const) {
      const html = await (await request.get(ARTICLE[locale])).text();
      // The page itself is in the HTML, so an absence below is not an empty response.
      expect(html, locale).toContain('LinkedIn');
      expect(html, locale).not.toContain('Instagram Story');
      expect(html, locale).not.toContain('Story do Instagram');
    }
  });

  test('is absent where the browser cannot share files', async ({ page }) => {
    await noFileShare(page);
    await page.goto(ARTICLE.en);
    expect(await page.evaluate(() => 'canShare' in navigator)).toBe(false);
    // The footer's deeplinks are there, so the page has hydrated; the control is not.
    await expect(page.getByRole('link', { name: 'LinkedIn: My Commitment' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: CONTROL.en })).toHaveCount(0);
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('link', { name: 'WhatsApp: My Commitment' })).toBeVisible();
    await expect(page.getByRole('dialog').getByRole('button', { name: CONTROL.en })).toHaveCount(0);
  });

  test('renders in the footer and the modal where it can, and shares one PNG and no URL', async ({ page }) => {
    await capablePhone(page);
    await page.goto(ARTICLE.en);
    await page.getByRole('region', { name: 'Cookie notice' }).getByRole('button', { name: 'Accept' }).click();

    const footerControl = page.getByRole('navigation', { name: 'Share this article' }).getByRole('button', { name: CONTROL.en });
    await expect(footerControl).toBeVisible();

    await page.getByRole('button', { name: 'Share', exact: true }).click();
    const modalControl = page.getByRole('dialog').getByRole('button', { name: CONTROL.en });
    await expect(modalControl).toBeVisible();
    await modalControl.click();

    await expect.poll(() => shareCalls(page)).toHaveLength(1);
    const [call] = await shareCalls(page);
    expect(call.keys).toEqual(['files']);
    expect(call.files).toHaveLength(1);
    expect(call.files[0]).toMatchObject({ name: 'my-commitment.en.png', type: 'image/png' });
    // The committed card, not an HTML shell under a PNG name: the real file is tens of kilobytes.
    expect(call.files[0].size).toBeGreaterThan(10_000);

    await expect.poll(() => events(page, 'share_complete')).toEqual([{ locale: 'en', target: 'instagram' }]);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('sends the card of the page locale', async ({ page }) => {
    await capablePhone(page);
    await page.goto(ARTICLE.pt);
    await page.getByRole('navigation', { name: 'Compartilhar este artigo' }).getByRole('button', { name: CONTROL.pt }).click();
    await expect.poll(() => shareCalls(page)).toHaveLength(1);
    expect((await shareCalls(page))[0].files[0].name).toBe('my-commitment.pt.png');
    // No consent was given on this page, so nothing was queued.
    expect(await events(page, 'share_complete')).toEqual([]);
  });
});
