import { test, expect, type Page } from '@playwright/test';

// A link to a section of the landing must land on the section (#952). `createRoot` replaces every
// prerendered node, the target included; when that swap comes before `load`, with no frame rendered
// since parsing ended, Chromium never starts its scroll to the fragment and the reader stays at the top.
//
// The order is a race that rarely loses on a local preview, so it is FORCED: React's scheduler prefers
// `setImmediate` where one exists, so a fake one holds the render until `DOMContentLoaded`, while held
// web fonts keep `load` pending. That rests on a React internal, so EVERY forced journey asserts the
// order it meant to produce: without that, a React upgrade would turn these tests green by no longer
// reaching the defect.
//
// Runs against the built site and, after the deploy, the live one. Google is aborted, as in
// analytics-events.spec.ts.

interface Swap {
  beforeLoad: boolean;
  framesAfterParse: number;
}

declare global {
  interface Window {
    __swap?: Swap;
    __furthest?: number;
  }
}

const EDITIONS = [
  { locale: 'en', accept: 'Accept', contato: 'Contact', artigos: 'Articles' },
  { locale: 'pt', accept: 'Aceitar', contato: 'Contato', artigos: 'Artigos' },
] as const;
const SECTIONS = ['contato', 'artigos'] as const;

async function forceLosingOrder(page: Page) {
  await page.route(/\.woff2(\?|$)/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await page.addInitScript(() => {
    const queue: (() => void)[] = [];
    let released = false;
    (window as unknown as { setImmediate(task: () => void): void }).setImmediate = (task) => {
      if (released) setTimeout(task, 0);
      else queue.push(task);
    };
    const { scheduler } = window as unknown as {
      scheduler: { postTask(task: () => void, options: { priority: string }): unknown };
    };
    document.addEventListener('DOMContentLoaded', () => {
      scheduler.postTask(
        () => {
          while (queue.length) queue.shift()!();
          released = true;
        },
        { priority: 'user-blocking' },
      );
    });

    // Frames AFTER parsing ended: one painted while the document is still being parsed does not save
    // the scroll, and happens in some runs.
    let parsed = false;
    let frames = 0;
    document.addEventListener('DOMContentLoaded', () => {
      parsed = true;
    });
    const count = () => {
      if (parsed) frames += 1;
      if (!window.__swap) requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
    new MutationObserver((records, observer) => {
      if (records.some((r) => (r.target as Element).id === 'root' && r.removedNodes.length > 0)) {
        window.__swap = { beforeLoad: document.readyState !== 'complete', framesAfterParse: frames };
        observer.disconnect();
      }
    }).observe(document, { subtree: true, childList: true });
  });
}

async function expectLosingOrder(page: Page) {
  expect(await page.evaluate(() => window.__swap), 'the premise: swap before `load`, with no frame since parsing ended').toEqual({
    beforeLoad: true,
    framesAfterParse: 0,
  });
}

/** Waits for `load`, then for the offset to hold still: the site sets smooth scrolling. */
async function settle(page: Page): Promise<number> {
  await page.waitForLoadState('load');
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let last = window.scrollY;
        let still = 0;
        const tick = () => {
          still = window.scrollY === last ? still + 1 : 0;
          last = window.scrollY;
          if (still >= 30) resolve(last);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}

/** On the section: the page moved, and the section starts in the upper third of the screen. Not an exact
 *  offset: the document still grows at its end after the jump (`#contato` is the last section), and the
 *  browser's own scroll to the fragment ends short by the same amount. */
async function expectOnSection(page: Page, id: string) {
  expect(await settle(page), 'left at the top of the landing').toBeGreaterThan(200);
  const top = await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top / window.innerHeight);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThan(1 / 3);
}

const contactReaches = (page: Page) =>
  page.evaluate(
    () =>
      (window.dataLayer ?? [])
        .map((entry) => Array.from(entry as ArrayLike<unknown>))
        .filter((args) => args[0] === 'event' && args[1] === 'contact_reach').length,
  );

test.beforeEach(async ({ context }) => {
  await context.route(/googletagmanager\.com|google-analytics\.com/, (route) => route.abort());
});

for (const edition of EDITIONS) {
  test.describe(`a link to a landing section, under the losing order (${edition.locale})`, () => {
    for (const id of SECTIONS) {
      test(`the header link reaches #${id}`, async ({ page }) => {
        await page.goto(`/${edition.locale}/architecture`);
        await page.getByRole('button', { name: edition.accept, exact: true }).click();
        await forceLosingOrder(page);

        await page.locator('header nav').getByRole('link', { name: edition[id], exact: true }).click();
        await expect(page).toHaveURL(new RegExp(`/${edition.locale}/#${id}$`));

        await expectOnSection(page, id);
        await expectLosingOrder(page);
        if (id === 'contato') {
          await expect.poll(() => contactReaches(page)).toBe(1);
          await page.waitForTimeout(500);
          expect(await contactReaches(page)).toBe(1);
        }
      });

      test(`the direct address reaches #${id}`, async ({ page }) => {
        await forceLosingOrder(page);
        await page.goto(`/${edition.locale}/#${id}`);

        await expectOnSection(page, id);
        await expectLosingOrder(page);
      });
    }
  });
}

// The other half of the repair: where the browser restores the reader's own offset, the app must not
// pull them back to the section.
test.describe('returning to a landing with a fragment, under the losing order', () => {
  const READER_OFFSET = 600;

  async function leaveTheReaderElsewhere(page: Page) {
    await forceLosingOrder(page);
    // The furthest offset each document ever reached. The final one alone would miss a jump to the
    // section that the browser's restore then undoes. The restore itself can overshoot by a little.
    await page.addInitScript(() => {
      addEventListener('scroll', () => {
        window.__furthest = Math.max(window.__furthest ?? 0, window.scrollY);
      });
    });
    await page.goto('/en/#contato');
    expect(await settle(page)).toBeGreaterThan(READER_OFFSET + 200);
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), READER_OFFSET);
    expect(await settle(page)).toBe(READER_OFFSET);
  }

  async function expectReaderOffset(page: Page) {
    expect(Math.abs((await settle(page)) - READER_OFFSET)).toBeLessThan(5);
    // `#contato` starts thousands of pixels further down than this bound.
    expect(await page.evaluate(() => window.__furthest), 'jumped to the section on the way').toBeLessThan(
      READER_OFFSET + 1_000,
    );
    await expectLosingOrder(page);
  }

  test('reload keeps the offset', async ({ page }) => {
    await leaveTheReaderElsewhere(page);
    await page.reload();
    await expectReaderOffset(page);
  });

  test('Back keeps the offset', async ({ page }) => {
    await leaveTheReaderElsewhere(page);
    await page.goto('/en/architecture');
    await page.goBack();
    await expectReaderOffset(page);
  });
});
