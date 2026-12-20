// Shared lightweight interactions: clean legacy ?card=1 URL in-place without redirect,
// frosted navbar scroll state, dark/light toggle, copy buttons, Replicate-style API workbench,
// and OpenRouter-style independent 3-axis filter + unit-safe sort for 45-model catalog.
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
  const isPill = btn.classList.contains('media-pill')
  const pillSpan = isPill ? btn.querySelector<HTMLSpanElement>('span') : null
  const original = isPill ? pillSpan?.textContent || '' : btn.textContent || '复制'
  let timer: number | undefined
  btn.onclick = async () => {
    const text = btn.dataset.copyText || ''
    try {
      await navigator.clipboard.writeText(text)
      if (isPill && pillSpan) {
        btn.classList.add('is-copied')
        pillSpan.textContent = '已复制 ✓'
      } else {
        btn.textContent = '已复制 ✓'
      }
    } catch {
      if (!isPill) btn.textContent = '请手动复制'
    }
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      if (isPill && pillSpan) {
        btn.classList.remove('is-copied')
        pillSpan.textContent = original
      } else {
        btn.textContent = original
      }
    }, 1600)
  }
}

// Replicate-style API Showcase tab switcher (with keyboard Arrow/Home/End) + line-by-line sample preview
const showcase = document.querySelector<HTMLElement>('[data-api-showcase]')
if (showcase) {
  const tabBtns = Array.from(showcase.querySelectorAll<HTMLButtonElement>('[data-demo-tab]'))
  const codePanes = Array.from(showcase.querySelectorAll<HTMLElement>('[data-demo-code]'))
  const resPanes = Array.from(showcase.querySelectorAll<HTMLElement>('[data-demo-res]'))
  const endpointEl = showcase.querySelector<HTMLElement>('[data-demo-endpoint]')
  const protocolEl = showcase.querySelector<HTMLElement>('[data-demo-protocol]')
  const metaEl = showcase.querySelector<HTMLElement>('[data-demo-meta]')
  const copyBtn = showcase.querySelector<HTMLButtonElement>('[data-demo-copy]')
  const replayBtn = showcase.querySelector<HTMLButtonElement>('[data-demo-replay]')
  const fullResText = new Map<string, string>()
  for (const pane of resPanes) {
    const id = pane.dataset.demoRes || ''
    fullResText.set(id, pane.querySelector('code')?.textContent || '')
  }

  let activeId = tabBtns[0]?.dataset.demoTab || 'node'
  let replayTimer: number | undefined

  function stopReplay(restore = true) {
    window.clearInterval(replayTimer)
    replayTimer = undefined
    if (restore) {
      const pane = resPanes.find((p) => p.dataset.demoRes === activeId)
      const code = pane?.querySelector('code')
      if (code) code.textContent = fullResText.get(activeId) || ''
    }
  }

  function runReplay() {
    stopReplay(true)
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    const pane = resPanes.find((p) => p.dataset.demoRes === activeId)
    const code = pane?.querySelector('code')
    const full = fullResText.get(activeId) || ''
    if (!code || !full) return
    const lines = full.split('\n')
    let idx = 0
    code.textContent = ''
    replayTimer = window.setInterval(() => {
      idx++
      code.textContent = lines.slice(0, idx).join('\n')
      if (idx >= lines.length) stopReplay(false)
    }, 95)
  }

  function selectTab(id: string, focusTab = false) {
    stopReplay(true)
    activeId = id
    for (const btn of tabBtns) {
      const selected = btn.dataset.demoTab === id
      btn.setAttribute('aria-selected', String(selected))
      btn.tabIndex = selected ? 0 : -1
      if (selected && focusTab) btn.focus()
    }
    for (const pane of codePanes) {
      const show = pane.dataset.demoCode === id
      pane.hidden = !show
      if (show) {
        if (endpointEl) endpointEl.textContent = pane.dataset.endpoint || ''
        if (protocolEl) protocolEl.textContent = pane.dataset.protocol || ''
        if (metaEl) metaEl.textContent = pane.dataset.meta || ''
      }
    }
    for (const pane of resPanes) pane.hidden = pane.dataset.demoRes !== id
  }

  tabBtns.forEach((btn, idx) => {
    btn.onclick = () => selectTab(btn.dataset.demoTab || 'node')
    btn.addEventListener('keydown', (e) => {
      let nextIdx = -1
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabBtns.length
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabBtns.length) % tabBtns.length
      else if (e.key === 'Home') nextIdx = 0
      else if (e.key === 'End') nextIdx = tabBtns.length - 1
      if (nextIdx >= 0) {
        e.preventDefault()
        selectTab(tabBtns[nextIdx].dataset.demoTab || 'node', true)
      }
    })
  })
  if (replayBtn) replayBtn.onclick = runReplay
  if (copyBtn) {
    let copyTimer: number | undefined
    copyBtn.onclick = async () => {
      const activePane = codePanes.find((p) => p.dataset.demoCode === activeId)
      const text = activePane?.querySelector('code')?.textContent || ''
      try {
        await navigator.clipboard.writeText(text)
        copyBtn.textContent = '已复制 ✓'
      } catch {
        copyBtn.textContent = '请手动复制'
      }
      window.clearTimeout(copyTimer)
      copyTimer = window.setTimeout(() => {
        copyBtn.textContent = '复制代码'
      }, 1600)
    }
  }
}

// OpenRouter-style 45-model independent Category + Vendor + Price-Tier filter & unit-safe sort
const catalogRoot = document.querySelector<HTMLElement>('[data-catalog-root]')
if (catalogRoot) {
  const tbody = catalogRoot.querySelector<HTMLTableSectionElement>('tbody')
  const rows = Array.from(catalogRoot.querySelectorAll<HTMLTableRowElement>('tbody tr[data-model-id]'))
  const catBtns = Array.from(catalogRoot.querySelectorAll<HTMLButtonElement>('[data-cat-filter]'))
  const vendorBtns = Array.from(catalogRoot.querySelectorAll<HTMLButtonElement>('[data-vendor-filter]'))
  const tierSel = catalogRoot.querySelector<HTMLSelectElement>('[data-tier-filter]')
  const sortSel = catalogRoot.querySelector<HTMLSelectElement>('[data-catalog-sort]')
  const search = catalogRoot.querySelector<HTMLInputElement>('[data-catalog-search]')
  const countEl = catalogRoot.querySelector<HTMLElement>('[data-catalog-count]')
  const toggleBtn = catalogRoot.querySelector<HTMLButtonElement>('[data-catalog-expand]')
  const defaultLimit = Number(catalogRoot.dataset.defaultLimit || '0')
  let activeCategory = 'all'
  let activeVendor = 'all'
  let expanded = defaultLimit === 0

  function sortRows() {
    if (!tbody) return
    const mode = sortSel?.value || 'featured'
    const sorted = [...rows].sort((a, b) => {
      if (mode === 'input_asc' || mode === 'output_asc') {
        // Keep token-billed models (Ⓥ/1M) cleanly separated from per-call image models (Ⓥ/次)
        const aUnit = a.dataset.billing === 'per_call' ? 1 : 0
        const bUnit = b.dataset.billing === 'per_call' ? 1 : 0
        if (aUnit !== bUnit) return aUnit - bUnit
        const key = mode === 'input_asc' ? 'input' : 'output'
        const diff = Number(a.dataset[key] || 999) - Number(b.dataset[key] || 999)
        return diff !== 0 ? diff : Number(a.dataset.order || 0) - Number(b.dataset.order || 0)
      }
      if (mode === 'tps_desc') {
        const diff = Number(b.dataset.tps || 0) - Number(a.dataset.tps || 0)
        return diff !== 0 ? diff : Number(a.dataset.order || 0) - Number(b.dataset.order || 0)
      }
      return Number(a.dataset.order || 0) - Number(b.dataset.order || 0)
    })
    for (const tr of sorted) tbody.append(tr)
  }

  function applyFilter() {
    sortRows()
    const orderedRows = tbody
      ? Array.from(tbody.querySelectorAll<HTMLTableRowElement>('tr[data-model-id]'))
      : rows
    const q = (search?.value || '').trim().toLowerCase()
    const activeTier = tierSel?.value || 'all'
    const sorting = (sortSel?.value || 'featured') !== 'featured'
    const filtering =
      activeCategory !== 'all' ||
      activeVendor !== 'all' ||
      activeTier !== 'all' ||
      q.length > 0 ||
      sorting
    let matched = 0
    let shown = 0
    for (const tr of orderedRows) {
      const cat = tr.dataset.category || ''
      const vendor = tr.dataset.vendor || ''
      const tier = tr.dataset.tier || ''
      const hay = (tr.dataset.search || '').toLowerCase()
      const catMatch = activeCategory === 'all' || cat === activeCategory
      const vendorMatch = activeVendor === 'all' || vendor === activeVendor
      const tierMatch = activeTier === 'all' || tier === activeTier
      const textMatch = !q || hay.includes(q)
      const ok = catMatch && vendorMatch && tierMatch && textMatch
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

  for (const btn of catBtns) {
    btn.onclick = () => {
      activeCategory = btn.dataset.catFilter || 'all'
      for (const b of catBtns) b.setAttribute('aria-pressed', String(b === btn))
      applyFilter()
    }
  }
  for (const btn of vendorBtns) {
    btn.onclick = () => {
      activeVendor = btn.dataset.vendorFilter || 'all'
      for (const b of vendorBtns) b.setAttribute('aria-pressed', String(b === btn))
      applyFilter()
    }
  }
  tierSel?.addEventListener('change', applyFilter)
  sortSel?.addEventListener('change', applyFilter)
  search?.addEventListener('input', applyFilter)
  if (toggleBtn) {
    toggleBtn.onclick = () => {
      expanded = !expanded
      applyFilter()
    }
  }
  applyFilter()
}
