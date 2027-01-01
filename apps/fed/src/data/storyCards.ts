// The words and the illustration of the layout C Story card (#933), keyed by article key. An article with
// no entry here keeps the title-only card. Read by the card generator, never by the browser.
//
// Every text is the one settled on #933. A teaser is a passage of whole consecutive sentences copied
// exactly from that edition of the article: `scripts/story-card-c.mjs` refuses a teaser that is not, and
// an entry that misses any field, before the generator deletes any card.
//
// No runtime import, only a type: Node runs this file through type stripping.
import type { Locale } from '../i18n/config';

type Bilingual = Readonly<Record<Locale, string>>;

export type StoryCardEntry = {
  readonly illustration: {
    /** Public path of the image, per language. */
    readonly src: Bilingual;
    /** CSS `object-position` of the crop into the card's image band. */
    readonly position: string;
    /** The line under the image, where an AI-generated or fictional image says so. */
    readonly caption: Bilingual;
  };
  readonly teasers: readonly [Bilingual, Bilingual];
  /** What the reader finds in the article, set under the scan line. */
  readonly call: Bilingual;
};

/** The line above the call, the same on every layout C card. */
export const STORY_SCAN_LINE: Bilingual = { pt: 'Escaneie pra ver mais →', en: 'Scan to see more →' };

export const STORY_CARDS: Readonly<Record<string, StoryCardEntry>> = {
  'build-your-first-ai-app': {
    illustration: {
      src: {
        pt: '/illustrations/build-your-first-ai-app-cover.pt.jpg',
        en: '/illustrations/build-your-first-ai-app-cover.en.jpg',
      },
      // Near the top, not centred: a centred crop cuts the before and after labels.
      position: '50% 12.5%',
      caption: { pt: 'Ilustração com dados fictícios', en: 'Illustration with fictional data' },
    },
    teasers: [
      {
        pt: 'Cada um mostra um pedaço. Nenhum mostra o todo.',
        en: 'Each one shows a piece. None shows the whole.',
      },
      {
        pt: 'Hoje tem um app de investimentos no meu celular que não está em loja nenhuma.',
        en: 'Today there is an investment app on my phone that sits in no app store.',
      },
    ],
    call: { pt: 'Abra o app de exemplo e copie o prompt.', en: 'Open the sample app and copy the prompt.' },
  },
  'ai-answers-in-seconds-you-dont-have-to': {
    illustration: {
      src: {
        pt: '/illustrations/ai-answers-in-seconds-workstation.jpg',
        en: '/illustrations/ai-answers-in-seconds-workstation.jpg',
      },
      position: '50% 50%',
      caption: { pt: 'Ilustração gerada por IA', en: 'AI-generated illustration' },
    },
    teasers: [
      {
        pt: 'O verdadeiro problema de gestão de tempo não está na minha agenda.',
        en: 'The real time-management problem is not my calendar.',
      },
      {
        pt: 'As palavras voltam mais rápido do que o meu corpo consegue perceber o que aconteceu com elas.',
        en: 'Words come back faster than my body can notice what happened to them.',
      },
    ],
    call: { pt: 'Dois experimentos para levar com você.', en: 'Two experiments to take with you.' },
  },
};
