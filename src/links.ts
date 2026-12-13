export class LinkError extends Error {}

function validText(text: unknown) {
    if (typeof text !== 'string' || !text.trim()) throw new LinkError('В ссылке нет текста для чтения.')
    if (text.length > 100_000) throw new LinkError('Сценарий слишком длинный. Максимум — 100 000 символов.')
    return text
}

export function locale(language: unknown) {
    if (typeof language !== 'string') return ''
    try {
        const [canonical] = Intl.getCanonicalLocales(language)
        const code = canonical.split('-')[0]
        return ['ru-RU', 'en-US', 'pl-PL', 'uk-UA'].find(tag => tag.startsWith(code + '-')) ?? ''
    } catch {
        return ''
    }
}

export function parseLink(url: URL) {
    const fragment = url.hash.slice(1)
    const params = new URLSearchParams(fragment)
    const language = url.searchParams.get('lang') ?? params.get('lang')
    if (url.pathname.startsWith('/s/')) {
        const id = url.pathname.slice(3)
        if (!/^[A-Za-z0-9_-]{1,256}$/.test(id)) throw new LinkError('Некорректная ссылка на сценарий.')
        return { kind: 'share', id, language } as const
    }
    if (!params.has('text')) return { kind: 'form', language } as const
    // URLSearchParams silently replaces invalid UTF-8. Reject broken links instead.
    try {
        decodeURIComponent(fragment)
    } catch {
        throw new LinkError('Не удалось прочитать текст ссылки.')
    }
    if (params.getAll('text').length !== 1) throw new LinkError('В ссылке должно быть одно поле text.')
    return { kind: 'text', text: validText(params.get('text')), language } as const
}

export async function fetchScript(base: string | undefined, id: string, signal: AbortSignal) {
    if (!base) throw new LinkError('Загрузка сценариев Kunka пока не настроена.')
    const endpoint = new URL(base)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)
    if (endpoint.protocol !== 'https:' && !(local && endpoint.protocol === 'http:')) {
        throw new LinkError('Для загрузки сценария требуется защищённое соединение.')
    }
    endpoint.search = ''
    endpoint.hash = ''
    endpoint.pathname = endpoint.pathname.replace(/\/+$/, '') + '/public/teleprompter/scripts/' + encodeURIComponent(id)
    const response = await fetch(endpoint, {
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
        signal,
    })
    if (response.status === 404) throw new LinkError('Сценарий недоступен. Проверьте ссылку.')
    if (!response.ok) throw new Error('Request failed')
    const data = await response.json()
    return { text: validText(data?.text), language: data?.language }
}
