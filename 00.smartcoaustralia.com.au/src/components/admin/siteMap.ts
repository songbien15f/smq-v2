/**
 * The admin's map of the website: one node per public page, with the
 * collections that feed it nested underneath. Shared by the sidebar page tree
 * (`PageTreeNav`) and the editor guide's "where is it edited" table, so adding a
 * page here updates both.
 *
 * `ready: false` marks a page whose form does not exist yet.
 */
export type PageNode = {
  label: string
  href: string
  ready?: boolean
  /** Public route the page form controls; top-level pages only. Feeds the editor guide table. */
  publicPath?: string
  children?: PageNode[]
}

export const PAGES: PageNode[] = [
  { label: 'Home', href: '/admin/globals/home-page', publicPath: '/' },
  { label: 'Capabilities', href: '/admin/globals/capabilities-page', publicPath: '/capabilities' },
  { label: 'Process', href: '/admin/globals/process-page', publicPath: '/process' },
  { label: 'Quality', href: '/admin/globals/quality-page', publicPath: '/quality' },
  {
    label: 'Projects',
    href: '/admin/globals/projects-page',
    publicPath: '/projects',
    children: [
      { label: 'Project entries', href: '/admin/collections/projects' },
      { label: 'Detail template', href: '/admin/globals/project-detail-settings' },
    ],
  },
  {
    label: 'Products',
    href: '/admin/globals/products-page',
    publicPath: '/products',
    children: [{ label: 'Product groups', href: '/admin/collections/product-groups' }],
  },
  {
    label: 'Team',
    href: '/admin/globals/team-page',
    publicPath: '/team',
    children: [{ label: 'Team members', href: '/admin/collections/team-members' }],
  },
  {
    label: 'Contact',
    href: '/admin/globals/contact-page',
    publicPath: '/contact',
    children: [
      { label: 'Offices', href: '/admin/collections/offices' },
      { label: 'Inquiries', href: '/admin/collections/inquiries' },
    ],
  },
  { label: 'Privacy', href: '/admin/globals/privacy-page', publicPath: '/privacy' },
]

export const CHROME: PageNode[] = [
  { label: 'Site Settings', href: '/admin/globals/site-settings' },
  { label: 'Header', href: '/admin/globals/header' },
  { label: 'Footer', href: '/admin/globals/footer' },
  { label: 'Media library', href: '/admin/collections/media' },
  { label: 'Users', href: '/admin/collections/users' },
]

export const GUIDE_HREF = '/admin/guide'
