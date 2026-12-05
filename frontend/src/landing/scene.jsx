// The landing page's 3D story: a writer's desk with a paper-theatre model of a Karachi street. The camera
// moves along the desk as the page scrolls: the set → the script that gets crossed out → the cast →
// director and reviewer → the player on a phone in four languages → Kirdaar Studio on a laptop.
// Realism comes from image-based lighting (RoomEnvironment, generated in code), physically based
// materials, soft shadows and objects that rest on a surface. No model, HDR or font downloads.

import { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { STORY_STOPS, story } from './story-state'

const BG = '#0c0b0d'
const ACCENT = '#f2b23e' // the Unscripted logo's amber
const RED = '#b3202f' // the logo's red pen

// ---- camera path ---------------------------------------------------------------------------------
// One stop per story section. `shift` slides the whole desk sideways so the subject sits opposite the
// text of that chapter (positive = subject on the right, text on the left). Ignored on narrow screens.
const STOPS = [
  { pos: [0.9, 2.5, 6.0], look: [0.15, 0.3, 0.1], shift: 1.35 }, // hero: the whole set
  { pos: [-2.55, 2.55, 2.35], look: [-2.75, 0, 0.45], shift: -1.0 }, // 01 the script (text right)
  { pos: [0.05, 0.95, 2.75], look: [-0.05, 0.36, 0.45], shift: 1.0 }, // 02 the cast (text left)
  { pos: [-1.65, 2.05, 1.2], look: [-2.45, 0.05, -0.85], shift: -0.85 }, // 03 director and reviewer (text right)
  { pos: [-1.0, 2.0, 2.75], look: [-1.35, 0, 1.55], shift: 0.8 }, // 04 the player (text left)
  { pos: [1.45, 1.55, 1.75], look: [2.95, 0.5, -0.55], shift: -1.05 }, // 05 Kirdaar Studio (text right)
]

const smooth = (t) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}
/** 0 before chapter i is reached, rising to 1 as the camera arrives there. */
const reached = (p, i) => smooth(p * (STORY_STOPS - 1) - (i - 1))

// ---- canvas textures -----------------------------------------------------------------------------

const SANS = "Geist, 'Segoe UI', system-ui, sans-serif"
const MONO = "'Geist Mono', 'Courier Prime', ui-monospace, monospace"
const SERIF = "'Instrument Serif', Georgia, serif"
const TYPEWRITER = "'Courier Prime', 'Courier New', monospace"

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  draw(g, c)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function rr(g, x, y, w, h, r, fill) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fillStyle = fill
  g.fill()
}

function noise(g, w, h, amount, seed = 1) {
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const img = g.getImageData(0, 0, w, h)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * amount
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  g.putImageData(img, 0, 0)
}

/** Word-wrap text into lines that fit maxWidth; returns the y after the last line. */
function wrap(g, text, x, y, maxWidth, lineHeight) {
  // Languages without spaces (Japanese) wrap per character.
  const units = /\s/.test(text) ? text.split(' ') : [...text]
  const joiner = /\s/.test(text) ? ' ' : ''
  let line = ''
  for (const u of units) {
    const test = line ? line + joiner + u : u
    if (g.measureText(test).width > maxWidth && line) {
      g.fillText(line, x, y)
      y += lineHeight
      line = u
    } else line = test
  }
  if (line) g.fillText(line, x, y)
  return y + lineHeight
}

function deskTop() {
  return canvasTexture(1024, 1024, (g) => {
    g.fillStyle = '#2a1e17'
    g.fillRect(0, 0, 1024, 1024)
    // walnut grain: long wavy lines of slightly different tone
    let s = 4
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 140; i++) {
      const y = rnd() * 1024
      g.strokeStyle = rnd() > 0.5 ? 'rgba(255,220,180,0.035)' : 'rgba(0,0,0,0.12)'
      g.lineWidth = 1 + rnd() * 3
      g.beginPath()
      g.moveTo(0, y)
      g.bezierCurveTo(300, y + (rnd() - 0.5) * 40, 700, y + (rnd() - 0.5) * 40, 1024, y + (rnd() - 0.5) * 20)
      g.stroke()
    }
    noise(g, 1024, 1024, 14, 5)
  })
}

/** The model street's top: asphalt with lane marks, a curb and a pavement at the back. */
function streetTop() {
  return canvasTexture(1360, 840, (g) => {
    g.fillStyle = '#3b3c3e'
    g.fillRect(0, 0, 1360, 840)
    noise(g, 1360, 840, 26, 9)
    // pavement and curb along the back
    g.fillStyle = '#8f897e'
    g.fillRect(0, 0, 1360, 170)
    g.strokeStyle = 'rgba(40,36,30,0.35)'
    g.lineWidth = 2
    for (let x = 0; x < 1360; x += 68) {
      g.beginPath()
      g.moveTo(x, 0)
      g.lineTo(x, 170)
      g.stroke()
    }
    g.beginPath()
    g.moveTo(0, 85)
    g.lineTo(1360, 85)
    g.stroke()
    g.fillStyle = '#d8d2c6'
    g.fillRect(0, 170, 1360, 14)
    for (let x = 0; x < 1360; x += 80) g.fillRect(x, 170, 40, 14)
    g.fillStyle = '#1d1e20'
    for (let x = 40; x < 1360; x += 80) g.fillRect(x, 170, 40, 14)
    // lane dashes
    g.fillStyle = 'rgba(232,226,210,0.85)'
    for (let x = 30; x < 1360; x += 150) g.fillRect(x, 512, 90, 10)
    // oil stains and tyre marks
    g.fillStyle = 'rgba(0,0,0,0.18)'
    for (const [x, y, r] of [[420, 640, 40], [880, 380, 30], [1100, 700, 26]]) {
      g.beginPath()
      g.ellipse(x, y, r * 1.6, r, 0.2, 0, Math.PI * 2)
      g.fill()
    }
  })
}

const SCRIPT = {
  w: 900,
  h: 1200,
  // [character, direction, line, y of the line in px]
  lines: [
    ['SALEEM', '(rote hue)', 'Sahab, meri koi ghalti nahi thi!', 520],
    ['AHMED', '(ghaddi dekhte hue)', 'Mujhe flight pakadni hai. Kitna chahiye?', 700],
    ['CONSTABLE RAZA', '(aate hue)', 'Chalo, dono thaane chalo.', 880],
  ],
}

function scriptPage() {
  return canvasTexture(SCRIPT.w, SCRIPT.h, (g) => {
    g.fillStyle = '#f5f0e4'
    g.fillRect(0, 0, SCRIPT.w, SCRIPT.h)
    noise(g, SCRIPT.w, SCRIPT.h, 8, 13)
    g.fillStyle = 'rgba(179,32,47,0.35)'
    g.fillRect(70, 0, 2, SCRIPT.h) // margin rule
    g.fillStyle = '#211d18'
    g.font = `700 30px ${TYPEWRITER}`
    g.fillText('EXT. SHAHRAH-E-FAISAL, KARACHI — 5:00 PM', 110, 120)
    g.font = `400 28px ${TYPEWRITER}`
    wrap(g, '40° garmi. Traffic jam. Ek hara rickshaw ek safed BMW ki pichli door mein ja lagta hai. Majma jama hone lagta hai.', 110, 190, 700, 42)
    g.textAlign = 'center'
    for (const [who, how, line, y] of SCRIPT.lines) {
      g.font = `700 28px ${TYPEWRITER}`
      g.fillText(who, 450, y - 74)
      g.font = `400 26px ${TYPEWRITER}`
      g.fillStyle = '#5c5246'
      g.fillText(how, 450, y - 38)
      g.fillStyle = '#211d18'
      g.font = `400 28px ${TYPEWRITER}`
      g.fillText(line, 450, y)
    }
    g.textAlign = 'left'
    g.font = `400 22px ${TYPEWRITER}`
    g.fillStyle = '#8a7f70'
    g.fillText('— 1 —', 420, 1140)
  })
}

function stampMark(text, color) {
  return canvasTexture(640, 220, (g) => {
    g.clearRect(0, 0, 640, 220)
    g.strokeStyle = color
    g.lineWidth = 12
    g.beginPath()
    g.roundRect(14, 14, 612, 192, 18)
    g.stroke()
    g.fillStyle = color
    g.font = `800 104px ${SERIF}`
    g.textAlign = 'center'
    g.fillText(text, 320, 146)
    // worn ink: knock out a few specks so it reads as a rubber stamp
    const img = g.getImageData(0, 0, 640, 220)
    let s = 21
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    for (let i = 3; i < img.data.length; i += 4) if (img.data[i] > 0 && rnd() < 0.12) img.data[i] *= 0.35
    g.putImageData(img, 0, 0)
  })
}

function nameTent(name, role) {
  return canvasTexture(520, 200, (g) => {
    g.fillStyle = '#f4efe3'
    g.fillRect(0, 0, 520, 200)
    noise(g, 520, 200, 8, name.length)
    g.fillStyle = '#1f1b16'
    g.font = `400 64px ${SERIF}`
    g.fillText(name, 26, 96)
    g.fillStyle = '#7a6f60'
    g.font = `400 26px ${MONO}`
    g.fillText(role.toUpperCase(), 28, 150)
    g.fillStyle = ACCENT
    g.fillRect(26, 172, 60, 4)
  })
}

function slate() {
  return canvasTexture(840, 600, (g) => {
    g.fillStyle = '#17181a'
    g.fillRect(0, 0, 840, 600)
    noise(g, 840, 600, 12, 31)
    g.strokeStyle = 'rgba(236,232,224,0.55)'
    g.lineWidth = 3
    g.strokeRect(30, 30, 780, 540)
    for (const y of [210, 380]) {
      g.beginPath()
      g.moveTo(30, y)
      g.lineTo(810, y)
      g.stroke()
    }
    g.beginPath()
    g.moveTo(420, 210)
    g.lineTo(420, 380)
    g.stroke()
    g.fillStyle = 'rgba(240,236,228,0.9)'
    g.font = `400 92px ${SERIF}`
    g.fillText('Unscripted', 60, 150)
    g.font = `400 28px ${MONO}`
    g.fillStyle = 'rgba(240,236,228,0.6)'
    g.fillText('SCENE', 60, 252)
    g.fillText('TAKE', 450, 252)
    g.fillText('DIRECTOR', 60, 422)
    g.fillStyle = 'rgba(240,236,228,0.92)'
    g.font = `400 64px ${SERIF}`
    g.fillText('01', 60, 345)
    g.fillText('∞', 450, 345)
    g.fillText('AI agent', 60, 520)
  })
}

function clapperStripes() {
  return canvasTexture(840, 90, (g) => {
    g.fillStyle = '#efece6'
    g.fillRect(0, 0, 840, 90)
    g.fillStyle = '#121214'
    for (let x = -90; x < 900; x += 120) {
      g.beginPath()
      g.moveTo(x, 90)
      g.lineTo(x + 60, 0)
      g.lineTo(x + 120, 0)
      g.lineTo(x + 60, 90)
      g.fill()
    }
  })
}

function reviewSlip() {
  return canvasTexture(600, 800, (g) => {
    g.fillStyle = '#f6f2e8'
    g.fillRect(0, 0, 600, 800)
    noise(g, 600, 800, 8, 17)
    g.fillStyle = '#1f1b16'
    g.font = `600 30px ${SANS}`
    g.fillText('Reviewer · Turn 2', 40, 70)
    g.fillStyle = '#7a6f60'
    g.font = `400 22px ${MONO}`
    g.fillText('AHMED MALIK · DRAFT 1', 40, 110)
    g.fillStyle = '#d9d2c4'
    g.fillRect(40, 132, 520, 2)
    g.fillStyle = '#3a342c'
    g.font = `italic 400 30px ${SERIF}`
    wrap(g, '“Achha, achha! Yeh lo, 2,000 rupees. Ab jao.”', 40, 190, 520, 40)
    g.font = `400 24px ${SANS}`
    g.fillStyle = '#1f1b16'
    wrap(g, 'Too little money for a man who is scared of missing his flight. Rewrite it.', 40, 310, 520, 34)
    g.fillStyle = '#d9d2c4'
    g.fillRect(40, 450, 520, 2)
    g.fillStyle = '#7a6f60'
    g.font = `400 22px ${MONO}`
    g.fillText('DRAFT 2', 40, 495)
    g.fillStyle = '#3a342c'
    g.font = `italic 400 30px ${SERIF}`
    wrap(g, '“Yeh lo, 10,000 rupees. Bas ab khush? Mujhe airport jaana hai!”', 40, 550, 520, 40)
    g.fillStyle = '#2f7d55'
    g.font = `600 26px ${SANS}`
    g.fillText('✓ Approved', 40, 700)
  })
}

const PHONE_LINES = [
  ['Roman Urdu', 'Arre bhai! Dekho na mera kya haal kar diya! Mere paanch bachche hain ghar pe!'],
  ['English', 'Brother! Look what you’ve done to me! I have five children at home!'],
  ['हिन्दी', 'जनाब! ये तो टूट गया है! मेरी तो सारी कमाई ही यही है! मेरे पाँच छोटे बच्चे हैं घर पे!'],
  ['日本語', 'え？動けません！これ、壊れてるんです！お願いです、子供が５人いるんです！'],
]

/** The story player on a phone (its own dark theme), with the scene art once it has loaded. */
function phoneScreens(art) {
  return PHONE_LINES.map(([lang, line]) =>
    canvasTexture(440, 900, (g) => {
      g.fillStyle = '#0a0a0b'
      g.fillRect(0, 0, 440, 900)
      if (art) g.drawImage(art, 0, 0, art.width, art.height, -60, 60, 560, 560)
      const fade = g.createLinearGradient(0, 380, 0, 660)
      fade.addColorStop(0, 'rgba(10,10,11,0)')
      fade.addColorStop(1, 'rgba(10,10,11,1)')
      g.fillStyle = fade
      g.fillRect(0, 380, 440, 280)
      g.fillStyle = '#f5f2ec'
      g.font = `600 26px ${SANS}`
      g.fillText('The Rickshaw Accident', 26, 46)
      rr(g, 302, 74, 112, 34, 17, 'rgba(242,178,62,0.95)')
      g.fillStyle = '#1b1406'
      g.font = `600 17px ${SANS}`
      g.textAlign = 'center'
      g.fillText(lang, 358, 97)
      g.textAlign = 'left'
      // the dialogue bubble
      rr(g, 20, 600, 400, 230, 18, '#f3efe6')
      rr(g, 20, 600, 400, 50, 18, '#2f8f5b')
      g.fillRect(20, 630, 400, 20)
      g.fillStyle = '#ffffff'
      g.font = `600 21px ${SANS}`
      g.fillText('Saleem', 38, 633)
      g.fillStyle = '#1d2a22'
      g.font = `400 21px ${SANS}`
      wrap(g, line, 38, 684, 360, 30)
      g.fillStyle = '#8b857a'
      g.font = `400 16px ${MONO}`
      g.fillText('TURN 1 / 12', 32, 870)
    }),
  )
}

/** Kirdaar Studio's dashboard on the laptop, in the Studio's own dark theme. */
function studioScreen() {
  return canvasTexture(1280, 800, (g) => {
    g.fillStyle = '#030712'
    g.fillRect(0, 0, 1280, 800)
    g.fillStyle = '#0b1020'
    g.fillRect(0, 0, 1280, 64)
    g.fillStyle = '#fcd34d'
    g.font = `700 26px ${SANS}`
    g.fillText('Kirdaar Studio', 32, 42)
    const tabs = ['Dashboard', 'My stories', 'Stories', 'Profile']
    tabs.forEach((t, i) => {
      if (i === 0) rr(g, 262 + i * 140, 16, 128, 34, 8, 'rgba(245,158,11,0.2)')
      g.fillStyle = i === 0 ? '#fcd34d' : '#9ca3af'
      g.font = `500 18px ${SANS}`
      g.fillText(t, 280 + i * 140, 40)
    })
    g.fillStyle = '#f3f4f6'
    g.font = `700 40px ${SANS}`
    g.fillText('Hello, Hamza!', 32, 132)
    g.fillStyle = '#9ca3af'
    g.font = `400 19px ${SANS}`
    g.fillText('Pakistan  ·  Story language: Roman Urdu', 32, 168)
    rr(g, 900, 100, 200, 46, 10, '#f59e0b')
    g.fillStyle = '#111827'
    g.font = `700 18px ${SANS}`
    g.fillText('New story with AI', 922, 130)
    const cards = [['MY STORIES', '3', '1 private · 1 in review · 1 published'], ['MY CHARACTERS', '12', 'Across all my stories'], ['STORIES PLAYED', '18', 'Full timeline under “Stories”']]
    cards.forEach(([l, v, s], i) => {
      const x = 32 + i * 300
      rr(g, x, 200, 284, 150, 14, 'rgba(255,255,255,0.05)')
      g.fillStyle = '#9ca3af'
      g.font = `500 15px ${SANS}`
      g.fillText(l, x + 20, 236)
      g.fillStyle = '#f3f4f6'
      g.font = `700 48px ${SANS}`
      g.fillText(v, x + 20, 296)
      g.fillStyle = '#6b7280'
      g.font = `400 15px ${SANS}`
      g.fillText(s, x + 20, 330)
    })
    rr(g, 932, 200, 316, 150, 14, 'rgba(255,255,255,0.05)')
    g.fillStyle = '#9ca3af'
    g.font = `500 15px ${SANS}`
    g.fillText('TODAY’S LIMIT', 952, 236)
    for (const [label, used, total, y] of [['AI stories', 1, 3, 270], ['Story runs', 4, 10, 318]]) {
      g.fillStyle = '#d1d5db'
      g.font = `400 15px ${SANS}`
      g.fillText(label, 952, y)
      rr(g, 952, y + 10, 270, 8, 4, 'rgba(255,255,255,0.1)')
      rr(g, 952, y + 10, (270 * used) / total, 8, 4, '#f59e0b')
    }
    g.fillStyle = '#9ca3af'
    g.font = `600 15px ${SANS}`
    g.fillText('RECENT STORIES', 32, 410)
    const rows = [['Shaadi ka Khana', 'Published', '#34d399'], ['Lift mein Phanse', 'In review', '#fcd34d'], ['Mumbai Local', 'Private draft', '#d1d5db']]
    rows.forEach(([t, st, c], i) => {
      const y = 430 + i * 70
      rr(g, 32, y, 1216, 58, 10, 'rgba(255,255,255,0.03)')
      g.fillStyle = '#f3f4f6'
      g.font = `500 20px ${SANS}`
      g.fillText(t, 56, y + 37)
      rr(g, 980, y + 14, 150, 30, 8, 'rgba(255,255,255,0.06)')
      g.fillStyle = c
      g.font = `600 15px ${SANS}`
      g.fillText(st, 996, y + 35)
    })
  })
}

function keyboard() {
  return canvasTexture(1024, 680, (g) => {
    g.fillStyle = '#9fa4ab'
    g.fillRect(0, 0, 1024, 680)
    noise(g, 1024, 680, 10, 41)
    for (let row = 0; row < 5; row++)
      for (let k = 0; k < 13; k++) rr(g, 64 + k * 69, 40 + row * 64, 58, 54, 8, '#26282c')
    rr(g, 230, 360, 560, 54, 8, '#26282c')
    rr(g, 362, 450, 300, 190, 14, 'rgba(0,0,0,0.12)')
  })
}

// ---- materials -------------------------------------------------------------------------------------

function useMaterials() {
  return useMemo(() => ({
    paper: new THREE.MeshStandardMaterial({ color: '#f4efe3', roughness: 0.93 }),
    plywood: new THREE.MeshStandardMaterial({ color: '#b58b5c', roughness: 0.78 }),
    cardboardBack: new THREE.MeshStandardMaterial({ color: '#b39874', roughness: 0.95 }),
    carPaint: new THREE.MeshPhysicalMaterial({ color: '#ecebe7', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 }),
    rickshawGreen: new THREE.MeshPhysicalMaterial({ color: '#2f7f52', roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    canopy: new THREE.MeshStandardMaterial({ color: '#d9a82f', roughness: 0.7 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.9 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#c9ccd1', metalness: 1, roughness: 0.25 }),
    darkGlass: new THREE.MeshPhysicalMaterial({ color: '#15191f', roughness: 0.08, metalness: 0.1, clearcoat: 1 }),
    aluminium: new THREE.MeshStandardMaterial({ color: '#b9bdc3', metalness: 1, roughness: 0.34 }),
    bezel: new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 0.3, metalness: 0.2 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, transparent: true, opacity: 0.1, clearcoat: 1 }),
    penRed: new THREE.MeshPhysicalMaterial({ color: RED, roughness: 0.35, clearcoat: 0.8 }),
    ink: new THREE.MeshStandardMaterial({ color: RED, roughness: 0.6 }),
    stampWood: new THREE.MeshStandardMaterial({ color: '#7a5233', roughness: 0.7 }),
  }), [])
}

const rounded = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 5, r)

/** A display surface: shows its picture like a lit screen (not shaded by the room). */
function Screen({ map, w, h, matRef }) {
  return (
    <mesh>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial ref={matRef} map={map} toneMapped={false} />
    </mesh>
  )
}

// ---- set pieces ------------------------------------------------------------------------------------

function Desk() {
  const tex = useMemo(() => {
    const t = deskTop()
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(4, 4)
    return t
  }, [])
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -1]} receiveShadow>
      <planeGeometry args={[30, 24]} />
      <meshStandardMaterial map={tex} roughness={0.55} envMapIntensity={0.7} />
    </mesh>
  )
}

const BOARD = { w: 3.4, d: 2.1, h: 0.08, x: 0, z: 0 }

function StreetModel() {
  const m = useMaterials()
  const top = useMemo(streetTop, [])
  const board = useMemo(() => rounded(BOARD.w, BOARD.h, BOARD.d, 0.012), [])
  return (
    <group position={[BOARD.x, 0, BOARD.z]}>
      <mesh geometry={board} position={[0, BOARD.h / 2, 0]} material={m.plywood} castShadow receiveShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BOARD.h + 0.001, 0]} receiveShadow>
        <planeGeometry args={[BOARD.w - 0.02, BOARD.d - 0.02]} />
        <meshStandardMaterial map={top} roughness={0.85} />
      </mesh>
      {/* raised pavement block along the back edge */}
      <mesh position={[0, BOARD.h + 0.02, -BOARD.d / 2 + 0.215]} castShadow receiveShadow>
        <boxGeometry args={[BOARD.w - 0.02, 0.04, 0.41]} />
        <meshStandardMaterial color="#8f897e" roughness={0.9} />
      </mesh>
      <Rickshaw m={m} />
      <Car m={m} />
      <LampPost m={m} />
    </group>
  )
}

function Wheel({ m, position, r = 0.07, w = 0.045 }) {
  return (
    <group position={position} rotation={[Math.PI / 2, 0, 0]}>
      <mesh material={m.rubber} castShadow>
        <cylinderGeometry args={[r, r, w, 24]} />
      </mesh>
      <mesh position={[0, w / 2 + 0.001, 0]} material={m.chrome}>
        <cylinderGeometry args={[r * 0.5, r * 0.5, 0.004, 20]} />
      </mesh>
    </group>
  )
}

function Rickshaw({ m }) {
  const body = useMemo(() => rounded(0.66, 0.24, 0.36, 0.06), [])
  const nose = useMemo(() => rounded(0.2, 0.3, 0.2, 0.05), [])
  const roof = useMemo(() => rounded(0.58, 0.035, 0.4, 0.015), [])
  return (
    <group position={[-0.55, BOARD.h, 0.05]} rotation={[0, 0.45, 0]}>
      <mesh geometry={body} position={[-0.04, 0.21, 0]} material={m.rickshawGreen} castShadow receiveShadow />
      <mesh geometry={nose} position={[0.32, 0.24, 0]} material={m.rickshawGreen} castShadow />
      {/* bent bumper: the accident */}
      <mesh position={[0.43, 0.13, 0.02]} rotation={[0, 0.35, 0.08]} material={m.chrome} castShadow>
        <boxGeometry args={[0.025, 0.04, 0.24]} />
      </mesh>
      <mesh geometry={roof} position={[-0.06, 0.55, 0]} material={m.canopy} castShadow />
      {[[-0.3, -0.17], [-0.3, 0.17], [0.18, -0.17], [0.18, 0.17]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.43, z]} material={m.rubber} castShadow>
          <cylinderGeometry args={[0.008, 0.008, 0.24, 8]} />
        </mesh>
      ))}
      <Wheel m={m} position={[0.32, 0.07, 0]} />
      <Wheel m={m} position={[-0.26, 0.07, 0.2]} />
      <Wheel m={m} position={[-0.26, 0.07, -0.2]} />
    </group>
  )
}

function Car({ m }) {
  const body = useMemo(() => rounded(1.0, 0.2, 0.44, 0.07), [])
  const cabin = useMemo(() => rounded(0.54, 0.17, 0.4, 0.07), [])
  return (
    <group position={[0.62, BOARD.h, -0.12]} rotation={[0, -0.28, 0]}>
      <mesh geometry={body} position={[0, 0.17, 0]} material={m.carPaint} castShadow receiveShadow />
      <mesh geometry={cabin} position={[-0.06, 0.34, 0]} material={m.darkGlass} castShadow />
      {/* the dent on the left rear door */}
      <mesh position={[-0.26, 0.17, 0.222]} rotation={[0, 0, 0.3]}>
        <circleGeometry args={[0.05, 20]} />
        <meshStandardMaterial color="#b9b6ae" roughness={0.6} />
      </mesh>
      {[[0.33, 0.21], [0.33, -0.21], [-0.33, 0.21], [-0.33, -0.21]].map(([x, z], i) => (
        <Wheel key={i} m={m} position={[x, 0.08, z]} r={0.08} w={0.05} />
      ))}
    </group>
  )
}

function LampPost({ m }) {
  return (
    <group position={[1.35, BOARD.h + 0.04, -0.85]}>
      <mesh position={[0, 0.45, 0]} material={m.aluminium} castShadow>
        <cylinderGeometry args={[0.012, 0.016, 0.9, 12]} />
      </mesh>
      <mesh position={[-0.08, 0.89, 0]} rotation={[0, 0, Math.PI / 2]} material={m.aluminium} castShadow>
        <cylinderGeometry args={[0.009, 0.009, 0.17, 8]} />
      </mesh>
      <mesh position={[-0.16, 0.875, 0]} material={m.bezel} castShadow>
        <boxGeometry args={[0.07, 0.025, 0.04]} />
      </mesh>
    </group>
  )
}

// The cast: printed cardboard standees on small wooden bases, as in a model theatre.
const CAST = [
  { name: 'Saleem', role: 'Rickshaw driver', img: '/landing/saleem.webp', x: -1.15, z: 0.62 },
  { name: 'Constable Raza', role: 'Traffic police', img: '/landing/raza.webp', x: -0.4, z: 0.72 },
  { name: 'Ahmed Malik', role: 'Businessman', img: '/landing/ahmed.webp', x: 0.4, z: 0.66 },
  { name: 'Uncle Jameel', role: 'Shopkeeper', img: '/landing/jameel.webp', x: 1.12, z: 0.58 },
]
const STANDEE = 0.64

function Cast({ reduced }) {
  const m = useMaterials()
  const textures = useLoader(THREE.TextureLoader, CAST.map((c) => c.img))
  useMemo(() => textures.forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8 }), [textures])
  const depth = useMemo(() => textures.map((t) => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: 0.5 })), [textures])
  const tents = useMemo(() => CAST.map((c) => nameTent(c.name, c.role)), [])
  const base = useMemo(() => rounded(0.2, 0.04, 0.09, 0.008), [])
  const standees = useRef([])
  const tentRefs = useRef([])
  const start = useRef(null)

  useFrame(({ clock }) => {
    if (start.current === null) start.current = clock.elapsedTime
    const since = clock.elapsedTime - start.current
    const cast = reached(story.progress, 2)
    CAST.forEach((_, i) => {
      // On load each standee is set down onto the board with a short settle (not grown from nothing).
      const s = standees.current[i]
      if (s) {
        const t = reduced ? 1 : smooth((since - 0.35 - i * 0.18) / 0.7)
        s.position.y = (1 - t) * 0.6
        s.rotation.z = (1 - t) * (i % 2 ? 0.12 : -0.12)
        s.visible = t > 0.001
      }
      // In the cast chapter a folded name card is placed in front of each one.
      const n = tentRefs.current[i]
      if (n) {
        const t = smooth((cast - i * 0.12) * 1.8)
        n.position.y = (1 - t) * 0.3
        n.visible = t > 0.001
      }
    })
  })

  return (
    <group position={[BOARD.x, 0, BOARD.z]}>
      {CAST.map((c, i) => (
        <group key={c.name} position={[c.x, BOARD.h, c.z]} rotation={[0, (0.5 - i / 3) * 0.35, 0]}>
          <group ref={(el) => { standees.current[i] = el }}>
            <mesh geometry={base} position={[0, 0.02, 0]} material={m.stampWood} castShadow receiveShadow />
            <mesh position={[0, 0.04 + STANDEE / 2, 0.005]} castShadow customDepthMaterial={depth[i]}>
              <planeGeometry args={[STANDEE, STANDEE]} />
              <meshStandardMaterial map={textures[i]} alphaTest={0.5} roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.04 + STANDEE / 2, 0.003]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[STANDEE, STANDEE]} />
              <meshStandardMaterial color="#b39874" alphaMap={textures[i]} alphaTest={0.5} roughness={0.95} />
            </mesh>
          </group>
          {/* folded name card: two leaves leaning on each other */}
          <group ref={(el) => { tentRefs.current[i] = el }} position={[0, 0, 0.2]}>
            <mesh position={[0, 0.043, 0.018]} rotation={[-0.42, 0, 0]} castShadow receiveShadow>
              <planeGeometry args={[0.26, 0.1]} />
              <meshStandardMaterial map={tents[i]} roughness={0.92} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.043, -0.018]} rotation={[0.42, 0, 0]} material={m.paper} castShadow>
              <planeGeometry args={[0.26, 0.1]} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}

/** The script lies on the desk; the lines get crossed out in red and the stamp comes down. */
function Script() {
  const m = useMaterials()
  const page = useMemo(scriptPage, [])
  const stamp = useMemo(() => stampMark('UNSCRIPTED', RED), [])
  const group = useRef(null)
  const strikes = useRef([])
  const stampRef = useRef(null)
  // Strike geometry anchored at its left end so scale.x draws it like a pen stroke.
  const strikeGeo = useMemo(() => new THREE.PlaneGeometry(1, 0.012).translate(0.5, 0, 0), [])
  const W = 0.9
  const H = 1.2
  const px = W / SCRIPT.w

  useFrame(() => {
    const r = reached(story.progress, 1)
    if (group.current) {
      const t = smooth(r * 1.6)
      group.current.position.x = -2.75 - (1 - t) * 2.2
      group.current.rotation.y = 0.12 + (1 - t) * 0.5
    }
    strikes.current.forEach((s, i) => {
      if (!s) return
      const t = smooth((r - 0.55 - i * 0.1) * 5)
      s.scale.x = Math.max(0.0001, t * s.userData.len)
      s.visible = t > 0.001
    })
    if (stampRef.current) {
      const t = smooth((r - 0.88) * 9)
      stampRef.current.position.z = 0.002 + (1 - t) * 0.25
      stampRef.current.scale.setScalar(1 + (1 - t) * 0.3)
      stampRef.current.material.opacity = t
      stampRef.current.visible = t > 0.001
    }
  })

  return (
    <group ref={group} position={[-2.75, 0.002, 0.45]}>
      {/* the page lies flat; its children sit just above it */}
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh receiveShadow castShadow>
          <planeGeometry args={[W, H]} />
          <meshStandardMaterial map={page} roughness={0.92} />
        </mesh>
        {SCRIPT.lines.map(([, , line, y], i) => {
          const len = line.length * 16.8 * px
          return (
            <mesh key={i} ref={(el) => { strikes.current[i] = el; if (el) el.userData.len = len }} geometry={strikeGeo} material={m.ink}
              position={[-len / 2, H / 2 - (y - 9) * px, 0.0015]} rotation={[0, 0, 0.012 * (i % 2 ? 1 : -1)]} />
          )
        })}
        <mesh ref={stampRef} position={[0.1, -0.4, 0.002]} rotation={[0, 0, 0.16]}>
          <planeGeometry args={[0.52, 0.18]} />
          <meshStandardMaterial map={stamp} transparent roughness={0.7} depthWrite={false} />
        </mesh>
      </group>
      {/* a red pen beside the page */}
      <group position={[0.58, 0.012, 0.15]} rotation={[0, 0.5, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={m.penRed} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.5, 16]} />
        </mesh>
        <mesh position={[0.27, 0, 0]} rotation={[0, 0, -Math.PI / 2]} material={m.chrome} castShadow>
          <coneGeometry args={[0.012, 0.04, 16]} />
        </mesh>
      </group>
    </group>
  )
}

/** Director's clapperboard and the reviewer's slip with its stamp. */
function DirectorDesk() {
  const m = useMaterials()
  const slateTex = useMemo(slate, [])
  const stripes = useMemo(clapperStripes, [])
  const slipTex = useMemo(reviewSlip, [])
  const board = useMemo(() => rounded(0.84, 0.03, 0.6, 0.012), [])
  const arm = useRef(null)
  const slip = useRef(null)
  const stampTool = useRef(null)

  useFrame(() => {
    const r = reached(story.progress, 3)
    if (arm.current) {
      // the clapper opens, then snaps shut with a small bounce
      const open = smooth(r * 2.2) * (1 - smooth((r - 0.55) * 7))
      const bounce = Math.sin(Math.min(1, Math.max(0, (r - 0.66) * 6)) * Math.PI) * 0.05
      arm.current.rotation.z = open * 0.55 + bounce
    }
    if (slip.current) {
      const t = smooth((r - 0.15) * 1.8)
      slip.current.position.z = 0.15 + (1 - t) * 1.8
      slip.current.rotation.y = -0.18 + (1 - t) * 0.3
    }
    if (stampTool.current) {
      const press = smooth((r - 0.62) * 5) * (1 - smooth((r - 0.85) * 6))
      stampTool.current.position.y = 0.14 - press * 0.09
    }
  })

  return (
    <group position={[-2.55, 0, -0.95]} rotation={[0, 0.35, 0]}>
      {/* clapperboard lying on the desk */}
      <mesh geometry={board} position={[0, 0.015, 0]} material={m.bezel} castShadow receiveShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0315, 0]}>
        <planeGeometry args={[0.8, 0.57]} />
        <meshStandardMaterial map={slateTex} roughness={0.85} />
      </mesh>
      {/* hinged striped arm at the top edge */}
      <group position={[-0.42, 0.04, -0.3]}>
        <group ref={arm}>
          <mesh position={[0.42, 0, -0.035]} castShadow>
            <boxGeometry args={[0.84, 0.03, 0.07]} />
            <meshStandardMaterial map={stripes} roughness={0.6} />
          </mesh>
        </group>
      </group>
      {/* reviewer's slip slides in from the front, the stamp presses it */}
      <group ref={slip} position={[0.75, 0.002, 0.15]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow castShadow>
          <planeGeometry args={[0.6, 0.8]} />
          <meshStandardMaterial map={slipTex} roughness={0.93} />
        </mesh>
      </group>
      <group ref={stampTool} position={[1.18, 0.14, 0.45]}>
        <mesh material={m.stampWood} castShadow>
          <boxGeometry args={[0.16, 0.05, 0.09]} />
        </mesh>
        <mesh position={[0, 0.09, 0]} material={m.stampWood} castShadow>
          <cylinderGeometry args={[0.025, 0.03, 0.13, 16]} />
        </mesh>
        <mesh position={[0, 0.17, 0]} material={m.penRed} castShadow>
          <sphereGeometry args={[0.04, 20, 20]} />
        </mesh>
      </group>
    </group>
  )
}

function Phone({ reduced }) {
  const m = useMaterials()
  const art = useLoader(THREE.ImageLoader, '/landing/scene-crash.webp')
  const screens = useMemo(() => phoneScreens(art), [art])
  const body = useMemo(() => rounded(0.44, 0.03, 0.9, 0.06), [])
  const mat = useRef(null)
  useFrame(({ clock }) => {
    if (!mat.current) return
    const on = reached(story.progress, 4) > 0.85 && reached(story.progress, 5) < 0.4
    // While its chapter is on, the same line plays in each language in turn.
    const i = on && !reduced ? Math.floor(clock.elapsedTime / 2.4) % screens.length : on ? 2 : 0
    if (mat.current.map !== screens[i]) mat.current.map = screens[i]
  })
  return (
    <group position={[-1.35, 0, 1.55]} rotation={[0, 0.22, 0]}>
      <mesh geometry={body} position={[0, 0.015, 0]} material={m.bezel} castShadow receiveShadow />
      <group position={[0, 0.0312, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <Screen map={screens[0]} w={0.41} h={0.84} matRef={mat} />
        <mesh position={[0, 0, 0.001]} material={m.glass}>
          <planeGeometry args={[0.42, 0.86]} />
        </mesh>
      </group>
    </group>
  )
}

function Laptop() {
  const m = useMaterials()
  const screen = useMemo(studioScreen, [])
  const keys = useMemo(keyboard, [])
  const base = useMemo(() => rounded(1.5, 0.04, 1.0, 0.03), [])
  const lidBody = useMemo(() => rounded(1.5, 0.98, 0.025, 0.03), [])
  const lid = useRef(null)
  useFrame(() => {
    // opens as the Studio chapter arrives
    const t = smooth(reached(story.progress, 5) * 1.3)
    if (lid.current) lid.current.rotation.x = THREE.MathUtils.lerp(Math.PI / 2 - 0.02, -0.28, t)
  })
  return (
    <group position={[2.95, 0, -0.55]} rotation={[0, -0.45, 0]}>
      <mesh geometry={base} position={[0, 0.02, 0]} material={m.aluminium} castShadow receiveShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.041, 0.02]}>
        <planeGeometry args={[1.42, 0.94]} />
        <meshStandardMaterial map={keys} roughness={0.7} metalness={0.3} />
      </mesh>
      {/* lid hinged at the back edge */}
      <group ref={lid} position={[0, 0.04, -0.49]}>
        <mesh geometry={lidBody} position={[0, 0.49, -0.0125]} material={m.aluminium} castShadow />
        <mesh position={[0, 0.49, 0.001]} material={m.bezel}>
          <planeGeometry args={[1.46, 0.94]} />
        </mesh>
        <group position={[0, 0.5, 0.002]}>
          <Screen map={screen} w={1.36} h={0.85} />
          <mesh position={[0, 0, 0.001]} material={m.glass}>
            <planeGeometry args={[1.4, 0.88]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

/** Image-based lighting from a generated studio room, one warm key light with soft shadows, a cool rim. */
function StudioLighting() {
  const { gl, scene } = useThree()
  useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.5
    pmrem.dispose()
  }, [gl, scene])
  return (
    <>
      <hemisphereLight args={['#e6dccb', '#1a1512', 0.22]} />
      <directionalLight
        position={[4, 7.5, 5]}
        intensity={2.5}
        color="#fff1dc"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={6}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={1}
        shadow-camera-far={22}
      />
      <directionalLight position={[-6, 4, -7]} intensity={0.8} color="#c9d8f0" />
    </>
  )
}

// ---- camera rig ------------------------------------------------------------------------------------

function Rig({ reduced }) {
  const { camera, size } = useThree()
  const world = useRef(null)
  const pos = useMemo(() => new THREE.Vector3(), [])
  const look = useMemo(() => new THREE.Vector3(), [])
  const target = useMemo(() => new THREE.Vector3().fromArray(STOPS[0].look), [])
  const a = useMemo(() => new THREE.Vector3(), [])
  const b = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, delta) => {
    const narrow = size.width < 900
    const at = story.progress * (STOPS.length - 1)
    const i = Math.min(STOPS.length - 2, Math.floor(at))
    const t = smooth(at - i)
    pos.copy(a.fromArray(STOPS[i].pos)).lerp(b.fromArray(STOPS[i + 1].pos), t)
    look.copy(a.fromArray(STOPS[i].look)).lerp(b.fromArray(STOPS[i + 1].look), t)
    if (narrow) pos.add(a.subVectors(pos, look).multiplyScalar(0.45)).add(b.set(0, 0.35, 0))
    if (!reduced) pos.add(a.set(story.pointerX * 0.2, -story.pointerY * 0.1, 0))
    const k = reduced ? 1 : 1 - Math.pow(0.002, delta)
    camera.position.lerp(pos, k)
    target.lerp(look, k)
    camera.lookAt(target)
    if (world.current) {
      const shift = narrow ? 0 : THREE.MathUtils.lerp(STOPS[i].shift, STOPS[i + 1].shift, t)
      world.current.position.x += (shift - world.current.position.x) * k
    }
  })

  return (
    <group ref={world}>
      <Desk />
      <StreetModel />
      <Suspense fallback={null}>
        <Cast reduced={reduced} />
        <Phone reduced={reduced} />
      </Suspense>
      <Script />
      <DirectorDesk />
      <Laptop />
    </group>
  )
}

/** Development only: lets a browser test set the scroll position and step frames in a background tab
 *  (where requestAnimationFrame doesn't run). Not included in production builds. */
function DevHook() {
  const advance = useThree((s) => s.advance)
  useMemo(() => {
    let now = performance.now()
    window.__lp = {
      story,
      frames(n = 90) {
        for (let i = 0; i < n; i++) advance((now += 1000 / 60))
      },
    }
  }, [advance])
  return null
}

export default function LandingScene({ active, reduced }) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.5]}
      shadows="soft"
      camera={{ position: STOPS[0].pos, fov: 34, near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
      onCreated={({ gl, scene }) => {
        gl.setClearColor(BG)
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.0
        scene.fog = new THREE.Fog(BG, 9, 22)
      }}
      aria-hidden
    >
      <StudioLighting />
      <Rig reduced={reduced} />
      {import.meta.env.DEV && <DevHook />}
    </Canvas>
  )
}
