import { duration, progress, timeAt } from './timing.js'
import { wildlife } from './flock.js'
import { lens } from './lens.js'
import { chase, cockpit } from './bikes.js'
import * as T from 'three'
import { world, sun, clock, sky, sin, min, smooth } from './core.js'
import { trail, at, bend, grade } from './trail.js'
import { city } from './city.js'

const cinematic = EXPORTING && document.body.dataset.film === 'landscape'
if (cinematic) sun.set(-0.72, 0.53, -0.54).normalize()
const canvas = document.querySelector('canvas')
const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' })
if (!context) {
  document.body.textContent =
    'Vertigo needs WebGL 2. Enable hardware acceleration or try another browser.'
  throw new Error('WebGL 2 is unavailable')
}
const renderer = new T.WebGLRenderer({ canvas, context })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.autoClear = false
const camera = new T.PerspectiveCamera(78, 1, 0.065, 3600)
const light = new T.DirectionalLight(cinematic ? 0xffd098 : 0xffebc9, cinematic ? 4.2 : 3.48)
light.castShadow = true
Object.assign(light.shadow.camera, { top: 18, bottom: -18, left: -18, right: 18, near: 0.5, far: 130 })
const mobile = matchMedia('(pointer:coarse)').matches
const shadowSize = mobile ? 1024 : 2048
light.shadow.mapSize.set(shadowSize, shadowSize)
light.shadow.bias = -0.00028
light.shadow.normalBias = 0.026
light.shadow.radius = 1.5
world.add(light, light.target, new T.HemisphereLight(0xd2e2ff, 0xe5bd95, cinematic ? 1.02 : 1.13))
city()
sky()
trail()
const optics = lens(renderer, camera),
  rider = chase(),
  handlebars = cockpit(),
  birds = wildlife()
function resize() {
  const width = cinematic ? 1920 : EXPORTING ? 1080 : innerWidth
  const height = cinematic ? 1080 : EXPORTING ? 1920 : innerHeight
  const a = (camera.aspect = width / height)
  camera.fov = 76 + 23 * smooth(1.58, 0.54, a)
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(
    EXPORTING
      ? 1
      : min(devicePixelRatio, Math.sqrt((mobile ? 1200000 : 2300000) / innerWidth / innerHeight)),
  )
  renderer.setSize(width, height, false)
  optics.resize()
}
resize()
if (!EXPORTING) window.addEventListener('resize', resize)
const params = new URLSearchParams(location.search)
let frames = 0,
  sampled = 0
const monitor = params.has('stats') ? document.body.appendChild(document.createElement('output')) : null
if (monitor) monitor.style.cssText = 'position:fixed;top:8px;left:8px;background:black;color:white'
let s = Math.min(320, Math.max(0, Number(params.get('s')) || 0)),
  paused = params.has('still'),
  last = 0
clock.value = timeAt(s)
function draw() {
  const t = clock.value
  const seamTime = t < duration / 2 ? t : t - duration
  const mist = cinematic ? smooth(1.74, 0.22, Math.abs(seamTime)) : 0
  const c = bend(s + 2),
    bob = sin(s * 2.4) * 0.012 + sin(s * 4.7) * 0.006
  const eye = at(s)
  eye.y += (grade(s + 1) + grade(s - 1)) * 0.5 - grade(s) + 1.68 + bob
  camera.position.copy(eye)
  const target = at(s + 6)
  target.y += 1.26
  camera.lookAt(target)
  if (cinematic) {
    camera.rotateX(0.031 + 0.035 * sin(t * 0.72))
    camera.rotateZ(-c * 2.03 + 0.007 * sin(s * 0.57))
  } else camera.rotateZ(-c * 2.46 + 0.012 * sin(s * 0.57))
  for (const obj of world.children) {
    const patch = obj.userData.patch
    if (patch) obj.visible = s < patch[0] + 32 && s > patch[0] - patch[1]
  }
  light.target.position.copy(at(s + 8))
  light.position.copy(light.target.position).addScaledVector(sun, 60)
  rider(s, t)
  birds(t)
  optics.begin()
  renderer.render(world, camera)
  if (monitor) {
    if (!sampled) sampled = last
    frames++
    if (last - sampled > 1000) {
      monitor.textContent =
        Math.round((1000 * frames) / (last - sampled)) +
        ' fps · ' +
        renderer.info.render.triangles +
        ' triangles · ' +
        Math.round(s) +
        ' m'
      sampled = last
      frames = 0
    }
  }
  optics.finish(mist, cinematic, seamTime)
  if (cinematic && mist > 0) {
    // Match the local cockpit pose and the light direction on both sides of the wrap.
    const local = seamTime * 12.6
    const view = camera.clone()
    const direction = camera.quaternion.clone()
    view.position.copy(at(local))
    view.position.y += 1.68
    const look = at(local + 6)
    look.y += 1.26
    view.lookAt(look)
    view.rotateZ(-bend(local + 2) * 2.03)
    camera.quaternion.slerp(view.quaternion, mist)
    handlebars(renderer, camera, s, local, mist)
    camera.quaternion.copy(direction)
  } else handlebars(renderer, camera, s)
}
// The sound stays opt-in so browsers can autoplay the visual ride.
// Once enabled, use the audio playhead as the clock to avoid accumulated drift.
const track = document.querySelector('audio')
const soundButton = document.querySelector('#sound')
let audible = false
function setAudio(on) {
  audible = on
  soundButton.setAttribute('aria-pressed', String(on))
  soundButton.setAttribute('aria-label', on ? 'Mute sound' : 'Enable sound')
  document
    .querySelector('#waves')
    .setAttribute('d', on ? 'M16 8q4 4 0 8M19 5q7 7 0 14' : 'm16 10 5 5m0-5-5 5')
  syncPlayback()
  reveal()
}
function syncPlayback() {
  if (!audible || paused || document.hidden) {
    track.pause()
    return
  }
  track.currentTime = clock.value
  track.play().catch((error) => {
    if (error.name !== 'AbortError') {
      console.warn('Audio playback unavailable', error)
      setAudio(false)
    }
  })
}
soundButton.onclick = () => setAudio(!audible)
document.addEventListener('visibilitychange', () => {
  last = 0
  syncPlayback()
})
let raf
function animate(ms) {
  const dt = min((ms - last) / 1000, 0.06)
  if (!paused && last) {
    clock.value =
      audible && !track.paused && track.readyState >= 2
        ? track.currentTime % duration
        : (clock.value + dt) % duration
    s = progress(clock.value)
  }
  last = ms
  draw()
  if (!paused) raf = requestAnimationFrame(animate)
}
const nav = document.querySelector('nav'),
  pause = document.querySelector('#pause')
let timer
function reveal() {
  nav.classList.add('on')
  clearTimeout(timer)
  if (!paused) timer = setTimeout(() => nav.classList.remove('on'), 1750)
}
function toggle() {
  paused = !paused
  syncPlayback()
  pause.setAttribute('aria-label', paused ? 'Play' : 'Pause')
  document.querySelector('#symbol').setAttribute('d', paused ? 'M7 5l11 7-11 7Z' : 'M8 5v14M16 5v14')
  if (!paused) {
    last = 0
    raf = requestAnimationFrame(animate)
  } else cancelAnimationFrame(raf)
  reveal()
}
function reset() {
  s = 0
  clock.value = 0
  track.currentTime = 0
  draw()
  reveal()
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen?.()
}
if (!document.fullscreenEnabled) document.querySelector('#full').remove()
pause.onclick = toggle
if (document.fullscreenEnabled) document.querySelector('#full').onclick = fullscreen
document.querySelector('#restart').onclick = reset
window.addEventListener('pointermove', reveal)
canvas.addEventListener('pointerdown', reveal)
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.code === 'Space') {
    e.preventDefault()
    toggle()
  }
  if (e.code === 'KeyM') setAudio(!audible)
  if (e.code === 'KeyR') reset()
  if (e.code === 'KeyF') fullscreen()
})
window.addEventListener('resize', () => {
  if (paused) draw()
})
if (paused) {
  pause.setAttribute('aria-label', 'Play')
  document.querySelector('#symbol').setAttribute('d', 'M7 5l11 7-11 7Z')
} else reveal()
if (EXPORTING) {
  import('./capture.js').then(({ capture }) =>
    capture(canvas, (t) => {
      clock.value = t
      s = progress(t)
      draw()
    }),
  )
} else raf = requestAnimationFrame(animate)
