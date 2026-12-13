import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fetchScript, LinkError, locale, parseLink } from '../src/links.ts'

const link = path => parseLink(new URL(path, 'https://reader.example'))

test('fragment text is decoded once; query language overrides the fragment', () => {
    const text = '<b>Łódź</b> + 100% & #\nПривет'
    assert.deepEqual(link('/?lang=pl#text=' + encodeURIComponent(text) + '&lang=ru'), {
        kind: 'text', text, language: 'pl',
    })
    assert.equal(link('/#text=hello+there&lang=en-GB').text, 'hello there')
    assert.deepEqual(link('/?lang=uk'), { kind: 'form', language: 'uk' })
    assert.equal(locale('PL-pl'), 'pl-PL')
    assert.equal(locale('en-GB'), 'en-US')
    for (const value of ['xx', 'ru-', undefined, 7]) assert.equal(locale(value), '')
})

test('rejects broken, duplicate, empty and oversized text or malformed share IDs', () => {
    for (const path of ['/#text=%C3', '/#text=%', '/#text=a&text=b', '/#text=+', '/#text=' + 'a'.repeat(100001), '/s/a%2Fb', '/s/']) {
        assert.throws(() => link(path), LinkError)
    }
})

test('share links fetch only the API payload and suppress credentials, referrers and caching', async t => {
    const share = link('/s/abc_123-X#text=ignored')
    assert.deepEqual(share, { kind: 'share', id: 'abc_123-X', language: null })
    const signal = new AbortController().signal
    const request = t.mock.method(globalThis, 'fetch', async () => Response.json({
        text: 'Текст', language: 'ru', owner: 'ignored',
    }))
    await assert.rejects(fetchScript(undefined, share.id, signal), LinkError)
    assert.equal(request.mock.callCount(), 0)
    const read = () => fetchScript('https://api.example/api/', share.id, signal)
    assert.deepEqual(await read(), { text: 'Текст', language: 'ru' })
    const [url, options] = request.mock.calls[0].arguments
    assert.equal(url.href, 'https://api.example/api/public/teleprompter/scripts/abc_123-X')
    assert.deepEqual(options, { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error', signal })
    request.mock.mockImplementation(async () => new Response(null, { status: 404 }))
    await assert.rejects(read(), LinkError)
    request.mock.mockImplementation(async () => Response.json({ text: 10 }))
    await assert.rejects(read(), LinkError)
})
