import { windAt } from './weather.js'
import { stage, center, slope, clamp, ground, finish, obstacles } from './stage.js'
import { vehicleFor } from './vehicles.js'
const { sin, cos, atan, abs, hypot, sign, min, max } = Math
export const smooth = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt))
export const steeringLimit = (speed) => 0.49 / (1 + abs(speed) * 0.044)
export function racer(id, choice = 0) {
  const s = id ? Math.ceil(id / 2) * 9 : 0
  const x = id ? (id % 2 === 0 ? 2.58 : -2.58) : 0
  return {
    id,
    choice,
    spec: vehicleFor(id, choice),
    s,
    x,
    y: ground(x, s),
    vy: 0,
    angle: 0,
    turn: 0,
    steer: 0,
    speed: 0,
    slide: 0,
    spin: 0,
    pitch: 0,
    roll: 0,
    surface: null,
    roadVelocity: 0,
    air: false,
    gear: 1,
    rpm: 1000,
    shift: 0,
    braking: false,
    hit: 0,
    damage: 0,
    impactDelay: 0,
    wind: 0,
    travel: [0, 0, 0, 0],
    time: null,
    stuck: 0,
  }
}
export function recover(c, cars) {
  let s = max(0, c.s - 2)
  while (s > 0 && cars.some((o) => o !== c && abs(o.s - s) < 6 && abs(o.x - center(s)) < 2.7))
    s = max(0, s - 6)
  Object.assign(c, racer(c.id, c.choice), {
    damage: c.damage,
    s,
    x: center(s),
    y: ground(center(s), s),
    angle: atan(slope(s)),
  })
}
function impact(c, velocity) {
  if (velocity < 2.6 || c.impactDelay > 0) return
  c.damage = min(1, c.damage + Math.min(0.45, (velocity - 2.6) ** 1.24 * 0.009))
  c.impactDelay = 0.38
  c.hit = min(1, velocity / 16)
}
function bot(c, cars) {
  const { s, x, speed, id } = c
  const look = 8 + speed * 0.51
  let lane = (id % 2 === 0 ? 1 : -1) * (2.2 + 0.54 * sin(s * 0.021 + id))
  let target = 41.1 - 1.29 * id
  // The staggered grid needs a clear lane until the field reaches the first turn.
  if (s < 52) lane = (id % 2 === 0 ? 1 : -1) * 3.26
  else
    for (const other of cars) {
      if (other.time !== null) continue
      const gap = other.s - s
      if (gap <= 0 || gap > 20 || abs(other.x - center(other.s) - lane) > 2.6) continue
      lane = other.x > center(other.s) ? -3.15 : 3.15
      if (gap < 8 && abs(other.x - x) < 2.36) target = min(target, other.speed * 0.8)
    }
  for (let d = 0; d < 110; d += 10) {
    const curve = abs(atan(slope(s + d + 5)) - atan(slope(s + d - 5))) / 10
    const cornerSpeed = Math.sqrt((7.4 - id * 0.41) / (curve + 0.0004))
    target = min(target, Math.sqrt(cornerSpeed ** 2 + d * 13))
  }
  target *= 1 - c.wind * 0.17
  const delta = atan((center(s + look) + lane - x) / look) - c.angle
  const steer = clamp((delta * 6.6) / ((look + 1) * steeringLimit(speed)), -1, 1)
  return {
    steer,
    gas: clamp((target - speed) * 0.82, 0, 0.92 - id * 0.037),
    brake: clamp((speed - target) * 0.46, 0, 1),
    hand: false,
  }
}
function suspension(c, dt, accel) {
  const h = [],
    sn = sin(c.angle),
    cs = cos(c.angle)
  const axle = 1.52 * c.spec.length
  for (const forward of [axle, -axle])
    for (const right of [-1.01, 1.01])
      h.push(ground(c.x + sn * forward + cs * right, c.s + cs * forward - sn * right))
  const height = (h[0] + h[1] + h[2] + h[3]) * 0.25
  const pitch = atan((h[0] + h[1] - h[2] - h[3]) / (4 * axle))
  const roll = atan((h[1] + h[3] - h[0] - h[2]) / 4.04)
  // Damping responds to suspension travel relative to the moving contact plane.
  const roadSpeed = (height - (c.surface ?? height)) / dt
  c.surface = height
  c.roadVelocity = smooth(c.roadVelocity, clamp(roadSpeed, -7, 7), 15, dt)
  const force = (height - c.y) * 215 + (c.roadVelocity * 0.71 - c.vy) * 17
  c.vy += dt * clamp(force, -9.81, 42)
  c.y += c.vy * dt
  if (c.y < height - 0.145) {
    if (c.roadVelocity - c.vy > 6.1) impact(c, (c.roadVelocity - c.vy - 3) * 0.9)
    c.y = height - 0.145
    c.hit = max(c.hit, min(1, abs(c.vy) * 0.065))
    c.vy = max(c.vy, 0)
  }
  c.air = c.y > height + 0.195
  c.pitch = smooth(c.pitch, pitch + accel * 0.0034, c.air ? 2.7 : 10, dt)
  c.roll = smooth(c.roll, roll + clamp(c.turn * c.speed * 0.0065, -0.104, 0.104), 9, dt)
  for (let i = 0; i < 4; i++) c.travel[i] = clamp(h[i] - c.y, -0.195, 0.136)
}
function drive(c, input, dt) {
  const { gas, brake, hand, steer } = input
  const offset = c.x - center(c.s)
  const sand = clamp((abs(offset) - 5.95) / 2.7, 0, 1)
  const speed = abs(c.speed)
  const player = c.id === 0
  const grip = (1 - (player ? c.spec.sandLoss : 0.51) * sand) * (c.air ? 0.035 : 1)
  const lock = (1 - 0.18 * c.damage) * steeringLimit(speed) * (player ? c.spec.steering : 1)
  const response = player ? (steer * c.steer < 0 ? 23 : steer ? 14 : 19) : steer ? 6.8 : 9
  c.steer = smooth(c.steer, steer * lock, response, dt)
  const reverse = c.speed < 0.16 && !gas && brake
  c.braking = hand || (brake > 0 && !reverse)
  const ratios = [0, 186, 124, 91, 72, 60, 51]
  const rpm = speed * ratios[c.gear] * 2.32
  if (c.shift <= 0) {
    if (rpm > 6380 && c.gear < 6) {
      c.gear++
      c.shift = 0.135
    }
    if (rpm < 3580 && c.gear > 1) {
      c.gear--
      c.shift = 0.09
    }
  }
  c.shift -= dt
  c.rpm = smooth(c.rpm, clamp(rpm + gas * 1130 * (1 - clamp(speed / 12, 0, 1)), 936, 7100), 14, dt)
  const torque =
    (1 - 0.4 * c.damage) * min(c.spec.launch, c.spec.power / max(1, speed)) * (c.shift > 0 ? 0.25 : 1)
  const motor = reverse ? -brake * (speed < 9 ? 5 : 0) : gas * torque
  const braking = hand ? 6.6 : reverse ? 0 : brake * 13
  const drag = 0.48 + 0.00198 * speed ** 2 + sand * (1.38 + 0.018 * speed ** 2)
  const resist = min(speed / dt, drag + braking * grip) * sign(c.speed)
  const hill = ground(c.x + sin(c.angle), c.s + cos(c.angle)) - ground(c.x - sin(c.angle), c.s - cos(c.angle))
  const accel = motor * grip - resist - (speed > 0.4 ? hill * 4.9 : 0)

  // Front and rear slip angles share a friction budget with braking and drive.
  const v = max(3.6, speed)
  const frontSlip = c.steer * sign(c.speed) - atan((c.slide + 1.52 * c.spec.length * c.turn) / v)
  const rearSlip = -atan((c.slide - 1.52 * c.spec.length * c.turn) / v)
  const available = grip * (1 - 0.21 * min(1, abs(accel) / 10))
  const front = (player ? 8.32 : 6.85) * available * Math.tanh(frontSlip * 12)
  const rear = (hand ? 3.16 : player ? 8.53 : 7.55) * available * Math.tanh(rearSlip * 13)
  c.turn += ((player ? 0.94 : 0.71) * (front - rear) - c.turn * (hand ? 0.86 : 1.03)) * dt
  if (player && !hand && !c.air) {
    // Relax yaw when the key lifts and help a countersteer catch the rear axle.
    if (!steer || steer * c.turn < 0) c.turn *= Math.exp(-5.4 * dt)
  }
  c.turn = clamp(c.turn, -1.1, 1.1)
  c.slide += (front + rear - c.speed * c.turn - c.slide * (hand ? 0.65 : player ? 1.93 : 1.39)) * dt
  c.slide += dt * c.wind * min(1, speed / 13) * 2.7
  c.speed += dt * (accel + c.slide * c.turn)
  if (speed < 2) {
    c.slide *= 1 - 6 * dt
    c.turn *= 1 - 5 * dt
  }
  c.angle += c.turn * dt
  c.angle = Math.atan2(sin(c.angle), cos(c.angle))
  c.x += (sin(c.angle) * c.speed + cos(c.angle) * c.slide) * dt
  c.s += (cos(c.angle) * c.speed - sin(c.angle) * c.slide) * dt
  c.spin += (dt * c.speed) / 0.49
  c.hit = max(0, c.hit - dt * 2)
  for (const rock of obstacles) {
    if (abs(rock.s - c.s) > 4) continue
    const dx = c.x - rock.x,
      ds = c.s - rock.s
    const distance = max(0.001, hypot(dx, ds)),
      overlap = rock.radius + 1.14 - distance
    if (overlap <= 0) continue
    c.x += (dx / distance) * overlap
    c.s += (ds / distance) * overlap
    impact(c, speed)
    c.speed *= -0.21
    c.slide *= 0.28
  }
  suspension(c, dt, accel)
}
function contact(a, b) {
  const dx = a.x - b.x,
    ds = a.s - b.s
  if (abs(dx) > 5 || abs(ds) > 5 || abs(a.y - b.y) > 1.88) return
  const sn = sin(a.angle),
    cs = cos(a.angle)
  const side = dx * cs - ds * sn,
    along = dx * sn + ds * cs
  const across = 2.29 - abs(side),
    length = 2.27 * (a.spec.length + b.spec.length) - abs(along)
  if (across <= 0 || length <= 0) return
  const relative = b.angle - a.angle
  const closing =
    across < length
      ? (b.speed * sin(relative) + b.slide * cos(relative) - a.slide) * sign(side)
      : (b.speed * cos(relative) - b.slide * sin(relative) - a.speed) * sign(along)
  impact(a, closing)
  impact(b, closing)
  if (across < length) {
    const push = sign(side || 1) * across * 0.51
    a.x += cs * push
    b.x -= cs * push
    a.s -= sn * push
    b.s += sn * push
    a.slide += push * 3
    b.slide -= push * 3
  } else {
    const push = sign(along || 1) * length * 0.51
    a.s += cs * push
    b.s -= cs * push
    a.x += sn * push
    b.x -= sn * push
    const impulse = (b.speed - a.speed) * 0.57
    a.speed += impulse
    b.speed -= impulse
    a.hit = b.hit = min(1, abs(impulse) / 9)
  }
}
export function tick(cars, input, dt, time) {
  for (const c of cars) {
    if (c.time !== null) continue
    c.wind = windAt(c, time, stage)
    c.impactDelay = max(0, c.impactDelay - dt)
    drive(c, c.id ? bot(c, cars) : input, dt)
    if (c.id) c.stuck = c.speed < 2 ? c.stuck + dt : 0
    if (c.s < -12 || abs(c.x - center(c.s)) > 37 || c.stuck > 2.5) recover(c, cars)
    if (c.s >= finish) {
      if (abs(c.x - center(finish)) < 8.45) c.time = time
      else {
        c.s = finish - 7
        recover(c, cars)
      }
    }
  }
  for (const c of cars)
    for (const other of cars) if (c.id < other.id && c.time === null && other.time === null) contact(c, other)
}
