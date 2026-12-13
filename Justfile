[group('command-center')]
quality: verify

[group('code-health')]
verify:
    npm test
    npm run build

[group('command-center')]
release-build:
    npm run models
    npm run build

[group('command-center')]
dev:
    npm run dev
