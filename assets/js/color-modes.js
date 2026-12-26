(() => {
    'use strict'

    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const themes = ['light', 'dark', 'auto']
    root.classList.add('js')

    const getStoredTheme = () => {
        try {
            const theme = localStorage.getItem('theme')
            return themes.includes(theme) ? theme : 'auto'
        } catch {
            return 'auto'
        }
    }

    const storeTheme = theme => {
        try {
            localStorage.setItem('theme', theme)
        } catch {
            // The selected theme still applies when storage is unavailable.
        }
    }

    const setTheme = theme => {
        const resolved = theme === 'auto' && media.matches ? 'dark' : theme
        root.setAttribute('data-theme', resolved === 'auto' ? 'light' : resolved)
    }

    const showActiveTheme = theme => {
        const switcher = document.querySelector('#bd-theme')
        const activeIcon = document.querySelector('#active-theme-icon')
        if (!switcher || !activeIcon) return

        const icons = { light: 'sun', dark: 'moon-stars', auto: 'circle-half' }
        const sprite = activeIcon.getAttribute('href').split('#')[0]
        activeIcon.setAttribute('href', `${sprite}#${icons[theme]}`)
        switcher.setAttribute('aria-label', `Color theme: ${theme}`)

        document.querySelectorAll('[data-theme-value]').forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.themeValue === theme))
        })
    }

    setTheme(getStoredTheme())
    media.addEventListener('change', () => {
        if (getStoredTheme() === 'auto') setTheme('auto')
    })

    window.addEventListener('DOMContentLoaded', () => {
        const themeSwitcher = document.querySelector('.theme-switcher')
        showActiveTheme(getStoredTheme())

        document.querySelectorAll('[data-theme-value]').forEach(button => {
            button.addEventListener('click', () => {
                const theme = button.dataset.themeValue
                storeTheme(theme)
                setTheme(theme)
                showActiveTheme(theme)
                themeSwitcher.removeAttribute('open')
                document.querySelector('#bd-theme').focus()
            })
        })

        document.addEventListener('click', event => {
            if (themeSwitcher && !themeSwitcher.contains(event.target)) {
                themeSwitcher.removeAttribute('open')
            }
        })

        const navToggle = document.querySelector('.navbar-toggler')
        const navCollapse = document.querySelector('#navbarCollapse')
        const closeNav = () => {
            navCollapse.classList.remove('is-open')
            navToggle.setAttribute('aria-expanded', 'false')
        }

        navToggle.addEventListener('click', () => {
            const isOpen = navCollapse.classList.toggle('is-open')
            navToggle.setAttribute('aria-expanded', String(isOpen))
        })
        navCollapse.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', closeNav)
        })
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                closeNav()
                if (themeSwitcher) themeSwitcher.removeAttribute('open')
            }
        })
        window.matchMedia('(min-width: 768px)').addEventListener('change', closeNav)
    })
})()
