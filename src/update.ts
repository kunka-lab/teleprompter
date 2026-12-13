/** The hashed bundle names referenced by a page identify its build. Empty on the dev server. */
export function buildId(html: string) {
    return [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]).sort().join(' ')
}

/**
 * Calls `onNewBuild` when the server has another build than this page. It only reports:
 * reloading is left to the user, so a script being read is never interrupted.
 */
export function watchBuild(onNewBuild: () => void) {
    // Read before any dynamic import adds its own preload links.
    const current = buildId(document.documentElement.outerHTML)
    async function check() {
        if (!current || document.visibilityState !== 'visible') return
        try {
            // The query keeps the request away from the service worker's precache.
            const response = await fetch('/index.html?build-check', { cache: 'no-store' })
            const latest = response.ok ? buildId(await response.text()) : ''
            if (latest && latest !== current) onNewBuild()
        } catch { /* Offline: try again later. */ }
    }
    document.addEventListener('visibilitychange', check)
    setInterval(check, 15 * 60_000)
    void check()
    return check
}
