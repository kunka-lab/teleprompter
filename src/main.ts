import './style.css'
import { align, follow, renderScript, restart } from './render'
import { LocalSpeech } from './localSpeech'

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
document.querySelector('form')!.onsubmit = event => {
    event.preventDefault()
    if (!draft.value.trim()) return
    setup.hidden = true
    reader.hidden = false
    renderScript(draft.value)
    microphone.focus()
}
byId('back').onclick = () => {
    stop()
    reader.hidden = true
    setup.hidden = false
    draft.focus()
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
