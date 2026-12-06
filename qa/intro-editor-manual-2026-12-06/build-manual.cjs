// Builds the client-facing Website Editor Manual (DOCX).
// Usage: NODE_PATH=<dir with docx> node build-manual.cjs <shotsDir> <out.docx>
const fs = require('fs')
const path = require('path')
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, ShadingType,
  HeadingLevel, AlignmentType, LevelFormat, TableOfContents, PageBreak, Footer, Header, PageNumber, BorderStyle,
} = require('docx')

const [shotsDir, outFile] = process.argv.slice(2)
const FONT = 'Arial'
const NAVY = '1F2A44'
const W = 9026 // A4 content width in DXA (11906 - 2 * 1440)

// ---------- helpers ----------
const runs = (text) =>
  // **bold** segments inside a string
  text.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((t) =>
    t.startsWith('**') ? new TextRun({ text: t.slice(2, -2), bold: true }) : new TextRun(t))
const P = (text, opts = {}) => new Paragraph({ children: runs(text), spacing: { after: 120 }, ...opts })
const H1 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)], pageBreakBefore: true })
const H2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(text)] })
const bullet = (text) => new Paragraph({ numbering: { reference: 'bullets', level: 0 }, children: runs(text), spacing: { after: 60 } })
let listNo = 0
const steps = (items) => {
  const ref = `steps${++listNo}`
  numberingConfigs.push({ reference: ref, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } }] })
  return items.map((t) => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), spacing: { after: 60 } }))
}
const box = (label, text, fill, edge) =>
  new Table({
    width: { size: W, type: WidthType.DXA },
    columnWidths: [W],
    rows: [new TableRow({ children: [new TableCell({
      width: { size: W, type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, fill, color: 'auto' },
      margins: { top: 120, bottom: 120, left: 180, right: 180 },
      borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE },
        left: { style: BorderStyle.SINGLE, size: 24, color: edge } },
      children: [new Paragraph({ children: [new TextRun({ text: label + '  ', bold: true, color: edge }), ...runs(text)] })],
    })] })],
  })
const tip = (text) => [box('Tip', text, 'EEF3FA', '2F5A9E'), new Paragraph({ spacing: { after: 120 }, children: [] })]
const warn = (text) => [box('Important', text, 'FFF5E0', 'B7791F'), new Paragraph({ spacing: { after: 120 }, children: [] })]
const shot = (file, caption) => [
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 60 },
    children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(shotsDir, file)), transformation: { width: 600, height: 375 },
      altText: { title: caption, description: caption, name: file } })],
  }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: caption, italics: true, size: 18, color: '555555' })] }),
]
const table = (widths, header, rows) => {
  const cell = (text, i, head) => new TableCell({
    width: { size: widths[i], type: WidthType.DXA },
    shading: head ? { type: ShadingType.CLEAR, fill: NAVY, color: 'auto' } : undefined,
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [new Paragraph({ children: head ? [new TextRun({ text, bold: true, color: 'FFFFFF' })] : runs(text) })],
  })
  return [
    new Table({
      width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA },
      columnWidths: widths,
      rows: [
        new TableRow({ tableHeader: true, children: header.map((h, i) => cell(h, i, true)) }),
        ...rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c, i, false)) })),
      ],
    }),
    new Paragraph({ spacing: { after: 120 }, children: [] }),
  ]
}
const numberingConfigs = [
  { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } }] },
]

// ---------- content ----------
const body = [
  // Cover
  new Paragraph({ spacing: { before: 2400, after: 240 }, children: [new TextRun({ text: 'Smart Solutions Australia', size: 28, color: '555555' })] }),
  new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun('Website Editor Manual')] }),
  new Paragraph({ spacing: { after: 480 }, children: [new TextRun({ text: 'How to update the content of the website from the admin panel', size: 28 })] }),
  P('This manual is for the people who keep the website up to date: page text, projects, products, team members, offices, images and contact inquiries. No technical knowledge is needed.'),
  P('**Version:** 1.0, December 2026'),
  new Paragraph({ children: [new PageBreak()] }),

  new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: 'Contents', font: FONT, size: 34, bold: true, color: NAVY })] }),
  new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }),
  P('If the table above is empty, right-click it in Word and choose **Update Field**.', { spacing: { before: 200 } }),

  // 1
  H1('1. Signing in'),
  ...steps([
    'Open the admin panel: the website address followed by **/admin** (for example https://<your-domain>/admin).',
    'Enter the **email** and **password** of your own account.',
    'Click **Login**. You arrive on the Dashboard.',
  ]),
  ...shot('01-login.png', 'Figure 1. The admin sign-in page'),
  P('There are two kinds of account:'),
  ...table([2400, 6626], ['Role', 'What it can do'], [
    ['Editor', 'Change all website content and handle inquiries.'],
    ['Admin', 'Everything an Editor can do, plus create and remove user accounts under **Users**.'],
  ]),
  ...tip('Ask for your own account rather than sharing one login. The admin records who changed what, which helps when a change needs to be traced or undone.'),
  P('To forget your password, use **Forgot password?** on the sign-in page, or ask an Admin to reset it.'),

  // 2
  H1('2. Finding your way around'),
  P('The left menu is arranged like the website itself:'),
  bullet('**Editor guide**: a short version of this manual, always available inside the admin.'),
  bullet('**Website pages**: one entry per public page (Home, Capabilities, Process, Quality, Projects, Products, Team, Contact, Privacy). Lists of items sit under the page they appear on, for example **Project entries** under Projects.'),
  bullet('**Site chrome**: things that appear on every page (Site Settings, Header, Footer), plus the **Media library** and **Users**.'),
  ...shot('02-dashboard.png', 'Figure 2. The Dashboard, with the left menu and the "New to editing this site?" card'),
  P('The Dashboard card **New to editing this site?** links straight to the most used parts of the editor guide.'),
  ...shot('03-guide.png', 'Figure 3. The Editor guide inside the admin'),

  // 3
  H1('3. Editing a page'),
  P('Every public page has its own form. The form follows the page from top to bottom: each section of the page (Hero, Services, Call to action and so on) is a heading in the form.'),
  ...steps([
    'In the left menu, under **Website pages**, click the page you want to change.',
    'Change the text, swap an image, or add and remove list items.',
    'Click **Save** (top right).',
    'Open the public page and reload it to see the change.',
  ]),
  ...shot('04-page-form.png', 'Figure 4. The Home page form: the Hero section with its "Show this section" checkbox'),
  ...warn('Saving a page form makes the change **live immediately**. Page forms have no draft step. If you are unsure, copy the old wording somewhere first, or use **Versions** to go back (section 9).'),
  H2('Fields marked with a red star'),
  P('A red star (*) means the field is required. The form will not save while a required field is empty; the field is highlighted so you can find it.'),
  H2('Showing and hiding a section'),
  P('Most sections start with a **Show this section** checkbox. Untick it and Save to hide the whole section on the public page. The text is kept, so ticking it again brings the section back exactly as it was. Some lists (for example a list of cards) have their own show checkbox just above the list.'),
  H2('Buttons and links'),
  P('A button has a **Label** (the words on the button) and a **Href** (where it goes). Use a path for pages on this site, such as **/contact** or **/projects**, and a full address starting with https:// for other websites.'),
  ...tip('Links to **/quote** open the SmartQuote online quoting app. Keep writing /quote in buttons and links; the website sends visitors to the right address automatically.'),
  H2('Meta (search engines and link previews)'),
  P('At the bottom of every page form is a **Meta** group with a **Title** and a **Description**. They set the browser tab title and the text shown in Google results and when the page link is shared (email, LinkedIn, Facebook). Leave them empty to use the built-in wording. Good practice: title under 60 characters, description under 160.'),
  H2('Which form controls which page'),
  ...table([1900, 2900, 4226], ['Public page', 'Admin form', 'Also edited here'], [
    ['/', 'Website pages > Home', 'Featured project (from Project entries)'],
    ['/capabilities', 'Website pages > Capabilities', '-'],
    ['/process', 'Website pages > Process', '-'],
    ['/quality', 'Website pages > Quality', '-'],
    ['/projects', 'Website pages > Projects', 'Project entries; Detail template (shared layout of each project page)'],
    ['/products', 'Website pages > Products', 'Product groups'],
    ['/team', 'Website pages > Team', 'Team members'],
    ['/contact', 'Website pages > Contact', 'Offices; Inquiries (messages received)'],
    ['/privacy', 'Website pages > Privacy', '-'],
    ['/quote', 'None', 'Sends visitors to the SmartQuote app'],
  ]),

  // 4
  H1('4. Projects, products, team and offices'),
  P('These are lists of items rather than single pages. Open the list from the left menu (for example **Projects > Project entries**), then click an item to edit it, or **Create New** to add one.'),
  ...shot('05-projects-list.png', 'Figure 5. The list of project entries'),
  H2('Projects'),
  ...shot('06-project-edit.png', 'Figure 6. Editing a project. Status and the Publish changes button are at the top'),
  ...table([2300, 6726], ['Field', 'What it does'], [
    ['Title', 'Project name, shown on the card and as the page heading.'],
    ['Slug', 'The last part of the project\'s web address: /projects/**slug**. Use lower case and hyphens, e.g. industrial-newcastle. Each project needs a different slug. Changing it changes the address, so old links stop working.'],
    ['Location, State, Sector', 'Shown on the card and used by the filters on the Projects page. State is one of NSW, QLD, SA, WA, VIC, TAS, NT, ACT, PNG. Sector is Industrial, Agricultural or Community.'],
    ['Structure', 'Short description of the building type.'],
    ['Intro / Card Summary', 'Intro is the opening paragraph of the project page. Card Summary is the short text on the projects grid; leave it empty to reuse the intro.'],
    ['Card Tag', 'Optional third label on the card, e.g. "Door-to-door delivery".'],
    ['Overview, Scope, Facts', 'The body of the project page: rich text, a list of scope items and label/value facts (e.g. Tonnage / 120 t).'],
    ['Hero Image (required)', 'The main photo of the project.'],
    ['Gallery', 'Extra photos shown on the project page.'],
    ['Featured', 'Shows this project in the featured block on the Home page.'],
    ['Order', 'Sort position. Lower numbers appear first.'],
    ['Meta', 'Search engine title and description for this project page (see section 3).'],
  ]),
  ...tip('Only one project can be **Featured**. Ticking Featured on a project removes it from the project that was featured before.'),
  H2('Product groups and team members'),
  P('Same way of working as projects: each item has its own fields, an **Order** number (lower first) and goes through draft and publish (section 5).'),
  H2('Offices'),
  P('Offices are the address cards and maps on the Contact page. Each office has its address, phone and email details and an **Order** number (lower first). Offices have no draft step and no version history: Save makes the change live, so check the details before saving.'),

  // 5
  H1('5. Drafts and publishing'),
  P('**Projects, Product groups and Team members** are prepared as drafts before they go public. Page forms and Offices are not: their Save is live.'),
  ...steps([
    'Create or edit the item. Changes are **saved automatically as a draft** while you type. The status at the top shows **Draft** (or **Changed** for a published item with unpublished edits).',
    'Review it while signed in. Visitors do not see drafts.',
    'Click **Publish** (or **Publish changes**) when it is ready. Only published items appear on the website and in search engines.',
    'To take an item off the website, open the menu (three dots, top right) and choose **Unpublish**. It disappears from the site at once but stays in the admin, so it can be published again later.',
  ]),
  ...warn('Deleting an item removes it permanently. Prefer **Unpublish** unless you are sure the item will never be needed again.'),

  // 6
  H1('6. Images'),
  P('All images live in the **Media library**. You can upload there first and pick the image later, or upload straight from an image field in any form (choose **Create New** in the image picker).'),
  ...steps([
    'Click **Media library** in the left menu, then **Create New**.',
    'Click **Select a file** (or drag a file into the box).',
    'Fill in **Alt**: a short description of what the image shows.',
    'Click **Save**.',
  ]),
  ...shot('07-media-upload.png', 'Figure 7. Uploading an image. Alt text is required'),
  P('The website creates small, medium and full-width copies of every image automatically, so the same upload works for cards and for full-width banners.'),
  ...table([2600, 6426], ['Guideline', 'Why'], [
    ['Max 1920 px wide', 'Larger files slow the site down without looking better.'],
    ['JPEG for photos', 'Much smaller files than PNG for photographs.'],
    ['PNG only for logos', 'Use PNG when the image needs a transparent background.'],
    ['Meaningful alt text', 'Read aloud to visitors using a screen reader and used by search engines. Describe the content, e.g. "Steel portal frame being erected in Newcastle", not "image1".'],
  ]),
  ...tip('Replacing an image that is used in several places: upload the new image, then choose it in each form. Deleting an image that is still in use leaves an empty space on those pages.'),

  // 7
  H1('7. Header, footer and site settings'),
  P('These appear on every page, so one change updates the whole website. They are under **Site chrome** in the left menu.'),
  ...table([2200, 6826], ['Form', 'Controls'], [
    ['Site Settings', 'Site name, legal name, tagline, logo, contact email and phone numbers (Australia, Vietnam, WA).'],
    ['Header', 'The navigation labels (Home, Capabilities, ... Contact), the call-to-action button label and link, and the optional top strip of locations.'],
    ['Footer', 'Company description, compliance links, copyright line and the modern slavery statement text.'],
  ]),
  ...shot('09-header.png', 'Figure 8. The Header form'),

  // 8
  H1('8. Contact inquiries'),
  P('Every message sent from the website\'s Contact page is stored under **Contact > Inquiries**, even if the notification email fails, so nothing is lost.'),
  ...shot('08-inquiries.png', 'Figure 9. The Inquiries inbox (personal details blurred in this manual)'),
  P('Each inquiry has a **Type** (Contact message, or Quote request for older messages from the retired on-site quote form) and a **Status**:'),
  ...table([1800, 7226], ['Status', 'Meaning'], [
    ['New', 'Just received, nobody has looked at it yet.'],
    ['Read', 'Opened and being dealt with.'],
    ['Replied', 'An answer has been sent.'],
    ['Archived', 'Finished. Kept for the record.'],
  ]),
  P('Working the inbox:'),
  ...steps([
    'Use **Filters** to show Status = New (and a Type if you like).',
    'Open an inquiry and read it; set its status to **Read**.',
    'Reply from your normal email program, then set the status to **Replied** and Save.',
    'When nothing more is needed, set it to **Archived**.',
  ]),
  ...tip('Archive rather than delete, even for spam. The archive is the record of what customers asked, and keeping spam visible helps spot patterns.'),
  P('Quote requests are no longer taken on this website: the **Request a Quote** buttons open the SmartQuote online quoting app, where quotes are handled.'),

  // 9
  H1('9. Undoing a change (Versions)'),
  P('Page forms, Site Settings, Header, Footer, Projects, Product groups and Team members keep a history of saved versions. Use it to see what changed or to go back. (Offices, images and inquiries have no version history.)'),
  ...steps([
    'Open the form (a page, Header, a project, and so on).',
    'Click **Versions** at the top right. The number beside it is how many versions are stored.',
    'Click a version to see it compared with the current content.',
    'Click **Restore this version** to bring it back. For a page form this is live straight away; for a project, product group or team member, publish it afterwards.',
  ]),

  // 10
  H1('10. My change does not show'),
  ...table([3400, 5626], ['Check', 'How'], [
    ['Old copy in the browser', 'Hard-reload the public page: **Ctrl + F5** on Windows, **Cmd + Shift + R** on Mac.'],
    ['Draft not published', 'For a project, product group or team member, check the status says Published, not Draft or Changed. Click Publish changes.'],
    ['Section hidden', 'Check the section\'s **Show this section** box is ticked.'],
    ['Wrong form', 'Check the table in section 3 to see which form controls the page.'],
    ['Required field empty', 'The form did not save. Look for a field highlighted in red.'],
    ['Still not right', 'Note the page address, what you changed and the time, and contact your website support.'],
  ]),

  // 11
  H1('11. Managing users (Admins only)'),
  ...steps([
    'Open **Users** in the left menu and click **Create New**.',
    'Enter the person\'s email, a temporary password and their role (**Editor** or **Admin**).',
    'Save, and send the person the address of the admin panel. Ask them to change the password after the first sign-in.',
    'When someone leaves, delete their user account so they can no longer sign in.',
  ]),
  ...tip('Give the Admin role only to people who need to manage accounts. Editors can do all content work.'),

  // Quick reference
  H1('Quick reference'),
  ...table([3800, 5226], ['I want to...', 'Go to'], [
    ['Change text on a page', 'Website pages > the page > edit > Save'],
    ['Hide a section for a while', 'Untick Show this section > Save'],
    ['Add a project', 'Projects > Project entries > Create New > Publish'],
    ['Feature a project on Home', 'Open the project > tick Featured > Publish changes'],
    ['Add a team member', 'Team > Team members > Create New > Publish'],
    ['Change an office address', 'Contact > Offices > the office > Save'],
    ['Upload an image', 'Media library > Create New > file + Alt > Save'],
    ['Change a phone number or email', 'Site Settings > Save'],
    ['Change a menu label', 'Header > Save'],
    ['Answer an inquiry', 'Contact > Inquiries > open > reply by email > status Replied'],
    ['Undo a change', 'Versions > pick a version > Restore this version'],
  ]),
]

const doc = new Document({
  creator: 'Smart Solutions Australia',
  title: 'Website Editor Manual',
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: 56, bold: true, color: NAVY }, paragraph: { spacing: { before: 0, after: 200 }, keepNext: true } },
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 34, bold: true, color: NAVY }, paragraph: { spacing: { before: 240, after: 160 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 26, bold: true, color: NAVY }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: numberingConfigs },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Smart Solutions Australia  |  Website Editor Manual', size: 16, color: '888888' })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: ['Page ', PageNumber.CURRENT], size: 16, color: '888888' })] })] }) },
    children: body,
  }],
})

Packer.toBuffer(doc).then((buf) => { fs.writeFileSync(outFile, buf); console.log('wrote', outFile) })
