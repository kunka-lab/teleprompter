// Adapted from VoicePrompter's matchWords and command conflict check, 2026-12-13.
export function clean(word: string) {
    return word.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]/gu, '')
}

const commands = {
    forward: ['kunka', 'кунка'],
    back: ['dash', 'дэш', 'деш'],
    restart: ['restart', 'рестарт'],
}

export class Matcher {
    private previous: string[] = []
    private words: string[]
    index = 0

    constructor(words: string[]) {
        this.words = words
    }

    seek(index: number) {
        this.index = index
        // Keep the last partial so a late final cannot undo a manual jump.
    }

    accept(text: string, final: boolean) {
        const spoken = text.trim().split(/\s+/).map(clean).filter(Boolean)
        let common = 0
        while (common < spoken.length && spoken[common] === this.previous[common]) common++
        this.previous = final ? [] : spoken

        if (spoken.length === 1) {
            for (const [action, aliases] of Object.entries(commands)) {
                if (!aliases.includes(spoken[0])) continue
                const nearby = this.words.slice(Math.max(0, this.index - 4), this.index + 10)
                if (!nearby.some(word => aliases.includes(word))) {
                    return final ? action : undefined
                }
            }
        }

        // Match new tokens in order, always taking the nearest script word.
        // Partial results may be revised, so don't rewind on corrections.
        for (const token of spoken.slice(common)) {
            const end = Math.min(this.index + 6, this.words.length)
            for (let cursor = this.index; cursor < end; cursor++) {
                if (this.words[cursor] !== token) continue
                if (token.length < 3 && cursor > this.index + 1) break
                this.index = cursor + 1
                break
            }
        }
        return undefined
    }
}
