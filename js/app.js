class TabPanel {
  constructor(element) {
    this.element = element
    this.tabs = this.element.querySelectorAll('[data-tab]')
    this.contents = this.element.querySelectorAll('[data-tab-content]')
    this.backButton = this.element.querySelector('[data-nav-arrow-back')
    this.nextButton = this.element.querySelector('[data-nav-arrow-next')
    this.selectedIndex = 0

    this.init()
  }

  init() {
    this.tabs.forEach((tab, i) => {
      if (tab.getAttribute('aria-selected') === 'true') {
        this.selectedIndex = i
      } else {
        this.contents[i].setAttribute('aria-hidden', 'true')
      }

      tab.addEventListener('click', () => {
        this.selectTab(i)
      })

      // WAI-ARIA tabs: arrows move between tabs, Home/End jump to the ends.
      tab.addEventListener('keydown', (e) => {
        const last = this.tabs.length - 1
        const next = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[e.key]
        if (next === undefined) return
        e.preventDefault()
        this.selectTab(next)
        this.tabs[next].focus()
      })
    })

    this.syncTabStops()
    this.backButton.addEventListener('click', () => this.goBack())
    this.nextButton.addEventListener('click', () => this.goForward())
  }

  selectTab(index) {
    this.selectedIndex = index

    for (let i = 0; i < this.tabs.length; i++) {
      const active = i === this.selectedIndex ? 'true' : 'false'
      this.tabs[i].setAttribute('aria-selected', active)
      this.contents[i].setAttribute('aria-hidden', active === 'true' ? 'false' : 'true')
    }

    if (window.innerWidth <= 799) {
      this.element.scrollIntoView({ behavior: 'smooth' })
    }

    this.syncTabStops()
  }

  // Only the selected tab sits in the Tab order; arrows reach the rest.
  syncTabStops() {
    this.tabs.forEach((tab, i) => tab.setAttribute('tabindex', i === this.selectedIndex ? '0' : '-1'))
  }

  goBack() {
    const newIndex = this.selectedIndex ? this.selectedIndex - 1 : this.tabs.length - 1
    this.selectTab(newIndex)
  }

  goForward() {
    const newIndex = this.selectedIndex < this.tabs.length - 1 ? this.selectedIndex + 1 : 0
    this.selectTab(newIndex)
  }
}

// Initialize tab panels
document.querySelectorAll('[data-component="tab-panel"]').forEach((panel) => new TabPanel(panel))

// Hamburger menu
let isHamburgerMenuOpen = false

const hamburgerMenuButton = document.querySelector('#navbar-container nav button')
const hamburgerMenu = document.querySelector('#navigation-menu')

// Function to trap focus within the menu when it is open
let releaseTrapFocus
const trapFocus = (element) => {
  const focusableElements = element.querySelectorAll(
    'a, button, input, textarea, select, details, [tabindex]:not([tabindex="-1"])'
  )
  const firstFocusableElement = focusableElements[0]
  const lastFocusableElement = focusableElements[focusableElements.length - 1]

  const trap = (e) => {
    const isTabPressed = e.key === 'Tab' || e.keyCode === 9

    if (!isTabPressed) {
      return
    }

    if (e.shiftKey) {
      // Tabbing up
      if (document.activeElement === firstFocusableElement) {
        lastFocusableElement.focus()
        e.preventDefault()
      }
    } else {
      // Tabbing down
      if (document.activeElement === lastFocusableElement) {
        firstFocusableElement.focus()
        e.preventDefault()
      }
    }
  }

  element.addEventListener('keydown', trap)

  return () => {
    element.removeEventListener('keydown', trap)
  }
}

// Function to close the hamburger menu when the Escape key is pressed
const closeHamburgerMenuOnEscape = (e) => {
  if (e.key === 'Escape') {
    toggleHamburgerMenu()
  }
}

// Function to toggle the hamburger menu
const toggleHamburgerMenu = () => {
  hamburgerMenu.classList.toggle('open')
  isHamburgerMenuOpen = hamburgerMenu.classList.contains('open')
  hamburgerMenuButton.setAttribute('aria-expanded', String(isHamburgerMenuOpen))

  if (isHamburgerMenuOpen) {
    document.addEventListener('keydown', closeHamburgerMenuOnEscape)
    releaseTrapFocus = trapFocus(hamburgerMenu)
  } else {
    document.removeEventListener('keydown', closeHamburgerMenuOnEscape)
    if (releaseTrapFocus) releaseTrapFocus()
  }
}

;(() => {
  // Add click event listener to the hamburger menu button
  hamburgerMenuButton.addEventListener('click', toggleHamburgerMenu)

  // Add click event listener to the document to handle clicks outside the menu
  document.addEventListener('click', function (event) {
    const isClickInsideMenu = hamburgerMenu.contains(event.target)
    const isClickOnButton = hamburgerMenuButton.contains(event.target)

    if (!isClickInsideMenu && !isClickOnButton && isHamburgerMenuOpen) {
      toggleHamburgerMenu()
    }
  })
})()

// Smooth scrolling anchors
;(() => {
  for (let anchor of document.querySelectorAll('a[href^="#"]')) {
    anchor.addEventListener('click', function (e) {
      e.preventDefault()

      if (isHamburgerMenuOpen) {
        toggleHamburgerMenu()
      }

      const target = this.getAttribute('href')
      document.querySelector(target).scrollIntoView({
        behavior: 'smooth',
      })
      // Keep the address in step so a section can be copied and shared.
      history.pushState(null, '', target)
    })
  }
})()

// Contact form
;(() => {
  const accessKey = '28683c12-4770-4cc2-aa82-bf220676c336'
  const form = document.querySelector('#contact form')
  let isSubmitting = false

  const ERROR_MESSAGE =
    'Something went wrong sending your message. Please try again, or reach out on LinkedIn.'

  const clearError = () => {
    const existing = form.querySelector('.contact-error')
    if (existing) {
      existing.remove()
    }
  }

  const showError = (text = ERROR_MESSAGE) => {
    clearError()
    const error = document.createElement('p')
    error.className = 'contact-error'
    error.setAttribute('role', 'alert')
    error.textContent = text
    form.querySelector('.button').parentNode.after(error)
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault()

    if (isSubmitting) {
      return
    }

    // One-word messages are almost always bots. Ask for more instead of pretending to send,
    // so a real visitor never gets a false confirmation.
    const message = document.querySelector('#contact-message').value
    if (message.trim().split(/\s+/).length < 2) {
      showError('Please write a little more so I know what you have in mind.')
      return
    }

    // Prevent resubmitting the form while submitting
    isSubmitting = true
    const button = e.target.querySelector('.button')
    button.disabled = true
    clearError()

    // Preserve the container height to prevent jarring collapse
    const contactContainer = document.querySelector('#contact')

    const containerClientHeight = contactContainer.clientHeight
    const containerComputedStyle = window.getComputedStyle(contactContainer)
    const containerMargin =
      parseInt(containerComputedStyle.paddingTop, 10) + parseInt(containerComputedStyle.paddingBottom, 10)
    const containerHeight = containerClientHeight - containerMargin

    // Try to send the message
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
        // Fix the height of the container
        document.querySelector('#contact').style.height = `${containerHeight}px`

        // Replace form with sent notification
        const sent = document.createElement('div')
        sent.innerHTML = "<p>Thanks for reaching out! Your message is on its way, and I'll get back to you soon.</p>"
        form.parentNode.replaceChild(sent, form)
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
    }
  })
})()
