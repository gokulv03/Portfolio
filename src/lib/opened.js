/**
 * opened — settles shortly after the preloader has lifted. 3D that sits further
 * down the page waits for it, so the opening gets the device to itself.
 *
 * inTurn — runs such work one piece at a time, each in a quiet moment, so
 * several scenes never start in the same frame.
 */
let done
export const opened = new Promise((resolve) => { done = resolve })
export const markOpened = () => setTimeout(done, 900) // the orb has grown by then

const quiet = () => new Promise((resolve) => {
  if (window.requestIdleCallback) window.requestIdleCallback(resolve, { timeout: 400 })
  else setTimeout(resolve, 60)
})
let queue = opened
export const inTurn = (load, start) => {
  const job = queue.then(load).then((m) => quiet().then(() => start(m)))
  queue = job.catch(() => {})
  return job
}
