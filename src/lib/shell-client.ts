// Shared lightweight interactions: clean legacy ?card=1 URL in-place without redirect,
// frosted navbar scroll state, dark/light toggle, copy buttons, and live 45-model catalog.
if (location.pathname.startsWith('/token') && new URLSearchParams(location.search).has('card')) {
  const clean = location.pathname.endsWith('/') ? location.pathname : location.pathname + '/'
  history.replaceState(null, '', clean + location.hash)
}

const nav = document.querySelector<HTMLElement>('.site-nav')
if (nav) {
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8)
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
}

const themeBtn = document.querySelector<HTMLButtonElement>('[data-theme-toggle]')
if (themeBtn) {
  themeBtn.onclick = () => {
    const html = document.documentElement
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'
    html.setAttribute('data-theme', next)
    themeBtn.setAttribute('aria-label', next === 'dark' ? '切换到浅色模式' : '切换到深色模式')
  }
}

for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-copy-text]')) {
  const original = btn.textContent || '复制'
  let timer: number | undefined
  btn.onclick = async () => {
    const text = btn.dataset.copyText || ''
    try {
      await navigator.clipboard.writeText(text)
      btn.textContent = '已复制 ✓'
    } catch {
      btn.textContent = '请手动复制'
    }
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      btn.textContent = original
    }, 1600)
  }
}

const catalogRoot = document.querySelector<HTMLElement>('[data-catalog-root]')
if (catalogRoot) {
  const rows = Array.from(catalogRoot.querySelectorAll<HTMLTableRowElement>('tbody tr[data-model-id]'))
  const filterBtns = Array.from(catalogRoot.querySelectorAll<HTMLButtonElement>('[data-vendor-filter]'))
  const search = catalogRoot.querySelector<HTMLInputElement>('[data-catalog-search]')
  const countEl = catalogRoot.querySelector<HTMLElement>('[data-catalog-count]')
  const toggleBtn = catalogRoot.querySelector<HTMLButtonElement>('[data-catalog-expand]')
  const defaultLimit = Number(catalogRoot.dataset.defaultLimit || '0')
  let activeVendor = 'all'
  let expanded = defaultLimit === 0

  function applyFilter() {
    const q = (search?.value || '').trim().toLowerCase()
    const filtering = activeVendor !== 'all' || q.length > 0
    let matched = 0
    let shown = 0
    for (const tr of rows) {
      const vendor = tr.dataset.vendor || ''
      const category = tr.dataset.category || ''
      const hay = (tr.dataset.search || '').toLowerCase()
      const vendorMatch =
        activeVendor === 'all' ||
        (activeVendor === 'image' ? category === 'image' : vendor === activeVendor)
      const textMatch = !q || hay.includes(q)
      const ok = vendorMatch && textMatch
      if (ok) {
        matched++
        const visible = filtering || expanded || shown < defaultLimit
        tr.hidden = !visible
        if (visible) shown++
      } else {
        tr.hidden = true
      }
    }
    if (countEl) countEl.textContent = `显示 ${shown} / ${matched} 款`
    if (toggleBtn) {
      toggleBtn.hidden = filtering || defaultLimit === 0 || matched <= defaultLimit
      toggleBtn.textContent = expanded ? '收起至主力模型' : `展开全部 ${matched} 款在售模型`
    }
  }

  for (const btn of filterBtns) {
    btn.onclick = () => {
      activeVendor = btn.dataset.vendorFilter || 'all'
      for (const b of filterBtns) b.setAttribute('aria-pressed', String(b === btn))
      applyFilter()
    }
  }
  search?.addEventListener('input', applyFilter)
  if (toggleBtn) {
    toggleBtn.onclick = () => {
      expanded = !expanded
      applyFilter()
    }
  }
  applyFilter()
}
