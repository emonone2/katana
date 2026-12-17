import R from '@dimforge/rapier3d-compat'
import { V, clamp, shade } from './art'
import { buildCourse, inFloor } from './course'
import { createView } from './view'
import { traveler } from './traveler'
import { pilgrim, step } from './pilgrim'
import { Soundscape } from './audio'

export type Mode = 'playing' | 'pause' | 'won' | 'settings'
export type HUD = {
  mode: Mode
  stage: number
  hint: string
  action: boolean
  fall: boolean
  guide: boolean
  quality: number
  sound: boolean
  volume: number
}
export async function start(canvas: HTMLCanvasElement, report: (hud: HUD) => void) {
  await R.init()
  const view = await createView(canvas)
  const world = new R.World(V(0, -19.8, 0))
  const course = buildCourse(view.scene, world)
  const audio = new Soundscape()
  const actor = traveler(view.scene)
  const player = pilgrim(world, course, audio.play)
  const keys = new Set<string>(),
    stick = V()
  const footprints = Array.from({ length: 32 }, () => {
    const mark = shade(view.scene, 0, 0, 0, 0.17, 0.32, 0.45)
    mark.visible = false
    return mark
  })
  const touch = matchMedia('(pointer:coarse),(max-width:660px)').matches
  let foot = 0,
    mode: Mode = 'playing',
    movedAt = Infinity,
    dirty = true,
    lookPointer = -1
  let jump = false,
    interact = false,
    then = 0,
    accumulator = 0,
    snap = true
  let previous = ''
  function hud() {
    let hint = player.hint()
    if (touch && player.pose().hang && hint) hint = 'Push forward to climb'
    const data = {
      stage: player.stage,
      mode,
      hint,
      action: player.nearby() >= 0,
      fall: player.dead,
      guide: player.time < movedAt + 4,
      quality: view.quality,
      sound: audio.enabled,
      volume: audio.volume,
    }
    const next = JSON.stringify(data)
    if (previous !== next) {
      report(data)
      previous = next
    }
  }
  function release() {
    keys.clear()
    stick.set(0, 0, 0)
    jump = interact = false
    lookPointer = -1
  }
  function setMode(value: Mode) {
    mode = value
    audio.paused = value === 'pause' || value === 'settings'
    audio.apply()
    release()
    hud()
  }
  function pause() {
    if (mode === 'playing') setMode('pause')
    else if (mode === 'settings') setMode('pause')
    else if (mode === 'pause') setMode('playing')
  }
  function restart(id: number) {
    player.spawn(id)
    movedAt = id ? 0 : Infinity
    view.recenter()
    snap = true
    if (id === 0) footprints.forEach((o) => (o.visible = false))
    setMode('playing')
  }
  function key(code: string, pressed: boolean) {
    if (!pressed) {
      keys.delete(code)
      return
    }
    if (code === 'Escape') {
      pause()
      return
    }
    if (mode !== 'playing') return
    keys.add(code)
    if (code === 'Space') jump = true
    if (code === 'KeyE') interact = true
    if (code === 'KeyR') view.recenter()
  }
  const handle = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (mode === 'playing' && e.code === 'Space') e.preventDefault()
    audio.unlock()
    key(e.code, true)
  }
  window.addEventListener('keydown', handle)
  window.addEventListener('keyup', (e) => key(e.code, false))
  window.addEventListener('pointerdown', () => audio.unlock(), { capture: true })
  window.addEventListener('blur', () => {
    if (mode === 'playing') setMode('pause')
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'playing') setMode('pause')
  })
  let lx = 0,
    ly = 0
  canvas.onpointerdown = (e) => {
    if (mode !== 'playing') return
    canvas.setPointerCapture(e.pointerId)
    lookPointer = e.pointerId
    lx = e.clientX
    ly = e.clientY
  }
  canvas.onpointermove = (e) => {
    if (lookPointer !== e.pointerId) return
    view.orbit(e.clientX - lx, e.clientY - ly)
    lx = e.clientX
    ly = e.clientY
  }
  canvas.onlostpointercapture = () => (lookPointer = -1)
  canvas.onwheel = (e) => {
    if (mode === 'playing') view.scale(e.deltaY * 0.001)
  }
  canvas.ondblclick = view.recenter
  canvas.oncontextmenu = (e) => e.preventDefault()
  function input() {
    const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b))
    const move = V(axis('KeyD', 'KeyA'), 0, axis('KeyS', 'KeyW')).add(stick).clampLength(0, 1)
    move.applyAxisAngle(V(0, 1, 0), view.yaw)
    if (move.lengthSq() > 0.02 && movedAt === Infinity) movedAt = player.time
    return {
      move,
      jump,
      interact,
      run: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      duck: keys.has('KeyC'),
    }
  }
  function update() {
    const before = player.standing
    const wasDead = player.dead
    player.tick(input())
    jump = interact = false
    if (wasDead && !player.dead) {
      snap = true
      view.recenter()
    }
    const f = player.standing
    if (f !== before && f?.kind === 'lift') audio.play('rope')
    if (actor.update(player.time, step, player.pose())) {
      audio.play(f?.kind === 'wood' ? 'wood' : 'stone')
      if (f?.kind === 'snow') {
        const mark = footprints[foot % footprints.length]
        mark.position.copy(player.pos)
        mark.position.x += foot % 2 ? 0.107 : -0.107
        mark.position.y = f.y + 0.016
        mark.visible = true
        foot++
      }
    }
    if (player.complete) setMode('won')
  }
  function render(dt: number) {
    const p = player.pos
    actor.root.position.copy(p)
    actor.root.rotation.y = player.facing
    const floor = course.floors.find((f) => f.y <= p.y + 0.05 && inFloor(f, p))
    actor.shadow.visible = !!floor
    if (floor) {
      actor.shadow.position.set(p.x, floor.y + 0.017, p.z)
      actor.shadow.material.opacity = clamp(0.88 - 0.39 * (p.y - floor.y), 0, 0.84)
    }
    view.draw(dt, player.time, p, course, snap)
    snap = dirty = false
  }
  function frame(now: number) {
    const dt = Math.min(0.1, (now - then) / 1000)
    then = now
    if (mode === 'playing') {
      accumulator += dt
      while (accumulator >= step) {
        update()
        accumulator -= step
      }
      audio.update(player.time, -player.pos.z)
      hud()
      dirty = true
    }
    if (dirty) render(dt)
    requestAnimationFrame(frame)
  }
  window.addEventListener('resize', () => (dirty = true))
  update()
  render(step)
  requestAnimationFrame(frame)
  return {
    setMode,
    restart,
    pause,
    key,
    stick,
    hud,
    quality(q: number) {
      view.setQuality(q)
      dirty = true
      hud()
    },
    sound() {
      audio.enabled = !audio.enabled
      audio.unlock()
      audio.apply()
      hud()
    },
    volume(v: number) {
      audio.volume = v
      audio.enabled = v > 0
      audio.unlock()
      audio.apply()
      hud()
    },
  }
}
export type Game = Awaited<ReturnType<typeof start>>
