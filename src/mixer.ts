import { Seascape } from './hearing.ts'
import type { Ear } from './hearing.ts'

// AudioWorkletGlobalScope is separate from the DOM in the main bundle.
declare const sampleRate: number
declare class AudioWorkletProcessor {
    readonly port: MessagePort
}
declare function registerProcessor(name: string, processor: typeof AudioWorkletProcessor): void

class Mixer extends AudioWorkletProcessor {
    ear: Ear | null = null
    sea: Seascape | null = null
    constructor() {
        super()
        this.port.addEventListener('message', (event: MessageEvent<Ear | 'reset' | 'hold'>) => {
            const next = event.data
            if (next === 'hold' || next === 'reset') {
                this.ear = null
                if (next === 'reset') {
                    this.sea = null
                }
                return
            }
            this.sea ??= new Seascape(sampleRate, next.seed)
            this.ear = next
        })
        this.port.start()
    }
    process(_inputs: Float32Array[][], outputs: Float32Array[][]) {
        const left = outputs[0]?.[0]
        const right = outputs[0]?.[1]
        if (this.ear && left && right) {
            this.sea?.render(this.ear, left, right)
        }
        return true
    }
}
registerProcessor('sunloop', Mixer)
