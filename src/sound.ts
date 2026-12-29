import { Ear, Seascape } from './hearing.ts'
// oxlint-disable-next-line import/default -- Vite supplies the URL of the bundled worklet.
import mixer from './mixer.ts?worker&url'
import type { Swim } from './swim.ts'

// Keep the sample clock off the drawing thread. Where worklets aren't
// available, queue short buffers built from the same 128-frame blocks.
export class Sound {
    context: AudioContext | null = null
    private node: AudioWorkletNode | null = null
    private readonly ear = new Ear()
    private clock: Swim['clock'] | null = null
    private output: GainNode | null = null
    private starting = false
    private readonly transfers: Transferable[] = []
    private ready = false
    private next = 0
    private fallback: Seascape | null = null
    private readonly queued = new Set<AudioBufferSourceNode>()
    private readonly left = new Float32Array(128)
    private readonly right = new Float32Array(128)
    active = false
    private async connect(ctx: AudioContext, output: GainNode) {
        try {
            if ('audioWorklet' in ctx) {
                await ctx.audioWorklet.addModule(mixer)
                this.node = new AudioWorkletNode(ctx, 'sunloop', { numberOfInputs: 0, outputChannelCount: [2] })
                this.node.connect(output)
            }
        } catch {
            this.node = null
        }
        this.ready = true
    }
    private clearQueue() {
        for (const source of this.queued) {
            source.stop()
            source.disconnect()
        }
        this.queued.clear()
        this.next = 0
    }
    enable(on: boolean) {
        if (on === this.active) {
            return
        }
        this.active = on
        if (!on) {
            this.clearQueue()
            this.node?.port.postMessage('hold', this.transfers)
            if (this.output && this.context) {
                this.output.gain.cancelScheduledValues(this.context.currentTime)
                this.output.gain.setValueAtTime(0, this.context.currentTime)
                void this.context.suspend()
            }
        } else if (typeof AudioContext !== 'undefined') {
            if (!this.context) {
                this.context = new AudioContext()
                this.output = this.context.createGain()
                this.output.gain.value = 0
                this.output.connect(this.context.destination)
                void this.connect(this.context, this.output)
            }
            // Resume in the gesture. Open the gain only after a fresh
            // snapshot, so a second start can't play the previous swim.
            this.starting = true
            void this.context.resume()
        }
    }
    update(s: Swim) {
        const ctx = this.context
        const output = this.output
        if (!this.active || !ctx || !output || !this.ready) {
            return
        }
        const gap = s.clock.timeS - this.ear.seconds
        const restart = s.clock !== this.clock || gap < 0 || s.seed !== this.ear.seed || (this.starting && gap > 0.1)
        this.clock = s.clock
        this.ear.read(s)
        if (restart) {
            this.node?.port.postMessage('reset', this.transfers)
            this.clearQueue()
            this.fallback = null
        }
        if (this.starting || restart) {
            const now = ctx.currentTime
            output.gain.cancelScheduledValues(now)
            output.gain.setValueAtTime(0, now)
            output.gain.linearRampToValueAtTime(1, now + 0.026)
            this.starting = false
        }
        if (this.node) {
            this.node.port.postMessage(this.ear, this.transfers)
            return
        }
        if (this.next - ctx.currentTime > 0.05) {
            return
        }
        this.fallback ??= new Seascape(ctx.sampleRate, s.seed)
        const blocks = Math.ceil((ctx.sampleRate * 0.05) / this.left.length)
        const buffer = ctx.createBuffer(2, blocks * this.left.length, ctx.sampleRate)
        for (let i = 0; i < buffer.length; i += this.left.length) {
            this.fallback.render(this.ear, this.left, this.right)
            buffer.copyToChannel(this.left, 0, i)
            buffer.copyToChannel(this.right, 1, i)
        }
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.connect(output)
        this.queued.add(source)
        source.addEventListener(
            'ended',
            () => {
                this.queued.delete(source)
            },
            { once: true },
        )
        this.next = Math.max(ctx.currentTime, this.next)
        source.start(this.next)
        this.next += buffer.duration
    }
}
