import { test, expect } from '@playwright/test';

// The cache headers of the published files, asserted against the real edge (#943). The publish step in
// deploy.yml sets them at upload; `scripts/deploy-workflow.test.mjs` proves its filters, and only a
// live request proves what the bucket and CloudFront then serve.
//
// Images outside /assets/ are `no-cache` without `no-store`: the browser keeps them and revalidates, so
// an unchanged one costs a 304 with no body. The HTML keeps `no-store`, because a 304 carries no
// locale_hint cookie (ADR-0036).
//
// POST-DEPLOY ONLY, like edge-rewrite.spec.ts: `vite preview` sets its own headers, so locally this
// would fail for a harness reason rather than a site reason. Playwright reports the skip as SKIPPED.
//
// A missing file answers 200 with /index.html, so each image also asserts its content type.
const IMAGES = [
  { path: '/illustrations/ai-answers-in-seconds-cover.jpg', type: 'image/jpeg' },
  { path: '/og-default.png', type: 'image/png' },
];

test.describe('cache headers, at the edge', () => {
  test.skip(
    ({ baseURL }) => ['localhost', '127.0.0.1', '[::1]', '::1'].includes(new URL(baseURL!).hostname),
    'the headers are set on the S3 objects at publish; vite preview sets its own',
  );

  for (const { path, type } of IMAGES) {
    test(`${path} is revalidated, not downloaded again`, async ({ request }) => {
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      expect(res.headers()['content-type']).toBe(type);
      expect.soft(res.headers()['cache-control']).toBe('no-cache');

      const etag = res.headers()['etag'];
      expect(etag).toBeTruthy();
      const again = await request.get(path, { headers: { 'If-None-Match': etag } });
      expect(again.status()).toBe(304);
    });
  }

  test('the HTML at /pt/me is still never stored, and still sets locale_hint', async ({ request }) => {
    const res = await request.get('/pt/me');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toMatch(/^text\/html/);
    expect(res.headers()['cache-control']).toContain('no-store');
    const cookies = res.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie');
    expect(cookies.map((h) => h.value.split('=')[0])).toContain('locale_hint');
  });
});
