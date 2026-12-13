import type { Model } from 'vosk-browser'
import models from './models.json'

interface Events {
    onStatus(status: 'loading' | 'listening' | 'idle'): void
    onError(message: string): void
    onText(text: string, final: boolean): void
}

export class LocalSpeech {
    private context?: AudioContext
    private stream?: MediaStream
    private microphone?: AudioWorkletNode
    private model?: Model
    private timer?: number
    private cancelLoad?: () => void

    constructor(private events: Events) {}

    async start(language: string) {
        if (this.context) return
        const code = language.toLowerCase().split('-')[0]
        const model = Object.entries(models).find(([key]) => key === code)?.[1]
        if (!model) return this.events.onError('Для этого языка доступна ручная прокрутка.')
        if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
            return this.events.onError('Для микрофона откройте страницу по HTTPS или на localhost в современном браузере.')
        }

        this.events.onStatus('loading')
        let session: AudioContext | undefined
        try {
            const context = new AudioContext()
            session = context
            this.context = context
            const fail = (message: string) => {
                if (context !== this.context) return
                this.stop()
                this.events.onError(message)
            }
            const unavailable = () => fail('Не удалось запустить распознавание. Проверьте доступность языковой модели.')
            // Both operations must begin in the user gesture, especially on iOS.
            const resume = context.resume()
            const capture = navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } })
            const [stream] = await Promise.all([capture.then(stream => {
                if (this.context !== context) {
                    stream.getTracks().forEach(track => track.stop())
                } else {
                    this.stream = stream
                    stream.getAudioTracks()[0].onended = () => fail('Микрофон отключён.')
                }
                return stream
            }), resume])
            if (context !== this.context) return

            this.timer = window.setTimeout(unavailable, 120_000)
            const [{ Model }] = await Promise.all([
                import('vosk-browser'),
                context.audioWorklet.addModule('/microphone.js'),
            ])
            if (context !== this.context) return

            const engine = new Model(new URL('/models/' + model.name + '.tar.gz', location.origin).href, -1)
            this.model = engine
            engine.on('error', unavailable)
            await new Promise<void>((resolve, reject) => {
                this.cancelLoad = reject
                engine.on('load', event => event.event === 'load' && event.result ? resolve() : reject())
            })
            if (context !== this.context) return
            this.cancelLoad = undefined
            const recognizer = new engine.KaldiRecognizer(context.sampleRate)
            recognizer.on('error', unavailable)
            recognizer.on('partialresult', message => {
                if (context === this.context && message.event === 'partialresult') {
                    this.events.onText(message.result.partial, false)
                }
            })
            recognizer.on('result', message => {
                if (context === this.context && message.event === 'result') {
                    this.events.onText(message.result.text, true)
                }
            })

            const microphone = new AudioWorkletNode(context, 'microphone')
            this.microphone = microphone
            microphone.onprocessorerror = unavailable
            microphone.port.onmessage = ({ data }) => {
                if (context === this.context) recognizer.acceptWaveformFloat(data, context.sampleRate)
            }
            context.createMediaStreamSource(stream).connect(microphone)
            microphone.connect(context.destination)
            clearTimeout(this.timer)
            this.events.onStatus('listening')
        } catch (error) {
            if (session !== this.context) return
            this.stop()
            this.events.onError(error instanceof DOMException && error.name === 'NotAllowedError'
                ? 'Разрешите доступ к микрофону в настройках браузера.'
                : 'Не удалось включить микрофон или загрузить языковую модель.')
        }
    }

    stop() {
        clearTimeout(this.timer)
        this.microphone?.port.close()
        this.microphone?.disconnect()
        this.microphone = undefined
        this.stream?.getTracks().forEach(track => track.stop())
        this.stream = undefined
        void this.context?.close()
        this.context = undefined
        this.cancelLoad?.()
        this.cancelLoad = undefined
        if (this.model?.ready) {
            this.model.terminate()
        } else if (this.model) {
            // vosk-browser 0.0.8's terminate message calls model.delete() even
            // before a model exists. Abort the pending worker directly.
            this.model['worker'].terminate()
        }
        this.model = undefined
        this.events.onStatus('idle')
    }

    dispose() {
        this.stop()
    }
}
