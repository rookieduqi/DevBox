// Run in a disposable browser page with the built T003 shell, never in the application bundle.
// Synchronous measurements force layout. Restore the original DOM even if a check fails.
(() => {
  const get = (selector) => document.querySelector(selector)
  const main = get('.workspace-main')
  const nav = get('.sidebar-nav')
  const sidebar = get('.sidebar')
  const header = get('.app-header')
  const footer = get('.app-statusbar')
  const check = (value, message) => {
    if (!value) throw new Error(message)
  }
  const fixedEdges = () => [header, footer, get('.sidebar-brand'), get('.sidebar-footer')]
    .map((node) => node.getBoundingClientRect().top)
  const atEnd = (scroller, last) => {
    const box = scroller.getBoundingClientRect()
    const item = last.getBoundingClientRect()
    return item.top >= box.top && item.bottom <= box.bottom
  }
  const original = [main.scrollTop, nav.scrollTop]
  const content = document.createElement('div')
  const rows = []
  try {
    check(sidebar.offsetWidth > 0 && !sidebar.inert, 'open navigation required')
    for (let index = 1; index <= 100; index++) {
      const row = document.createElement('button')
      row.className = 'nav-item'
      row.textContent = String(index)
      rows.push(row)
      const paragraph = document.createElement('p')
      paragraph.textContent = 'TC-003 · ' + index
      content.append(paragraph)
    }
    get('.home-view').append(content)
    nav.append(...rows)
    const edges = fixedEdges()
    main.scrollTop = main.scrollHeight
    check(main.scrollTop > 0 && nav.scrollTop === 0, 'main must scroll independently')
    check(atEnd(main, content.lastElementChild), 'last paragraph clipped')
    const mainEnd = main.scrollTop
    nav.scrollTop = nav.scrollHeight
    check(nav.scrollTop > 0 && main.scrollTop === mainEnd, 'sidebar must scroll independently')
    check(atEnd(nav, rows.at(-1)), 'last navigation item clipped')
    check(fixedEdges().every((top, i) => top === edges[i]), 'fixed edge moved')
    check(window.scrollY === 0 && document.documentElement.scrollWidth === innerWidth, 'page overflow')
    const navEnd = nav.scrollTop
    main.scrollTop = nav.scrollTop = 0
    check(atEnd(nav, nav.firstElementChild) && atEnd(main, get('.home-heading')), 'first items clipped')
    return { mainEnd, navEnd, edges, restoredStart: true }
  } finally {
    content.remove()
    rows.forEach((row) => row.remove())
    main.scrollTop = original[0]
    nav.scrollTop = original[1]
  }
})()
