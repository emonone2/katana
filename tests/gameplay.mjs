import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'

// Stop the render loop only in this private Vite instance. Advance the actual fixed
// step with simulated input, including recovery, collisions and skeletal animation.
const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  logLevel: 'error',
  plugins: [
    {
      name: 'test-fixed-step',
      enforce: 'pre',
      transform(src, id) {
        if (!id.endsWith('/src/game.ts')) return
        const marker = 'requestAnimationFrame(frame)'
        const i = src.lastIndexOf(marker)
        assert.ok(i >= 0)
        return (
          src.slice(0, i) +
          'window.testGame={tracks,shrine,props,hud,actor,player,course,view,stick,key,restart,update,render,rivals,charms,audio,birds}' +
          src.slice(i + marker.length)
        )
      },
    },
  ],
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } })
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.testGame !== undefined, null, { timeout: 90000 })
  if (process.env.CAPTURE) {
    await page.screenshot({ path: process.env.CAPTURE + '.png' })
    await page.evaluate(() => {
      const { view, render } = window.testGame
      view.setQuality(1)
      render(0.016)
    })
    await page.screenshot({ path: process.env.CAPTURE + '-medium.png' })
  }
  await page.evaluate(() => {
    const { player, course, stick, key, update, restart, rivals, charms, view, render, audio, birds } =
      window.testGame
    function check(ok, message) {
      if (!ok) throw new Error(message + ' at ' + player.pos.toArray().join(', '))
    }
    function advance(n, ...codes) {
      for (const code of codes) key(code, true)
      for (let i = 0; i < n; i++) update()
      for (const code of codes) key(code, false)
    }
    const p = player

    function go(s, x = 0, jump = false) {
      for (let j = 0; j < 410 && -p.pos.z < s; j++) {
        let dx = x - p.pos.x
        stick.set(Math.abs(dx) < 0.075 ? 0 : dx * 0.88, 0, -1).normalize()
        advance(1, ...(jump && j === 0 ? ['Space'] : []))
        if (p.dead) break
      }
      stick.setScalar(0)

      check(-p.pos.z >= s - 0.01, 'go ' + s)
    }
    advance(25)

    go(18.85)
    go(31.04, 0, true)
    go(34.58, 0, true)
    go(44.4, 0, true)
    go(50, 0, true)
    go(55.15, 0, true)
    go(60.49, 0, true)
    go(69.5, 2.5, true)
    advance(1, 'KeyE')
    advance(102)

    check(course.opened, 'first')
    go(79.53, 0.34)
    advance(1, 'KeyE')
    advance(223)

    check(course.called, 'second')
    go(83.4, 0, true)
    advance(270)

    go(92.45)
    go(96.43, 0, true)
    advance(270)

    go(105.77)
    go(114.63, 0, true)
    go(118.2, 0, true)
    advance(320)

    go(127.19)
    go(135.46, 0, true)
    go(139.65, 0, true)
    go(143.58, 0, true)
    go(158, 0, true)
    advance(1, 'KeyE')
    advance(196)

    check(p.complete, 'full clear')
    check(p.stage === 6, 'final checkpoint')
    restart(2)
    advance(110, 'KeyD')
    advance(94)

    check(p.stage === 2 && Math.abs(p.pos.z + 41.6) < 0.1 && p.pose().ground, 'fall')
    restart(5)
    advance(79, 'KeyW')
    advance(90)

    check(p.stage === 5 && Math.abs(p.pos.z + 111) < 0.1 && p.pose().ground, 'water')
    restart(3)
    advance(150, 'KeyW')
    check(p.pos.z >= -72 && !course.opened, 'closed gate')

    restart(1)
    go(30.98)
    advance(1, 'KeyW', 'Space')
    advance(27, 'KeyW')
    advance(12)
    check(p.pose().hang, 'grab')
    advance(22, 'KeyA')

    check(p.pos.x <= -0.4, 'shimmy')
    advance(2, 'KeyS')
    check(!p.pose().hang, 'drop')

    // The bell and bird event must follow contact, including a deliberate miss.
    restart(3)
    let alarm = 0
    const alert = birds.alert
    birds.alert = (pos, radius) => {
      if (radius > 5) alarm++
      alert(pos, radius)
    }
    advance(20)
    advance(1, 'KeyF')
    advance(45)
    check(!course.opened && !alarm, 'distant miss')
    advance(39, 'KeyW', 'KeyD')
    advance(15, 'KeyW')
    advance(1, 'KeyE')
    advance(18)
    check(!course.opened, 'no early trigger')
    advance(13)
    let peak = 0
    for (let j = 0; j < 30; j++) {
      advance(1)
      peak = Math.max(peak, course.pendulums[0].angle.length())
    }
    check(course.opened && alarm === 1 && peak > 0.19, 'bell contact, motion and alarm')
    advance(105)
    check(course.pendulums[0].angle.length() < 0.16, 'bell damping')

    restart(2)
    advance(15, 'KeyS')
    advance(122, 'KeyA')
    check(charms.count === 1 && p.pose().ground, 'secret path and collectible')
    restart(1)
    for (let i = 0; i < 1600 && p.health > 0; i++) advance(1)
    check(p.health === 0, 'combat knockout')
    advance(62)
    check(p.health === 100 && p.stage === 1, 'combat recovery')

    restart(5)
    advance(38, 'KeyW')
    advance(53, 'KeyW', 'Space')
    advance(16)
    advance(16, 'KeyD')
    advance(99)
    const raft = course.ferries[2]
    check(p.standing === raft.f && raft.f.x > 0.4 && raft.f.x < 1.17, 'weight steering')
    view.setQuality(1)
    render(0.16)
    advance(220)
    check(-p.pos.z > 124 && p.standing === raft.f, 'raft arrival')
    restart(1)
    advance(217)
    check(rivals.target && p.health < 100, 'sentinel detection and attack')
    const hp = p.health
    advance(170, 'KeyQ')
    check(p.health === hp, 'guard')
    for (let i = 0; i < 13 && rivals.target; i++) {
      advance(1, 'KeyF')
      advance(22)
    }
    check(!rivals.target && p.health > 0, 'defeat sentinel')
    restart(0)
    advance(70, 'KeyW')
    check(charms.count === 0, 'new journey')
    restart(0)
    advance(60)
    const plank = p.standing
    check(
      plank && plank.y < -0.025 && Math.abs(plank.body.translation().y + 0.09 - plank.y) < 0.001,
      'bridge load and contact',
    )
    advance(168, 'KeyW')
    check(plank.y > -0.018, 'bridge rebounds')
    restart(1)
    const crate = window.testGame.props.objects[0]
    place(2.74, 4.45, -27.15)
    advance(1, 'KeyG')
    advance(44)
    check(!crate.body.isEnabled() && !crate.root.visible, 'heavy cut breaks crate')
    restart(0)
    check(crate.body.isEnabled(), 'crate reset')
    restart(5)
    place(3.85, 10.28, -116.45)
    advance(20)
    check(p.standing?.w === 1.24, 'river stepping stone')
    restart(0)
    restart(2)
    const { shrine } = window.testGame
    place(-9, 9, -40.15)
    advance(4)
    advance(1, 'KeyE')
    check(!shrine.unlocked && shrine.lamps.filter((l) => !l.on).length === 1, 'first lantern')
    advance(16, 'KeyD')
    advance(17)
    advance(1, 'KeyE')
    advance(75)
    check(
      shrine.unlocked && shrine.panels[0].body.translation().x < -9.59,
      'puzzle rotates door and collider',
    )
    go(45.9, -7.61)
    advance(11, 'KeyA')
    advance(5, 'KeyW')
    check(p.blessed, 'walk to hidden altar')
    restart(0)
    check(!p.blessed && !shrine.unlocked && shrine.lamps.every((l) => l.on), 'temple reset')
    restart(4)
    place(0, 10, -70.85)
    advance(3)
    advance(1, 'KeyE')
    advance(90)
    advance(26, 'KeyW')
    check(!course.opened && p.pos.z > -72, 'close the unlocked gate')
    advance(14, 'KeyS')
    advance(14)
    advance(1, 'KeyE')
    advance(90)
    check(course.opened, 'reopen gate')
    // A guard tap during a real enemy windup must open one counter window.
    restart(0)
    restart(1)
    const { actor } = window.testGame
    const first = rivals.enemies[0]
    for (let j = 0; j < 320 && !(first.state === 'attack' && first.model.sword.swing.phase > 0.28); j++)
      advance(1)
    advance(10, 'KeyQ')
    check(p.hint().includes('counter') && first.state === 'damage', 'perfect parry')
    advance(1, 'KeyF')
    check(actor.sword.swing.kind === 'counter', 'counter timing')
    advance(28)
    check(first.hp === 12, 'one counter contact')
    restart(0)
    advance(1, 'KeyA', 'KeyG')
    check(actor.sword.swing.kind === 'heavy' && actor.sword.swing.side === -1, 'directional heavy')
    advance(24, 'KeyQ')
    check(!p.guard && actor.sword.swing.cutting, 'heavy commitment')
    advance(35, 'KeyQ')
    check(p.guard && !p.parrying, 'held guard through recovery cannot trigger perfect parry')
    advance(5)
    function place(x, y, z) {
      p.pos.set(x, y + 0.02, z)
      p.capsule.setTranslation({ x, y: y + 0.845, z })
    }
    restart(1)
    place(-2.8, 4.45, -30)
    advance(30, 'KeyC')
    check(first.state === 'idle', 'quiet approach behind guard')
    rivals.disturb(p.pos, 5)
    check(first.state === 'investigate', 'follow sound')
    place(0, 4.45, -22.2)
    advance(10, 'KeyC')
    check(first.memory.z === -30, 'only the last audible position')
    restart(6)
    place(0, 17.2, -151.5)
    const turns = new Set()
    for (let j = 0; j < 475; j++) {
      advance(1, 'KeyQ')
      const attacking = rivals.enemies.filter((e) => e.state === 'attack')
      check(attacking.length <= 1, 'alternating attacks')
      for (const e of attacking) turns.add(e.index)
    }
    check(turns.size === 2, 'both roles attack')
    restart(0)
    const { tracks } = window.testGame
    restart(6)
    advance(35, 'KeyW')
    check(tracks.count > 0, 'snow tracks')
    advance(570)
    check(tracks.count === 0, 'tracks expire')
    restart(5)
    place(-1.65, 10, -112.65)
    advance(10, 'KeyW')
    check(tracks.count > 0, 'sand tracks')
    restart(0)
    restart(1)
    place(2.74, 4.45, -25.62)
    advance(27, 'KeyW', 'ShiftLeft')
    check(!crate.body.isEnabled(), 'running collision breaks the box')
    restart(0)
    restart(1)
    first.pos.set(2.74, 4.47, -30.2)
    first.body.setTranslation({ x: 2.74, y: 5.31, z: -30.2 })
    place(2.74, 4.45, -27.35)
    advance(20, 'KeyC')
    check(first.state === 'idle', 'crouched behind crate')
    advance(20)
    check(first.state === 'alert', 'standing exposes player')
    restart(1)
    // The vermilion post lies directly between the stationary guard and the player.
    place(-3.24, 4.45, -23.74)
    advance(21, 'KeyC')
    check(first.state === 'idle', 'gate post occludes vision')
    place(-1.8, 4.45, -24.6)
    advance(20)
    check(first.state === 'alert', 'visual recognition')
    place(0, 4.45, -30)
    advance(115, 'KeyC')
    check(first.state === 'search', 'lost sight and searching last known position')
    restart(0)
    view.weather.setLighting(5)
    view.weather.setWeather(0)
    view.weather.update(0, p.pos, 1)
    check(!view.weather.night && !view.weather.rain, 'clear dawn')
    view.weather.update(76, p.pos, 1)
    check(view.weather.rain > 0.9, 'automatic storm')
    view.weather.update(205, p.pos, 1)
    check(view.weather.night === 1, 'night phase')
    view.weather.update(288, p.pos, 1)
    check(!view.weather.night, 'return to dawn')
    view.weather.setWeather(4)
    view.weather.update(12, p.pos, 1)
    check(view.weather.rain > 0 && view.weather.rain < 0.5, 'light showers')
    view.weather.setWeather(5)
    view.weather.update(12, p.pos, 1)
    check(!view.weather.rain && view.scene.fog.density > 0.03, 'mist')
    audio.unlock()
    const sounds = []
    const at = audio.at.bind(audio)
    audio.at = (name, pos) => {
      sounds.push(name)
      at(name, pos)
    }
    advance(1, 'KeyG')
    advance(12)
    check(!sounds.includes('heavy'), 'no swing before windup')
    advance(36)
    check(
      sounds.filter((n) => n === 'heavy').length === 1 && !sounds.includes('hit'),
      'one swing, no impact on miss',
    )
    restart(0)
    view.weather.setWeather(2)
    view.weather.setLighting(2)
    render(0.16)
    check(view.weather.rain > 0.9, 'night rain')
    audio.unlock()
    audio.update(p.time, p.pos, course.falls.falls, raft.deck.position, view.weather.rain)
    check(audio.layers.has('falls') && audio.layers.has('rain'), 'nearby sounds')
  })
  if (process.env.CAPTURE) {
    for (const [name, stage, x, y, z, sky, weather, quality] of [
      ['night', 1, 0, 4.45, -25, 2, 2, 3],
      ['river', 5, 0, 10, -112, 4, 4, 2],
      ['shrine', 2, -8.2, 9, -40, 1, 1, 1],
      ['altar', 2, -8.2, 9, -45.2, 0, 1, 1],
      ['summit', 6, 0, 17.2, -150, 3, 5, 1],
    ]) {
      await page.evaluate(
        ([stage, x, y, z, sky, weather, quality]) => {
          const { view, player, restart, update, render, hud } = window.testGame
          restart(stage)
          view.setQuality(quality)
          view.weather.setLighting(sky)
          view.weather.setWeather(weather)
          player.pos.set(x, y + 0.02, z)
          player.capsule.setTranslation({ x, y: y + 0.845, z })
          update()
          render(0.016)
          update()
          render(0.1)
          hud()
        },
        [stage, x, y, z, sky, weather, quality],
      )
      await page.screenshot({ path: process.env.CAPTURE + '-' + name + '.png' })
    }
  }
  assert.deepEqual(errors, [])
  console.log(
    'Route, recovery, bridge, river, crates, stealth, combat, shrine, tracks, climate and audio passed.',
  )
} finally {
  await browser?.close()
  await server.close()
}
