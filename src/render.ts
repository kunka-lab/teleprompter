// Adapted from VoicePrompter's renderer and active line positioning, 2026-12-13.
import { clean, Matcher } from './speech'

const viewport = document.querySelector<HTMLElement>('#viewport')!
const content = document.querySelector<HTMLElement>('#words')!
let spans: HTMLSpanElement[] = []
let matcher = new Matcher([])
let current = 0
let manual = false
let settleTimer = 0

export function renderScript(text: string) {
    content.replaceChildren()
    const words: string[] = []
    spans = []
    const fragment = document.createDocumentFragment()
    for (const token of text.trim().split(/(\s+)/)) {
        const word = clean(token)
        if (!word) {
            fragment.append(token)
            continue
        }
        const span = document.createElement('span')
        span.textContent = token
        span.dataset.index = String(words.length)
        spans.push(span)
        words.push(word)
        fragment.append(span)
    }
    content.append(fragment)
    matcher = new Matcher(words)
    current = 0
    restart()
}

function highlight() {
    spans[current]?.classList.remove('current')
    for (let i = Math.min(current, matcher.index); i < Math.max(current, matcher.index); i++) {
        spans[i].classList.toggle('read', i < matcher.index)
    }
    current = matcher.index
    spans[current]?.classList.add('current')
}

export function align(smooth = false) {
    if (!spans.length) return
    const word = spans[Math.min(current, spans.length - 1)]
    viewport.scrollTo({
        top: word.offsetTop - viewport.clientHeight * 0.3,
        behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
    })
}

export function restart() {
    manual = false
    clearTimeout(settleTimer)
    matcher.seek(0)
    highlight()
    viewport.scrollTo({ top: 0, behavior: 'instant' })
}

function anchor() {
    if (!spans.length) return
    const target = viewport.scrollTop + viewport.clientHeight * 0.3
    let start = 0
    let end = spans.length - 1
    while (start < end) {
        const mid = Math.floor((start + end) / 2)
        const word = spans[mid]
        if (word.offsetTop + word.offsetHeight < target) start = mid + 1
        else end = mid
    }
    matcher.seek(start)
    highlight()
}

function manualScroll() {
    manual = true
    clearTimeout(settleTimer)
    settleTimer = window.setTimeout(() => {
        anchor()
        manual = false
    }, 180)
}
for (const event of ['wheel', 'touchmove', 'keydown']) {
    viewport.addEventListener(event, manualScroll, { passive: true })
}
viewport.addEventListener('scroll', () => {
    if (manual) manualScroll()
})
viewport.addEventListener('click', event => {
    const index = (event.target as HTMLElement).dataset.index
    if (!index) return
    clearTimeout(settleTimer)
    manual = false
    matcher.seek(Number(index))
    highlight()
    align(true)
})

export function follow(text: string, final: boolean) {
    if (manual) {
        matcher.accept(text, final)
        matcher.seek(current)
        return
    }
    const action = matcher.accept(text, final)
    if (action === 'restart') return restart()
    if (action) {
        viewport.scrollBy({ top: viewport.clientHeight * (action === 'forward' ? 0.8 : -0.8), behavior: 'instant' })
        anchor()
    } else if (current !== matcher.index) {
        highlight()
        align(true)
    }
}
