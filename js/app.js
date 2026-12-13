const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

class TabPanel {
  constructor(element) {
    this.element = element
    this.tabs = this.element.querySelectorAll('[data-tab]')
    this.contents = this.element.querySelectorAll('[data-tab-content]')
    this.backButton = this.element.querySelector('[data-nav-arrow-back]')
    this.nextButton = this.element.querySelector('[data-nav-arrow-next]')
    this.counter = this.element.querySelector('[data-tab-counter]')
    this.selectedIndex = 0
    this.slugToIndex = new Map()

    this.tabs.forEach((tab, i) => {
      const slug = tab.dataset.tabSlug?.toLowerCase()
      if (slug) this.slugToIndex.set(slug, i)
    })

    this.init()
  }

  init() {
    this.tabs.forEach((tab, i) => {
      if (tab.getAttribute('aria-selected') === 'true') {
        this.selectedIndex = i
      } else {
        this.contents[i].hidden = true
      }

      tab.addEventListener('click', () => {
        this.selectTab(i, { fromArrow: false })
      })

      // Support both vertical (desktop) and horizontal (mobile) arrow navigation plus Home/End.
      tab.addEventListener('keydown', (e) => {
        const last = this.tabs.length - 1
        const map = {
          ArrowRight: i === last ? 0 : i + 1,
          ArrowDown: i === last ? 0 : i + 1,
          ArrowLeft: i === 0 ? last : i - 1,
          ArrowUp: i === 0 ? last : i - 1,
          Home: 0,
          End: last,
        }
        const next = map[e.key]
        if (next === undefined) return
        e.preventDefault()
        this.selectTab(next, { fromArrow: false })
        this.tabs[next].focus()
      })
    })

    this.syncTabStops()
    this.syncCounter()
    this.backButton?.addEventListener('click', () => this.goBack())
    this.nextButton?.addEventListener('click', () => this.goForward())

    if (this.slugToIndex.size > 0) {
      this.selectByHash({ scroll: true, instant: true })
      window.addEventListener('hashchange', () => this.selectByHash({ scroll: true }))
    }
  }

  selectByHash({ scroll = false, instant = false } = {}) {
    const slug = window.location.hash.slice(1).toLowerCase()
    const index = this.slugToIndex.get(slug)
    if (index === undefined) return false

    this.selectTab(index, { fromArrow: false, updateHash: false })
    if (scroll) {
      const section = this.element.closest('section') || this.element
      section.scrollIntoView({
        behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth',
      })
    }
    return true
  }

  selectTab(index, { fromArrow = false, updateHash = true } = {}) {
    this.selectedIndex = index

    for (let i = 0; i < this.tabs.length; i++) {
      const isSelected = i === this.selectedIndex
      this.tabs[i].setAttribute('aria-selected', String(isSelected))
      this.contents[i].hidden = !isSelected
    }

    if (updateHash) {
      const slug = this.tabs[index]?.dataset.tabSlug
      if (slug) {
        history.replaceState(null, '', `#${slug}`)
      }
    }

    // Keep the active tab scrolled into view in the mobile horizontal strip.
    if (window.innerWidth <= 799) {
      this.tabs[index]?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'nearest',
        inline: 'nearest',
      })
      if (fromArrow) {
        this.element.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        })
      }
    }

    this.syncTabStops()
    this.syncCounter()
  }

  // Only the selected tab sits in the Tab order; arrow keys reach the rest.
  syncTabStops() {
    this.tabs.forEach((tab, i) =>
      tab.setAttribute('tabindex', i === this.selectedIndex ? '0' : '-1')
    )
  }

  syncCounter() {
    if (this.counter) {
      this.counter.textContent = `${this.selectedIndex + 1} / ${this.tabs.length}`
    }
  }

  goBack() {
    const newIndex = this.selectedIndex ? this.selectedIndex - 1 : this.tabs.length - 1
    this.selectTab(newIndex, { fromArrow: true })
  }

  goForward() {
    const newIndex = this.selectedIndex < this.tabs.length - 1 ? this.selectedIndex + 1 : 0
    this.selectTab(newIndex, { fromArrow: true })
  }
}

document.querySelectorAll('[data-component="tab-panel"]').forEach((panel) => new TabPanel(panel))

// Mobile navigation menu
;(() => {
  const toggle = document.getElementById('menu-toggle')
  const menu = document.getElementById('navigation-menu')
  if (!toggle || !menu) return

  const desktopQuery = window.matchMedia('(min-width: 800px)')
  let isOpen = false
  let releaseTrap = null

  const trapFocus = (container) => {
    const focusable = container.querySelectorAll(
      'a, button, input, textarea, select, details, [tabindex]:not([tabindex="-1"])'
    )
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (!first || !last) return () => {}

    const onKeyDown = (e) => {
      if (e.key !== 'Tab') return
      if (e.shiftKey && document.activeElement === first) {
        last.focus()
        e.preventDefault()
      } else if (!e.shiftKey && document.activeElement === last) {
        first.focus()
        e.preventDefault()
      }
    }

    container.addEventListener('keydown', onKeyDown)
    return () => container.removeEventListener('keydown', onKeyDown)
  }

  const syncMenuInert = () => {
    if (desktopQuery.matches) {
      menu.classList.remove('open')
      isOpen = false
      toggle.setAttribute('aria-expanded', 'false')
      toggle.setAttribute('aria-label', 'Open menu')
      menu.removeAttribute('inert')
      menu.removeAttribute('aria-hidden')
      if (releaseTrap) {
        releaseTrap()
        releaseTrap = null
      }
      return
    }

    menu.setAttribute('aria-hidden', String(!isOpen))
    if (isOpen) {
      menu.removeAttribute('inert')
    } else {
      menu.setAttribute('inert', '')
    }
  }

  const setOpen = (next, { restoreFocus = false } = {}) => {
    isOpen = next
    menu.classList.toggle('open', isOpen)
    toggle.setAttribute('aria-expanded', String(isOpen))
    toggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu')
    syncMenuInert()

    if (isOpen) {
      releaseTrap = trapFocus(menu)
      menu.querySelector('a')?.focus()
    } else {
      if (releaseTrap) {
        releaseTrap()
        releaseTrap = null
      }
      if (restoreFocus) {
        toggle.focus()
      }
    }
  }

  toggle.addEventListener('click', () => setOpen(!isOpen))

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      setOpen(false, { restoreFocus: true })
    }
  })

  document.addEventListener('click', (event) => {
    if (isOpen && !menu.contains(event.target) && !toggle.contains(event.target)) {
      setOpen(false)
    }
  })

  menu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      if (isOpen) setOpen(false)
    })
  })

  desktopQuery.addEventListener('change', syncMenuInert)
  syncMenuInert()
})()

// Smooth scrolling for in-page anchor links
;(() => {
  for (const anchor of document.querySelectorAll('a[href^="#"]')) {
    anchor.addEventListener('click', function (e) {
      const target = this.getAttribute('href')
      if (!target || target === '#') return
      const el = document.querySelector(target)
      if (!el) return

      e.preventDefault()
      el.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      })
      if (target !== '#top') {
        history.pushState(null, '', target)
      }
    })
  }
})()

// Contact form
;(() => {
  const form = document.querySelector('#contact form')
  if (!form) return
  const accessKey = form.elements.access_key?.value
  let isSubmitting = false

  const ERROR_MESSAGE =
    'Something went wrong sending your message. Please try again, or reach out on LinkedIn.'

  const clearError = () => {
    const existing = form.querySelector('.contact-error')
    if (existing) existing.remove()
  }

  const showError = (text = ERROR_MESSAGE) => {
    clearError()
    const error = document.createElement('p')
    error.className = 'contact-error'
    error.setAttribute('role', 'alert')
    error.textContent = text
    form.querySelector('.form-actions').after(error)
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    if (isSubmitting || form.elements.botcheck?.checked) return

    const message = document.querySelector('#contact-message').value
    if (message.trim().split(/\s+/).length < 2) {
      showError('Please write a little more so I know what you have in mind.')
      document.querySelector('#contact-message').focus()
      return
    }

    isSubmitting = true
    const button = form.querySelector('button[type="submit"]')
    const originalLabel = button.textContent
    button.disabled = true
    button.textContent = 'Sending…'
    clearError()

    const name = document.querySelector('#contact-name').value
    const email = document.querySelector('#contact-email').value

    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          access_key: accessKey,
          name,
          email,
          message,
        }),
      })

      const data = await response.json()

      if (response.ok && data.success) {
        const sent = document.createElement('div')
        sent.className = 'contact-thanks'
        sent.setAttribute('role', 'status')
        sent.setAttribute('aria-live', 'polite')
        sent.setAttribute('tabindex', '-1')
        sent.innerHTML =
          "<p>Got it, thanks. I'll read your message and usually reply within a day.</p>"
        form.parentNode.replaceChild(sent, form)
        sent.focus()
      } else {
        console.error('Error sending email', data.message)
        showError()
      }
    } catch (error) {
      console.error('Error sending email', error)
      showError()
    } finally {
      isSubmitting = false
      button.disabled = false
      button.textContent = originalLabel
    }
  })
})()
