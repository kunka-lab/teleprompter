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
                    'static/NOTICE.txt', 'static/mark.svg', 'static/microphone.js',
                    'static/models/LICENSE.txt', 'src/main.ts', 'src/render.ts', 'src/speech.ts',
                    'src/style.css', 'src/vite-env.d.ts', 'src/localSpeech.ts', 'src/models.json',
                    'src/links.ts', 'tests/links.test.mjs', 'tests/matcher.test.mjs', 'tests/models_test.py',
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
                navigateFallbackAllowlist: [/^\/(?:index\.html|s\/[A-Za-z0-9_-]+)?(?:\?.*)?$/],
                globIgnores: ['models/**', '**/vosk-*.js'],
            },
            manifest: {
                name: 'Kunka Телесуфлёр',
                short_name: 'Kunka',
                theme_color: '#111114',
                background_color: '#111114',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                icons: [{ src: '/mark.svg', sizes: 'any', type: 'image/svg+xml' }],
            },
        }),
    ],
})
