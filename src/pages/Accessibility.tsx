import { Link } from 'react-router-dom'
import InfoPage from '../components/InfoPage'

export default function Accessibility() {
  return (
    <InfoPage title="Accessibility" updated="December 25, 2026">
      <p>
        We want everyone in the family, and anyone else who visits, to be able to use
        this site. We use the{' '}
        <a href="https://www.w3.org/TR/WCAG22/">
          Web Content Accessibility Guidelines (WCAG) 2.2
        </a>
        , level AA, as our goal. The site has had automated and keyboard checks, but not
        a full audit, so we don’t claim that it meets every guideline.
      </p>

      <h2>Known limitations</h2>
      <ul>
        <li>
          The street map is hard to use with a screen reader. The list under it on the{' '}
          <Link to="/">Places page</Link> has the same places, and the region buttons
          and menus sort and filter them without the map.
        </li>
        <li>
          When adding a place, the pin can’t be dragged with a keyboard. Search for the
          address or use your current location instead.
        </li>
        <li>
          Photos don’t have written descriptions, because the site has no way to add
          them yet.
        </li>
      </ul>

      <h2>Tell us about a problem</h2>
      <p>
        If something is hard to use, send us a note with the Feedback button at the
        bottom of any page. You don’t need an account. Tell us which page you were on
        and what device or assistive technology you use.
      </p>
    </InfoPage>
  )
}
