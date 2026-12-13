import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { locale, parseLink } from '../src/links.ts'

const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false, watch: null, preTransformRequests: false },
    optimizeDeps: { noDiscovery: true, include: [] },
})
after(() => vite.close())
const { loadLocale, localeNames, uiLocale } = await vite.ssrLoadModule('/src/i18n.ts')

test('Vite serves lazy translation catalogs as JavaScript modules', async () => {
    const entry = await vite.transformRequest('/src/i18n.ts')
    const catalog = await vite.transformRequest('/src/locales/ui-fr.json?import')
    assert.match(entry.code, /import\(["']\/src\/locales\/ui-fr\.json\?import["']\)/)
    assert.match(catalog.code, /export default/)
})

test('all UI catalogs cover the same UI keys and plural inputs', async () => {
    const readCatalog = async code => JSON.parse(await readFile(
        new URL(`../src/locales/ui-${code}.json`, import.meta.url), 'utf8',
    ))
    const keys = Object.keys(await readCatalog('en')).sort()
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
    for (const [, key] of html.matchAll(/data-i18n(?:-label|-placeholder)?="([^"]+)"/g)) {
        assert.ok(keys.includes(key), key)
    }

    const locales = ['en', 'es', 'de', 'fr', 'pt-BR', 'ru', 'uk', 'pl', 'et', 'it', 'ja']
    assert.deepEqual(Object.keys(localeNames), locales)
    for (const code of locales) {
        const catalog = await readCatalog(code)
        assert.deepEqual(Object.keys(catalog).sort(), keys, code)
        assert.ok(Object.values(catalog).every(value => typeof value === 'string' && value.trim()), code)
        const { locale, t } = await loadLocale(code)
        assert.equal(locale, code)
        assert.equal(t('startMic'), catalog.startMic)
        assert.match(t('wordCount', 3), /3/)
    }
    const polish = await loadLocale('pl')
    assert.equal(polish.t('wordCount', 2), '2 słowa')
    assert.equal(polish.t('wordCount', 5), '5 słów')
})

test('interface locale is independent of script language and defaults to English', async () => {
    const url = new URL('https://reader.example/?ui=pt-br&lang=ja#text=こんにちは')
    assert.equal(uiLocale(url.searchParams.get('ui')), 'pt-BR')
    assert.equal(locale(parseLink(url).language), 'ja')
    assert.equal(locale('pt'), 'pt-BR')
    assert.equal(locale('et'), '')
    assert.equal(uiLocale('et-EE'), 'et')
    assert.equal(uiLocale(null), 'en')
    assert.equal(uiLocale('invalid-'), 'en')
    assert.equal(uiLocale('xx'), 'en')
    assert.equal((await loadLocale(uiLocale(null))).t('startMic'), 'Turn on microphone')
})
