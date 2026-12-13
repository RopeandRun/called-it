// The words of the Privacy Policy, Terms and Support pages. Shown in the app and on the web
// (same routes: /privacy, /terms, /support). Keep them short and plain.
import { SUPPORT_EMAIL } from './copy';

export type Doc = { title: string; updated: string; blocks: { h?: string; p: string[] }[] };

export const privacy: Doc = {
  title: 'Privacy Policy',
  updated: 'December 13, 2026',
  blocks: [
    {
      p: [
        'Called It is a small fan-made app for a group of friends to vote on movie fan theories. This policy explains what it stores and why.',
      ],
    },
    {
      h: 'What we store',
      p: [
        'A display name you choose.',
        'A random anonymous ID that the app creates when you join. There is no email, phone number or password.',
        'Your votes, the theories you pitch, and any reports you send about a pitch.',
        'For each group: its name, code, host and lock setting.',
      ],
    },
    {
      h: 'Why',
      p: ['Only to run your group: to show your votes after the lock, tally who called each theory, and let the host moderate pitches.'],
    },
    {
      h: 'Who sees it',
      p: [
        'Members of your group see your name, your pitches, and after votes lock, your votes. Before the lock nobody else can see your votes.',
        'Data is stored with our database provider, Supabase, which processes it on our behalf.',
      ],
    },
    {
      h: 'What we never do',
      p: ['No tracking, no analytics, no ads. We never sell or share your data with anyone.'],
    },
    {
      h: 'Deleting your data',
      p: [
        'Delete it anytime in the app: Settings, Delete my data. That removes your name, votes, pitches, reports and your anonymous ID right away.',
        'Hidden-person settings are kept only on your phone and go away when you delete the app.',
      ],
    },
    { h: 'Children', p: ['Called It is not meant for children under 13.'] },
    { h: 'Contact', p: [`Questions? Email ${SUPPORT_EMAIL}.`] },
  ],
};

export const terms: Doc = {
  title: 'Terms',
  updated: 'December 13, 2026',
  blocks: [
    { p: ['By joining a group in Called It you agree to these terms.'] },
    {
      h: 'Be decent',
      p: [
        "Don't post anything offensive, hateful, sexual, harassing, or anyone's personal information. No spam.",
        'The host can remove any pitch. Anyone can report a pitch or hide posts from a person. We may remove content or people who break these rules.',
      ],
    },
    {
      h: 'Just for fun',
      p: ['Called It is not a betting game. There are no wagers, points or prizes, only bragging rights for the theories you called.'],
    },
    {
      h: 'Fan-made',
      p: [
        'Fan-made. Not affiliated with Marvel or Disney. Movie and character names are used only to identify the fan theories being discussed.',
      ],
    },
    {
      h: 'No warranty',
      p: ['The app is provided as is. We may change or end it at any time.'],
    },
    { h: 'Contact', p: [`To report a problem or abuse, email ${SUPPORT_EMAIL}.`] },
  ],
};

export const support: Doc = {
  title: 'Support',
  updated: 'December 13, 2026',
  blocks: [
    { h: 'Contact', p: [`Email ${SUPPORT_EMAIL}. We usually reply within a day.`] },
    {
      h: 'How it works',
      p: [
        'Join with a 6-character group code from your host, or create a group and share its code.',
        'Vote Buying it or Not buying it on each theory, or pick an answer. Pitch up to 3 theories of your own.',
        'Votes are hidden until the lock. After the movie, the host reveals each theory and everyone sees who called it.',
      ],
    },
    {
      h: 'Something offensive?',
      p: ['Tap the ••• on the pitch and choose Report, or Hide posts from this person. The host can remove it. You can also email us.'],
    },
    { h: 'Delete your data', p: ['Settings, Delete my data. It removes everything about you right away.'] },
    { h: 'On Android or a computer?', p: ['Use the web version in your browser. Add it to your home screen for a full-screen app.'] },
  ],
};
