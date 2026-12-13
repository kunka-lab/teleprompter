import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Matcher, clean, scriptTokens } from '../src/speech.ts'

test('partial and final results advance once and tolerate skipped words', () => {
    const matcher = new Matcher(['все', 'это', 'было', 'все', 'снова'])
    matcher.accept('Всё', false)
    matcher.accept('Всё было!', false)
    assert.equal(matcher.index, 3)
    matcher.seek(0)
    matcher.accept('Всё было!', true)
    assert.equal(matcher.index, 0)
    assert.equal(clean('«Żółć!»'), 'żółć')
})

test('only an isolated final outside the current script triggers restart', () => {
    const matcher = new Matcher(['привет'])
    assert.equal(matcher.accept('restart', false), undefined)
    assert.equal(matcher.accept('restart', true), 'restart')
    assert.equal(matcher.accept('это restart', true), undefined)
    assert.equal(matcher.accept('рестарт', true), 'restart')
    const scripted = new Matcher(['начало', 'рестарт', 'конец'])
    assert.equal(scripted.accept('Рестарт', true), undefined)
    assert.equal(scripted.index, 2)
})

test('former navigation commands are ordinary script words', () => {
    for (const word of ['kunka', 'кунка', 'dash', 'дэш', 'деш']) {
        const matcher = new Matcher(['привет'])
        assert.equal(matcher.accept(word, true), undefined)
        assert.equal(matcher.index, 0)
        const scripted = new Matcher([word])
        assert.equal(scripted.accept(word, true), undefined)
        assert.equal(scripted.index, 1)
    }
})

test('Japanese speech follows unspaced script across transcript word boundaries', () => {
    const script = '次は、テレプロンプターです。'
    const tokens = scriptTokens(script, 'ja-JP')
    assert.equal(tokens.join(''), script)
    const matcher = new Matcher(tokens.map(clean).filter(Boolean), 'ja-JP')
    matcher.accept('次は テレ', false)
    assert.equal(matcher.index, 4)
    matcher.accept('次 は ﾃﾚﾌﾟﾛﾝﾌﾟﾀｰ です', true)
    assert.equal(matcher.index, 12)
})
