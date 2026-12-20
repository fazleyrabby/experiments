export const vehicles = [
  {
    name: 'Atlas T1',
    type: 'Rally pickup',
    power: 245,
    launch: 9.3,
    steering: 1.24,
    sandLoss: 0.39,
    length: 1,
  },
  { name: 'Viper RX', type: 'Dune buggy', power: 214, launch: 11, steering: 1.34, sandLoss: 0.34, length: 1 },
  {
    name: 'Sierra 4X',
    type: 'Rally SUV',
    power: 225,
    launch: 8.56,
    steering: 1.16,
    sandLoss: 0.19,
    length: 0.88,
  },
]
export function vehicleFor(id, choice) {
  return vehicles[id ? id % 3 : choice]
}
