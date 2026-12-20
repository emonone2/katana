import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { V, clamp, PI, sin, cos, smoothstep } from './art'
import { traveler } from './traveler'
import { pilgrim, step } from './pilgrim'
import type { Emit } from './waterfall'
import type { Soundscape } from './audio'

type State =
  | 'idle'
  | 'patrol'
  | 'observe'
  | 'investigate'
  | 'search'
  | 'return'
  | 'detect'
  | 'alert'
  | 'chase'
  | 'attack'
  | 'block'
  | 'dodge'
  | 'retreat'
  | 'damage'
  | 'death'
type Player = ReturnType<typeof pilgrim>
type Actor = ReturnType<typeof traveler>
const camps = [
  // Position and safe patrol limits for each connected floor.
  [-2.8, 4.45, 27.8, -4.2, 4.23, 22.3, 30.44],
  [3.45, 9, 42.72, -3.14, 4.6, 39.5, 44.45],
  [-2.68, 10, 69.11, -4.13, 4.45, 63.94, 71.05],
  [2.12, 10, 111.86, -3.45, 3.49, 108.52, 114.56],
  [3.7, 17.2, 154.6, -4.6, 4.6, 148.55, 162.75],
  [-2.41, 17.2, 155.2, -4.6, 4.6, 148.55, 162.75],
]
export function guards(
  scene: T.Scene,
  world: R.World,
  player: Player,
  hero: Actor,
  audio: Soundscape,
  emit: Emit,
) {
  const controller = world.createCharacterController(0.013)
  controller.enableSnapToGround(0.21)
  const enemies = camps.map(([x, y, s, left, right, from, to], index) => {
    const model = traveler(scene, true)
    const home = V(x, y + 0.017, -s),
      pos = home.clone()
    const body = world.createCollider(R.ColliderDesc.capsule(0.54, 0.296).setTranslation(x, y + 0.85, -s))
    return {
      model,
      home,
      pos,
      body,
      left,
      right,
      from,
      to,
      index,
      flanker: index === 4,
      lastAttack: -1,
      stagger: 0.37,
      noise: 0,
      state: 'idle' as State,
      age: 0,
      hp: 90,
      velocity: V(),
      memory: V(),
      lost: 0,
      heading: PI,
      turn: 0,
      attackDelay: 0,
      patrol: 1,
    }
  })
  type Enemy = (typeof enemies)[number]
  let focus: Enemy | undefined
  function enter(e: Enemy, state: State) {
    if (e.state === state) return
    e.state = state
    e.age = 0
    if (state === 'attack' || state === 'dodge' || state === 'block') e.turn++
    if (state === 'attack') {
      e.lastAttack = player.time
      e.model.sword.swing.begin()
    }
    if (state === 'death') {
      e.body.setEnabled(false)
      audio.at('death', e.pos)
    }
  }
  function reset(full: boolean) {
    focus = undefined
    for (const e of enemies) {
      if (e.hp === 0 && !full) continue
      e.hp = 90
      e.lastAttack = -1
      e.noise = 0
      e.turn = e.age = e.attackDelay = e.lost = 0
      e.memory.copy(e.home)
      e.patrol = 1
      e.pos.copy(e.home)
      e.heading = PI
      e.velocity.setScalar(0)
      e.body.setEnabled(true)
      e.body.setTranslation(e.pos.clone().add(V(0, 0.84, 0)))
      e.model.sword.swing.reset()
      e.model.resetPose()
      e.state = 'idle'
    }
  }
  function clearSight(e: Enemy) {
    const eye = e.pos.clone().add(V(0, 1.31, 0))
    const toChest = player.pos.clone().sub(eye)
    toChest.y += player.pose().duck ? 0.84 : 1.31
    const hit = world.castRay(new R.Ray(eye, toChest), 1, true, undefined, undefined, e.body)
    return !hit || hit.collider.handle === player.capsule.handle
  }
  function disturb(where: T.Vector3, radius: number) {
    for (const e of enemies) {
      if (
        e.pos.distanceTo(where) > radius ||
        !['patrol', 'idle', 'observe', 'return', 'search', 'investigate'].includes(e.state)
      )
        continue
      // Sound gives a place to inspect, never a tracking lock.
      e.memory.copy(where).round()
      e.noise = player.time + 2.4
      enter(e, 'investigate')
    }
  }
  function ally(e: Enemy) {
    return enemies.find((a) => a !== e && a.hp && a.from === e.from)
  }
  function chooseState(e: Enemy, dir: T.Vector3, range: number) {
    const { state, age } = e
    const forward = V(-sin(e.heading), 0, -cos(e.heading))
    const sees =
      !player.dead &&
      range < (player.pose().duck ? 4.4 : 8.2) &&
      dir.dot(forward) > 0.21 &&
      Math.abs(e.pos.y - player.pos.y) < 1.68 &&
      clearSight(e)
    if (sees) {
      e.memory.copy(player.pos)
      e.lost = 0
    } else e.lost += step
    if (state === 'damage') {
      if (age > e.stagger) enter(e, e.hp <= 30 ? 'retreat' : 'chase')
      return
    }
    if (state === 'attack') {
      if (!e.model.sword.swing.active) {
        e.attackDelay = 0.81
        enter(e, e.turn % 3 === 1 ? 'block' : 'retreat')
      } else if (e.turn % 3 === 0 && age > 0.25 && age < 0.31 && range < 1.9) e.model.sword.swing.begin()
      return
    }
    if (state === 'dodge' || state === 'block' || state === 'retreat') {
      if (age > (state === 'block' ? 0.68 : 0.37)) enter(e, 'chase')
      return
    }
    if (state === 'investigate' || state === 'search' || state === 'return') {
      if (sees) enter(e, 'detect')
      else if (state === 'investigate' && (player.time > e.noise || e.pos.distanceTo(e.memory) < 1))
        enter(e, 'search')
      else if (state === 'search') {
        e.heading += step * 2.65
        if (age > 2.4) enter(e, 'return')
      } else if (state === 'return' && (age > 5 || e.pos.distanceTo(e.home) < 0.4)) enter(e, 'idle')
      return
    }
    if (state === 'idle' || state === 'patrol' || state === 'observe') {
      if (sees) {
        enter(e, 'detect')
        return
      }
      if (age > 1.46 && state === 'idle') enter(e, 'patrol')
      if (age > 1.1 && state === 'observe') enter(e, 'patrol')
      if (age > 2.56 && state === 'patrol') {
        e.patrol *= -1
        enter(e, 'observe')
      }
      return
    }
    if (e.lost > 1.6 || player.dead || player.finishing) {
      enter(e, 'search')
      return
    }
    if (state === 'detect' && sees && age > (player.pose().duck ? 0.58 : 0.21)) {
      enter(e, 'alert')
      disturb(e.pos, 9)
    }
    if (state === 'alert' && age > 0.42) enter(e, 'chase')
    if (state === 'chase' && sees && range < 1.74 && e.attackDelay <= 0) {
      const partner = ally(e)
      if (
        partner &&
        (partner.state === 'attack' ||
          player.time - partner.lastAttack < 1.04 ||
          (partner.state === 'chase' &&
            partner.lastAttack < e.lastAttack &&
            partner.pos.distanceTo(e.memory) < 2.4))
      )
        return
      if (hero.sword.swing.active && e.turn % 3 === 1) enter(e, 'dodge')
      else if (hero.sword.swing.active && e.turn % 3 === 2) enter(e, 'block')
      else enter(e, 'attack')
    }
  }
  function move(e: Enemy) {
    const { state, pos } = e
    const delta = e.memory.clone().sub(pos)
    delta.y = 0
    if (state === 'patrol') delta.set(e.home.x + e.patrol * 1.77 - pos.x, 0, e.home.z - pos.z)
    if (state === 'return') delta.set(e.home.x - pos.x, 0, e.home.z - pos.z)
    const dir = delta.clone().normalize()
    const lateral = V(dir.z, 0, -dir.x)
    const speed =
      state === 'return' || state === 'investigate'
        ? 1.6
        : state === 'patrol'
          ? 0.94
          : state === 'chase'
            ? 2.56
            : state === 'retreat'
              ? -2
              : 0
    const wish = dir.clone().multiplyScalar(speed)
    if (speed > 0 && delta.length() < (state === 'patrol' ? 0.1 : 1.23)) wish.setScalar(0)
    if (state === 'dodge') wish.copy(lateral).multiplyScalar(e.turn % 2 ? 4.4 : -4.4)
    if (state === 'chase' && speed > 0 && delta.length() > 1.7) {
      const obstacle = world.castRay(
        new R.Ray(pos.clone().add(V(0, 0.72, 0)), dir),
        0.96,
        true,
        undefined,
        undefined,
        e.body,
      )
      if (obstacle && obstacle.collider !== player.capsule)
        wish.addScaledVector(lateral, pos.x > 0 ? 2.9 : -2.9)
    }
    const partner = ally(e)
    if (partner && state === 'chase') {
      const gap = pos.clone().sub(partner.pos)
      if (gap.length() < 1.48) wish.addScaledVector(gap.normalize(), 1.85)
      const waiting = partner.state === 'attack' || player.time - partner.lastAttack < 1.04
      if (waiting && delta.length() < 2.2) wish.addScaledVector(dir, -2.25)
      if (delta.length() > 1.8 && delta.length() < 5) wish.addScaledVector(lateral, e.flanker ? 1.85 : -0.59)
    }
    if (state !== 'damage') e.velocity.lerp(wish, 0.24)
    else e.velocity.multiplyScalar(0.85)
    if (!['idle', 'observe', 'search', 'damage', 'attack'].includes(state)) {
      const angle = Math.atan2(-dir.x, -dir.z) - e.heading
      e.heading += Math.atan2(sin(angle), cos(angle)) * 0.17
    }
    const change = e.velocity.clone().multiplyScalar(step)
    change.y = -0.05
    change.x = clamp(pos.x + change.x, e.left, e.right) - pos.x
    change.z = clamp(pos.z + change.z, -e.to, -e.from) - pos.z
    controller.computeColliderMovement(e.body, change)
    const motion = controller.computedMovement()
    pos.add(V(motion.x, motion.y, motion.z))
    e.body.setTranslation(pos.clone().add(V(0, 0.84, 0)))
    return Math.hypot(motion.x, motion.z) / step
  }
  function fight(e: Enemy, dir: T.Vector3) {
    if (player.dead || player.finishing) return
    const cut = hero.sword.contact(e.body)
    if (cut) {
      if (
        e.state === 'block' &&
        dir.dot(V(-sin(e.heading), 0, -cos(e.heading))) > 0.2 &&
        hero.sword.swing.power < 52
      ) {
        e.model.impact(dir, -0.24)
        audio.at('clang', cut)
        emit('spark', cut, 23)
      } else {
        const power = hero.sword.swing.power
        e.model.impact(dir, -power / 65)
        e.hp = Math.max(0, e.hp - power)
        e.stagger = power > 52 ? 0.64 : 0.37
        e.age = 0
        e.velocity.copy(dir).multiplyScalar(-2.5 - power * 0.05)
        e.memory.copy(player.pos)
        e.model.sword.swing.reset()
        enter(e, e.hp ? 'damage' : 'death')
        audio.at('hit', cut)
        emit('spark', cut, 13)
      }
    }
    const facing = V(sin(player.facing), 0, cos(player.facing)).dot(dir) > 0.12
    const clash = (player.guard || hero.sword.swing.cutting) && e.model.sword.clash(hero.sword)
    const hit = clash || e.model.sword.contact(player.capsule)
    if (!hit) return
    if ((player.guard && facing) || clash) {
      const perfect = player.parrying && facing
      hero.impact(dir, 0.21)
      player.defend(perfect)
      e.model.sword.swing.reset()
      e.stagger = perfect ? 1.04 : 0.37
      e.velocity.copy(dir).multiplyScalar(perfect ? -3.1 : -1.8)
      enter(e, perfect ? 'damage' : 'retreat')
      audio.at(perfect ? 'parry' : 'clang', hit)
      emit('spark', hit, perfect ? 46 : 28)
    } else if (player.hurt(22, dir)) {
      hero.impact(dir, 0.85)
      audio.at('hit', hit)
      emit('spark', hit, 12)
    }
  }
  function tick() {
    focus = undefined
    let nearest = 6.3
    for (const e of enemies) {
      const { model, pos } = e
      const direction = player.pos.clone().sub(pos)
      const range = direction.length()
      direction.y = 0
      direction.normalize()
      e.age += step
      e.attackDelay -= step
      const dead = e.state === 'death'
      model.root.visible = range < 21 && (!dead || e.age < 2.13)
      model.shadow.visible = model.root.visible
      if (!model.root.visible) continue
      model.root.position.copy(pos)
      model.shadow.position.set(pos.x, e.home.y + 0.004, pos.z)
      model.root.rotation.set(0, e.heading, 0, 'YXZ')
      if (dead) {
        model.root.rotation.x = 1.43 * smoothstep(e.age, 0, 0.67)
        model.root.position.y += 0.17 * smoothstep(e.age, 0, 0.67) - 0.55 * smoothstep(e.age, 1.25, 2.13)
        model.shadow.visible = e.age < 1.64
        continue
      }
      if (range < nearest && Math.abs(pos.y - player.pos.y) < 1.55 && clearSight(e)) {
        nearest = range
        focus = e
      }
      if (model.sword.swing.tick(step)) audio.at(model.sword.swing.cue, pos)
      chooseState(e, direction, range)
      const speed = move(e)
      model.root.position.copy(pos)
      model.root.rotation.y = e.heading
      const stride = model.update(
        player.time,
        step,
        {
          speed,
          vertical: 0,
          ground: true,
          hang: false,
          pull: 0,
          duck: e.state === 'dodge',
          balance: false,
          land: 0,
        },
        e.state === 'block',
        e.state === 'damage' ? 1 - e.age / e.stagger : 0,
      )
      if (stride && range < 8) audio.at('step', pos)
      if (range < 2.83) fight(e, direction)
    }
  }
  return {
    tick,
    enemies,
    disturb,
    reset,
    get target() {
      return focus?.hp ? focus : undefined
    },
  }
}
