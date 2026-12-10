import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { PAGES } from './src/pages.js'

/* Shared links need full addresses. Vercel gives the build the site's own
   domain; SITE_URL overrides it. Without either (a build on this machine) the
   addresses stay relative. */
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const SITE = (process.env.SITE_URL || (host ? `https://${host}` : '')).replace(/\/$/, '')

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

const headFor = ({ path: at, title, description, image }) => `<title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    ${SITE ? `<link rel="canonical" href="${SITE}${at}" />\n    <meta property="og:url" content="${SITE}${at}" />\n    ` : ''}<meta property="og:type" content="website" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${SITE}/share/${image}.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(title)}" />
    <meta name="twitter:card" content="summary_large_image" />`

/**
 * One HTML file per page, each with its own title, description and picture.
 * What reads a shared link does not run the site's code, so this has to be in
 * the file itself. The fonts every page opens with are fetched early.
 */
function pages() {
  return {
    name: 'pages',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return html.replace('<!--page-->', headFor(PAGES.home))
        const fonts = Object.keys(bundle).filter((f) => /(instrument-serif-(normal|italic)|inter)-latin-.*\.woff2$/.test(f) && !f.includes('latin-ext'))
        return html.replace('<!--fonts-->', fonts.map((f) => `<link rel="preload" href="/${f}" as="font" type="font/woff2" crossorigin />`).join('\n    '))
      },
    },
    generateBundle(_, bundle) {
      const shell = bundle['index.html']
      const html = shell.source
      const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
      for (const page of Object.values(PAGES)) {
        // the page's own code, fetched alongside the shared code, not after it
        const own = chunks.find((c) => c.moduleIds.some((id) => id.endsWith(`/components/${page.file}`)))
        const files = own ? [own.fileName, ...own.imports] : []
        const early = files.filter((f) => !html.includes(f)).map((f) => `<link rel="modulepreload" crossorigin href="/${f}" />`).join('\n    ')
        const source = html.replace('<!--page-->', `${headFor(page)}\n    ${early}`)
        if (page.path === '/') shell.source = source
        else this.emitFile({ type: 'asset', fileName: `${page.path.slice(1)}/index.html`, source })
      }
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n${SITE ? `Sitemap: ${SITE}/sitemap.xml\n` : ''}` })
      if (SITE) {
        this.emitFile({
          type: 'asset', fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.values(PAGES).map((p) => `  <url><loc>${SITE}${p.path}</loc></url>`).join('\n')}\n</urlset>\n`,
        })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pages()],
  server: {
    port: Number(process.env.PORT) || 3000,
    strictPort: false,
  },
  build: {
    // three.js is one large library, loaded only where there is 3D
    chunkSizeWarningLimit: 650,
  },
  resolve: {
    // Force a single copy of React across all packages
    dedupe: ['react', 'react-dom'],
    alias: {
      react: path.resolve('./node_modules/react'),
      'react-dom': path.resolve('./node_modules/react-dom'),
    },
  },
})
