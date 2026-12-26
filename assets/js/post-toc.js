(() => {
    'use strict'

    const layout = document.querySelector('.post-layout')
    const container = document.querySelector('#post-toc-content')
    if (!layout || !container) return

    const headings = [...document.querySelectorAll('.post-content h2, .post-content h3')]
        .filter(heading => !heading.hasAttribute('data-toc-exclude'))
    if (headings.length < 2) return

    const usedIds = new Set([...document.querySelectorAll('[id]')].map(element => element.id))
    headings.forEach((heading, index) => {
        if (heading.id) {
            usedIds.add(heading.id)
            return
        }

        const base = heading.textContent.toLowerCase().trim()
            .replace(/[^\p{L}\p{N}]+/gu, '-')
            .replace(/^-|-$/g, '') || `section-${index + 1}`
        let id = base
        let suffix = 2
        while (usedIds.has(id)) id = `${base}-${suffix++}`
        heading.id = id
        usedIds.add(id)
    })

    const list = document.createElement('ul')
    list.className = 'no-bullet toc-list'
    const links = new Map()

    headings.forEach(heading => {
        const item = document.createElement('li')
        if (heading.tagName === 'H3') item.className = 'toc-subheading'

        const link = document.createElement('a')
        link.href = `#${heading.id}`
        link.textContent = heading.textContent
        item.appendChild(link)
        list.appendChild(item)
        links.set(heading, link)
    })

    container.appendChild(list)
    layout.classList.add('has-toc')

    const showActiveSection = () => {
        let active = headings[0]
        headings.forEach(heading => {
            if (heading.getBoundingClientRect().top <= 112) active = heading
        })
        links.forEach((link, heading) => {
            if (heading === active) link.setAttribute('aria-current', 'location')
            else link.removeAttribute('aria-current')
        })
    }

    let scheduled = false
    document.addEventListener('scroll', () => {
        if (scheduled) return
        scheduled = true
        requestAnimationFrame(() => {
            showActiveSection()
            scheduled = false
        })
    }, { passive: true })
    showActiveSection()
})()
