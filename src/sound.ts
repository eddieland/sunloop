import { Ear, Seascape } from './hearing.ts'
// oxlint-disable-next-line import/default -- Vite supplies the URL of the bundled worklet.
import mixer from './mixer.ts?worker&url'
import type { Swim } from './swim.ts'

// The worklet keeps the sample clock off the draw thread. A non-secure
// local preview may lack worklets. Queue short, newly synthesised buffers
// there, using exactly the same instrument and controls.
export class Sound {
    context: AudioContext | null = null
    private node: AudioWorkletNode | null = null
    private readonly ear = new Ear()
    private ready = false
    private next = 0
    private fallback: Seascape | null = null
    active = false
    private async connect(ctx: AudioContext) {
        try {
            if ('audioWorklet' in ctx) {
                await ctx.audioWorklet.addModule(mixer)
                this.node = new AudioWorkletNode(ctx, 'sunloop', { numberOfInputs: 0, outputChannelCount: [2] })
                this.node.connect(ctx.destination)
            }
        } catch {
            this.node = null
        }
        this.ready = true
    }
    enable(on: boolean) {
        if (on === this.active) {
            return
        }
        this.active = on
        if (!on) {
            void this.context?.suspend()
        } else if (typeof AudioContext !== 'undefined') {
            if (!this.context) {
                this.context = new AudioContext()
                void this.connect(this.context)
            }
            void this.context.resume()
        }
    }
    update(s: Swim) {
        const ctx = this.context
        if (!this.active || !ctx || !this.ready) {
            return
        }
        const restart = s.clock.timeS < this.ear.seconds || s.seed !== this.ear.seed
        this.ear.read(s)
        if (this.node) {
            this.node.port.postMessage(this.ear, [])
            return
        }
        if (!this.fallback || restart) {
            this.fallback = new Seascape(ctx.sampleRate, s.seed)
        }
        if (this.next - ctx.currentTime > 0.065) {
            return
        }
        const buffer = ctx.createBuffer(2, 3072, ctx.sampleRate)
        this.fallback.render(this.ear, buffer.getChannelData(0), buffer.getChannelData(1))
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.connect(ctx.destination)
        this.next = Math.max(ctx.currentTime, this.next)
        source.start(this.next)
        this.next += buffer.duration
    }
}
