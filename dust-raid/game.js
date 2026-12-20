import * as T from 'three'
import { loadTour, nextStage, scoreRound, standings } from './championship.js'
import { vehicles } from './vehicles.js'
import { truck } from './model.js'
import {
  center,
  ground,
  clamp,
  environment,
  km,
  lengthAt,
  finish,
  chooseStage,
  stage,
  stages,
  disposeStage,
} from './stage.js'
import { tick, racer, recover, smooth } from './race.js'
import { plume, Engine } from './effects.js'

const el = (id) => document.getElementById(id)
const scene = new T.Scene()
const camera = new T.PerspectiveCamera(54, 1, 0.067, 1050)
const renderer = new T.WebGLRenderer({
  canvas: el('world'),
  antialias: true,
  powerPreference: 'high-performance',
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
let choice = 0
try {
  const saved = JSON.parse(localStorage.dustRaidSetup)
  if (Number.isInteger(saved.vehicle) && vehicles[saved.vehicle]) choice = saved.vehicle
  if (Number.isInteger(saved.track) && stages[saved.track]) chooseStage(saved.track)
} catch {}
let tour = loadTour()
let championship = false
let quick = { car: choice, track: stage }
let terrain = environment(scene, renderer)
const dust = plume(scene)
const engine = new Engine()
const garage = vehicles.map((_, i) => truck(0, i))
const fleet = Array.from({ length: 6 }, (_, i) => (i ? truck(i, i % vehicles.length) : garage[choice]))
for (const truck of fleet) scene.add(truck.root)
let cars = fleet.map((_, i) => racer(i, choice))
let state = 'menu',
  previous = 'menu',
  time = 0,
  clock = 0,
  elapsed = 0,
  view = 0,
  muted = false
let orbit = 0,
  dragX = null,
  yaw = 0,
  camY = 0
const keys = new Set()
const map = el('route').getContext('2d')

function setupRace(car, track) {
  if (car !== choice) {
    scene.remove(fleet[0].root)
    choice = car
    fleet[0] = garage[choice]
    scene.add(fleet[0].root)
  }
  if (track !== stage) {
    for (const car of fleet) scene.remove(car.root)
    scene.remove(dust.mesh)
    disposeStage(scene)
    chooseStage(track)
    terrain = environment(scene, renderer)
    for (const car of fleet) scene.add(car.root)
    scene.add(dust.mesh)
  }
  cars = fleet.map((_, i) => racer(i, choice))
  orbit = 0
  showSetup()
}
function showSetup() {
  const locked = championship && tour?.rounds.length > 0
  el('single').setAttribute('aria-pressed', !championship)
  el('series').setAttribute('aria-pressed', championship)
  el('series').textContent = !championship && tour?.rounds.length ? 'Resume tour' : 'Championship'
  for (const button of document.querySelectorAll('[data-pick]')) button.disabled = locked
  const round = (tour?.rounds.length ?? 0) + 1
  el('trackName').previousElementSibling.textContent = championship
    ? 'Stage ' + round + ' / ' + stages.length
    : 'Track'
  el('start').firstElementChild.textContent = locked
    ? 'Resume tour'
    : championship
      ? 'Start tour'
      : 'Start race'
  el('vehicle').textContent = vehicles[choice].name
  el('vehicle').previousElementSibling.textContent = vehicles[choice].type
  el('trackName').textContent = stages[stage].name
  el('country').textContent = stages[stage].country
  for (const node of document.querySelectorAll('.km')) node.textContent = km + ' km'
}
showSetup()
el('single').onclick = () => {
  if (!championship) return
  championship = false
  setupRace(quick.car, quick.track)
}
el('series').onclick = () => {
  if (championship) return
  championship = true
  if (tour) setupRace(tour.car, nextStage(tour))
  else showSetup()
}
for (const btn of document.querySelectorAll('[data-pick]')) {
  btn.onclick = () => {
    if (state !== 'menu') return
    const delta = Number(btn.dataset.step)
    if (btn.dataset.pick === 'car') setupRace((choice + delta + vehicles.length) % vehicles.length, stage)
    else setupRace(choice, (stage + delta + stages.length) % stages.length)
    quick = { car: choice, track: stage }
    try {
      localStorage.dustRaidSetup = JSON.stringify({ vehicle: choice, track: stage })
    } catch {}
  }
}
function resize() {
  camera.aspect = innerWidth / innerHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75, Math.sqrt(2560000 / (innerWidth * innerHeight))))
  renderer.setSize(innerWidth, innerHeight, false)
}
resize()
addEventListener('resize', resize)
function format(t) {
  const ms = Math.floor(t * 1000)
  return (
    String(Math.floor(ms / 60000)).padStart(2, '0') +
    ':' +
    String(Math.floor(ms / 1000) % 60).padStart(2, '0') +
    '.' +
    String(ms % 1000).padStart(3, '0')
  )
}
function position() {
  const c = cars[0]
  return 1 + cars.slice(1).filter((o) => o.time !== null || o.s > c.s).length
}
function change(mode) {
  state = mode
  const menu = mode === 'menu' || mode === 'help',
    dialog = ['help', 'pause', 'finish'].includes(mode)
  el('menu').hidden = el('shade').hidden = !menu
  el('hud').hidden = menu || dialog
  el('pause').hidden = el('camera').hidden = menu || dialog
  el('overlay').hidden = !dialog
  el('world').style.cursor = menu ? 'grab' : 'default'
  document.activeElement?.blur()
  keys.clear()
  for (const btn of document.querySelectorAll('.held')) btn.classList.remove('held')
  if (dialog) {
    el('heading').textContent = { help: 'Controls', pause: 'Paused', finish: 'Stage clear' }[mode]
    const scored = championship && tour?.rounds.length > 0
    const finished = scored && tour.rounds.length === stages.length
    el('standings').hidden = !scored || mode === 'help'
    if (!el('standings').hidden) {
      const rows = standings(tour)
      el('standings').innerHTML =
        '<div class="labels"><span>Driver</span><span>Stage</span><span>Total</span></div>' +
        rows
          .map(
            ({ id, time, total }, i) =>
              '<div class="' +
              (id === 0 ? 'you' : '') +
              '"><span>' +
              (i + 1) +
              ' · ' +
              (id ? '#' + (207 + id) : 'You') +
              '</span><span>' +
              format(time) +
              '</span><span>' +
              format(total) +
              '</span></div>',
          )
          .join('')
      if (mode === 'finish')
        el('heading').textContent = finished
          ? rows[0].id === 0
            ? 'Champion'
            : 'Final results'
          : 'Stage ' + tour.rounds.length + ' / ' + stages.length
    }
    el('help').hidden = mode !== 'help'
    el('results').hidden = mode !== 'finish'
    el('resume').textContent = { help: 'Back', pause: 'Resume', finish: 'Race again' }[mode]
    if (mode === 'finish' && championship) {
      el('resume').textContent = finished ? 'New championship' : 'Next · ' + stages[nextStage(tour)].name
    }
    el('restart').textContent = championship ? 'Restart stage' : 'Restart race'
    el('restart').hidden = mode !== 'pause'
    el('home').hidden = mode === 'help'
    el('resume').focus({ preventScroll: true })
  }
  engine.update(cars[0], false, !muted && !menu && !dialog)
}
function reset(menu = false) {
  cars = fleet.map((_, i) => racer(i, choice))
  el('round').textContent = championship
    ? 'Stage ' + ((tour?.rounds.length ?? 0) + 1) + ' / ' + stages.length
    : ''
  time = -3.3
  view = yaw = camY = orbit = 0
  dust.update([], 0, true)
  elapsed = 0
  if (!menu && window.AudioContext) engine.start()
  change(menu ? 'menu' : 'countdown')
}
function pause() {
  if (state === 'race' || state === 'countdown') {
    previous = state
    change('pause')
  } else if (state === 'pause') change(previous)
  else if (state === 'help') change('menu')
}
function finishRace() {
  let best = 0
  try {
    const key = stage ? 'dustRaidBest' + stage : 'dustRaidBest'
    best = Number(localStorage[key]) || 0
    if (!best || time < best) localStorage[key] = String(time)
  } catch {}
  el('results').innerHTML =
    '<p>Position<span>' +
    position() +
    ' / 6</span></p><p>Stage time<span>' +
    format(time) +
    '</span></p><p>Personal best<span>' +
    format(Math.min(time, best || time)) +
    '</span></p>'
  if (championship) scoreRound(tour, cars)
  change('finish')
}
function sound() {
  muted = !muted
  el('sound').classList.toggle('muted', muted)
  el('sound').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
}
function recoverPlayer() {
  if (state !== 'race') return
  recover(cars[0], cars)
  yaw = cars[0].angle
  camY = cars[0].y
}
function cycle() {
  if (state === 'race' || state === 'countdown') view = (view + 1) % 3
}
el('pause').onclick = pause
el('camera').onclick = cycle
el('recover').onclick = recoverPlayer
el('sound').onclick = sound
el('screen').onclick = async () => {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
el('screen').hidden = !document.fullscreenEnabled
el('controls').onclick = () => change('help')
el('start').onclick = () => {
  if (championship && !tour) tour = { car: choice, first: stage, rounds: [] }
  reset()
}
el('restart').onclick = () => reset()
el('home').onclick = () => {
  if (championship) {
    if (tour.rounds.length === stages.length || !tour.rounds.length) tour = null
    if (tour) setupRace(tour.car, nextStage(tour))
    else showSetup()
  }
  reset(true)
}
el('resume').onclick = () => {
  if (state !== 'finish') return pause()
  if (championship) {
    if (tour.rounds.length === stages.length) tour = { car: choice, first: tour.first, rounds: [] }
    setupRace(tour.car, nextStage(tour))
  }
  reset()
}
el('world').onpointerdown = (e) => {
  if (state !== 'menu') return
  dragX = e.clientX
  el('world').setPointerCapture(e.pointerId)
}
el('world').onpointermove = (e) => {
  if (dragX === null) return
  orbit -= (e.clientX - dragX) * 0.009
  dragX = e.clientX
}
el('world').onlostpointercapture = () => (dragX = null)
addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if (e.repeat) return
  if (e.code === 'Escape' || e.code === 'KeyP') pause()
  if (e.code === 'Enter' && document.activeElement === document.body && state === 'menu') el('start').click()
  if (e.code === 'KeyM') sound()
  if (e.code === 'KeyC') cycle()
  if (e.code === 'KeyR') recoverPlayer()
  keys.add(e.code)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  if (state === 'race' || state === 'countdown') pause()
})
for (const btn of document.querySelectorAll('[data-key]')) {
  btn.onpointerdown = (e) => {
    keys.add(btn.dataset.key)
    btn.setPointerCapture(e.pointerId)
    btn.classList.add('held')
  }
  btn.onlostpointercapture = () => {
    keys.delete(btn.dataset.key)
    btn.classList.remove('held')
  }
}
function controls() {
  const held = (a, b) => Number(keys.has(a) || keys.has(b))
  return {
    gas: held('KeyW', 'ArrowUp'),
    brake: held('KeyS', 'ArrowDown'),
    hand: keys.has('Space'),
    steer: held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
  }
}

function updateVehicles(menu) {
  for (const c of cars) {
    const { root, body, tires, brake, damage } = fleet[c.id]
    damage.value = c.damage
    root.visible = c.id === 0 || (!menu && c.time === null && Math.abs(c.s - cars[0].s) < 310)
    if (!root.visible) continue
    root.position.set(c.x, c.y, -c.s)
    root.rotation.y = -c.angle
    body.rotation.set(c.pitch, 0, c.roll + c.damage * 0.029)
    brake.color.setHex(c.braking ? 0xff5635 : 0xbe1010)
    tires.forEach((t, i) => {
      t.position.y = 0.49 + c.travel[i]
      t.rotation.y = i < 2 ? -c.steer : 0
      t.rotation.x = -c.spin
    })
  }
}
const { sin, cos } = Math
function cameraRig(c, dt, menu) {
  const aspect = camera.aspect,
    portrait = aspect <= 1
  const blend = menu ? 1 : T.MathUtils.smootherstep(-time, 1.15, 3.3)
  const near = view === 1,
    hood = view === 2
  const speed = Math.abs(c.speed)
  const width = portrait ? Math.min(0.836, 0.72 / aspect) : 0.503
  const heroFov = portrait ? 54 : 32
  const distance = Math.max(6.22, 4.85 / (2 * width * aspect * Math.tan((heroFov * Math.PI) / 360)))
  const turn = Math.atan2(sin(c.angle - yaw), cos(c.angle - yaw))
  yaw += turn * (1 - Math.exp(-dt * (hood ? 24 : 9.8)))
  camY = smooth(camY, c.y, 12, dt)
  const shake = (speed * 0.00052 + c.hit * 0.089) * sin(clock * 62)
  const back = hood ? -0.943 : near ? 6.65 : 8.77 + speed * 0.012
  const height = hood ? [1.63, 1.39, 1.73][choice] : near ? 2.48 : 3.26
  const heroAngle = 0.68 + orbit + 0.115 * sin(clock * 0.19)
  const dir = yaw + T.MathUtils.lerp(0, Math.PI - heroAngle, blend)
  const radius = T.MathUtils.lerp(back, distance, blend)
  const x = c.x - sin(dir) * radius,
    z = -c.s + cos(dir) * radius
  const y = hood ? c.y + height + c.pitch : Math.max(camY + height + shake, ground(x, -z) + 1.29)
  camera.position.set(
    x,
    T.MathUtils.lerp(y, Math.max(c.y + 1.44 + 0.14 * sin(clock * 0.32), ground(x, -z) + 1.08), blend),
    z,
  )
  const pitch = hood ? c.pitch : 0.52 * c.pitch
  const targetY = hood ? c.y + height - 0.47 + pitch * 10 : camY + 0.52 + pitch * 9
  camera.lookAt(
    c.x + sin(yaw) * 10 * (1 - blend),
    T.MathUtils.lerp(targetY, c.y + 1.005, blend),
    -c.s - cos(yaw) * 10 * (1 - blend),
  )
  camera.rotateZ((1 - blend) * (c.roll * 0.16 + shake * 0.066))
  camera.fov = T.MathUtils.lerp(
    (hood ? 66 : near ? 59 : 55) + (portrait ? 9 : 0) + speed * 0.19,
    heroFov,
    blend,
  )
  camera.setViewOffset(
    innerWidth,
    innerHeight,
    -innerWidth * (portrait ? 0 : 0.181) * blend,
    -innerHeight * (portrait ? -0.012 : 0.046) * blend,
    innerWidth,
    innerHeight,
  )
}
function minimap(c) {
  map.clearRect(0, 0, 300, 362)
  map.save()
  map.translate(150, 291)
  map.rotate(-c.angle)
  map.beginPath()
  for (let s = Math.max(0, c.s - 45); s <= Math.min(finish, c.s + 200); s += 2)
    map.lineTo((center(s) - c.x) * 1.5, (c.s - s) * 1.5)
  map.lineCap = 'round'
  map.strokeStyle = '#161718b0'
  map.lineWidth = 17
  map.stroke()
  map.strokeStyle = '#fff5de'
  map.lineWidth = 8
  map.stroke()
  for (const o of cars.slice(1)) {
    if (o.time !== null) continue
    map.beginPath()
    map.arc((o.x - c.x) * 1.5, (c.s - o.s) * 1.5, 7, 0, Math.PI * 2)
    map.fillStyle = '#201810'
    map.fill()
    map.strokeStyle = 'white'
    map.lineWidth = 2
    map.stroke()
  }
  map.restore()
  map.beginPath()
  map.moveTo(150, 269)
  map.lineTo(166, 306)
  map.lineTo(150, 299)
  map.lineTo(134, 306)
  map.closePath()
  map.fillStyle = '#ff540a'
  map.fill()
  map.strokeStyle = 'white'
  map.lineWidth = 3
  map.stroke()
}
function hud(c) {
  const d = lengthAt[clamp(Math.floor(c.s), 0, finish)]
  const damage = Math.round(c.damage * 100) + '%'
  el('damage').textContent = damage
  el('condition').firstElementChild.style.width = damage
  el('warning').hidden = c.wind < 0.085
  el('warning').textContent = c.wind < 0.54 ? 'Blowing sand' : 'Sandstorm'
  el('speed').textContent = Math.round(Math.abs(c.speed) * 3.6)
  el('gear').textContent = c.speed < -0.4 ? 'R' : c.gear
  el('rpm').style.width = c.rpm / 71 + '%'
  el('clock').textContent = format(Math.max(0, time))
  el('distance').textContent = (d / 1000).toFixed(2) + ' km'
  el('bar').style.width = (100 * d) / lengthAt[finish] + '%'
  el('position').firstChild.nodeValue = position()
  const off = Math.abs(c.x - center(c.s)) > 8
  el('note').textContent =
    time < 0
      ? Math.min(3, Math.ceil(-time))
      : time < 0.86
        ? 'Go!'
        : cos(c.angle) < 0
          ? 'Wrong way'
          : off
            ? 'Deep sand'
            : ''
  el('note').style.fontSize = time < 0.86 ? '12vh' : '2.8vh'
  minimap(c)
}
let last = performance.now()
function frame(now) {
  const dt = Math.min(0.075, (now - last) / 1000)
  last = now
  requestAnimationFrame(frame)
  if (state === 'pause' || state === 'finish') return
  clock += dt
  const menu = state === 'menu' || state === 'help'
  const c = cars[0]
  if (!menu) {
    const input = controls()
    elapsed += dt
    while (elapsed >= 1 / 120) {
      elapsed -= 1 / 120
      time += 1 / 120
      if (time < 0) continue
      state = 'race'
      tick(cars, input, 1 / 120, time)
      if (c.time !== null) {
        finishRace()
        return
      }
    }
    if (state === 'countdown') c.rpm = smooth(c.rpm, input.gas ? 4940 : 930, 8, dt)
    engine.update(c, input.gas, !muted)
    dust.update(cars, dt)
    hud(c)
  }
  updateVehicles(menu)
  cameraRig(c, dt, menu)
  terrain(camera, cars, clock, menu)
  renderer.render(scene, camera)
}
requestAnimationFrame(frame)
