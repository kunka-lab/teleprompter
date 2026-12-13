import models from './models.json' with { type: 'json' }
import type { Message } from './i18n.ts'

export class LinkError extends Error {
    readonly key: Message

    constructor(key: Message) {
        super(key)
        this.key = key
    }
}

function validText(text: unknown) {
    if (typeof text !== 'string' || !text.trim()) throw new LinkError('missingText')
    if (text.length > 100_000) throw new LinkError('tooLong')
    return text
}

const speechTags: Record<string, string> = { en: 'en-US', ru: 'ru-RU', pl: 'pl-PL', uk: 'uk-UA', pt: 'pt-BR' }
export const speechLanguages = Object.keys(models).map(code => speechTags[code] ?? code)

export function locale(language: unknown) {
    if (typeof language !== 'string') return ''
    try {
        const [canonical] = Intl.getCanonicalLocales(language)
        const code = canonical.split('-')[0]
        return speechLanguages.find(tag => tag.split('-')[0] === code) ?? ''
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
        if (!/^[A-Za-z0-9_-]{1,256}$/.test(id)) throw new LinkError('invalidLink')
        return { kind: 'share', id, language } as const
    }
    if (!params.has('text')) return { kind: 'form', language } as const
    // URLSearchParams silently replaces invalid UTF-8. Reject broken links instead.
    try {
        decodeURIComponent(fragment)
    } catch {
        throw new LinkError('badEncoding')
    }
    if (params.getAll('text').length !== 1) throw new LinkError('duplicateText')
    return { kind: 'text', text: validText(params.get('text')), language } as const
}

export async function fetchScript(base: string | undefined, id: string, signal: AbortSignal) {
    if (!base) throw new LinkError('apiMissing')
    const endpoint = new URL(base)
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)
    if (endpoint.protocol !== 'https:' && !(local && endpoint.protocol === 'http:')) {
        throw new LinkError('apiInsecure')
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
    if (response.status === 404) throw new LinkError('scriptUnavailable')
    if (!response.ok) throw new Error('Request failed')
    const data = await response.json()
    return { text: validText(data?.text), language: data?.language }
}
