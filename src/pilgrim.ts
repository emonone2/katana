import { surface } from './river'
import { Swing } from './sword'
import R from '@dimforge/rapier3d-compat'
import type { Vector3 } from 'three'
import { clamp, V, damp, lerp, smoothstep } from './art'
import { bells, Course, Floor, inFloor, stages } from './course'

export const step = 1 / 60
export type Controls = {
  move: Vector3
  jump: boolean
  run: boolean
  duck: boolean
  interact: boolean
  attack?: boolean
  heavy?: boolean
  side?: number
  block?: boolean
  focus?: Vector3
}
export type Sound =
  | 'splash'
  | 'swing'
  | 'heavy'
  | 'combo'
  | 'counter'
  | 'jump'
  | 'land'
  | 'chime'
  | 'cloth'
  | 'wood'
  | 'stone'
  | 'rope'
  | 'water'
  | 'fall'

export function pilgrim(world: R.World, course: Course, sound: (name: Sound) => void, swing: Swing) {
  const controller = world.createCharacterController(0.011)
  controller.enableAutostep(0.24, 0.12, false)
  controller.enableSnapToGround(0.28)
  controller.setMaxSlopeClimbAngle(Math.PI / 4)
  world.timestep = step
  const capsule = world.createCollider(R.ColliderDesc.capsule(0.535, 0.29))
  const pos = V(),
    velocity = V()
  let blessed = false
  let immersed = false
  let ringing = false,
    approachUntil = 0,
    targetBell = -1,
    victory = 0
  let blockHeld = false
  let parryUntil = 0,
    canParry = 0,
    counterUntil = 0,
    recoil = 0
  let hp = 100,
    stun = 0,
    graceHit = 0,
    guard = false
  let stage = 0,
    standing: Floor | undefined,
    ground = true,
    land = 0,
    grace = 0,
    buffer = 0,
    time = 0
  let ledge: Floor | undefined,
    hangTime = 0,
    pull = 0,
    drop = 0,
    dead = 0,
    complete = false
  let facing = 0,
    duck = false
  const anchor = V()
  function sync() {
    capsule.setTranslation(V(pos.x, pos.y + 0.825, pos.z))
  }
  function spawn(id: number) {
    immersed = false
    if (!id) blessed = false
    stage = id
    hp = 100
    parryUntil = canParry = counterUntil = recoil = 0
    stun = 0
    graceHit = 2
    guard = blockHeld = false
    const cp = stages[stage]
    pos.set(cp.x, cp.y + 0.026, -cp.s)
    velocity.set(0, 0, 0)
    ground = true
    standing = ledge = undefined
    land = grace = buffer = hangTime = pull = drop = dead = facing = 0
    complete = false
    ringing = false
    targetBell = -1
    victory = 0
    swing.reset()
    course.reset(stage)
    sync()
    world.step()
  }
  spawn(0)

  function nearby() {
    if (!ground || complete) return -1
    return bells.findIndex(
      (b, i) =>
        b.distanceTo(pos) < 3.05 && (i === 0 ? !course.gateUnlocked : i === 1 ? !course.called : true),
    )
  }
  function handleLedge(input: Controls) {
    if (!ledge) return
    const edge = ledge.z + ledge.d / 2
    hangTime += step
    if (pull === 0) {
      const limit = ledge.w / 2 - 0.32
      pos.x = clamp(pos.x + input.move.x * step * 1.8, ledge.x - limit, ledge.x + limit)
      const grip = smoothstep(hangTime, 0, 0.21)
      pos.z = lerp(anchor.z, edge + 0.308, grip)
      pos.y = lerp(anchor.y, ledge.y - 1.73, grip)
      facing = 0
      if (input.move.z > 0.4) {
        ledge = undefined
        drop = 0.35
        velocity.z = 1.3
      } else if ((hangTime > 0.36 && input.move.z < -0.22) || input.jump) {
        pull = 0.001
        anchor.copy(pos)
        sound('cloth')
      }
    } else {
      pull = Math.min(1, pull + step * 1.74)
      pos.y = lerp(anchor.y, ledge.y + 0.018, smoothstep(pull, 0, 0.78))
      pos.z = lerp(anchor.z, edge - 0.52, smoothstep(pull, 0.55, 1))
      if (pull === 1) {
        standing = ledge
        ledge = undefined
        pull = 0
        ground = true
        land = 0.54
        sound('land')
      }
    }
    sync()
  }
  function walk(input: Controls, carry: Vector3) {
    const { move } = input
    // Crouch brakes near an edge and gives finer steering on the descent.
    if (
      duck &&
      standing &&
      !input.jump &&
      !inFloor(standing, pos.clone().addScaledVector(move, 0.19)) &&
      !course.floors.some(
        (f) =>
          f !== standing &&
          Math.abs(f.y - standing!.y) < 0.26 &&
          inFloor(f, pos.clone().addScaledVector(move, 0.24)),
      )
    )
      move.setScalar(0)
    const speed = duck ? 1.92 : input.run ? 6.52 : 4.62
    const accel = ground ? 17 : 6.9
    velocity.x = damp(velocity.x, move.x * speed, accel, step)
    velocity.z = damp(velocity.z, move.z * speed, accel, step)
    if (move.lengthSq() > 0.01) {
      const angle = Math.atan2(-move.x, -move.z) - facing
      facing += Math.atan2(Math.sin(angle), Math.cos(angle)) * 0.246
    }
    grace = ground ? 0.118 : grace - step
    buffer = input.jump ? 0.16 : buffer - step
    drop -= step
    if (buffer > 0 && grace > 0) {
      ground = false
      velocity.y = 8
      buffer = grace = 0
      sound('jump')
    }
    velocity.y = ground ? -2 : Math.max(-32, velocity.y - 19.8 * step)
    const wish = velocity.clone().multiplyScalar(step).add(carry)
    controller.computeColliderMovement(capsule, wish)
    const change = controller.computedMovement()
    pos.add(V(change.x, change.y, change.z))
    const contact = velocity.y <= 0 && controller.computedGrounded()
    if (!ground && contact) {
      land = clamp(-velocity.y / 9, 0.14, 1)
      if (land > 0.32) sound('land')
    }
    ground = contact
    standing = ground
      ? course.floors.find((f) => Math.abs(f.y - pos.y) < 0.19 && inFloor(f, pos, 0.16))
      : undefined
    if (ground) {
      velocity.y = 0
      if (standing) {
        const next = stages[stage + 1]
        if (next && -pos.z > next.s - 1.12 && pos.y >= next.y - 0.2) {
          stage++
          sound('chime')
        }
      }
    } else if (drop <= 0 && move.z < -0.12 && velocity.y <= 0.7) {
      ledge = course.floors.find((f) => {
        const distance = pos.z - (f.z + f.d / 2)
        return (
          f.kind !== 'lift' &&
          f.kind !== 'wood' &&
          distance >= 0 &&
          distance < 0.53 &&
          Math.abs(pos.x - f.x) < f.w * 0.5 - 0.08 &&
          f.y - pos.y > 0.23 &&
          f.y - pos.y < 1.83
        )
      })
      if (ledge) {
        hangTime = pull = buffer = grace = 0
        anchor.copy(pos)
        velocity.set(0, 0, 0)
        sound('cloth')
      }
    }
    sync()
  }
  function hurt(amount: number, direction: Vector3) {
    if (dead > 0 || graceHit > 0 || victory > 0 || ledge) return false
    hp = Math.max(0, hp - amount)
    velocity.copy(direction).multiplyScalar(4.5)
    velocity.y = 1.9
    ground = false
    stun = 0.28
    graceHit = 0.52
    targetBell = -1
    swing.reset()
    if (!hp && blessed) {
      blessed = false
      hp = 35
      sound('chime')
    }
    if (!hp) dead = 0.94
    return true
  }
  function strike(id: number, point: Vector3) {
    course.ring(id, point)
    if (id === 2) victory = 2.35
  }
  function tick(input: Controls) {
    if (victory > 0) {
      victory -= step
      if (victory <= 0) complete = true
      input = { ...input, move: V(), jump: false, attack: false, interact: false, focus: undefined }
    }
    if (complete) return
    time += step
    land = Math.max(0, land - step * 3.2)
    const carry = course.tick(step, time, standing, pos)
    world.step()
    if (dead > 0) {
      if (immersed) {
        // Let the current carry the body while the checkpoint fades in.
        velocity.y += step * (65 * (surface(pos.x, pos.z, time) - 0.68 - pos.y) - velocity.y * 9)
        pos.y += velocity.y * step
        pos.z += step * 0.82
        pos.x += step * 0.22 * Math.sin(time * 2)
        sync()
      }
      dead -= step
      if (dead <= 0) spawn(stage)
      return
    }
    graceHit = Math.max(0, graceHit - step)
    stun = Math.max(0, stun - step)
    const raised = !!input.block && !blockHeld
    blockHeld = !!input.block
    if (stun > 0) input = { move: V(), jump: false, run: false, duck: false, interact: false }
    recoil = Math.max(0, recoil - step * 2)
    guard = !!input.block && ground && !swing.active && !input.interact && !input.attack
    if (raised && guard && time >= canParry) {
      parryUntil = time + 0.16
      canParry = time + 0.55
    }
    if (!guard) parryUntil = 0
    if (guard) input.move.multiplyScalar(0.35)
    duck = input.duck && ground
    if (swing.tick(step)) sound(swing.cue)
    if (!ledge) {
      if (input.interact && ground) {
        targetBell = nearby()
        approachUntil = time + 0.81
      }
      if (time > approachUntil || input.jump || !ground) targetBell = -1
      if (!swing.active) ringing = false
      if (targetBell >= 0) {
        const delta = bells[targetBell].clone().sub(pos)
        delta.y = 0
        facing = Math.atan2(-delta.x, -delta.z)
        const distance = delta.length()
        if (distance > 1.58 || distance < 1.12)
          input = {
            ...input,
            move: delta.normalize().multiplyScalar(distance < 1.12 ? -0.64 : 1),
            run: false,
          }
        else {
          ringing = true
          targetBell = -1
          velocity.set(0, 0, 0)
          input = { ...input, move: V(), attack: true }
        }
      }
      if (input.attack) {
        const counter = !ringing && counterUntil > time && !swing.active
        swing.begin(
          counter ? 'counter' : !ringing && input.heavy ? 'heavy' : 'swing',
          ringing ? 0 : input.side,
        )
        if (counter) counterUntil = 0
      }
      if (ringing) input = { ...input, move: V(), focus: undefined }
      if (input.focus && swing.phase < 0.31 && standing && !input.move.lengthSq()) {
        const stepIn = input.focus.clone().sub(pos)
        const gap = stepIn.length()
        if (gap > 1.34 && gap < 2.66 && inFloor(standing, input.focus)) {
          stepIn.y = 0
          input = { ...input, move: stepIn.normalize().multiplyScalar(Math.min(0.86, (gap - 1.34) * 1.7)) }
        }
      }
    }
    if (ledge) handleLedge(input)
    else walk(input, carry)
    if (input.focus && !ledge && (guard || swing.active) && targetBell < 0) {
      const delta = input.focus.clone().sub(pos)
      facing = Math.atan2(-delta.x, -delta.z)
    }
    const water = -pos.z > 114 && -pos.z < 129 && pos.y < 9.58
    if (water || pos.y < stages[stage].y - 5.7) {
      immersed = water
      if (water) {
        standing = undefined
        ground = false
        velocity.y = -3.8
        swing.reset()
      }
      dead = 0.51
      sound(water ? 'water' : 'fall')
    }
  }
  function hint() {
    const id = nearby()
    const s = -pos.z
    if (dead > 0 || complete || victory > 0 || swing.active) return ''
    if (counterUntil > time) return 'Perfect parry  ·  Strike to counter'
    if (ledge) return pull ? '' : 'Climb  ·  A / D to shimmy'
    if (id >= 0) return ['Open the gate', 'Call the platforms', 'Ring the summit bell'][id]
    if (stage === 3 && !course.gateUnlocked) return 'Ring the bell beside the gate'
    if (stage === 4 && !course.called) return 'Ring the bell to call the platforms'
    if (stage === 4 && !course.arrived) return 'Wait for the platform'
    if (standing) {
      const ferry = course.ferries.find((f) => f.f === standing)
      if (ferry)
        return ferry.t > (ferry.raft ? 4.65 : 4)
          ? 'Jump from the edge'
          : ferry.raft
            ? 'Move left or right to steer'
            : 'Ride to the other side'
    }
    if (stage === 5 && s > 111 && s < 115.6) return 'Jump onto the raft'
    if ((s > 16 && s < 19.6) || (s > 29 && s < 38.9) || (s > 134 && s < 148))
      return 'Jump toward the ledge · Hold forward to climb'
    if (s > 43 && s < 45) return 'Jump between the stone pillars'
    return ''
  }
  function pose() {
    return {
      speed: Math.hypot(velocity.x, velocity.z),
      vertical: velocity.y,
      ground,
      hang: !!ledge,
      pull,
      duck,
      balance:
        standing?.kind === 'lift' ||
        (!!standing && (standing.w < 1.4 || (standing.kind === 'wood' && standing.d > 1 && standing.d < 2))),
      land,
    }
  }
  return {
    pos,
    strike,
    capsule,
    hurt,
    bless() {
      blessed = true
      hp = 100
    },
    get blessed() {
      return blessed
    },
    heal() {
      hp = Math.min(100, hp + 35)
    },
    get collapse() {
      return hp > 0 ? 0 : smoothstep(0.94 - dead, 0, 0.58)
    },
    get health() {
      return hp
    },
    get parrying() {
      return guard && time < parryUntil
    },
    get recoil() {
      return recoil
    },
    defend(perfect: boolean) {
      recoil = perfect ? 0.08 : 0.25
      if (perfect) {
        counterUntil = time + 0.68
        parryUntil = 0
      }
    },
    get stunned() {
      return stun / 0.28
    },
    get guard() {
      return guard
    },
    get finishing() {
      return victory > 0 || complete
    },
    tick,
    spawn,
    pose,
    nearby,
    hint,
    get stage() {
      return stage
    },
    get standing() {
      return standing
    },
    get time() {
      return time
    },
    get facing() {
      return facing
    },
    get dead() {
      return dead > 0
    },
    get complete() {
      return complete
    },
  }
}
