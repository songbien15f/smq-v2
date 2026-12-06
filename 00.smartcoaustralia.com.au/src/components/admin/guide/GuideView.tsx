import React from 'react'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { GUIDE_HREF, PAGES } from '../siteMap'
import { GUIDE_SECTIONS, type GuideBlock } from './content'

/**
 * Editor guide at /admin/guide (registered in payload.config.ts `admin.components.views`).
 *
 * Payload serves custom root views to anyone, so the view checks the session
 * itself and sends anonymous visitors to the login page.
 */
export default function GuideView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, locale, permissions, visibleEntities } = initPageResult

  if (!req.user) {
    redirect(`/admin/login?redirect=${encodeURIComponent(GUIDE_HREF)}`)
  }

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={req.user}
      visibleEntities={visibleEntities}
    >
      <Gutter className="editor-guide">
        <h1 className="editor-guide__title">Editor guide</h1>
        <p className="editor-guide__lead">
          How to update the Smart Solutions Australia website: where each page is edited, how publishing works, and
          what to do with inquiries.
        </p>

        <nav className="editor-guide__toc" aria-label="Guide sections">
          <ol>
            {GUIDE_SECTIONS.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>{section.title}</a>
              </li>
            ))}
          </ol>
        </nav>

        {GUIDE_SECTIONS.map((section) => (
          <section key={section.id} id={section.id} className="editor-guide__section">
            <h2>{section.title}</h2>
            {section.body.map((block, index) => (
              <Block key={index} block={block} />
            ))}
          </section>
        ))}
      </Gutter>
    </DefaultTemplate>
  )
}

function Block({ block }: { block: GuideBlock }) {
  switch (block.kind) {
    case 'p':
      return <p>{block.text}</p>
    case 'tip':
      return <p className="editor-guide__tip">{block.text}</p>
    case 'steps':
      return (
        <ol className="editor-guide__steps">
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      )
    case 'pageTable':
      return <PageTable />
  }
}

function PageTable() {
  return (
    <div className="editor-guide__table-wrap">
      <table className="editor-guide__table">
        <thead>
          <tr>
            <th scope="col">Public page</th>
            <th scope="col">Admin form</th>
            <th scope="col">Also edited here</th>
          </tr>
        </thead>
        <tbody>
          {PAGES.filter((page) => page.publicPath).map((page) => (
            <tr key={page.href}>
              <td>
                <code>{page.publicPath}</code>
              </td>
              <td>
                {page.ready === false ? (
                  `${page.label} (not built yet)`
                ) : (
                  <a href={page.href}>Website pages → {page.label}</a>
                )}
              </td>
              <td>
                {page.children?.length
                  ? page.children.map((child, i) => (
                      <React.Fragment key={child.href}>
                        {i > 0 ? ', ' : null}
                        <a href={child.href}>{child.label}</a>
                      </React.Fragment>
                    ))
                  : '—'}
              </td>
            </tr>
          ))}
          <tr>
            <td>
              <code>/quote</code>
            </td>
            <td>None. It sends visitors to the SmartQuote app.</td>
            <td>—</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
