if (location.pathname.startsWith('/token') && new URLSearchParams(location.search).has('card')) {
  const clean = location.pathname.endsWith('/') ? location.pathname : location.pathname + '/'
  history.replaceState(null, '', clean + location.hash)
}

const menu = document.querySelector<HTMLButtonElement>('.menu-toggle')!
const header = document.querySelector<HTMLElement>('.site-nav')!
function setMenu(open: boolean) {
  menu.setAttribute('aria-expanded', String(open))
  header.classList.toggle('open', open)
}
menu.onclick = (event) => {
  const open = menu.getAttribute('aria-expanded') !== 'true'
  setMenu(open)
  if (open && event.detail === 0) header.querySelector<HTMLAnchorElement>('.nav-link')?.focus()
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && header.classList.contains('open')) {
    setMenu(false)
    menu.focus()
  }
})
document.addEventListener('click', (e) => {
  if (e.target instanceof Node && !menu.contains(e.target)) setMenu(false)
})
header.addEventListener('focusout', (e) => {
  if (e.relatedTarget instanceof Node && !header.contains(e.relatedTarget)) setMenu(false)
})

const themeBtn = document.querySelector<HTMLButtonElement>('[data-theme-toggle]')
if (themeBtn) {
  themeBtn.onclick = () => {
    const html = document.documentElement
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'
    html.setAttribute('data-theme', next)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', next === 'dark' ? '#08090a' : '#fbfbfa')
    themeBtn.setAttribute('aria-label', next === 'dark' ? '切换到浅色模式' : '切换到深色模式')
  }
}

function copyAction(button: HTMLButtonElement, getText: () => string) {
  const label = button.querySelector<HTMLElement>('[data-copy-label]') ?? button
  const original = label.textContent
  let timer: number | undefined
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(getText())
      label.textContent = '已复制'
    } catch {
      label.textContent = '请手动复制'
    }
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      label.textContent = original
    }, 1600)
  }
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy-text]')) {
  copyAction(button, () => button.dataset.copyText!)
}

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
  const tools = showcase.querySelector<HTMLElement>('[data-response-tools]')!
  let activeId = tabBtns[0].dataset.demoTab!
  let replayTimer: number | undefined
  function stopReplay() {
    window.clearInterval(replayTimer)
    for (const line of showcase!.querySelectorAll<HTMLElement>('[data-demo-res] .code-line')) {
      line.style.visibility = ''
    }
  }
  function runReplay() {
    stopReplay()
    const pane = resPanes.find((p) => p.dataset.demoRes === activeId)!
    const lines = Array.from(pane.querySelectorAll<HTMLElement>('.code-line'))
    if (!lines.length || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    for (const line of lines) line.style.visibility = 'hidden'
    let i = 0
    replayTimer = window.setInterval(() => {
      lines[i++].style.visibility = ''
      if (i === lines.length) window.clearInterval(replayTimer)
    }, 130)
  }

  function selectTab(id: string, focusTab = false) {
    stopReplay()
    tools.hidden = id === 'image'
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
  if (copyBtn)
    copyAction(
      copyBtn,
      () => codePanes.find((p) => p.dataset.demoCode === activeId)!.querySelector('code')!.textContent!,
    )
}

function singleChoice(
  buttons: NodeListOf<HTMLButtonElement>,
  onChange: (button: HTMLButtonElement) => void,
) {
  buttons.forEach(
    (button) =>
      (button.onclick = () => {
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)))
        onChange(button)
      }),
  )
}

const catalogRoot = document.querySelector<HTMLElement>('[data-catalog-root]')
if (catalogRoot) {
  const tbody = catalogRoot.querySelector('tbody')!
  const rows = Array.from(tbody.rows)
  const limit = Number(catalogRoot.dataset.defaultLimit)
  let expanded = !limit
  const search = catalogRoot.querySelector<HTMLInputElement>('[data-catalog-search]')!
  const sort = catalogRoot.querySelector<HTMLSelectElement>('[data-catalog-sort]')!
  const billing = catalogRoot.querySelector<HTMLSelectElement>('[data-billing-filter]')!
  const deal = catalogRoot.querySelector<HTMLInputElement>('[data-discount-filter]')!
  const count = catalogRoot.querySelector<HTMLElement>('[data-catalog-count]')!
  const empty = catalogRoot.querySelector<HTMLElement>('[data-empty]')!
  const more = catalogRoot.querySelector<HTMLButtonElement>('[data-catalog-expand]')
  const filterToggle = catalogRoot.querySelector<HTMLButtonElement>('[data-filter-toggle]')!
  const axes = ['cat', 'tier', 'vendor'] as const
  const groups = axes.map((axis) =>
    catalogRoot.querySelectorAll<HTMLButtonElement>(`[data-${axis}-filter]`),
  )
  const active = { category: 'all', tier: 'all', vendor: 'all' }

  function sortRows() {
    rows.sort((a, b) => {
      const x = a.dataset,
        y = b.dataset
      const order = Number(x.order) - Number(y.order)
      if (sort.value === 'featured') return order
      if (sort.value === 'tps_desc') return Number(y.tps) - Number(x.tps) || order
      // Compare lower bounds only within the same billing unit.
      const unit = Number(x.billing === 'per_call') - Number(y.billing === 'per_call')
      const key = sort.value === 'input_asc' ? 'input' : 'output'
      return unit || Number(x[key]) - Number(y[key]) || order
    })
    tbody.append(...rows)
  }
  function filter() {
    const query = search.value.trim().toLowerCase()
    const filters = Object.entries({
      ...active,
      billing: billing.value,
      discount: deal.checked ? 'yes' : 'all',
    }).filter(([, v]) => v !== 'all')
    const limited = !query && filters.length === 0 && sort.value === 'featured' && limit > 0
    let matched = 0,
      shown = 0
    for (const row of rows) {
      const match =
        filters.every(([key, value]) => row.dataset[key] === value) &&
        row.dataset.search!.includes(query)
      if (match) matched++
      row.hidden = !match || (limited && !expanded && matched > limit)
      if (!row.hidden) shown++
    }
    count.textContent = `显示 ${shown} / ${matched} 款`
    empty.hidden = matched !== 0
    filterToggle.textContent = `筛选条件${filters.length ? ' (' + filters.length + ')' : ''}`
    if (more) {
      more.hidden = !limited || matched <= limit
      more.textContent = expanded ? '收起模型列表' : `展开全部 ${matched} 款模型`
      more.setAttribute('aria-expanded', String(expanded))
    }
  }
  groups.forEach((group, i) => {
    const axis = axes[i]
    singleChoice(group, (button) => {
      active[axis === 'cat' ? 'category' : axis] = button.dataset[axis + 'Filter']!
      filter()
    })
  })
  singleChoice(catalogRoot.querySelectorAll('[data-catalog-view]'), (button) => {
    catalogRoot.dataset.layout = button.dataset.catalogView
  })
  filterToggle.onclick = () =>
    filterToggle.setAttribute(
      'aria-expanded',
      String(filterToggle.getAttribute('aria-expanded') !== 'true'),
    )
  search.oninput = filter
  billing.onchange = deal.onchange = filter
  sort.onchange = () => {
    sortRows()
    filter()
  }
  if (more)
    more.onclick = () => {
      expanded = !expanded
      filter()
      if (!expanded) catalogRoot.scrollIntoView?.({ block: 'start' })
    }
  for (const reset of catalogRoot.querySelectorAll<HTMLButtonElement>('[data-reset]')) {
    reset.onclick = () => {
      active.category = active.tier = active.vendor = 'all'
      groups.forEach((group) => group.forEach((b, i) => b.setAttribute('aria-pressed', String(i === 0))))
      billing.value = 'all'
      deal.checked = false
      search.value = ''
      sort.value = 'featured'
      sortRows()
      filter()
    }
  }
  filter()
}

singleChoice(document.querySelectorAll('[data-protocol-filter]'), (button) => {
  const protocol = button.dataset.protocolFilter
  for (const row of document.querySelectorAll<HTMLElement>('[data-client-protocol]')) {
    row.hidden = protocol !== 'all' && row.dataset.clientProtocol !== protocol
  }
})

for (const preset of document.querySelectorAll<HTMLButtonElement>('[data-usage]')) {
  preset.onclick = () => {
    const values = preset.dataset.usage!.split(',')
    const fields = ['in', 'out'].map((id) => document.getElementById(id) as HTMLInputElement)
    fields.forEach((field, i) => (field.value = values[i]))
    fields.forEach((field) => field.dispatchEvent(new Event('input', { bubbles: true })))
  }
}
