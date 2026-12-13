import './style.css'
import { align, follow, renderScript, restart } from './render'
import { LocalSpeech } from './localSpeech'
import { fetchScript, LinkError, locale, parseLink } from './links'
import { watchBuild } from './update'

const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const draft = byId<HTMLTextAreaElement>('draft')
const language = byId<HTMLSelectElement>('language')
const size = byId<HTMLInputElement>('size')
const brightness = byId<HTMLInputElement>('brightness')
const reader = byId('reader')
const setup = byId('setup')
const microphone = byId('listen')
const message = byId('message')
const declension = new Intl.PluralRules('ru')

function updateDraft() {
    const count = draft.value.match(/\S+/g)?.length ?? 0
    const form = declension.select(count)
    byId('count').textContent = count + ' ' + (form === 'one' ? 'слово' : form === 'few' ? 'слова' : 'слов')
    byId<HTMLButtonElement>('start').disabled = count === 0
    byId('sample').hidden = count > 0
    byId('clear').hidden = count === 0
}

draft.oninput = updateDraft
byId('sample').onclick = () => {
    draft.value = 'Доброе утро! Сегодня мы попробуем прочитать текст с телесуфлёра.\n\nДля начала сделайте глубокий вдох. Посмотрите в камеру и представьте, что разговариваете с хорошим другом.\n\nГоворите в привычном темпе. Если хочется остановиться и собрать мысли, сделайте паузу. Текст подождёт.\n\nА теперь продолжим. Чтобы вернуться к нужной фразе, коснитесь первого слова и начните читать с него.'
    language.value = 'ru-RU'
    updateDraft()
}
byId('clear').onclick = () => {
    draft.value = ''
    updateDraft()
    draft.focus()
}
updateDraft()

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

size.value = innerWidth < 640 ? '34' : '56'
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
        microphone.querySelector('span')!.textContent = {
            loading: 'Отменить загрузку',
            listening: 'Остановить микрофон',
            idle: 'Включить микрофон',
        }[status]
        if (status === 'loading') message.textContent = 'Загружаю модель. Дождитесь «Слушаю»'
        else if (status === 'listening') message.textContent = 'Слушаю'
        else {
            follow('', true)
            message.textContent = ''
        }
    },
    onError(error) { message.textContent = error },
})

function stop() {
    speech.stop()
    message.textContent = ''
}
microphone.onclick = () => {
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
    renderScript(text)
    microphone.hidden = !language.value
    message.textContent = language.value ? '' : 'Ручная прокрутка'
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
        history.replaceState(null, '', '/')
        draft.value = ''
        language.value = 'ru-RU'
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
    notice.textContent = 'Загружаю сценарий…'
    const request = new AbortController()
    pending = request
    const timer = window.setTimeout(() => request.abort('timeout'), 15_000)
    try {
        const link = parseLink(new URL(location.href))
        if (link.kind === 'form') {
            fromLink = false
            language.value = link.language === null ? 'ru-RU' : locale(link.language)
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
        notice.textContent = error instanceof LinkError ? error.message : 'Не удалось загрузить сценарий.'
        retry.hidden = error instanceof LinkError
    } finally {
        clearTimeout(timer)
    }
}
retry.onclick = openLink
window.addEventListener('hashchange', openLink)
void openLink()

// The notice lives on the form, so it cannot show up or reload while a script is being read.
const checkBuild = watchBuild(() => { byId('update').hidden = false })
byId('reload').onclick = () => {
    history.replaceState({ draft: draft.value, language: language.value }, '')
    location.reload()
}
if (history.state?.draft) {
    draft.value = history.state.draft
    language.value = history.state.language
    updateDraft()
    history.replaceState(null, '')
}
byId('restart').onclick = restart
byId('panel').onclick = () => {
    const settings = byId('settings')
    settings.hidden = !settings.hidden
    byId('panel').setAttribute('aria-expanded', String(!settings.hidden))
    align()
}
window.addEventListener('resize', () => {
    if (!reader.hidden) align()
})
window.addEventListener('pagehide', () => {
    stop()
    speech.dispose()
})
