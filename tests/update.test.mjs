import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildId } from '../src/update.ts'

const page = (js, css) => `<link rel="icon" href="/mark.svg">
<script type="module" crossorigin src="/assets/index-${js}.js"></script>
<link rel="stylesheet" crossorigin href="/assets/index-${css}.css">`

test('a build is identified by its hashed bundles, scripts and styles alike', () => {
    assert.equal(buildId(page('a', 'b')), buildId(page('a', 'b')))
    assert.notEqual(buildId(page('a', 'b')), buildId(page('c', 'b')))
    assert.notEqual(buildId(page('a', 'b')), buildId(page('a', 'c')))
    assert.equal(buildId('<script type="module" src="/src/main.ts"></script>'), '')
})
