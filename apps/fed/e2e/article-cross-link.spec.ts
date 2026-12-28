import { test, expect } from '@playwright/test';

// An article that links another article opens it, in the reader's language.
//
// The path is asserted after a CLICK, because the status cannot tell: this site answers `200` for any path
// and an unknown one falls through to the landing page.
const CASES = [
  {
    from: '/en/blog/build-your-first-ai-app',
    label: 'in another piece',
    to: '/en/blog/three-agent-loops-one-month',
  },
  {
    from: '/pt/blog/crie-seu-primeiro-ai-app',
    label: 'em outro texto',
    to: '/pt/blog/tres-loops-de-agentes-um-mes',
  },
];

for (const { from, label, to } of CASES) {
  test(`${from} opens ${to}`, async ({ page }) => {
    await page.goto(from);
    const link = page.locator('.markdown').getByRole('link', { name: label, exact: true });
    await expect(link).toHaveAttribute('href', to);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${to}/?$`));
    await expect(page.locator('article h1, main h1').last()).toBeVisible();
    await expect(page.locator(`link[rel="canonical"]`)).toHaveAttribute('href', new RegExp(`${to}$`));
  });
}
