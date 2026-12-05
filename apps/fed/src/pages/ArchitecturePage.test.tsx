import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { ArchitecturePage } from './ArchitecturePage';
import { renderWithLocale } from '../test-utils';

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const renderPage = (locale: 'pt' | 'en' = 'pt') => renderWithLocale(<ArchitecturePage />, { locale });

describe('ArchitecturePage', () => {
  it('renders the page heading and the markdown body', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: /Arquitetura/ })).toBeInTheDocument();
    // A section heading from the markdown body (pt is the suite's default locale) — proves the body
    // actually rendered, not just the chrome around it.
    expect(screen.getByRole('heading', { name: /O registro de decisões É a documentação/ })).toBeInTheDocument();
  });

  // ADR-0008 (*A document title leads with the section label*) — the defect the owner reported, asserted on the COMPOSED string rather than on the catalog
  // key. `useDocumentHead` appends " · tadeumendonca.io", so the key is only ever a prefix and a test
  // that stops at the key is not testing what a tab shows. `messages.test.ts` holds the catalog-wide
  // rule; this holds the wiring — that THIS page is the one passing THAT key.
  it.each([
    ['pt', 'Arquitetura — como este site é construído · tadeumendonca.io'],
    ['en', 'Architecture — how this site is built · tadeumendonca.io'],
  ] as const)('titles the tab with the section name the reader clicked (%s)', (locale, expected) => {
    document.title = '';
    renderPage(locale);
    expect(document.title).toBe(expected);
    // og:title is the same string — one prop feeds four surfaces (MarkdownPage), and the OG half is the
    // irreversible one: scrapers pin a card on first fetch (ADR-0005, *Per-article OG cards*).
    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(expected);
  });

  // THE SEAM ADR-0008 (*A document title leads with the section label*) REFUSES TO CROSS, pinned on the rendered page and not only in the catalog. The
  // title now leads with "Arquitetura" and so does the heading, which makes collapsing the two look
  // harmless — and it is the one change this slice was told not to make. The H1 is the page's argument;
  // the title is its address.
  it.each([
    ['pt', 'Arquitetura — a planta, em aberto'],
    ['en', 'Architecture — the blueprint, in the open'],
  ] as const)('leaves the editorial H1 alone (%s)', (locale, heading) => {
    document.title = '';
    renderPage(locale);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(heading);
    expect(document.title.startsWith(heading)).toBe(false);
  });

  it('serves the whole page in the visitor language — chrome AND body', () => {
    const { unmount } = renderPage('pt');
    expect(screen.getByText('A planta · aberta')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /O registro de decisões É a documentação/ })).toBeInTheDocument();
    // Parity means the English body is ABSENT, not merely that Portuguese is present — a fallback
    // rendering both, or the wrong file, would pass a laxer assertion.
    expect(screen.queryByRole('heading', { name: /The decision record IS the documentation/ })).toBeNull();
    unmount();

    renderPage('en');
    expect(screen.getByText('The blueprint · open')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /The decision record IS the documentation/ })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /O registro de decisões É a documentação/ })).toBeNull();
  });

  // The two editions are separate files, so they can drift. This pins the SOURCES — every outbound link,
  // in order — plus the section count. It does NOT check that the prose means the same thing; a
  // structurally identical bad translation passes, and that limit is recorded in ADR-0036, *The locale layer*.
  //
  // THE PAGE NOW HAS A VIDEO EMBED (pillar 3), which the sentence here used to say it did not. A
  // `<VideoEmbed>` renders no anchor FOR THE VIDEO THIS PAGE EMBEDS, so it is invisible to the `links`
  // comparison — the parity of the embed itself is carried by `video-thumbs.test.mjs`, which scans the
  // whole content tree for YouTube ids and reds on one that has no poster or no `videos.json` caption.
  // Both editions cite the same id, so a drop on one side would leave the two files unequal in prose
  // rather than in links: not caught here, and named rather than papered over.
  //
  // THE QUALIFIER IS NEW AND IS NOT PEDANTRY. A video declared `"embeddable": false` renders a
  // link preview instead of a player, and that form DOES carry an anchor. This page's video is not
  // declared, so the sentence above still holds here — but it stopped being a property of the component
  // and became a property of this page's data, and the two read identically until someone flags it.
  // (The comparison would still pass: both editions embed the same id and so would emit the same href.)
  it('keeps the two editions in sync on every source they cite', () => {
    // Read everything BEFORE unmounting — unmount empties the container, so a later query silently
    // returns zero and the comparison passes for the wrong reason.
    //
    // SCOPED TO THE BODY SINCE #450. The page now renders a closing block after the body, and its share
    // deeplinks carry the LOCALE-PREFIXED canonical URL — `…%2Fpt%2Farchitecture` against
    // `…%2Fen%2Farchitecture`. Those are correct and must differ, so a container-wide comparison would go
    // red on healthy output. The parity claim was always about the two markdown FILES; the scope now says
    // so. `[data-testid="markdown-body"]` is the seam MarkdownPage marks for exactly this.
    const sourcesOf = (root: HTMLElement) => {
      const body = root.querySelector('[data-testid="markdown-body"]');
      // A stale seam would make both editions equal and empty — which is the shape this whole test is
      // written to refuse.
      expect(body, 'the markdown body did not resolve — the seam went stale').not.toBeNull();
      return {
        // The locale prefix is stripped, since #640 put the body's first SITE-INTERNAL link here
        // (`/analytics`): the renderer resolves it per edition (`/pt/analytics`, `/en/analytics`), which is
        // correct and must differ — the same reason the end matter is scoped out above. What must agree is
        // the logical destination, and that is what remains after the prefix.
        links: [...body!.querySelectorAll('a')].map((a) => a.getAttribute('href')?.replace(/^\/(pt|en)(?=\/)/, '')),
        sections: body!.querySelectorAll('h2').length,
      };
    };

    const pt = renderPage('pt');
    const ptSources = sourcesOf(pt.container);
    pt.unmount();

    const en = renderPage('en');
    const enSources = sourcesOf(en.container);

    expect(ptSources).toEqual(enSources);
    // Guard against two empty renders comparing equal.
    expect(ptSources.links.length).toBeGreaterThan(0);
    expect(ptSources.sections).toBeGreaterThan(0);
  });

  // The orientation contract (issue #113): the page LINKS canonical detail, it does not restate it. The
  // proof is mechanical — both public repos and the catalog-ready gate must be reachable from the page,
  // in BOTH editions. A page that lost its outbound links (drifting into a restated copy) fails here.
  it.each(['pt', 'en'] as const)('links out to both public repos and catalog-ready (%s edition)', (locale) => {
    const { container } = renderPage(locale);
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href') ?? '');

    expect(hrefs).toContain('https://github.com/tedeuxx/tadeumendonca-io');
    expect(hrefs).toContain('https://github.com/tedeuxx/tadeumendonca-skills');
    expect(hrefs).toContain('https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/catalog-ready.md');
    // And the ADR record is reachable — the record holding the keystone (ADR-0053, which absorbed record
    // 0001 in #456) plus its README index.
    expect(hrefs).toContain('https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/README.md');
    expect(hrefs).toContain(
      'https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/0053-this-library-records-presence-and-site-architecture-one-document-per-capability.md',
    );
  });

  // The site's repos are CARDS, not links (#318) — and the test above cannot tell the difference,
  // because a <RepoCard> IS an <a>. `querySelectorAll('a')` reads the same href either way.
  //
  // That distinction is the section's whole point. The setup walkthrough moved to the READMEs, so what
  // the page owes a reader at the end is a way INTO the repos, rendered as the page's call to action
  // rather than as a bullet. The delivery is invisible in the markdown source: `Markdown.tsx` turns a
  // paragraph holding a LONE self-labelled repo URL into a <RepoCard>, opt-in through `repoCards.ts`.
  //
  // WHAT THE TEST ABOVE DOES AND DOES NOT SEE, stated as the invariant rather than as a list — an
  // earlier version of this comment enumerated five mutations and claimed the checks above stayed green
  // for all of them, which was false for three:
  //
  //   · a mutation leaving both hrefs INTACT is invisible up there — a deleted registry row, or both
  //     paragraphs merged into one. The cards become anchors; every `toContain` still passes.
  //   · a mutation that CHANGES or REMOVES an href is caught up there for `-io`, and missed for
  //     `-skills`.
  //
  // The asymmetry is not an accident of this file: the page already links `-skills` inline in prose,
  // higher up, so `toContain` for that URL is satisfied no matter what the closing card does.
  //
  // Asserted through the real <Markdown> rather than by pattern-matching the markdown source: a check
  // that models markdown is a second implementation of the renderer, and it is wrong in exactly the
  // cases the renderer is subtle about — an indented paragraph is a code block, not a link, and a
  // source-level matcher that trims whitespace cannot see that. `e2e/routes.spec.ts` makes this
  // assertion on the served build, but only for `/pt/architecture`; this is what covers en. Same shape
  // as `RampUpPage.test.tsx` for the ramp-up cards (#157), and its own `it` for the same reason: a
  // failure here is about RENDERING, and reporting it under a name about reachability misdirects.
  // #733: three cards, because the section counts three repos and the method now comes from mhw.
  it.each(['pt', 'en'] as const)('closes with the three repos as cards, in order (%s edition)', (locale) => {
    const { container } = renderPage(locale);

    expect(
      [...container.querySelectorAll('[data-testid="repo-card"]')].map((c) => c.getAttribute('href')),
    ).toEqual([
      'https://github.com/tedeuxx/tadeumendonca-io',
      'https://github.com/tedeuxx/mhw',
      'https://github.com/tedeuxx/tadeumendonca-skills',
    ]);
  });

  // #450 — THIS IS THE PAGE THAT OPTS IN, and the only one. The launch points three surfaces here, and
  // before this slice the page had a header ShareButton and nothing else: no end-of-document share block
  // and no contact route at all, so an arrival who finished it had nothing to do next. Both blocks are
  // asserted per locale — this suite renders at `pt` by default, and a pt-only check is green on a page
  // whose English edition renders neither.
  //
  // THE SHARE GROUP'S ACCESSIBLE NAME IS THE PAGE ONE, NOT THE ARTICLE ONE. This is the whole of the copy
  // lens's BLOCKING finding, asserted where it renders: /architecture is a section of this site, and
  // `share.linksLabel` ("Compartilhar este artigo") would announce it as a piece of writing to
  // screen-reader users only. Queried POSITIVELY by the name it must have — `getByRole` throws when it is
  // absent, so this reds both if the prop stops being passed and if the catalog string changes under it.
  // The article side of the same decision is pinned in ArticlePage.test.tsx, positively, for the same
  // reason: a pair of positives cannot both pass on a render that produces no group at all.
  it.each(['pt', 'en'] as const)('closes with the contact route and the share deeplinks (%s)', (locale) => {
    renderPage(locale);
    expect(
      screen.getByRole('navigation', {
        name: locale === 'pt' ? 'Compartilhar esta página' : 'Share this page',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: locale === 'pt' ? 'Onde me encontrar' : 'Where to find me' }),
    ).toBeInTheDocument();
  });

  // The contact route attaches BELOW the body's closing ask — the paragraph that asks the reader to get in
  // touch — rather than floating anywhere on the page. The ask is `content-writer`'s copy in the markdown; the
  // route is a component, because `contactChannels.ts` is the declared single source of truth for the
  // owner's channels and a hardcoded address in a content file would be a second one.
  it.each([
    ['pt', /me conte o contra-exemplo/],
    ['en', /tell me your counter-example/],
  ] as const)('attaches the contact route under the body\'s closing ask (%s)', (locale, ask) => {
    const { container } = renderPage(locale);
    const body = container.querySelector('[data-testid="markdown-body"]')!;
    expect(body).toHaveTextContent(ask);

    const contact = screen.getByRole('heading', {
      name: locale === 'pt' ? 'Onde me encontrar' : 'Where to find me',
    });
    expect(body.compareDocumentPosition(contact) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // …and it is the shared channel list, not a mailto typed into the markdown. Both halves matter: the
    // second assertion is what would catch the closing ask growing its own address later.
    expect(container.querySelectorAll('a[href^="mailto:"]')).toHaveLength(1);
    expect(body.querySelectorAll('a[href^="mailto:"]')).toHaveLength(0);
  });

  // #691 — the delivery-economics section sits INSIDE the body of both editions, rendered from the fence.
  it.each(['pt', 'en'] as const)('renders the delivery-economics section inside the body (%s edition)', (locale) => {
    const { container } = renderPage(locale);
    const body = container.querySelector('[data-testid="markdown-body"]')!;
    expect(body.querySelector('[data-economics]')).not.toBeNull();
    expect(body.querySelector('pre code.language-delivery-economics')).toBeNull();
  });

  it.each(['pt', 'en'] as const)('copies the economics fence as a link to the snapshots (%s edition)', async (locale) => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    renderPage(locale);
    fireEvent.click(screen.getByRole('button', { name: locale === 'pt' ? 'Compartilhar' : 'Share' }));
    fireEvent.click(
      screen.getByRole('button', {
        name: locale === 'pt' ? 'Copiar markdown para a área de transferência' : 'Copy markdown to clipboard',
      }),
    );
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const payload = writeText.mock.calls[0][0] as string;
    expect(payload).not.toContain('```delivery-economics');
    expect(payload).toContain('https://github.com/tedeuxx/tadeumendonca-io/tree/main/apps/fed/src/content/generated/economics');
  });

  // COPY-AS-MARKDOWN AGAINST THE SHIPPED BODY (#387). The payload builder has its own unit tests against
  // synthetic input; this is the one that reads the file that actually ships.
  //
  // THE `adr-index` FENCE IS GONE FROM THIS PAGE, and this test changed shape rather than being deleted.
  // The owner cut the rendered 48-row table: the section now argues why the record exists and states the
  // count, and LINKS the library instead of reproducing it. So the assertion that the payload contains
  // the generated `[label](…/docs/adr/README.md)` substitution was asserting a substitution that no
  // longer has an input — it would have gone red on correct output.
  //
  // What is kept, and it is the half that still bites: the payload must carry NO bare `adr-index` fence.
  // That was always the defect (three backticks and nothing, handed to a reader), and it is now satisfied
  // because the source has no fence rather than because the builder replaced one — so this assertion has
  // become a guard against the fence being reintroduced without the renderer's expansion. The
  // SUBSTITUTION itself is still covered, on synthetic input, in `shareMarkdown.test.ts`.
  //
  // The library link is asserted directly instead: the section's own prose links `docs/adr/README.md`, so
  // a copied document still reaches the record. That is the claim the section now makes, checked where it
  // now lives.
  it.each(['pt', 'en'] as const)('copies the shipped body, fence-free, with the library still reachable (%s edition)', async (locale) => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    renderPage(locale);

    fireEvent.click(screen.getByRole('button', { name: locale === 'pt' ? 'Compartilhar' : 'Share' }));
    fireEvent.click(
      screen.getByRole('button', {
        name: locale === 'pt' ? 'Copiar markdown para a área de transferência' : 'Copy markdown to clipboard',
      }),
    );
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const payload = writeText.mock.calls[0][0] as string;

    expect(payload).not.toContain('adr-index');
    // The record is still reachable from a copied document — the section's own prose carries the link.
    expect(payload).toContain('https://github.com/tedeuxx/tadeumendonca-io/blob/main/docs/adr/README.md');
    // …and the mermaid fences that SHOULD survive did. Dropping every fence would pass the assertion
    // above while silently gutting four diagrams a reader can render on GitHub.
    expect(payload).toContain('```mermaid');
    // The canonical URL of the edition being copied, clean.
    expect(payload).toContain(`https://tadeumendonca.io/${locale}/architecture`);
    expect(payload).not.toContain('utm_');
  });

  // #640, acceptance 6. /analytics is OFF THE MENU (owner's decision 3), so this link is the only door
  // to it and losing it would leave a page reachable by sitemap and direct URL alone. Asserted per
  // edition, on the RENDERED href: the body writes `/analytics` and the renderer prefixes the locale, so
  // a pt reader must land on the pt edition — the property a hard-coded `/en/...` link would break.
  it.each(['pt', 'en'] as const)('links the analytics schema page in its own edition (%s)', (locale) => {
    renderPage(locale);
    const link = screen.getByRole('link', { name: /^Analytics:/ });
    expect(link).toHaveAttribute('href', `/${locale}/analytics`);
  });
});
