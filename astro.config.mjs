import { defineConfig } from 'astro/config'
import sitemap from '@astrojs/sitemap'
import tailwind from '@tailwindcss/vite'
import { siteOrigin } from './src/lib/url-safety.ts'

export default defineConfig({
  site: siteOrigin(),
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'never' },
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (url) => !['/404/', '/404.html'].includes(new URL(url).pathname) })],
  vite: { plugins: [tailwind()] },
})
