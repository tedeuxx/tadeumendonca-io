// Types for `routes.mjs`, so the end-to-end spec that imports it is checked by `npm run typecheck`.
// Only what a TypeScript file imports is declared.
export const LOCALES: readonly ('pt' | 'en')[];
export function localizedRoutes(): { locale: 'pt' | 'en'; route: string; url: string }[];
export function canonicalFor(locale: 'pt' | 'en', route: string): string;
