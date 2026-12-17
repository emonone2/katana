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
          'window.testGame={player,course,view,stick,key,restart,update,render,rivals,charms,audio,birds}' +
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
    view.weather.setWeather(2)
    view.weather.setLighting(2)
    render(0.16)
    check(view.weather.rain > 0.9, 'night rain')
    audio.unlock()
    audio.update(p.time, p.pos, course.falls.falls, raft.deck.position, view.weather.rain)
    check(audio.layers.has('falls') && audio.layers.has('rain'), 'nearby sounds')
  })
  assert.deepEqual(errors, [])
  console.log('Full route, recovery, combat, bells, seals, raft, weather and sound passed.')
} finally {
  await browser?.close()
  await server.close()
}
