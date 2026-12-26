import { useEffect } from 'react'

const SITE_NAME = 'Vente Conmigo'

/** Gives each page its own browser-tab title, which screen readers announce. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · ${SITE_NAME}`
  }, [title])
}
