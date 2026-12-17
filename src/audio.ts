import { Vector3 } from 'three'
import type { Sound } from './pilgrim'

export class Soundscape {
  private ctx?: AudioContext
  private bus?: GainNode
  private wind?: GainNode
  private noise?: AudioBuffer
  private layers = new Map<string, { node: AudioBufferSourceNode; level: GainNode; pan: PannerNode }>()
  private nextForest = 0
  private nextNote = 0
  private bar = 0
  enabled = true
  volume = 0.56
  paused = false

  unlock() {
    if (!this.enabled) return
    if (!this.ctx) {
      const ctx = new AudioContext()
      this.ctx = ctx
      this.bus = ctx.createGain()
      this.bus.connect(ctx.destination)
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.wind = this.rustle(440, 0.09, 0)
      this.apply()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }
  apply() {
    if (!this.bus || !this.ctx) return
    const level = this.enabled && !this.paused ? this.volume : 0
    this.bus.gain.setTargetAtTime(level, this.ctx.currentTime, 0.04)
  }
  private rustle(freq: number, gain: number, duration: number, output: AudioNode = this.bus!) {
    const ctx = this.ctx!
    const source = ctx.createBufferSource()
    source.buffer = this.noise!
    const filter = ctx.createBiquadFilter(),
      level = ctx.createGain()
    filter.type = 'lowpass'
    filter.frequency.value = freq
    level.gain.value = gain
    source.connect(filter).connect(level).connect(output)
    source.loop = true
    source.start(ctx.currentTime, Math.random())
    if (duration) {
      level.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
      source.stop(ctx.currentTime + duration)
    }
    return level
  }
  // Fade one local loop per environment type and release its source on leaving the area.
  private ambience(id: string, pos: Vector3, freq: number, volume: number) {
    const ctx = this.ctx!
    let sound = this.layers.get(id)
    if (volume < 0.001) {
      if (sound) {
        sound.level.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
        sound.node.stop(ctx.currentTime + 0.55)
        this.layers.delete(id)
      }
      return
    }
    if (!sound) {
      const node = ctx.createBufferSource(),
        level = ctx.createGain(),
        pan = this.spatial(pos)
      const filter = ctx.createBiquadFilter()
      filter.frequency.value = freq
      node.buffer = this.noise!
      node.loop = true
      level.gain.value = 0
      node.connect(filter).connect(level).connect(pan)
      node.start(ctx.currentTime, Math.random())
      sound = { node, level, pan }
      this.layers.set(id, sound)
    }
    const { pan, level } = sound
    pan.positionX.setTargetAtTime(pos.x, ctx.currentTime, 0.1)
    pan.positionY.setTargetAtTime(pos.y, ctx.currentTime, 0.1)
    pan.positionZ.setTargetAtTime(pos.z, ctx.currentTime, 0.1)
    level.gain.setTargetAtTime(volume, ctx.currentTime, 0.21)
  }
  private tone(
    freq: number,
    volume: number,
    duration: number,
    delay = 0,
    bend = 1,
    output: AudioNode = this.bus!,
  ) {
    const ctx = this.ctx!
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    const start = ctx.currentTime + delay
    osc.frequency.setValueAtTime(freq, start)
    osc.frequency.exponentialRampToValueAtTime(freq * bend, start + duration)
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(volume, start + 0.013)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(gain).connect(output)
    osc.start(start)
    osc.stop(start + duration)
  }
  private spatial(pos: Vector3) {
    const p = this.ctx!.createPanner()
    p.distanceModel = 'inverse'
    p.refDistance = 2.2
    p.rolloffFactor = 1.16
    p.positionX.value = pos.x
    p.positionY.value = pos.y
    p.positionZ.value = pos.z
    p.connect(this.bus!)
    return p
  }
  listen(pos: Vector3, yaw: number) {
    if (!this.ctx) return
    const l = this.ctx.listener
    l.positionX.value = pos.x
    l.positionY.value = pos.y + 1.48
    l.positionZ.value = pos.z
    l.forwardX.value = -Math.sin(yaw)
    l.forwardZ.value = -Math.cos(yaw)
  }
  at(
    name: 'caw' | 'flap' | 'bell' | 'swing' | 'clang' | 'hit' | 'step' | 'death' | 'crackle' | 'splash',
    pos: Vector3,
  ) {
    if (!this.enabled || !this.ctx || this.paused) return
    const out = this.spatial(pos)
    if (name === 'caw') {
      const hz = 365 + Math.random() * 178
      for (const h of [1, 2.04, 3.07, 3.87]) this.tone(hz * h, 0.06 / h, 0.43, 0, 0.59, out)
      this.rustle(hz * 3, 0.11, 0.39, out)
    } else if (name === 'bell') {
      for (const [h, length] of [
        [1, 8],
        [1.004, 7],
        [1.52, 6],
        [2.13, 5],
        [2.72, 4],
        [4.38, 3],
        [6.2, 2],
        [8.45, 1],
      ]) {
        this.tone(131 * h, 0.155 / h, length, 0, 0.998, out)
      }
      this.rustle(3810, 0.27, 0.121, out)
    } else if (name === 'clang') {
      for (const hz of [1289, 2057, 3541]) this.tone(hz, 0.087, 0.69, 0, 0.99, out)
      this.rustle(6200, 0.17, 0.086, out)
    } else if (name === 'flap') {
      this.rustle(941, 0.146, 0.184, out)
    } else if (name === 'crackle') {
      this.rustle(3400, 0.082, 0.086, out)
      this.tone(770, 0.031, 0.032, 0, 0.38, out)
    } else if (name === 'swing' || name === 'splash') {
      this.rustle(name === 'splash' ? 3200 : 1650, 0.26, 0.32, out)
    } else {
      this.tone(name === 'step' ? 144 : 211, 0.165, name === 'death' ? 0.92 : 0.17, 0, 0.34, out)
      this.rustle(951, name === 'step' ? 0.11 : 0.45, 0.24, out)
    }
  }
  play = (name: Sound) => {
    if (!this.enabled || !this.ctx || this.paused) return
    if (name === 'swing') this.rustle(1700, 0.3, 0.26)
    else if (name === 'splash') this.rustle(3420, 0.124, 0.3)
    else if (name === 'chime') {
      const hz = 587.33
      for (const harmonic of [1, 2.01, 2.99, 4.21]) {
        this.tone(hz * harmonic, 0.24 / harmonic, 5.5 / harmonic)
        this.tone(hz * harmonic + 1.4, 0.066 / harmonic, 4 / harmonic, 0.061)
      }
    } else if (name === 'stone' || name === 'wood' || name === 'land') {
      const wood = name === 'wood'
      this.rustle(wood ? 820 : 1460, name === 'land' ? 0.53 : 0.238, 0.19)
      this.tone((wood ? 192 : 108) + Math.random() * 17, 0.097, 0.14, 0, 0.5)
      if (wood && Math.random() > 0.72) this.tone(389, 0.032, 0.28, 0, 0.53)
    } else if (name === 'fall') this.tone(291, 0.12, 0.52, 0, 0.31)
    else if (name === 'rope') this.tone(183, 0.06, 0.51, 0, 1.6)
    else this.rustle(name === 'water' ? 2360 : 1850, 0.17, name === 'water' ? 1.23 : 0.39)
  }
  update(t: number, p: Vector3, falls: { impact: Vector3 }[], raft: Vector3, rain: number) {
    if (!this.ctx || !this.enabled || this.paused) return
    const s = -p.z
    const waterfall = falls.reduce((a, b) =>
      p.distanceToSquared(a.impact) < p.distanceToSquared(b.impact) ? a : b,
    ).impact
    const river = new Vector3(0, 9.68, -122)
    const near = (source: Vector3, range: number) => Math.max(0, 1 - p.distanceTo(source) / range)
    this.wind!.gain.setTargetAtTime(
      0.074 + 0.035 * Math.sin(t * 0.56) + 0.057 * rain,
      this.ctx.currentTime,
      0.2,
    )
    this.ambience('falls', waterfall, 2150, 0.49 * near(waterfall, 19))
    this.ambience('current', river, 760, (0.38 + 0.14 * Math.sin(t * 1.7)) * near(river, 18))
    this.ambience('wake', raft, 1720, (0.14 + 0.054 * Math.sin(t * 5)) * near(raft, 6))
    this.ambience('rain', p, 5250, 0.08 * rain)
    if (this.ctx.currentTime > this.nextForest && s < 135) {
      this.nextForest = this.ctx.currentTime + 4 + Math.random() * 8
      const out = this.spatial(p.clone().add(new Vector3(Math.random() > 0.5 ? 5 : -5, 4, -3)))
      this.tone(1640, 0.038, 0.26, 0, 1.36, out)
      this.tone(1950, 0.033, 0.27, 0.21, 0.77, out)
      this.rustle(2470, 0.044, 0.85, out)
    }
    if (this.ctx.currentTime < this.nextNote) return
    const notes = [
      293.66, 440, 523.25, 587.33, 440, 392, 329.63, 293.66, 220, 293.66, 392, 440, 329.63, 293.66, 220, 196,
    ]
    const note = notes[this.bar % notes.length]
    this.tone(note, 0.082, 3)
    this.tone(note * 2.002, 0.031, 1.43, 0.025)
    this.tone(note, 0.025, 3.3, 0.34)
    if (this.bar % 4 === 0) this.tone(146.83, 0.064, 4.64)

    this.nextNote = this.ctx.currentTime + (this.bar % 4 === 3 ? 2.76 : 0.9)
    this.bar++
  }
}
