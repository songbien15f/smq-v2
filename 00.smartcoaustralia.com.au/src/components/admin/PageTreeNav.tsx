'use client'

import React from 'react'
import { usePathname } from 'next/navigation'
import { CHROME, GUIDE_HREF, PAGES, type PageNode } from './siteMap'

/**
 * Page tree for the admin sidebar.
 *
 * The five page globals registered so far are a flat list in Payload's own
 * navigation, which stops being usable once every page of the site has its own
 * form. This renders the site as a tree instead: each node is one page, with
 * its related collection nested underneath, so an editor can reach any piece of
 * copy for a page from one place.
 *
 * `ready: false` marks a page whose form does not exist yet; those links are
 * rendered muted and disabled rather than pointing at a 404.
 */
function Node({ node, pathname, depth }: { node: PageNode; pathname: string; depth: number }) {
  const active = pathname === node.href || pathname.startsWith(`${node.href}/`)

  return (
    <li>
      {node.ready === false ? (
        <span className="page-tree__link page-tree__link--pending" title="Form not built yet">
          {node.label}
          <span className="page-tree__hint">soon</span>
        </span>
      ) : (
        <a
          className={`page-tree__link${active ? ' page-tree__link--active' : ''}`}
          href={node.href}
          aria-current={active ? 'page' : undefined}
          style={{ paddingInlineStart: `${0.6 + depth * 0.85}rem` }}
        >
          {node.label}
        </a>
      )}
      {node.children?.length ? (
        <ul className="page-tree__list">
          {node.children.map((child) => (
            <Node key={child.href} node={child} pathname={pathname} depth={depth + 1} />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

export default function PageTreeNav() {
  const pathname = usePathname() ?? ''

  return (
    <nav className="page-tree" aria-label="Website pages">
      <a
        className={`page-tree__link page-tree__link--guide${pathname === GUIDE_HREF ? ' page-tree__link--active' : ''}`}
        href={GUIDE_HREF}
        aria-current={pathname === GUIDE_HREF ? 'page' : undefined}
      >
        Editor guide
      </a>
      <p className="page-tree__title">Website pages</p>
      <ul className="page-tree__list">
        {PAGES.map((page) => (
          <Node key={page.href} node={page} pathname={pathname} depth={0} />
        ))}
      </ul>
      <p className="page-tree__title">Site chrome</p>
      <ul className="page-tree__list">
        {CHROME.map((node) => (
          <Node key={node.href} node={node} pathname={pathname} depth={0} />
        ))}
      </ul>
    </nav>
  )
}
