import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Matcher, clean } from '../src/speech.ts'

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

test('only an isolated final outside the current script triggers a command', () => {
    const matcher = new Matcher(['начало', 'кунка', 'конец'])
    assert.equal(matcher.accept('Кунка', true), undefined)
    assert.equal(matcher.index, 2)
    assert.equal(matcher.accept('dash', false), undefined)
    assert.equal(matcher.accept('dash', true), 'back')
    assert.equal(matcher.accept('это restart', true), undefined)
    assert.equal(matcher.accept('рестарт', true), 'restart')
    assert.equal(new Matcher(['привет']).accept('kunka', true), 'forward')
})
