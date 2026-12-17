import type { Sound } from './pilgrim'

export class Soundscape {
  private ctx?: AudioContext
  private bus?: GainNode
  private wind?: GainNode
  private noise?: AudioBuffer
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
  private rustle(freq: number, gain: number, duration: number) {
    const ctx = this.ctx!
    const source = ctx.createBufferSource()
    source.buffer = this.noise!
    const filter = ctx.createBiquadFilter(),
      level = ctx.createGain()
    filter.type = 'lowpass'
    filter.frequency.value = freq
    level.gain.value = gain
    source.connect(filter).connect(level).connect(this.bus!)
    source.loop = true
    source.start(ctx.currentTime, Math.random())
    if (duration) {
      level.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
      source.stop(ctx.currentTime + duration)
    }
    return level
  }
  private tone(freq: number, volume: number, duration: number, delay = 0, bend = 1) {
    const ctx = this.ctx!
    const osc = ctx.createOscillator(),
      gain = ctx.createGain()
    const start = ctx.currentTime + delay
    osc.frequency.setValueAtTime(freq, start)
    osc.frequency.exponentialRampToValueAtTime(freq * bend, start + duration)
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(volume, start + 0.013)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(gain).connect(this.bus!)
    osc.start(start)
    osc.stop(start + duration)
  }
  play = (name: Sound) => {
    if (!this.enabled || !this.ctx || this.paused) return
    if (name === 'bell' || name === 'chime') {
      const hz = name === 'bell' ? 164.81 : 587.33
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
  update(t: number, s: number) {
    if (!this.ctx || !this.enabled || this.paused) return
    const near = Math.exp(-Math.abs(s - 11) * 0.14) + Math.exp(-Math.abs(s - 123) * 0.1)
    this.wind!.gain.setTargetAtTime(
      0.087 + 0.04 * Math.sin(t * 0.56) + 0.22 * near,
      this.ctx.currentTime,
      0.24,
    )
    if (this.ctx.currentTime < this.nextNote) return
    const notes = [
      293.66, 440, 523.25, 587.33, 440, 392, 329.63, 293.66, 220, 293.66, 392, 440, 329.63, 293.66, 220, 196,
    ]
    const note = notes[this.bar % notes.length]
    this.tone(note, 0.082, 3)
    this.tone(note * 2.002, 0.031, 1.43, 0.025)
    this.tone(note, 0.025, 3.3, 0.34)
    if (this.bar % 4 === 0) this.tone(146.83, 0.064, 4.64)
    if (this.bar % 9 === 3) for (let j = 0; j < 3; j++) this.tone(1820 + j * 60, 0.014, 0.21, j * 0.231, 1.59)
    this.nextNote = this.ctx.currentTime + (this.bar % 4 === 3 ? 2.76 : 0.9)
    this.bar++
  }
}
