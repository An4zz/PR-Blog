import { createHash } from 'node:crypto'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * Tells browsers to run only the site's own code, and which services it may
 * contact, so that anything malicious that got into a page still couldn't do much.
 * Only in builds, because the dev server adds scripts of its own. It's in the page
 * because GitHub Pages can't send it as a header.
 */
function contentPolicy(supabaseUrl: string | undefined): Plugin {
  const database = supabaseUrl ? ` ${new URL(supabaseUrl).origin}` : ''
  return {
    name: 'content-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          ([, code]) => ` 'sha256-${createHash('sha256').update(code).digest('base64')}'`
        )
        const policy = [
          "default-src 'self'",
          `script-src 'self'${inline.join('')}`,
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self' data:",
          `img-src 'self' data: blob: https://tile.openstreetmap.org${database}`,
          `connect-src 'self' https://nominatim.openstreetmap.org https://photon.komoot.io${database}`,
          "object-src 'none'",
          "frame-src 'none'",
          "base-uri 'none'",
          "form-action 'self'",
        ].join('; ')
        const charset = '<meta charset="UTF-8" />'
        if (!html.includes(charset)) throw new Error('No place for the content policy')
        return html.replace(
          charset,
          () => `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`
        )
      },
    },
  }
}

// Relative base so assets resolve regardless of the repo-name casing in the
// GitHub Pages URL (https://an4zz.github.io/PR-Blog/). Safe here because the app
// uses a HashRouter, so the document is always served from the base directory.
// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    contentPolicy(loadEnv(mode, process.cwd()).VITE_SUPABASE_URL),
  ],
}))
