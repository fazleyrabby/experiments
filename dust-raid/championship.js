import { stages } from './stage.js'
import { vehicles } from './vehicles.js'
import { tick } from './race.js'

const checkpoint = 'dustRaidTour'
export function loadTour() {
  try {
    const saved = JSON.parse(localStorage.getItem(checkpoint))
    if (
      !Number.isInteger(saved?.car) ||
      !vehicles[saved.car] ||
      !Number.isInteger(saved.first) ||
      !stages[saved.first] ||
      !Array.isArray(saved.rounds) ||
      saved.rounds.length >= stages.length
    )
      return null
    if (
      saved.rounds.every(
        (times) =>
          Array.isArray(times) && times.length === 6 && times.every((t) => Number.isFinite(t) && t > 0),
      )
    )
      return saved
  } catch {}
  return null
}
export function nextStage(tour) {
  return (tour.first + tour.rounds.length) % stages.length
}
export function saveTour(tour) {
  try {
    if (tour.rounds.length < stages.length) localStorage.setItem(checkpoint, JSON.stringify(tour))
    else localStorage.removeItem(checkpoint)
  } catch {}
}
export function scoreRound(tour, cars) {
  // Run the remaining field to the line on the same clock, without rendering.
  let time = cars[0].time
  const limit = time + 360
  while (cars.some((c) => c.time === null) && time < limit) {
    time += 1 / 120
    tick(cars, null, 1 / 120, time)
  }
  const results = cars.map((c) => c.time ?? limit)
  tour.rounds.push(results)
  saveTour(tour)
  return standings(tour)
}
export function standings(tour) {
  const last = tour.rounds.at(-1)
  return last
    .map((time, id) => ({
      id,
      time,
      total: tour.rounds.reduce((sum, round) => sum + round[id], 0),
    }))
    .sort((a, b) => a.total - b.total || a.time - b.time || a.id - b.id)
}
