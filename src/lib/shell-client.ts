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
      ?.setAttribute('content', next === 'dark' ? '#07080a' : '#f7f6f3')
    themeBtn.setAttribute('aria-label', next === 'dark' ? '切换到浅色模式' : '切换到深色模式')
  }
}

function copyAction(button: HTMLButtonElement, getText: () => string) {
  const original = button.textContent
  const label = button.getAttribute('aria-label')
  button.setAttribute('aria-live', 'polite')
  let timer: number | undefined
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(getText())
      button.textContent = '已复制'
      button.dataset.copyState = 'copied'
    } catch {
      button.textContent = '请手动复制'
      button.dataset.copyState = 'error'
    }
    if (label) button.setAttribute('aria-label', label.replace(/^复制/, button.textContent))
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      button.textContent = original
      if (label) button.setAttribute('aria-label', label)
      delete button.dataset.copyState
    }, 1600)
  }
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy-text]')) {
  copyAction(button, () => button.dataset.copyText!)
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
  const search = catalogRoot.querySelector<HTMLInputElement>('[data-catalog-search]')!
  const sort = catalogRoot.querySelector<HTMLSelectElement>('[data-catalog-sort]')!
  const billing = catalogRoot.querySelector<HTMLSelectElement>('[data-billing-filter]')!
  const deal = catalogRoot.querySelector<HTMLInputElement>('[data-discount-filter]')!
  const count = catalogRoot.querySelector<HTMLElement>('[data-catalog-count]')!
  const empty = catalogRoot.querySelector<HTMLElement>('[data-empty]')!
  const filterToggle = catalogRoot.querySelector<HTMLButtonElement>('[data-filter-toggle]')!
  const axes = ['cat', 'tier', 'vendor'] as const
  const groups = axes.map((axis) =>
    catalogRoot.querySelectorAll<HTMLButtonElement>(`[data-${axis}-filter]`),
  )
  const active = { category: 'all', tier: 'all', vendor: 'all' }

  document.addEventListener('keydown', (e) => {
    if (e.isComposing || !(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return
    e.preventDefault()
    search.focus()
    search.select()
  })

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
    let matched = 0
    for (const row of rows) {
      const match =
        filters.every(([key, value]) => row.dataset[key] === value) &&
        row.dataset.search!.includes(query)
      if (match) matched++
      row.hidden = !match
    }
    count.textContent = `显示 ${matched} / ${rows.length} 款`
    empty.hidden = matched !== 0
    filterToggle.textContent = `筛选条件${filters.length ? ' (' + filters.length + ')' : ''}`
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

const motionMql = window.matchMedia('(prefers-reduced-motion: reduce)')

function pulseClass(el: HTMLElement, cls = 'is-swapping') {
  if (motionMql.matches) return
  el.classList.remove(cls)
  void el.offsetWidth
  el.classList.add(cls)
}

singleChoice(document.querySelectorAll('[data-protocol-filter]'), (button) => {
  const rail = button.parentElement!
  if (rail.scrollWidth > rail.clientWidth) {
    button.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  const protocol = button.dataset.protocolFilter
  for (const row of document.querySelectorAll<HTMLElement>('[data-client-protocol]')) {
    const hide = protocol !== 'all' && row.dataset.clientProtocol !== protocol
    const wasHidden = row.hidden
    row.hidden = hide
    if (wasHidden && !hide) pulseClass(row, 'is-entering')
  }
})
document.querySelector('.client-grid')?.addEventListener('animationend', (e) => {
  if (e.target instanceof HTMLElement) e.target.classList.remove('is-entering')
})

for (const preset of document.querySelectorAll<HTMLButtonElement>('[data-usage]')) {
  preset.onclick = () => {
    const values = preset.dataset.usage!.split(',')
    const fields = ['in', 'out'].map((id) => document.getElementById(id) as HTMLInputElement)
    fields.forEach((field, i) => (field.value = values[i]))
    fields.forEach((field) => field.dispatchEvent(new Event('input', { bubbles: true })))
  }
}

function watchSwap(codeSel: string, paneSel?: string) {
  const code = document.querySelector<HTMLElement>(codeSel)
  const pane = paneSel ? document.querySelector<HTMLElement>(paneSel) : code?.parentElement
  if (!code || !pane || !('MutationObserver' in window)) return
  let prev = code.textContent
  new MutationObserver(() => {
    const next = code.textContent
    if (next === prev) return
    prev = next
    pulseClass(pane)
  }).observe(code, { childList: true, characterData: true, subtree: true })
  pane.addEventListener('animationend', () => pane.classList.remove('is-swapping'))
}
watchSwap('[data-wire-preview] code', '[data-wire-preview]')
watchSwap('[data-builder] [data-snippet] pre code', '[data-builder] [data-snippet] pre')

function initTabGlide(bar: HTMLElement) {
  const sync = () => {
    const active = bar.querySelector<HTMLButtonElement>('[aria-pressed="true"], [aria-selected="true"]')
    if (!active) return
    bar.style.setProperty('--tab-x', active.offsetLeft + 'px')
    bar.style.setProperty('--tab-w', String(active.offsetWidth))
  }
  bar.dataset.tabGlide = 'init'
  sync()
  requestAnimationFrame(() => {
    sync()
    bar.dataset.tabGlide = 'ready'
  })
  if ('MutationObserver' in window) {
    new MutationObserver(sync).observe(bar, {
      attributes: true,
      subtree: true,
      attributeFilter: ['aria-pressed', 'aria-selected'],
    })
  }
  window.addEventListener('resize', sync, { passive: true })
  document.fonts?.ready.then(sync)
}

if (!motionMql.matches) {
  document.querySelectorAll<HTMLElement>('.tabs').forEach(initTabGlide)
}
