import { temple } from './temple'
import { crates } from './crates'
import { wildlife } from './life'
import { surfaces } from './surfaces'
import { relics } from './shrine'
import { guards } from './guards'
import { braziers } from './path'
import { flock } from './flock'
import R from '@dimforge/rapier3d-compat'
import { V, clamp } from './art'
import { bells, buildCourse, inFloor } from './course'
import { createView } from './view'
import { traveler } from './traveler'
import { pilgrim, step } from './pilgrim'
import { particles } from './waterfall'
import { Soundscape } from './audio'

export type Mode = 'playing' | 'pause' | 'won' | 'settings'
export type HUD = {
  mode: Mode
  seals: number
  blessed: boolean
  lighting: number
  weather: number
  hp: number
  enemy: number
  blocking: boolean
  hurt: boolean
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
  const fx = particles(view.scene)
  const fires = braziers(view.scene)
  const charms = relics(view.scene)
  const birds = flock(view.scene, audio)
  const actor = traveler(view.scene)
  // Route sound and AI hearing through the same swing event.
  const player = pilgrim(
    world,
    course,
    (name) => {
      if (name === 'swing' || name === 'combo' || name === 'heavy' || name === 'counter') {
        audio.at(name, actor.root.position)
        rivals.disturb(actor.root.position, 5)
      } else audio.play(name)
    },
    actor.sword.swing,
  )
  const rivals = guards(view.scene, world, player, actor, audio, fx.emit)
  const keys = new Set<string>(),
    stick = V()
  const shrine = temple(view.scene, course, audio, fx.emit)
  const props = crates(view.scene, course, audio, fx.emit)
  const tracks = surfaces(view.scene, course, audio, fx.emit)
  const fauna = wildlife(view.scene, audio, view.camera)
  const touch = matchMedia('(pointer:coarse),(max-width:660px)').matches
  let mode: Mode = 'playing',
    movedAt = Infinity,
    dirty = true,
    lookPointer = -1
  let heavy = false
  let attack = false
  let jump = false,
    interact = false,
    then = 0,
    accumulator = 0,
    snap = true
  let previous = ''
  function hud() {
    const item = shrine.nearby(player)
    let hint = shrine.message(player.time) || item?.label || player.hint() || charms.message(player.time)
    if (touch && player.pose().hang && hint) hint = 'Push forward to climb'
    const data = {
      seals: charms.count,
      blessed: player.blessed,
      stage: player.stage,
      hp: player.health,
      enemy: rivals.target?.hp ?? 0,
      blocking: player.guard,
      hurt: player.stunned > 0,
      mode,
      hint,
      action: !!item || player.nearby() >= 0,
      fall: player.dead,
      guide: player.time < movedAt + 4,
      quality: view.quality,
      weather: view.weather.weather,
      lighting: view.weather.lighting,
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
    jump = interact = heavy = attack = false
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
    actor.resetPose()
    rivals.reset(id === 0)
    if (!id) {
      charms.reset()
      props.reset()
      shrine.reset()
    }
    movedAt = id ? 0 : Infinity
    view.recenter()
    snap = true
    if (id === 0) tracks.reset()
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
    if (code === 'KeyG') heavy = attack = true
    if (code === 'KeyF') attack = true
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
      attack,
      heavy,
      side: Math.sign(axis('KeyD', 'KeyA') + stick.x),
      block: keys.has('KeyQ'),
      focus:
        player.nearby() === -1 && rivals.target && player.pos.distanceTo(rivals.target.pos) < 2.7
          ? rivals.target.pos
          : undefined,
      run: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      duck: keys.has('KeyC'),
    }
  }
  function update() {
    const before = player.standing
    const wasDead = player.dead
    const item = interact && !actor.sword.swing.active && shrine.nearby(player)
    if (item) {
      item.use()
      interact = false
      actor.reach()
      rivals.disturb(player.pos, 4)
    }
    player.tick(input())
    shrine.update(player, step, view.weather.night)
    audio.listen(player.pos, view.yaw)
    fires(player.time, player.pos, fx.emit, audio, view.quality)
    birds.update(player.time, step, player.pos)
    heavy = attack = false
    actor.root.position.copy(player.pos)
    actor.root.rotation.set(player.collapse * 1.46, player.facing, 0, 'YXZ')
    if (player.collapse) actor.root.position.y += 0.14 * player.collapse
    jump = interact = false
    if (wasDead && !player.dead) {
      snap = true
      rivals.reset(false)
      view.recenter()
    }
    const f = player.standing
    if (f !== before && f?.kind === 'lift') audio.play('rope')
    for (const fall of course.falls.falls) {
      if (fall.impact.distanceToSquared(player.pos) > 280) continue
      fx.emit('spray', fall.impact, view.quality + 2, 1.5)
      if (Math.random() < 0.29) fx.emit('vapor', fall.impact, 1, 1.92)
    }
    const raft = course.ferries[2]
    if ((f !== before && f === raft.f) || (player.dead && !wasDead && Math.abs(player.pos.z + 122) < 7.8)) {
      const splash = player.pos.clone()
      splash.y = 9.7
      course.water.ripple(splash)
      fx.emit('spray', splash, 32, 0.47)
      audio.at('splash', splash)
    }
    if (raft.t > 0.78 && raft.t < 4.95 && Math.random() < 0.52) {
      const bow = raft.deck.position.clone()
      bow.z -= 2.32
      bow.y = 9.7
      bow.x += (Math.random() < 0.5 ? -1 : 1) * 1.86
      fx.emit('spray', bow, 3, 0.17)
      if (Math.random() < 0.059) audio.at('splash', bow)
    }
    if (charms.update(player.time, player.pos, fx.emit, !player.dead)) {
      player.heal()
      audio.play('chime')
    }
    const { night, rain } = view.weather
    tracks.update(step, player.pos, rain)
    fauna(player.pos, player.time, step, night, rain, view.quality)
    fx.update(step, canvas.height)
    if (actor.update(player.time, step, player.pose(), player.guard, player.stunned + player.recoil)) {
      if (f === raft.f) course.water.ripple(player.pos)
      const pose = player.pose()
      if (!pose.duck) rivals.disturb(player.pos, pose.speed > 5 ? 6.8 : 3.6)
      if (f && course.crossing.step(f)) audio.at('creak', actor.contact)
      tracks.step(player, actor.contact, rain)
      if (player.pos.distanceTo(course.falls.falls[0].impact) < 4.55) {
        fx.emit('spray', player.pos, 12, 0.23)
        audio.play('splash')
      }
    }
    if (actor.sword.swing.cutting && !player.dead && !player.finishing) {
      course.bellBodies.forEach((body, i) => {
        const hit = actor.sword.contact(body)
        if (!hit) return
        if (i === 0 && !course.opened) audio.at('door', V(0, 11, -72))
        player.strike(i, hit)
        audio.at('bell', hit)
        rivals.disturb(bells[i], 12)
        birds.alert(bells[i], 8.45)
        fx.emit('spark', hit, 20)
      })
    }
    if (!player.finishing) {
      props.tick(step, player, actor, rivals.disturb)
      rivals.tick()
    }
    if (!wasDead && player.dead && player.health === 0) audio.at('death', player.pos)
    if (player.complete) setMode('won')
  }
  function render(dt: number) {
    const p = player.pos

    const floor = player.standing ?? course.floors.find((f) => f.y <= p.y + 0.05 && inFloor(f, p))
    actor.shadow.visible = !!floor
    if (floor) {
      actor.shadow.position.set(p.x, floor.y + 0.017, p.z)
      actor.shadow.material.opacity = clamp(0.88 - 0.39 * (p.y - floor.y), 0, 0.84)
    }
    if (floor === course.ferries[2].f && player.standing === floor) {
      const deck = course.ferries[2].deck
      actor.shadow.position.y = p.y + 0.011
      actor.shadow.quaternion.copy(deck.quaternion)
      actor.shadow.rotateX(-Math.PI / 2)
    } else actor.shadow.rotation.set(-Math.PI / 2, 0, 0)
    view.draw(dt, player.time, p, course, snap, rivals.target?.pos)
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
      audio.update(
        player.time,
        player.pos,
        course.falls.falls,
        course.ferries[2].deck.position,
        view.weather.rain,
        view.weather.night,
      )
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
    sky(i: number) {
      view.weather.setLighting(i)
      dirty = true
      hud()
    },
    climate(i: number) {
      view.weather.setWeather(i)
      dirty = true
      hud()
    },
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
