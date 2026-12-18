import './style.css'
import R from '@dimforge/rapier3d-compat'
import { View } from './render'
import { menu, $, screen, hud, updateHud, btn } from './ui'
import { Pilot, step } from './pilot'
import { Input, Settings, read, write } from './input'
import { State, Point, jobs, fresh, objective, spawnFor, cost, homeList } from './story'
import { places, clamp } from './atlas'
import { Kira } from './kira'
import { AudioBus } from './sound'
import { Streets } from './streets'
import { initChart, Marker } from './navigation'
async function boot() {
  await R.init()
  const physics = new R.World({ x: 0, y: -9.81, z: 0 }),
    view = new View(physics)
  const [saved, config, free, kira] = await Promise.all([
    read('save'),
    read('settings'),
    read('free'),
    Kira.load(),
    view.world.init(),
  ])
  let slot: State | undefined = saved,
    freeSlot: State | undefined = free
  const opts: Settings = {
    quality: view.quality,
    shadow: view.quality >= 2,
    adaptive: true,
    sensitivity: 1,
    sound: true,
    stats: false,
    left: false,
    manual: false,
    touch: matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0,
    radio: false,
    ...config,
  }
  if (config) {
    view.preset(opts.quality)
    view.shadow(opts.shadow)
  }
  view.adaptive = opts.adaptive
  let page = 'title',
    playing = false,
    elapsed = 0,
    toastId = 0,
    last = performance.now(),
    acc = 0,
    autosave = 0
  function say(m: string) {
    if (!$('toast')) return
    $('toast').textContent = m
    clearTimeout(toastId)
    toastId = window.setTimeout(() => {
      if ($('toast')) $('toast').textContent = ''
    }, 3400)
  }
  const input = new Input(opts, command),
    audio = new AudioBus(),
    s = fresh(),
    p = new Pilot(view, physics, input, audio, s, say, kira),
    ai = new Streets(p),
    marker = new Marker(p)
  initChart()
  function show(next: string) {
    input.reset()
    page = next
    if (next === 'title') {
      playing = false
      p.cabin.visible = false
      Object.assign(s, fresh())
      p.reset()
      p.person.g.visible = false
      ai.group.visible = false
      marker.ring.visible = marker.beam.visible = false
      marker.cores.forEach((o) => (o.visible = false))
      p.ramp.visible = false
      menu(!!slot, opts.sound)
    } else if (next === 'game') {
      ai.group.visible = true
      hud(p)
    } else if (next === 'photo') {
      $('ui').innerHTML =
        '<div id="actions">' +
        btn('resume', 'Back', 'ChevronLeft', 'circle') +
        btn('capture', 'Capture', 'Camera', 'circle') +
        '</div>'
      p.mode = 2
      p.idle = -1000
    } else screen(page, p, !!(s.sandbox ? freeSlot : slot))
    if (next !== 'game') audio.update(false, 0, 0, false, false, false, false, null, false)
  }
  async function save(notify = false) {
    if (!playing) return
    const copy = structuredClone(s)
    if (!s.inside) {
      copy.inside = true
      copy.x = p.park.x
      copy.y = p.park.y
      copy.z = p.park.z
      copy.yaw = -p.ride.g.rotation.y
    }
    if (await write(copy.sandbox ? 'free' : 'save', copy)) {
      if (copy.sandbox) freeSlot = copy
      else slot = copy
      if (notify) {
        if (page === 'pause') show('pause')
        say('Game saved')
      }
    } else say('Storage unavailable')
  }
  function start(data: State) {
    playing = true
    Object.assign(s, fresh(), data)
    p.mode = 0
    p.reset()
    for (const a of [...ai.cars, ...ai.people]) a.x = 9e4
    ai.units.forEach((a) => (a.g.visible = false))
    ai.search = ai.held = autosave = 0
    p.sync(1)
    show('game')
    if (jobs[s.job]) say(jobs[s.job].story)
  }
  function recover() {
    s.job = -1
    p.move(spawnFor(s.id))
    show('game')
    say('Vehicle recovered')
  }
  function command(key: string) {
    if (key === 'Escape') {
      action('back')
      return
    }
    if (page === 'title' && key === 'Enter') {
      action(slot ? 'load' : 'start')
      return
    }
    if (page !== 'game') {
      if (
        (page === 'map' && key === 'KeyM') ||
        (page === 'garage' && key === 'KeyG') ||
        (page === 'missions' && key === 'KeyF')
      )
        show('game')
      return
    }
    switch (key) {
      case 'KeyE': {
        const was = s.inside
        ai.enter()
        if (was !== s.inside) hud(p)
        break
      }
      case 'KeyV':
        p.mode = (p.mode + 1) % 4
        p.orbit = 0
        p.tilt = 0.18
        break
      case 'KeyC':
        if (p.airship || !s.inside) break
      case 'KeyH':
        audio.tone(335, 0.42, 0.17, 307, 0, 'square')
        break
      case 'KeyK':
        p.gear = Math.min(6, p.gear + 1)
        break
      case 'KeyJ':
        p.gear = Math.max(1, p.gear - 1)
        break
      case 'KeyB':
        ai.arrest()
        hud(p)
        break
      case 'KeyR':
        recover()
        break
      case 'KeyM':
        show('map')
        break
      case 'KeyG':
        show('garage')
        break
      case 'KeyF':
        show('missions')
        break
    }
  }
  function gps(point: Point) {
    s.gps = point
    s.job = -1
    show('game')
    say('Waypoint set')
  }
  async function action(id: string) {
    const [key, num] = id.split('-'),
      n = Number(num)
    if (opts.sound) audio.start()
    switch (key) {
      case 'full':
        try {
          if (document.fullscreenElement) await document.exitFullscreen()
          else {
            await document.documentElement.requestFullscreen()
            if (opts.touch)
              await (
                window.screen.orientation as ScreenOrientation & { lock?: (v: string) => Promise<void> }
              )
                .lock?.('landscape')
                .catch(() => {})
          }
        } catch {
          if (!$('toast')) $('ui').insertAdjacentHTML('beforeend', '<div id="toast"></div>')
          say('Fullscreen unavailable in this browser')
        }
        break
      case 'sound':
        opts.sound = !opts.sound
        void write('settings', opts)
        if (opts.sound) {
          audio.start()
          audio.update(true, 0, 0, false, false, false, false, null, false)
          audio.tone(680)
        } else audio.update(false, 0, 0, false, false, false, false, null, false)
        menu(!!slot, opts.sound)
        break
      case 'sandbox':
        start(freeSlot ? structuredClone(freeSlot) : fresh(true))
        break
      case 'start':
        start(fresh())
        break
      case 'load': {
        const data = s.sandbox ? freeSlot : slot
        if (data) start(structuredClone(data))
        break
      }
      case 'save':
        await save(true)
        break
      case 'back':
        if (page === 'title') return
        if (page === 'photo') {
          p.mode = 0
          p.idle = 0
        }
        show(!playing ? 'title' : page === 'game' ? 'pause' : 'game')
        break
      case 'resume':
        if (page === 'photo') {
          p.mode = 0
          p.idle = 0
        }
        show('game')
        break
      case 'capture': {
        view.renderer.render(view.scene, view.camera)
        const a = document.createElement('a')
        a.download = 'Sunset-Bay.png'
        a.href = view.renderer.domElement.toDataURL('image/png')
        a.click()
        break
      }
      case 'reset':
        recover()
        break
      case 'surrender':
        ai.arrest()
        show('game')
        break
      case 'title':
        await save()
        show('title')
        break
      case 'gps':
        gps([places[n][1], places[n][2]])
        break
      case 'cancel':
        s.job = -1
        show('game')
        break
      case 'job': {
        const j = jobs[n]
        s.job = n
        s.stage = 0
        s.elapsed = 0
        s.gps = null
        p.move(n === 8 ? [384, -276] : spawnFor(j.ride), j.ride)
        show('game')
        say(j.story)
        break
      }
      case 'home':
      case 'car': {
        const home = key === 'home',
          arr = home ? s.homes : s.owned,
          price = home ? 1200 : cost(n)
        if (!arr.includes(n) && !s.sandbox) {
          if (s.cash < price) {
            say('Earn $' + (price - s.cash) + ' more to unlock')
            return
          }
          arr.push(n)
          s.cash -= price
        }
        s.job = -1
        s.gps = null
        p.move(home ? [homeList[n][1], homeList[n][2]] : spawnFor(n), home ? 0 : n)
        show('game')
        break
      }
      default:
        show(id)
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target as HTMLElement,
      act = el.closest<HTMLElement>('[data-action]')?.dataset.action
    if (act) void action(act)
    if (el.id === 'chart') {
      const r = el.getBoundingClientRect()
      gps([
        ((e.clientX - r.left) / r.width - 0.5) * 16000,
        ((e.clientY - r.top) / r.height - 0.5) * 16000,
      ])
    }
  })
  document.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement,
      k = el.id,
      value = el.type === 'checkbox' ? el.checked : Number(el.value)
    if (['paint', 'shirt', 'skin', 'hour', 'weather'].includes(k)) {
      Object.assign(s, { [k]: value })
      if (k === 'shirt' || k === 'skin') kira.customize(s.shirt, s.skin)
      else p.reset()
    } else if (k in opts) {
      Object.assign(opts, { [k]: value })
      if (k === 'quality') {
        view.preset(opts.quality)
        opts.shadow = opts.quality >= 2
        show('settings')
      }
      if (k === 'shadow') view.shadow(opts.shadow)
      if (opts.sound) audio.start()
      view.adaptive = opts.adaptive
      void write('settings', opts)
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && page === 'game') {
      void save()
      show('pause')
    }
  })
  show('title')
  function tick(ms: number) {
    const dt = clamp((ms - last) * 0.001, 0, 0.18)
    last = ms
    elapsed += dt
    input.pad()
    if (!playing && (page === 'title' || $('loading'))) {
      view.intro(elapsed)
      if (view.world.loaded.size >= 13 && $('loading')) {
        $('loading').remove()
        void view.renderer.compileAsync(view.scene, view.camera).catch(console.warn)
      }
    } else if (page === 'game') {
      acc += dt
      autosave += dt
      while (acc >= step) {
        s.t += step
        s.hour = (s.hour + step / 52) % 24
        if (!s.sandbox && s.t % 96 < step) s.weather = (s.weather + 1) % 5
        p.step()
        ai.tick(step)
        objective(s, step, say)
        acc -= step
      }
      p.sync(dt)
      marker.update(dt)
      view.frame(s.t, s.hour, s.weather)
      audio.update(
        opts.sound,
        s.inside ? p.rpm : 0,
        Math.abs(p.speed),
        p.wet,
        p.swimming || p.type === 'boat',
        !s.inside && p.speed > 1,
        opts.radio,
        ai.siren,
        s.weather === 4,
      )
      updateHud(p, ai)
      if (autosave > 25) {
        void save()
        autosave = 0
      }
    } else if (page === 'photo') {
      p.camera(dt)
      view.frame(s.t, s.hour, s.weather)
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
boot().catch((e) => {
  if ($('loading')) $('loading').textContent = 'Unable to load • ' + e
  console.error(e)
})
