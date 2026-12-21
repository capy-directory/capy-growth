import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'
import tailwind from '@tailwindcss/vite'
import { siteBase, siteOrigin } from './src/lib/url-safety.ts'

const base = siteBase()
export default defineConfig({
  site: siteOrigin(),
  base,
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'always' },
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (url) =>
        ![`${base}/404/`, `${base}/404.html`, '/404/', '/404.html'].includes(new URL(url).pathname),
    }),
  ],
  vite: { plugins: [tailwind()] },
})
