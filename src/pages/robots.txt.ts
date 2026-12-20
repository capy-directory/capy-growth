import type { APIRoute } from 'astro'
import { siteRoot } from '../lib/url-safety'
export const GET: APIRoute = ({ site }) =>
  new Response(
    `User-agent: *\nAllow: /\nSitemap: ${siteRoot(site?.origin)}/sitemap-index.xml\n`,
    {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    },
  )
