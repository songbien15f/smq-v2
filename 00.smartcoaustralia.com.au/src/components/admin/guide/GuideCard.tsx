import React from 'react'
import { GUIDE_HREF } from '../siteMap'
import { GUIDE_SECTIONS } from './content'

const QUICK_LINKS = ['pages', 'publish', 'inquiries']

/** Dashboard card (`admin.components.beforeDashboard`) pointing new editors at the guide. */
export default function GuideCard() {
  const links = GUIDE_SECTIONS.filter((section) => QUICK_LINKS.includes(section.id))

  return (
    <section className="guide-card" aria-labelledby="guide-card-title">
      <div className="guide-card__text">
        <h2 id="guide-card-title" className="guide-card__title">
          New to editing this site?
        </h2>
        <p className="guide-card__lead">Every page has its own form under Website pages. Save makes it live.</p>
        <ul className="guide-card__links">
          {links.map((section) => (
            <li key={section.id}>
              <a href={`${GUIDE_HREF}#${section.id}`}>{section.title}</a>
            </li>
          ))}
        </ul>
      </div>
      <a className="guide-card__button" href={GUIDE_HREF}>
        Open the editor guide
      </a>
    </section>
  )
}
