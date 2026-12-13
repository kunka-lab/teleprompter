// Adapted from VoicePrompter's matchWords and command conflict check, 2026-12-13.
export function clean(word: string) {
    return word.normalize('NFKC').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]/gu, '')
}

function isJapanese(language?: string) {
    return language?.toLowerCase().split('-')[0] === 'ja'
}

export function scriptTokens(text: string, language?: string) {
    const words = text.trim().split(/(\s+)/)
    if (!isJapanese(language)) return words
    // Vosk and a written script can put word boundaries in different places.
    // Keep CJK characters separately and preserve Latin words and original spacing.
    return words.flatMap(word => word.split(/([\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}][\p{M}ﾞﾟ]*)/u).filter(Boolean))
}

const restartWords = ['restart', 'рестарт']

export class Matcher {
    private previous: string[] = []
    private words: string[]
    private language?: string
    index = 0

    constructor(words: string[], language?: string) {
        this.words = words
        this.language = language
    }

    seek(index: number) {
        this.index = index
        // Keep the last partial so a late final cannot undo a manual jump.
    }

    accept(text: string, final: boolean) {
        const spoken = scriptTokens(text, this.language).map(clean).filter(Boolean)
        let common = 0
        while (common < spoken.length && spoken[common] === this.previous[common]) common++
        this.previous = final ? [] : spoken

        if (spoken.length === 1 && restartWords.includes(spoken[0])) {
            const nearby = this.words.slice(Math.max(0, this.index - 4), this.index + 10)
            if (!nearby.some(word => restartWords.includes(word))) {
                return final ? 'restart' : undefined
            }
        }

        // Match new tokens in order, always taking the nearest script word.
        // Partial results may be revised, so don't rewind on corrections.
        const japanese = isJapanese(this.language)
        for (let offset = common; offset < spoken.length; offset++) {
            const token = spoken[offset]
            const end = Math.min(this.index + 6, this.words.length)
            for (let cursor = this.index; cursor < end; cursor++) {
                if (this.words[cursor] !== token) continue
                if (token.length < 3 && cursor > this.index + 1) {
                    if (!japanese || !spoken[offset + 1]) break
                    if (this.words[cursor + 1] !== spoken[offset + 1]) continue
                }
                this.index = cursor + 1
                break
            }
        }
        return undefined
    }
}
