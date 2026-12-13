import { defineConfig } from 'vite'
import { execFileSync } from 'node:child_process'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
    publicDir: 'static',
    plugins: [
        {
            name: 'reader-source',
            apply: 'build',
            generateBundle() {
                const sources = [
                    'LICENSE', 'README.md', 'Justfile', 'index.html', 'package.json',
                    'package-lock.json', 'tsconfig.json', 'vite.config.ts', 'scripts/models.py',
                    'static/NOTICE.txt', 'static/licenses/vosk-browser', 'static/mark.svg', 'static/microphone.js',
                    'static/models/LICENSE.txt', 'src/main.ts', 'src/render.ts', 'src/speech.ts',
                    'src/style.css', 'src/vite-env.d.ts', 'src/localSpeech.ts', 'src/models.json',
                    'src/i18n.ts', 'src/locales', 'src/links.ts', 'src/update.ts',
                    'tests/i18n.test.mjs', 'tests/links.test.mjs', 'tests/update.test.mjs', 'tests/matcher.test.mjs', 'tests/models_test.py',
                ]
                this.emitFile({
                    type: 'asset',
                    fileName: 'source.tar.gz',
                    source: execFileSync('tar', ['-czf', '-', ...sources], {
                        env: { ...process.env, COPYFILE_DISABLE: '1' },
                    }),
                })
            },
            transformIndexHtml(html) {
                return html.replace('https://github.com/kunka-lab/teleprompter', '/source.tar.gz')
            },
        },
        VitePWA({
            registerType: 'prompt',
            workbox: {
                // A new worker must not wait for every tab to close. It never reloads a page.
                skipWaiting: true,
                // Pages come from the network, so reopening the reader gets the latest build.
                // The precached page is the fallback; nothing with a link's text is stored.
                navigateFallback: null,
                directoryIndex: null,
                runtimeCaching: [{
                    urlPattern: ({ request, url, sameOrigin }) => sameOrigin && request.destination === 'script'
                        && /^\/assets\/ui-[a-zA-Z-]+-[\w-]+\.js$/.test(url.pathname),
                    handler: 'CacheFirst',
                    options: { cacheName: 'kunka-reader-translations', expiration: { maxEntries: 20 } },
                }, {
                    urlPattern: ({ request, url }) => request.mode === 'navigate'
                        && /^\/(?:index\.html|s\/[A-Za-z0-9_-]+)?$/.test(url.pathname),
                    handler: async ({ request }) => {
                        const abort = new AbortController()
                        const timer = setTimeout(() => abort.abort(), 3000)
                        try {
                            return await fetch(request, { signal: abort.signal })
                        } catch {
                            return await caches.match('/index.html', { ignoreSearch: true }) ?? Response.error()
                        } finally {
                            clearTimeout(timer)
                        }
                    },
                }],
                globIgnores: ['models/**', '**/vosk-*.js', 'assets/ui-*.js'],
            },
            manifest: {
                name: 'Kunka Teleprompter',
                short_name: 'Kunka',
                theme_color: '#0e0e0e',
                background_color: '#0e0e0e',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                icons: [{ src: '/mark.svg', sizes: 'any', type: 'image/svg+xml' }],
            },
        }),
    ],
})
