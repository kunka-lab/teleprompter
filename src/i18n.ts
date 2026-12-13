import { createInstance } from 'i18next'
import english from './locales/ui-en.json' with { type: 'json' }

export const localeNames = {
    en: 'English',
    es: 'Español',
    de: 'Deutsch',
    fr: 'Français',
    'pt-BR': 'Português (Brasil)',
    ru: 'Русский',
    uk: 'Українська',
    pl: 'Polski',
    et: 'Eesti',
    it: 'Italiano',
    ja: '日本語',
} as const

type UiLocale = keyof typeof localeNames
export type Message = keyof typeof english | 'wordCount'

const loaders = {
    es: () => import('./locales/ui-es.json', { with: { type: 'json' } }),
    de: () => import('./locales/ui-de.json', { with: { type: 'json' } }),
    fr: () => import('./locales/ui-fr.json', { with: { type: 'json' } }),
    'pt-BR': () => import('./locales/ui-pt-BR.json', { with: { type: 'json' } }),
    ru: () => import('./locales/ui-ru.json', { with: { type: 'json' } }),
    uk: () => import('./locales/ui-uk.json', { with: { type: 'json' } }),
    pl: () => import('./locales/ui-pl.json', { with: { type: 'json' } }),
    et: () => import('./locales/ui-et.json', { with: { type: 'json' } }),
    it: () => import('./locales/ui-it.json', { with: { type: 'json' } }),
    ja: () => import('./locales/ui-ja.json', { with: { type: 'json' } }),
} satisfies Record<Exclude<UiLocale, 'en'>, () => Promise<{ default: typeof english }>>

export function uiLocale(value: string | null) {
    try {
        const code = Intl.getCanonicalLocales(value ?? 'en')[0].split('-')[0]
        return (Object.keys(localeNames) as UiLocale[]).find(locale => locale.split('-')[0] === code) ?? 'en'
    } catch {
        return 'en'
    }
}

const translations = createInstance()
const initialized = translations.init({
    lng: 'en',
    fallbackLng: 'en',
    load: 'currentOnly',
    supportedLngs: Object.keys(localeNames),
    resources: { en: { translation: english } },
})

export async function loadLocale(locale: UiLocale) {
    await initialized
    if (locale !== 'en' && !translations.hasResourceBundle(locale, 'translation')) {
        try {
            const { default: messages } = await loaders[locale]()
            translations.addResourceBundle(locale, 'translation', messages)
        } catch {
            // Offline or an older build whose translation assets are unavailable.
            locale = 'en'
        }
    }
    const text = translations.getFixedT(locale)
    return { locale, t: (key: Message, count?: number) => text(key, { count }) }
}
