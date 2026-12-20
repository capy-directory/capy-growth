import { canonical } from './url-safety'
export function pageSeo(origin: string, path: string, title: string, description: string) {
  const url = canonical(origin, path)
  return {
    url,
    ld: {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      url,
      inLanguage: 'zh-CN',
    },
  }
}
