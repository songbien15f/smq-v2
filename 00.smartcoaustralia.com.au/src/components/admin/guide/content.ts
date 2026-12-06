/**
 * Copy for the editor guide at /admin/guide.
 *
 * This is the editor-facing digest of docs/operations.md §1–4. When those
 * sections change, change this file in the same edit. Backups, email and
 * deployment stay in operations.md: they are for whoever runs the server, not
 * for content editors.
 *
 * Section ids are stable: the dashboard card links to `#pages`, `#publish` and
 * `#inquiries`.
 */
export type GuideBlock =
  | { kind: 'p'; text: string }
  | { kind: 'steps'; items: string[] }
  | { kind: 'tip'; text: string }
  /** The "public page → admin form" table, built from siteMap PAGES. */
  | { kind: 'pageTable' }

export type GuideSection = { id: string; title: string; body: GuideBlock[] }

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'start',
    title: 'Getting started',
    body: [
      { kind: 'p', text: 'Sign in at /admin. Use your own account rather than a shared login, so content edits and inquiry status changes show who made them.' },
      { kind: 'p', text: 'There are two roles. Editors can change everything on the site. Admins can also create and remove user accounts under Users.' },
      { kind: 'p', text: 'The left menu starts with this guide, then Website pages (one entry per public page), then Site chrome (settings, header, footer, media, users).' },
    ],
  },
  {
    id: 'pages',
    title: 'Editing a page',
    body: [
      { kind: 'p', text: 'Every public page has its own form. Find the page under Website pages, change the text or images, and click Save. The live site updates straight away. No rebuild or redeploy is needed.' },
      { kind: 'tip', text: 'Saving a page form is live immediately. Page forms have no draft step. Use the Versions tab if you need to go back to an earlier version.' },
      { kind: 'p', text: 'Each page form has a Meta group (title and description). It sets the browser tab title and the text shown in search results and link previews. Leave it blank to use the built-in wording.' },
      { kind: 'pageTable' },
    ],
  },
  {
    id: 'entries',
    title: 'Projects, products, team and offices',
    body: [
      { kind: 'p', text: 'Lists of items are nested under the page they appear on: Project entries under Projects, Product groups under Products, Team members under Team, Offices under Contact.' },
      { kind: 'p', text: 'Projects, product groups and team members have drafts with autosave (see Drafts and publishing). Offices are shown in the order set by their Order field.' },
      { kind: 'tip', text: 'Only one project can be Featured on the home page. Ticking Featured on a project removes it from the one that was featured before.' },
    ],
  },
  {
    id: 'publish',
    title: 'Drafts and publishing',
    body: [
      { kind: 'p', text: 'Projects, product groups and team members are drafted before they go public:' },
      {
        kind: 'steps',
        items: [
          'Create or edit the entry. Your changes are saved as a draft automatically, and a Draft badge shows while it is unpublished.',
          'Check it while signed in. The public site does not show drafts.',
          'Click Publish when it is ready. Only published entries appear on the site and in search engines.',
          'To take an entry down, unpublish it, or restore an earlier version from the Versions tab. The entry disappears from the site at once but stays in the admin.',
        ],
      },
    ],
  },
  {
    id: 'images',
    title: 'Images',
    body: [
      { kind: 'p', text: 'Upload images through Media library (or straight from an image field). Thumbnail, card and full-width sizes are created automatically.' },
      { kind: 'p', text: 'Alt text is required: describe what the image shows for someone using a screen reader.' },
      { kind: 'tip', text: 'Keep images 1920px wide or smaller. Use JPEG for photos and PNG only for logos that need a transparent background.' },
    ],
  },
  {
    id: 'inquiries',
    title: 'Contact inquiries',
    body: [
      { kind: 'p', text: 'Every message sent from the Contact page is saved under Contact → Inquiries before any email goes out, so nothing is lost if email fails. Update an inquiry’s status as you handle it.' },
      { kind: 'p', text: 'Quote requests are no longer taken on this site. Every link to /quote takes visitors to the SmartQuote app instead. Keep writing /quote in links and buttons; the site points them to the right address.' },
      { kind: 'p', text: 'Older inquiries may be quote requests from the retired quote form.' },
    ],
  },
  {
    id: 'chrome',
    title: 'Header, footer and site settings',
    body: [
      { kind: 'p', text: 'Site Settings: site name, logo, contact email and phone numbers.' },
      { kind: 'p', text: 'Header: the navigation labels and the call-to-action button.' },
      { kind: 'p', text: 'Footer: company description, compliance links and copyright line.' },
      { kind: 'p', text: 'These appear on every page, so one change updates the whole site.' },
    ],
  },
  {
    id: 'trouble',
    title: 'My change doesn’t show',
    body: [
      {
        kind: 'steps',
        items: [
          'Hard-reload the public page: Ctrl+F5 on Windows, Cmd+Shift+R on Mac.',
          'For a project, product group or team member, check it was Published, not only saved as a draft.',
          'Check you edited the right form. The table under Editing a page shows which form controls each page.',
        ],
      },
    ],
  },
]
