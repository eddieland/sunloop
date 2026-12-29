import { Bearing } from './acoustics.ts'
import { ease } from './bay.ts'
import { face } from './grip.ts'
import { course, reprieve, tide } from './pace.ts'
import { Passage } from './passage.ts'
import type { Swim } from './swim.ts'

// Snapshot shared by the audio thread and the offline render. Keep both
// clocks. Local noises keep moving during a hold, the tide cues wait.
export class Ear {
    seed = 0
    seconds = 0
    time = 0
    water = 0
    depth = 0
    swell = 1
    work = 0
    splash = 0
    turns = 0
    breath = 0
    pulse = 0
    gasp = 0
    ring = 0
    bell = 0
    kite = 0
    tries = 0
    leg = 0
    holding = false
    visible = false
    clarity = 0
    readonly mast = new Bearing()
    readonly bellAt = new Bearing()
    readonly line = new Bearing()
    readonly target = new Bearing()
    readonly contact = new Bearing()
    readonly wheel = new Bearing()
    readonly pier = new Bearing()
    readonly paper = new Bearing()
    readonly beach = new Bearing()
    readonly birds = [new Bearing(), new Bearing(), new Bearing()]
    readonly east = new Bearing()
    readonly west = new Bearing()
    readonly passing = new Bearing()
    // Private tracking stays on the main thread when posted to the worklet.
    readonly #path = new Passage()
    #chime = -10
    #targetX = 0
    #targetY = 0
    #targetZ = 0
    #x = 0
    #y = 0
    #z = 0
    tension = 0
    age = 0
    cut = 0
    surface = 0
    lift = 0
    vertical = 0
    speed = 0
    width = 0
    drive = 0
    side = 0
    yaw = 0
    air = 1
    bpm = 0
    read(s: Swim) {
        const continuous = this.seed === s.seed && this.seconds <= s.clock.timeS && s.clock.timeS - this.seconds < 0.25
        if (!continuous) {
            this.#chime = -10
        }
        this.seed = s.seed
        this.seconds = s.clock.timeS
        this.time = s.time
        this.surface = s.surface
        this.lift = s.y + s.cycle.lift - this.surface
        this.water = 1 - ease(this.lift, 0.032, 0.232)
        this.depth = Math.max(0, this.surface - s.y)
        this.vertical = s.vy
        this.speed = Math.hypot(s.vx, s.vz)
        this.width = s.cycle.width
        this.drive = s.cycle.drive
        this.side = s.cycle.lateral
        this.yaw = s.yaw
        this.air = s.air
        this.bpm = s.bpm
        this.swell = s.swell
        this.work = s.effort
        this.splash = s.cycle.splash
        this.turns = s.cycle.turns
        this.breath = s.breath
        this.pulse = this.seconds - s.beatAt
        this.gasp = this.seconds - s.gasp
        this.ring = this.seconds - s.chime
        this.bell = this.seconds - s.rang
        this.kite = s.attached === 'kite' ? this.seconds - s.arrived : -1
        this.mast.at(s, s.shipX, s.shipY + 2.7, s.shipZ, 9)
        this.pier.at(s, s.pierX, s.pierY, s.pierZ, 3)
        this.bellAt.at(s, s.bellX, s.bellY + 0.35, s.bellZ, 6)
        this.line.at(s, s.bellX - 6 * Math.sin(s.lineAngle), s.bellY - 6 * Math.cos(s.lineAngle), s.bellZ, 10)
        const paid = ease(this.seconds - s.began.kite, 0, reprieve.kite)
        this.paper.at(s, s.kiteX + 6.64 + Math.sin(this.seconds) * 1.4, 8.08 + 5 * paid, s.kiteZ + 4 + 8 * paid, 18)
        this.wheel.at(s, face.x, face.y, face.z, 2.4)
        this.beach.at(s, 3, 1.3, 25, 23)
        for (const [i, bird] of this.birds.entries()) {
            const away = Math.max(0, s.time - tide.offWatch - i * course.pairS)
            bird.at(
                s,
                i * 6 - 5 + 3 * Math.sin(this.seconds * 0.17) - away * 3.8,
                5 + Math.cos(this.seconds * 0.71 + i) + away * 0.42,
                -14 - i + away,
                26,
            )
        }
        // Freeze the contact in world space. The next goal can be across
        // the bay on the very next tick.
        if (s.chime !== this.#chime) {
            this.#chime = s.chime
            // A display frame may skip right over the scoring tick.
            const previous = continuous && this.ring > 0
            this.#x = previous ? this.#targetX : s.targetX
            this.#y = previous ? this.#targetY : s.targetY
            this.#z = previous ? this.#targetZ : s.targetZ
            this.leg = s.leg
        }
        this.#targetX = s.targetX
        this.#targetY = s.targetY
        this.#targetZ = s.targetZ
        this.contact.at(s, this.#x, this.#y, this.#z, 4.5)
        this.target.at(s, s.targetX, s.targetY, s.targetZ, 1.75)
        this.visible = s.showRing
        this.holding = s.holding
        this.east.at(s, 146, -90, -109, 95)
        this.west.at(s, -173, -71, -137, 110)
        const path = this.#path
        path.at(s)
        this.clarity = path.clarity
        this.passing.at(s, path.x, path.y, path.z, 75)
        this.tension = s.hand.tension
        this.age = s.hand.age
        this.tries = s.hand.tries
        this.cut = s.hand.cut
        return this
    }
}
