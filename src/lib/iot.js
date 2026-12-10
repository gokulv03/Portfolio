/**
 * Timing and contents of the monitoring story, shared by the 3D scene
 * (src/three/iot.js) and the page (src/components/IotStory.jsx).
 *
 * A fault's life is `tau`: 0 when something breaks, 1 when half a second has
 * gone by. Scroll plays it slowly once; after that the visitor sets it off in
 * real time. The alarm comes before 1, which is all the project claims: the
 * steps in between are in the right order, not measured.
 */
const clamp01 = (x) => Math.min(Math.max(x, 0), 1)

export const CUES = {
  title:   [0, 0.085],
  nerves:  [0.135, 0.225],
  stream:  [0.27, 0.36],
  weather: [0.405, 0.525],
  pick:    [0.57, 0.655],
  slow:    [0.695, 0.83],
  live:    [0.875, 1.01],
}
export const LIVE_FROM = 0.855
export const LIMIT = 0.5 // seconds
export const ALARM = 0.86 // of the limit

export const slowAt = (p) => clamp01((p - 0.712) / 0.1)
/* validated from -10 to 85 degrees */
export const COLD = -10, HOT = 85
export const heatAt = (p) => clamp01((p - 0.425) / 0.075)

/* Eight examples: the project had eight peripherals, these stand in for them.
   The car's nose points towards -x, and +z is the side we see. */
export const SENSORS = [
  { name: 'Engine',    fault: 'running hot',        at: [-1.5, 0.7, -0.15] },
  { name: 'Battery',   fault: 'voltage dropping',   at: [-1.8, 0.62, 0.4] },
  { name: 'Wheel',     fault: 'slipping',           at: [-1.35, 0.36, 0.74] },
  { name: 'Vibration', fault: 'something is loose', at: [-0.3, 0.3, 0.35] },
  { name: 'Cabin air', fault: 'getting stuffy',     at: [0.25, 1.14, 0] },
  { name: 'Brakes',    fault: 'losing pressure',    at: [1.35, 0.42, 0.74] },
  { name: 'Tyre',      fault: 'going flat',         at: [1.35, 0.16, -0.78] },
  { name: 'Fuel',      fault: 'nearly empty',       at: [1.8, 0.56, -0.1] },
]
export const HUB = [-0.62, 0.8, 0]
