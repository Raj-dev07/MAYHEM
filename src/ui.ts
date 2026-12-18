import {
  createElement,
  Play,
  Route,
  Settings2,
  Gamepad2,
  Maximize,
  Volume2,
  VolumeX,
  MapPin,
  ArrowRight,
  Menu,
  Map,
  ChevronLeft,
  Camera,
  Car,
  Save,
  RotateCcw,
  Flag,
  House,
  Shirt,
  Hand,
  Eye,
  Disc3,
  Plane,
  Sun,
  Compass,
  ChevronRight,
  ArrowUp,
  ArrowDown,
} from 'lucide'
const icons = {
  Play,
  Route,
  Settings2,
  Gamepad2,
  Maximize,
  Volume2,
  VolumeX,
  MapPin,
  ArrowRight,
  Menu,
  Map,
  ChevronLeft,
  Camera,
  Car,
  Save,
  RotateCcw,
  Flag,
  House,
  Shirt,
  Hand,
  Eye,
  Disc3,
  Plane,
  Sun,
  Compass,
  ChevronRight,
  ArrowUp,
  ArrowDown,
}
export type Icon = keyof typeof icons
export const icon = (name: Icon) => createElement(icons[name]).outerHTML
export const $ = (id: string) => document.getElementById(id)!
export const btn = (id: string, label: string, symbol: Icon, style = '') =>
  `<button class="${style}" data-action="${id}" aria-label="${label}">${icon(symbol)}<span>${label}</span>${style === 'primary' ? icon('ArrowRight') : ''}</button>`
export function menu(saved: boolean, sound: boolean) {
  $('ui').innerHTML = `<div class="intro">
 <div class="tools">${btn('sound', 'Sound', sound ? 'Volume2' : 'VolumeX', 'circle')}${btn('full', 'Fullscreen', 'Maximize', 'circle')}</div>
 <div class="home"><div class="logo"><div class="brand"><i></i><i></i><i></i>PROJECT</div><h1>MAYHEM</h1></div>
 <nav>${saved ? btn('load', 'Continue', 'Play', 'primary') : ''}${btn('start', 'New Game', saved ? 'Route' : 'Play', saved ? '' : 'primary')}${btn('sandbox', 'Sandbox', 'Compass')}${btn('settings', 'Settings', 'Settings2')}${btn('controls', 'Controls', 'Gamepad2')}</nav></div>
 <div class="loc">${icon('MapPin')}SUNSET BAY <b></b> 17:08</div>
 <div class="build"><i></i> ALPHA &nbsp; / &nbsp; BUILD 0.1</div></div>`
}
import { Pilot } from './pilot'
import { Streets } from './streets'
import { zone, places } from './atlas'
import { distance, jobs, target, cost, homeList, honors } from './story'
import { names, kind } from './models'
import { forecasts } from './sky'
import { presets } from './render'
import { drawMap, metric } from './navigation'
export const clock = (h: number) =>
  String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h * 60) % 60).padStart(2, '0')
const key = (code: string, label: string, cls = '') =>
  `<button class="pad ${cls}" data-key="${code}">${label}</button>`
export function hud(p: Pilot) {
  const i = p.input,
    k = p.type,
    s = p.s,
    walk = !s.inside,
    air = p.airship
  $('ui').innerHTML = `<div id="hud" class="${i.options.left ? 'flip' : ''}">
 <div id="meter"><canvas id="mini" width="232" height="232"></canvas><div class="bars"><b id="health"></b><b id="stamina"></b></div></div>
 <div id="mission"></div><div id="funds"></div><div id="wanted"></div>
 <div id="dashboard"></div><div id="perf"></div><div id="toast"></div>
 <div id="actions">${btn('map', 'Map', 'Map', 'circle')}${btn('garage', 'Garage', 'Car', 'circle')}${btn('missions', 'Missions', 'Flag', 'circle')}${btn('pause', 'Pause', 'Menu', 'circle')}</div>
 ${
   i.options.touch
     ? `<div class="hand left">${walk ? '<div id="stick" data-key="stick"><b></b></div>' : key('KeyA', icon('ChevronLeft')) + key('KeyD', icon('ChevronRight'))}</div>
 <div class="hand right"><div class="smallkeys">${(i.options.manual && !walk && !air && k !== 'boat' ? key('KeyJ', '−') + key('KeyK', '+') : '') + key('KeyV', icon('Eye'))}${key('KeyE', walk ? 'Enter' : 'Exit')}${key('KeyC', walk ? 'Low' : air ? 'Down' : 'Horn')}</div>
 <div class="pedals">${walk ? key('ShiftLeft', 'Run') + key('Space', 'Jump') : key('Space', air ? 'Up' : 'Drift') + key('KeyS', 'Brake') + key('KeyW', 'Go', 'go')}</div></div>`
     : '<div id="hint">E &nbsp; ' +
       (walk ? 'ENTER' : 'EXIT') +
       ' &nbsp; · &nbsp; V &nbsp; VIEW &nbsp; · &nbsp; M &nbsp; MAP &nbsp; · &nbsp; G &nbsp; GARAGE &nbsp; · &nbsp; F &nbsp; MISSIONS &nbsp; · &nbsp; ESC &nbsp; MENU</div>'
 }</div>`
}
export function updateHud(p: Pilot, ai: Streets) {
  if (!$('mini')) return
  const { s, view } = p,
    j = jobs[s.job],
    dest = target(s),
    speed = Math.round(Math.abs(p.speed) * 3.6),
    heat = Math.ceil(s.heat)
  drawMap($('mini') as HTMLCanvasElement, s, false, s.yaw + p.orbit)
  $('health').style.width = s.health + '%'
  $('stamina').style.width = s.stamina + '%'
  $('funds').textContent = '$' + s.cash.toLocaleString('en-US') + '  /  ' + clock(s.hour)
  $('mission').innerHTML =
    `<strong>${j ? j.name : zone(s.x, s.z)}</strong><small>${dest ? '◆ ' + metric(distance(s, dest)) + (dest[2] ? ' • ' + dest[2] + ' m altitude' : '') + ' ' + (j ? '  /  ' + (s.stage + 1) + ' of ' + j.route.length : '') + (j?.limit ? '  /  ' + Math.ceil(j.limit - s.elapsed) + 's' : '') : forecasts[s.weather] + '  /  ' + (s.sandbox ? 'Sandbox' : 'Free roam')}</small>`
  $('wanted').textContent = heat
    ? '◆'.repeat(heat) +
      '◇'.repeat(6 - heat) +
      '  ' +
      (ai.held
        ? 'ARREST ' + Math.ceil(3 - ai.held)
        : ai.search > 3
          ? 'SEARCHING'
          : ['', 'INVESTIGATION', 'PURSUIT', 'INTERCEPT', 'ROADBLOCK', 'SPECIAL UNIT', 'EMERGENCY'][
              heat
            ])
    : ''
  $('dashboard').innerHTML = s.inside
    ? `<div><em>${speed}</em> KM/H</div><small>${p.speed < -0.5 ? 'R' : p.airship ? 'ALT ' + Math.round(s.y) + ' M' : p.type === 'boat' ? 'MARINE' : (p.input.options.manual ? 'M' : 'D') + p.gear} &nbsp; ${Math.round(p.rpm)} RPM </small><b style="width:${p.rpm / 80}%"></b>`
    : p.swimming
      ? 'SWIM'
      : p.park.distanceTo(p.pos) < 6 || ai.nearby()
        ? 'ENTER  /  E'
        : ''
  $('perf').textContent = p.input.options.stats
    ? view.fps +
      ' FPS • ' +
      view.renderer.domElement.width +
      '×' +
      view.renderer.domElement.height +
      ' • ' +
      view.renderer.info.render.calls +
      ' draws • ' +
      view.world.loaded.size +
      ' tiles'
    : ''
}
export const controls = `<div class="manual">
 <h3>On foot</h3><p>WASD / arrows move relative to the camera. Drag to look. Shift sprints, Space jumps or surfaces and C crouches or dives. Use E near your ride to enter or stop to exit.</p>
 <h3>Driving &amp; sailing</h3><p>W accelerates, S brakes then reverses, A / D steer. Space handbrakes. J / K shift down / up in manual. H sounds the horn. R resets your ride. B surrenders.</p>
 <h3>Aircraft</h3><p>W adds thrust. Use A / D to turn. Above 100 km/h, hold Q or Space to climb and Z or C to descend. Slow over a runway to land. Helicopters can lift vertically.</p>
 <h3>Views &amp; menus</h3><p>V cycles chase, first person, wide and orbit. M opens the map, G the garage, F missions and Esc pause. Drag to orbit in photo mode and use Esc to leave.</p>
 <h3>Touch &amp; gamepad</h3><p>Drag the background to look. Use Low to dive and Jump to surface. On a standard controller use left stick to move, right stick to look, triggers to accelerate and brake, A to jump, B to crouch, X to interact, Y to change view and Start to pause. Use touch or a pointer for menus.</p>
 </div>`
export function screen(page: string, p: Pilot, saved: boolean) {
  const s = p.s,
    o = p.input.options
  const choice = (k: string, label: string, values: string[], v: number) =>
    `<label>${label}<select id="${k}">${values.map((x, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`
  const check = (k: string, title: string, val: boolean) =>
    `<label>${title}<input id="${k}" type="checkbox" ${val ? 'checked' : ''}></label>`
  let body = ''
  switch (page) {
    case 'pause':
      body =
        `<p>${zone(s.x, s.z)} &nbsp; / &nbsp; ${clock(s.hour)} &nbsp; / &nbsp; $${s.cash}</p><div class="options">` +
        btn('resume', 'Resume', 'Play', 'primary') +
        btn('missions', 'Missions', 'Flag') +
        btn('map', 'World Map', 'Map') +
        btn('garage', 'Garage', 'Car') +
        btn('save', 'Save', 'Save') +
        (saved ? btn('load', 'Load Save', 'RotateCcw') : '') +
        btn('photo', 'Photo Mode', 'Camera') +
        btn('settings', 'Settings', 'Settings2') +
        btn('controls', 'Controls', 'Gamepad2') +
        btn('full', 'Fullscreen', 'Maximize') +
        btn('reset', 'Recover', 'RotateCcw') +
        (s.heat ? btn('surrender', 'Surrender', 'Hand') : '') +
        btn('title', 'Main Menu', 'House') +
        '</div>'
      break
    case 'missions':
      body =
        `<p>Solara Blackout &nbsp; / &nbsp; Rank ${1 + s.progress.length} &nbsp; / &nbsp; ${s.progress.length} of 9 complete</p>
 ${s.job >= 0 ? btn('cancel', 'Leave mission', 'Compass') : ''}
 <div class="list">` +
        jobs
          .map(
            (j, n) =>
              `<button data-action="job-${n}"><div><strong>${s.progress.includes(n) ? '✓ ' : ''}${j.name}</strong><small>${j.story}</small></div><b>$${j.reward}</b></button>`,
          )
          .join('') +
        '</div><h3>Achievements</h3>' +
        honors(s)
          .map(([name, detail, ok]) => '<p>' + (ok ? '✓ ' : '◇ ') + name + ' · ' + detail + '</p>')
          .join('')
      break
    case 'garage':
      body =
        `<p>$${s.cash} &nbsp; / &nbsp; ${names[s.id]} &nbsp; / &nbsp; ${Math.round(s.damage)}% damage</p>` +
        choice(
          'paint',
          'Vehicle paint',
          ['Solar', 'Ember', 'Lagoon', 'Cloud', 'Graphite', 'Forest', 'Violet', 'Candy'],
          s.paint,
        ) +
        choice(
          'shirt',
          'Kira • Suit accent',
          ['Solar', 'Ember', 'Original', 'Cloud', 'Graphite', 'Forest', 'Violet', 'Candy'],
          s.shirt,
        ) +
        choice('skin', 'Complexion', ['Original', 'Warm', 'Umber'], s.skin) +
        `<h3>Fleet</h3><p>Select a ride to travel to its launch point. This ends your current mission.</p><div class="fleet">` +
        names
          .map(
            (name, id) =>
              `<button data-action="car-${id}"><span>${name}<small>${kind(id)}</small></span><b>${s.sandbox || s.owned.includes(id) ? 'Drive' : '$' + cost(id)}</b></button>`,
          )
          .join('') +
        '</div><h3>Safe houses</h3><p>Buy a base to unlock fast travel and repairs.</p>' +
        homeList
          .map(([n], id) =>
            btn(
              'home-' + id,
              n + (s.homes.includes(id) || s.sandbox ? ' • Travel' : ' • $1200'),
              'House',
            ),
          )
          .join('')
      break
    case 'settings':
      body =
        choice('quality', 'Graphics', presets, o.quality) +
        check('shadow', 'Dynamic shadows', o.shadow) +
        check('adaptive', 'Adaptive resolution', o.adaptive) +
        check('stats', 'Performance stats', o.stats) +
        check('sound', 'Audio', o.sound) +
        check('radio', 'Pulse FM', o.radio) +
        check('manual', 'Manual transmission', o.manual) +
        check('touch', 'Touch controls', o.touch) +
        check('left', 'Swap touch sides', o.left) +
        `<label>Look sensitivity<input id="sensitivity" type="range" min=".25" max="2.5" step=".05" value="${o.sensitivity}"></label>` +
        (s.sandbox
          ? choice('weather', 'Weather', forecasts, s.weather) +
            choice(
              'hour',
              'Hour',
              Array.from({ length: 24 }, (_, i) => clock(i)),
              Math.floor(s.hour),
            )
          : '')
      break
    case 'map':
      body = `<p>16 × 16 km &nbsp; / &nbsp; ${zone(s.x, s.z)} &nbsp; / &nbsp; ${Math.round(s.x)}, ${Math.round(s.z)}</p><p>Tap the map or a destination to set GPS and leave the current mission.</p><div class="atlas"><canvas id="chart" width="900" height="900"></canvas><div>${places.map(([name], n) => btn('gps-' + n, name, 'MapPin')).join('')}</div></div>`
      break
    case 'controls':
      body = controls
      break
  }
  $('ui').innerHTML =
    `<div class="overlay"><section class="panel ${page}"><header>${btn('back', 'Back', 'ChevronLeft', 'circle')}<h2>${page === 'map' ? 'World map' : page === 'pause' ? 'Paused' : page}</h2></header><article>${body}</article></section></div><div id="toast"></div>`
  if (page === 'map') drawMap($('chart') as HTMLCanvasElement, s, true)
}
