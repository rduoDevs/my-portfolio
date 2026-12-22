// Everything the page says, in one place. Edit text here; App.tsx only lays
// it out. See docs/editing.md for what each field does.
import report from './assets/report.pdf'
import dexter1 from './assets/media/dexter-1.mp4'
import dexter1Poster from './assets/media/dexter-1.jpg'
import dexter2 from './assets/media/dexter-2.mp4'
import dexter2Poster from './assets/media/dexter-2.jpg'
import dexter3 from './assets/media/dexter-3.mp4'
import dexter3Poster from './assets/media/dexter-3.jpg'
import camera1 from './assets/media/camera-1.mp4'
import camera1Poster from './assets/media/camera-1.jpg'
import camera2 from './assets/media/camera-2.mp4'
import camera2Poster from './assets/media/camera-2.jpg'
import camera3 from './assets/media/camera-3.mp4'
import camera3Poster from './assets/media/camera-3.jpg'

export const EMAIL = 'rduong314@gmail.com'

export interface Link {
  label: string
  href: string
}

// the hero: name and the two subtitle lines
export const HERO = {
  name: 'Ryan Duong',
  studies: "applied math + cs @ brown ('28)",
  lede: 'computer graphics / systems / simulations',
}

export const LINKS: Link[] = [
  { label: 'github', href: 'https://github.com/rduoDevs/' },
  { label: 'linkedin', href: 'https://www.linkedin.com/in/ryanduongct' },
  { label: 'email', href: `mailto:${EMAIL}` },
  { label: 'x', href: 'https://x.com/ryanduong314' },
]

export interface Job {
  org: string
  role: string
  when: string
  where?: string
  note?: string
  // lead with the role rather than the org (for the indie games entry)
  lead?: 'role'
}

export const WORK: Job[] = [
  {
    org: 'Roblox',
    role: 'Software Engineer Intern',
    when: 'Summer 2026',
    where: 'San Mateo, CA',
    note: 'machine intelligence + smart npcs',
  },
  {
    org: 'HyAxiom',
    role: 'Software Engineer Intern',
    when: 'Summer 2025',
    where: 'East Hartford, CT',
    note: 'shipped their 1st mobile app',
  },
  {
    org: 'Brown Visual Computing',
    role: 'Research Assistant',
    when: '2026 – now',
    where: 'Providence, RI',
    note: 'interactive 3d vision + learning lab',
  },
  {
    org: 'Hobbyist',
    role: 'Indie Game Developer',
    lead: 'role',
    when: '2017 – now',
    note: '60 million plays & counting!',
  },
]

export const TEACHING = [
  { course: 'Computer Architecture', code: 'CSCI 1952Y', when: 'Spring 2026' },
  { course: 'Accelerated Intro to CS', code: 'CSCI 0190', when: 'Fall 2025' },
]

export const ACTIVITIES = [
  { org: 'Model United Nations', role: 'Secretary-General' },
  { org: 'CS DUG (Undergrad Group)', role: 'Executive Board' },
  { org: 'Viet Students Association', role: 'Graphics Chair' },
]

export interface Clip {
  src: string
  poster: string
  label: string // for screen readers
  // true for clips whose background has been keyed to the page colour (see
  // docs/editing.md): shown without a frame, so they float on the page
  cutout?: boolean
  // how much larger to show a cutout than its slot (default 1.4)
  zoom?: number
  // true to drop this clip when the row is too narrow to fit all of them on
  // one line (phones), so the reel never wraps onto a second row
  spare?: boolean
}

export interface Project {
  title: string
  blurb: string
  award?: string
  stack: string[]
  links: Link[]
  media?: Clip[] // short looping demo clips, shown under the entry
}

export const PROJECTS: Project[] = [
  {
    title: 'DEXTER',
    blurb:
      '3D scene reconstruction using voice-activated camera capture on some fancy smart glasses! fine-tuned VGGT & SAM transformers to create scenes for potential use in gaming & forensics. lovingly named after the TV show Dexter.',
    award: '2nd @ HackMIT 2025 (Mentra Challenge)',
    stack: ['PyTorch', 'VGGT', 'SAM', 'MentraOS', 'Supabase'],
    links: [
      { label: 'read more', href: 'https://plume.hackmit.org/project/ugfun-gvyux-bbxmw-kdmvi' },
      { label: 'code', href: 'https://github.com/Timothy2105/dexter/' },
    ],
    media: [
      { src: dexter1, poster: dexter1Poster, cutout: true, zoom: 1.2, spare: true, label: 'A point-cloud reconstruction of a juice box on a table' },
      { src: dexter2, poster: dexter2Poster, cutout: true, label: 'A point-cloud reconstruction of a plate of food' },
      { src: dexter3, poster: dexter3Poster, cutout: true, label: 'A point-cloud reconstruction of a person in a room' },
    ],
  },
  {
    title: 'The Hail Mary Protocol',
    blurb:
      'high-pressure social game to simulate multi-agent misalignment in LLMs. wrote up a report analyzing how its human-like traits (deceit, fear, etc.) prevented optimal decision-making. yes, i did watch Project Hail Mary before doing this.',
    stack: ['Node.js', 'Cerebras', 'Python', 'Matplotlib', 'Llama 3.1'],
    links: [
      { label: 'report', href: report },
      { label: 'code', href: 'https://github.com/rduoDevs/hail-mary-protocol' },
      { label: 'devpost', href: 'https://devpost.com/software/hail-mary-protocol' },
    ],
  },
  {
    title: 'oreOS',
    blurb:
      'baremetal kernel from scratch (bootup assembly, scheduling, framebuffers, syscalls, virtual memory, you name it). recently added SMP multicore support & GPU-accelerated graphics.',
    stack: ['C', 'ARM64', 'GDB', 'Raspberry Pi 3B (it runs!)'],
    links: [],
  },
  {
    title: 'CameraService',
    blurb:
      'open-source library based on raycasting to make customizable camera effects not natively supported on Roblox. works for both 2D, 2.5D, & 3D games! 1,000+ downloads :D',
    stack: ['Lua', 'Rojo'],
    links: [
      { label: 'demo', href: 'https://devforum.roblox.com/t/cameraservice-a-new-camera-for-a-new-roblox/1988655' },
      { label: 'code', href: 'https://github.com/rduoDevs/CameraService' },
    ],
    media: [
      { src: camera1, poster: camera1Poster, label: 'CameraService switching between camera modes in a Roblox game' },
      { src: camera2, poster: camera2Poster, label: 'CameraService shake and cinematic camera modes' },
      { src: camera3, poster: camera3Poster, spare: true, label: 'CameraService following a character across a field' },
    ],
  },
]
