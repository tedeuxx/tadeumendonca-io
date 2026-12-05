import { test, expect } from '@playwright/test';

// The delivery-economics section on /architecture (#691, ADR-0055), against the BUILT artifact.
//
// The served-HTML half reads the prerendered bytes with a raw request, never the hydrated DOM, because the
// bytes are what a JS-less crawler and a scraper get: the period and `as_of` must be IN the snapshot, so stale
// data cannot read as current to a reader who never runs the bundle. Paths are requested in directory form
// (`/pt/architecture/`) because `vite preview` does not do the clean-URL rewrite, the same convention as
// `analytics-schema.spec.ts`.
//
// The expected words are SPELLED OUT rather than imported from the catalog, so a wrong catalog entry cannot
// make its own assertion pass. They describe the first committed period, October 2026, as the owner attested it
// on #691 (issuecomment-7441614393): Anthropic BRL 677.85, OpenAI BRL 999.90, Kiro with no subscription. The
// period is final, so these words change only if a later correction is published.
const EDITIONS = {
  pt: {
    period: 'Período: outubro de 2026 · dados de 5 de dez. de 2026',
    amounts: ['R$ 677,85', 'R$ 999,90'],
    noSubscription: 'Sem assinatura neste período',
    pending: 'Atestação pendente',
    notInstrumented: 'Ainda sem instrumento',
    coverage: 'Consumo nativo informado: 0 de 4 execuções registradas',
    issues: 'Alocação por issue',
    legacy: 'Este período foi publicado pelo método 1.0.0, que não registra tabela de issues.',
    movement: 'Um período é uma linha de base. Períodos completos comparáveis, pelo mesmo método: 1 de 3 necessários',
    other: 'Not yet instrumented',
  },
  en: {
    period: 'Period: October 2026 · data as of Dec 5, 2026',
    amounts: ['R$677.85', 'R$999.90'],
    noSubscription: 'No subscription in this period',
    pending: 'Pending attestation',
    notInstrumented: 'Not yet instrumented',
    coverage: 'Native usage reported: 0 of 4 recorded runs',
    issues: 'Allocation per Issue',
    legacy: 'This period was published under method 1.0.0, which records no Issue table.',
    movement: 'One period is a baseline. Comparable complete periods, under the same method: 1 of 3 needed',
    other: 'Ainda sem instrumento',
  },
} as const;

const LOCALES = ['pt', 'en'] as const;

test.describe('/architecture — the delivery-economics section is in the served HTML', () => {
  for (const locale of LOCALES) {
    test(`/${locale}/architecture carries the period, as_of, coverage and every unknown as a labelled state`, async ({
      request,
    }) => {
      const e = EDITIONS[locale];
      const res = await request.get(`/${locale}/architecture/`);
      expect(res.status()).toBe(200);
      // Collapse the non-breaking space Intl puts in some dates and in the pt currency format; the prerender
      // serialises it either as the character or as the `&nbsp;` entity.
      const html = (await res.text()).replace(/\u00a0|&nbsp;/g, ' ');

      expect(html).toContain('data-economics="true"');
      expect(html).toContain(e.period);
      expect(html).toContain(e.coverage);
      // The attested spend, in BRL and in this edition's number format; nothing is left pending.
      for (const amount of e.amounts) expect(html).toContain(amount);
      expect(html).toContain(e.noSubscription);
      expect(html).not.toContain(e.pending);
      expect(html).toContain(e.notInstrumented);
      // This edition's words, not the other one's.
      expect(html).not.toContain(e.other);
      // The producer command ships with the coverage it measured.
      expect(html).toContain('npm --prefix apps/fed run gen-economics -- --period 2026-10');
      // All three providers, Kiro included, each with its own card.
      for (const provider of ['anthropic', 'openai', 'kiro']) expect(html).toContain(`data-economics-provider="${provider}"`);
      // The Issue table (#823) arrived with method 1.1.0; October was published under 1.0.0 and is final, so the
      // section says so in the served bytes instead of rendering a table or an amount per Issue.
      expect(html).toContain('data-economics-issues="true"');
      expect(html).toContain(e.issues);
      expect(html).toContain(e.legacy);
      expect(html).not.toContain('data-economics-issue-table');
      // Fourteen axes, each rendered as a state.
      const scorecard = html.slice(html.indexOf('data-economics-scorecard'));
      expect(scorecard.match(/data-economics-state="/g)?.length).toBe(14);
      // The delivery axes (#824) arrived with method 1.2.0: October shows none of their figures, and movement says
      // why it cannot move yet, with the count of comparable periods against the three it needs.
      expect(scorecard).toContain(e.movement);
      for (const axis of ['throughput', 'flowTime', 'qualityYield']) {
        expect(scorecard).not.toContain(`data-economics-axis-value="${axis}"`);
      }
    });
  }
});

test.describe('/architecture — the section asks nothing of anyone else', () => {
  test('rendering the page makes no request off the origin before consent', async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const off: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol.startsWith('http') && url.origin !== origin) off.push(url.origin);
    });
    await page.goto('/en/architecture/');
    await expect(page.locator('[data-economics]')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(off).toEqual([]);
  });

  test('the section does not push the page sideways at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/pt/architecture/');
    const section = page.locator('[data-economics]');
    await section.scrollIntoViewIfNeeded();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
