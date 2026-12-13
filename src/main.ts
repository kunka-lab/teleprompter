import './style.css'
import { align, follow, renderScript, restart } from './render'
import { LocalSpeech } from './localSpeech'
import { fetchScript, LinkError, locale, parseLink, speechLanguages } from './links'
import { loadLocale, localeNames, uiLocale, type Message } from './i18n'
import { watchBuild } from './update'

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const draft = byId<HTMLTextAreaElement>('draft')
const language = byId<HTMLSelectElement>('language')
const size = byId<HTMLInputElement>('size')
const brightness = byId<HTMLInputElement>('brightness')
const reader = byId('reader')
const setup = byId('setup')
const microphone = byId('listen')
const settings = byId('settings')
const panel = byId('panel')
// Phones: the settings are a sheet that stays closed until asked for. Keep in sync with style.css.
const compact = matchMedia('(max-width: 620px), (max-height: 560px)')
const message = byId('message')
const uiLanguage = byId<HTMLSelectElement>('uiLanguage')
const defaultSpeechLanguage = locale('en')
const microphoneLabel = microphone.querySelector('span')!
const uiPreference = 'ui-language'
let t: (key: Message, count?: number) => string

for (const [code, name] of Object.entries(localeNames)) {
    const option = new Option(name, code)
    option.lang = code
    uiLanguage.add(option)
}
for (const code of speechLanguages) {
    const option = new Option(localeNames[uiLocale(code)], code)
    option.lang = code
    language.add(option)
}

function preferredLocale() {
    const query = new URLSearchParams(location.search).get('ui')
    if (query !== null) return uiLocale(query)
    try {
        return uiLocale(localStorage.getItem(uiPreference))
    } catch {
        return 'en'
    }
}

let localeRequest = 0
async function localize(preferred: ReturnType<typeof uiLocale>) {
    const request = ++localeRequest
    const translations = await loadLocale(preferred)
    if (request !== localeRequest) return false
    t = translations.t
    uiLanguage.value = translations.locale
    byId('uiCode').textContent = translations.locale.slice(0, 2).toUpperCase()
    document.documentElement.lang = translations.locale
    document.title = t('title')
    for (const [dataset, attribute] of [['i18n', ''], ['i18n-label', 'aria-label'], ['i18n-placeholder', 'placeholder']]) {
        for (const element of document.querySelectorAll(`[data-${dataset}]`)) {
            const key = element.getAttribute(`data-${dataset}`) as Message
            if (attribute) element.setAttribute(attribute, t(key))
            else element.textContent = t(key)
        }
    }
    microphoneLabel.textContent = t('startMic')
    updateDraft()
    return true
}

uiLanguage.onchange = async () => {
    const selected = uiLocale(uiLanguage.value)
    if (!await localize(selected)) return
    try {
        localStorage.setItem(uiPreference, selected)
    } catch { /* Storage is optional. */ }
    const url = new URL(location.href)
    if (url.searchParams.has('ui')) {
        url.searchParams.set('ui', selected)
        history.replaceState(history.state, '', url)
    }
}

function updateDraft() {
    const count = draft.value.match(/\S+/g)?.length ?? 0
    byId('count').textContent = t('wordCount', count)
    byId<HTMLButtonElement>('start').disabled = count === 0
    byId('sample').hidden = count > 0
    byId('clear').hidden = count === 0
}

draft.oninput = updateDraft
byId('sample').onclick = () => {
    draft.value = t('example')
    language.value = locale(document.documentElement.lang)
    updateDraft()
}
byId('clear').onclick = () => {
    draft.value = ''
    updateDraft()
    draft.focus()
}

const wave = document.querySelector('.wave')!
for (let i = 0; i < 51; i++) {
    const bar = document.createElement('i')
    const envelope = Math.sin(i / 50 * Math.PI)
    bar.style.height = 5 + envelope * (0.25 + 0.75 * Math.cos(i * 0.27) ** 2) * (50 + 45 * Math.sin(i * 1.24) ** 2) + '%'
    wave.append(bar)
}

function applySettings() {
    reader.style.setProperty('--size', size.value + 'px')
    reader.style.setProperty('--brightness', brightness.value + '%')
    const light = document.body.classList.contains('light')
    document.querySelectorAll('.theme use').forEach(icon => icon.setAttribute('href', light ? '#moon' : '#sun'))
    try {
        localStorage.setItem('reader', JSON.stringify({ size: size.value, brightness: brightness.value, light }))
    } catch { /* Storage is optional. */ }
}

size.value = compact.matches ? '34' : '56'
brightness.value = '100'
try {
    const saved = JSON.parse(localStorage.getItem('reader') ?? '{}')
    if (saved.size) size.value = saved.size
    if (saved.brightness) brightness.value = saved.brightness
    document.body.classList.toggle('light', saved.light === true)
} catch { /* Use defaults. */ }
applySettings()
size.oninput = () => {
    applySettings()
    align()
}
brightness.oninput = applySettings
document.querySelectorAll('.theme').forEach(button => button.addEventListener('click', () => {
    document.body.classList.toggle('light')
    applySettings()
}))

const speech = new LocalSpeech({
    onText: follow,
    onStatus(status) {
        microphone.setAttribute('aria-pressed', String(status !== 'idle'))
        microphoneLabel.textContent = t(({
            loading: 'cancelLoading',
            listening: 'stopMic',
            idle: 'startMic',
        } as const)[status])
        if (status === 'loading') message.textContent = t('loadingModel')
        else if (status === 'listening') message.textContent = t('listening')
        else {
            follow('', true)
            message.textContent = ''
        }
    },
    onError(error) { message.textContent = t(error) },
})

function stop() {
    speech.stop()
    message.textContent = ''
}
function showSettings(open: boolean) {
    settings.hidden = !open
    panel.setAttribute('aria-expanded', String(open))
    align()
}
microphone.onclick = () => {
    if (compact.matches && !settings.hidden) showSettings(false)
    if (microphone.getAttribute('aria-pressed') === 'true') stop()
    else void speech.start(language.value)
}
const linkState = byId('linkState')
const retry = byId('retry')
let pending: AbortController | undefined
let fromLink = false

function openReader(text: string) {
    setup.hidden = true
    linkState.hidden = true
    reader.hidden = false
    if (compact.matches) showSettings(false)
    renderScript(text, language.value || undefined)
    byId('words').lang = language.value
    microphone.hidden = !language.value
    message.textContent = language.value ? '' : t('manualScroll')
    if (microphone.hidden) byId('viewport').focus()
    else microphone.focus()
}
document.querySelector('form')!.onsubmit = event => {
    event.preventDefault()
    if (draft.value.trim()) openReader(draft.value)
}

function showForm() {
    pending?.abort()
    stop()
    if (fromLink) {
        const url = new URL('/', location.origin)
        const ui = new URLSearchParams(location.search).get('ui')
        if (ui !== null) url.searchParams.set('ui', ui)
        history.replaceState(null, '', url)
        draft.value = ''
        language.value = defaultSpeechLanguage
        updateDraft()
        fromLink = false
    }
    linkState.hidden = true
    reader.hidden = true
    renderScript('')
    setup.hidden = false
    draft.focus()
    void checkBuild()
}
byId('back').onclick = showForm
byId('toForm').onclick = showForm

async function openLink() {
    pending?.abort()
    stop()
    fromLink = true
    setup.hidden = true
    reader.hidden = true
    linkState.hidden = false
    retry.hidden = true
    const notice = byId('linkMessage')
    notice.textContent = t('loadingScript')
    const request = new AbortController()
    pending = request
    const timer = window.setTimeout(() => request.abort('timeout'), 15_000)
    try {
        const link = parseLink(new URL(location.href))
        if (link.kind === 'form') {
            fromLink = false
            language.value = link.language === null ? defaultSpeechLanguage : locale(link.language)
            restoreDraft()
            linkState.hidden = true
            setup.hidden = false
            return
        }
        const script = link.kind === 'share'
            ? await fetchScript(import.meta.env.VITE_KUNKA_API_BASE_URL, link.id, request.signal)
            : link
        if (request.signal.aborted) return
        language.value = locale(link.language ?? script.language)
        openReader(script.text)
    } catch (error) {
        if (request.signal.aborted && request.signal.reason !== 'timeout') return
        notice.textContent = t(error instanceof LinkError ? error.key : 'linkLoadFailed')
        retry.hidden = error instanceof LinkError
    } finally {
        clearTimeout(timer)
    }
}
// The notice lives on the form, so it cannot show up or reload while a script is being read.
const checkBuild = watchBuild(() => { byId('update').hidden = false })
byId('reload').onclick = () => {
    history.replaceState({ draft: draft.value, language: language.value }, '')
    location.reload()
}
function restoreDraft() {
    const saved = history.state
    if (!saved?.draft) return
    draft.value = saved.draft
    language.value = locale(saved.language)
    updateDraft()
    history.replaceState(null, '')
}

void localize(preferredLocale()).then(() => {
    retry.onclick = openLink
    window.addEventListener('hashchange', openLink)
    window.addEventListener('pagehide', () => { speech.dispose() })
    void openLink()
})
byId('restart').onclick = restart
panel.onclick = () => showSettings(settings.hidden === true)
// A window resized between the two layouts takes the new layout's default.
compact.onchange = () => showSettings(!compact.matches)
document.querySelectorAll<HTMLButtonElement>('[data-step]').forEach(button => {
    button.onclick = () => {
        // The range input clamps the value to its limits.
        size.value = String(Number(size.value) + Number(button.dataset.step))
        size.dispatchEvent(new Event('input'))
    }
})
window.addEventListener('resize', () => {
    if (!reader.hidden) align()
})
