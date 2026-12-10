/**
 * Every page of the site: its address, what search engines and shared links
 * say about it, and (for the stories) which one it leads on to. Plain data,
 * because the build reads it too: vite.config.js writes one HTML file per page
 * so that a shared link shows its own title and picture.
 */
const NAME = 'Gokul Vemulapalli'

export const PAGES = {
  home: {
    file: 'Work.jsx',
    path: '/',
    title: `${NAME} · Electrical Engineer`,
    description: 'Power electronics, embedded firmware and a few things brought to life. The work of Gokul Vemulapalli, electrical engineer in Nürnberg.',
    image: 'home',
  },
  personal: {
    file: 'Personal.jsx',
    path: '/personal',
    title: `${NAME} · Personal`,
    description: 'Made in Bengaluru. A day of the things I love, from morning to night.',
    image: 'personal',
  },
  buck: {
    file: 'BuckStory.jsx',
    path: '/work/buck-converter',
    title: `One circuit, drawn twice · ${NAME}`,
    description: 'The same buck converter with a careful layout and a careless one, and what the difference does to its noise.',
    image: 'buck-converter',
    next: 'rail',
  },
  rail: {
    file: 'RailStory.jsx',
    path: '/work/rail-launcher',
    title: `Fire only when told · ${NAME}`,
    description: 'An electromagnetic launcher and the firmware that decides when it fires. Your scroll is the signal.',
    image: 'rail-launcher',
    next: 'v2v',
  },
  v2v: {
    file: 'V2VStory.jsx',
    path: '/work/v2v-light',
    title: `Say it with light · ${NAME}`,
    description: 'Write a message and send it from one car to another, using nothing but a tail lamp.',
    image: 'v2v-light',
    next: 'iot',
  },
  iot: {
    file: 'IotStory.jsx',
    path: '/work/car-monitor',
    title: `Give a car nerves · ${NAME}`,
    description: 'Break something on a see-through car and watch it get caught in under half a second.',
    image: 'car-monitor',
    next: 'buck',
  },
}

export const pageAt = (pathname) => {
  const path = pathname.replace(/\/+$/, '') || '/'
  return Object.keys(PAGES).find((k) => PAGES[k].path === path) || 'home'
}
