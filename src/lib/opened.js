/**
 * opened — settles shortly after the preloader has lifted. 3D that sits further
 * down the page waits for it, so the opening gets the device to itself.
 */
let done
export const opened = new Promise((resolve) => { done = resolve })
export const markOpened = () => setTimeout(done, 900) // the orb has grown by then
