
import { useEffect, useRef, useCallback, useState } from 'react'
import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'

/* ═══════════════════════════════════════════════════════════
   SLIDE DATA
═══════════════════════════════════════════════════════════ */
const SLIDES = [
  { bg: '#5B3FE4', label: 'Home'    },
  { bg: '#0a0a0a', label: 'About'   },
  { bg: '#E8622A', label: 'Service' },
  { bg: '#0a0a0a', label: 'Contact' },
  { bg: '#7B5CF5', label: ''        },
]

const DOT_COLORS = ['#1a1a1a', '#333', '#E84C3D', '#F0643A', '#F5B400']
const PAGE_NUMS  = ['01', '02', '03', '04', '05']
const NAV_ITEMS  = ['Home', 'About', 'Service', 'Contact']

/* ═══════════════════════════════════════════════════════════
   TRANSITION TYPES
   Each transition between slides is a totally different effect
═══════════════════════════════════════════════════════════ */
type TransitionType =
  | 'horizontal-wipe'   // 0→1: panel sweeps L→R (classic D&L)
  | 'curtain-drop'      // 1→2: top & bottom panels close like theatre curtains
  | 'shatter-zoom'      // 2→3: current slide zooms+fades, new zooms in from center
  | 'diagonal-slice'    // 3→4: diagonal band slices across screen
  | 'horizontal-wipe'   // fallback

// Which transition fires when moving FROM slide X
const TRANSITIONS: TransitionType[] = [
  'horizontal-wipe',  // 0 → 1
  'curtain-drop',     // 1 → 2
  'shatter-zoom',     // 2 → 3
  'diagonal-slice',   // 3 → 4
  'horizontal-wipe',  // 4 → (fallback)
]

/* ═══════════════════════════════════════════════════════════
   TEXT REVEAL VARIANTS — different per slide
═══════════════════════════════════════════════════════════ */
type TextVariant = 'clip-up' | 'clip-left' | 'scale-pop' | 'tilt-drop' | 'blur-focus'

const TEXT_VARIANTS: TextVariant[] = [
  'clip-up',     // Hero    — text clips upward from behind a mask
  'clip-left',   // About   — words fly in from the right
  'scale-pop',   // Service — items scale up from 80%
  'tilt-drop',   // Contact — slight tilt + drop in
  'blur-focus',  // End     — starts blurred, sharpens
]

function buildTextFromVars(variant: TextVariant): gsap.TweenVars {
  switch (variant) {
    case 'clip-up':    return { yPercent: 115, opacity: 0, rotation: 2, scale: 1 }
    case 'clip-left':  return { xPercent: 80,  opacity: 0, rotation: 0, scale: 1 }
    case 'scale-pop':  return { scale: 0.78,   opacity: 0, yPercent: 20, rotation: 0 }
    case 'tilt-drop':  return { yPercent: 60,  opacity: 0, rotation: 6, scale: 0.95 }
    case 'blur-focus': return { opacity: 0, filter: 'blur(20px)', scale: 1.05, yPercent: 0 }
  }
}

function buildTextToVars(variant: TextVariant): gsap.TweenVars {
  switch (variant) {
    case 'clip-up':    return { yPercent: 0, opacity: 1, rotation: 0, scale: 1, duration: 0.85, ease: 'expo', stagger: 0.07 }
    case 'clip-left':  return { xPercent: 0, opacity: 1, rotation: 0, scale: 1, duration: 0.8,  ease: 'expo', stagger: 0.05 }
    case 'scale-pop':  return { scale: 1,    opacity: 1, yPercent: 0, rotation: 0, duration: 0.7, ease: 'back.out(1.5)', stagger: 0.06 }
    case 'tilt-drop':  return { yPercent: 0, opacity: 1, rotation: 0, scale: 1, duration: 0.9, ease: 'expo', stagger: 0.08 }
    case 'blur-focus': return { opacity: 1, filter: 'blur(0px)', scale: 1, yPercent: 0, duration: 1.1, ease: 'power3.out', stagger: 0.09 }
  }
}

function buildTextOutVars(variant: TextVariant): gsap.TweenVars {
  switch (variant) {
    case 'clip-up':    return { yPercent: -90, opacity: 0, duration: 0.4, ease: 'power3.in', stagger: 0.025 }
    case 'clip-left':  return { xPercent: -60, opacity: 0, duration: 0.38, ease: 'power2.in', stagger: 0.02 }
    case 'scale-pop':  return { scale: 1.12,  opacity: 0, duration: 0.35, ease: 'power2.in', stagger: 0.02 }
    case 'tilt-drop':  return { yPercent: -50, opacity: 0, rotation: -4, duration: 0.4, ease: 'power2.in', stagger: 0.02 }
    case 'blur-focus': return { opacity: 0, filter: 'blur(16px)', scale: 0.95, duration: 0.45, ease: 'power2.in', stagger: 0.02 }
  }
}

/* ═══════════════════════════════════════════════════════════
   COMPONENT
═══════════════════════════════════════════════════════════ */
export default function ProseAgency() {

  const [menuOpen, setMenuOpen] = useState(false)

  /* ── DOM refs ────────────────────────────────────────── */
  const stageRef       = useRef<HTMLDivElement>(null)
  // Wipe panels
  const wipeRef        = useRef<HTMLDivElement>(null)    // horizontal wipe
  const curtainTopRef  = useRef<HTMLDivElement>(null)    // curtain top half
  const curtainBotRef  = useRef<HTMLDivElement>(null)    // curtain bottom half
  const diagRef        = useRef<HTMLDivElement>(null)    // diagonal slice
  // UI
  const cursorDot      = useRef<HTMLDivElement>(null)
  const cursorRing     = useRef<HTMLDivElement>(null)
  const navbarRef      = useRef<HTMLElement>(null)
  const pgnumRef       = useRef<HTMLDivElement>(null)
  const coordsRef      = useRef<HTMLDivElement>(null)
  const slideRefs      = useRef<(HTMLDivElement | null)[]>([])
  const dotRefs        = useRef<(HTMLDivElement | null)[]>([])
  const mobileDotRefs  = useRef<(HTMLDivElement | null)[]>([])

  /* ── state refs ──────────────────────────────────────── */
  const cur         = useRef(0)
  const busy        = useRef(false)
  const mx          = useRef(0)
  const my          = useRef(0)
  const rx          = useRef(0)
  const ry          = useRef(0)
  const lastWheel   = useRef(0)
  const menuOpenRef = useRef(false)

  /* ════════════════════════════════════════════════════════
     CHROME UPDATE
  ════════════════════════════════════════════════════════ */
  const updateChrome = useCallback((idx: number) => {
    const isOrange = idx === 2

    dotRefs.current.forEach((d, i) => {
      if (!d) return
      d.classList.toggle('active', i === idx)
      gsap.to(d, { scale: i === idx ? 1.25 : 1, duration: 0.35, ease: 'back.out(1.7)' })
    })
    mobileDotRefs.current.forEach((d, i) => {
      d?.classList.toggle('active', i === idx)
    })

    if (pgnumRef.current)  pgnumRef.current.textContent = `${PAGE_NUMS[idx]} / 05`
    if (navbarRef.current) navbarRef.current.className = `navbar${isOrange ? ' dark-text' : ' light'}`

    const fc = isOrange ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.22)'
    if (pgnumRef.current)  pgnumRef.current.style.color  = fc
    if (coordsRef.current) coordsRef.current.style.color = fc
  }, [])

  /* ════════════════════════════════════════════════════════
     TEXT ANIMATE IN / OUT
  ════════════════════════════════════════════════════════ */
  const textIn = useCallback((idx: number) => {
    const el = slideRefs.current[idx]
    if (!el) return
    const variant  = TEXT_VARIANTS[idx]
    const targets  = Array.from(el.querySelectorAll<HTMLElement>('.inner'))
    if (!targets.length) return
    gsap.set(targets, { clearProps: 'all' })
    gsap.set(targets, buildTextFromVars(variant))
    gsap.to(targets, buildTextToVars(variant))
  }, [])

  const textOut = useCallback((idx: number): gsap.core.Tween | gsap.core.Timeline => {
    const el = slideRefs.current[idx]
    if (!el) return gsap.timeline()
    const variant = TEXT_VARIANTS[idx]
    const targets = Array.from(el.querySelectorAll<HTMLElement>('.inner'))
    if (!targets.length) return gsap.timeline()
    return gsap.to(targets, buildTextOutVars(variant))
  }, [])

  /* ════════════════════════════════════════════════════════
     SWAP SLIDES (mid-transition)
  ════════════════════════════════════════════════════════ */
  const swapSlides = useCallback((from: number, to: number) => {
    slideRefs.current[from]?.classList.remove('active')
    slideRefs.current[to]?.classList.add('active')
    if (stageRef.current) stageRef.current.style.background = SLIDES[to].bg
    cur.current = to
    updateChrome(to)
  }, [updateChrome])

  /* ════════════════════════════════════════════════════════
     TRANSITIONS — one per slide pair
  ════════════════════════════════════════════════════════ */

  // ── 1. HORIZONTAL WIPE (default / fallback) ───────────
  // Classic D&L solid panel slams left→right, retracts right→left
  const doHorizontalWipe = useCallback((from: number, to: number, tl: gsap.core.Timeline) => {
    const wipe = wipeRef.current
    gsap.set(wipe, { background: SLIDES[to].bg, scaleX: 0, transformOrigin: 'left center', display: 'block' })

    tl.add(textOut(from))
    tl.to(wipe, { scaleX: 1, duration: 0.55, ease: 'power3.inOut' }, '-=0.1')
    tl.add(() => swapSlides(from, to))
    tl.to(wipe, { scaleX: 0, transformOrigin: 'right center', duration: 0.55, ease: 'power3.inOut' })
    tl.add(() => { gsap.set(wipe, { display: 'none' }); textIn(to) })
  }, [textOut, textIn, swapSlides])

  // ── 2. CURTAIN DROP ───────────────────────────────────
  // Top & bottom panels close from opposite edges, then retract
  const doCurtainDrop = useCallback((from: number, to: number, tl: gsap.core.Timeline) => {
    const top = curtainTopRef.current
    const bot = curtainBotRef.current
    const bg  = SLIDES[to].bg
    gsap.set([top, bot], { background: bg, display: 'block' })
    gsap.set(top, { scaleY: 0, transformOrigin: 'top center' })
    gsap.set(bot, { scaleY: 0, transformOrigin: 'bottom center' })

    tl.add(textOut(from))
    tl.to([top, bot], { scaleY: 1, duration: 0.55, ease: 'power3.inOut' }, '-=0.1')
    tl.add(() => swapSlides(from, to))
    tl.to([top, bot], { scaleY: 0, duration: 0.55, ease: 'power3.inOut' }, '+=0.04')
    tl.add(() => { gsap.set([top, bot], { display: 'none' }); textIn(to) })
  }, [textOut, textIn, swapSlides])

  // ── 3. SHATTER ZOOM ───────────────────────────────────
  // Current slide zooms in and vanishes, new slide zooms out from center
  const doShatterZoom = useCallback((from: number, to: number, tl: gsap.core.Timeline) => {
    const fromEl = slideRefs.current[from]
    const toEl   = slideRefs.current[to]
    if (!fromEl || !toEl) return

    // Set new slide visible but scaled down at center
    toEl.classList.add('active')
    gsap.set(toEl, { scale: 0.05, opacity: 0, transformOrigin: 'center center' })
    if (stageRef.current) stageRef.current.style.background = SLIDES[to].bg

    // Prep text out of view
    const toTargets = Array.from(toEl.querySelectorAll<HTMLElement>('.inner'))
    gsap.set(toTargets, buildTextFromVars(TEXT_VARIANTS[to]))

    tl.add(textOut(from))
    // Zoom current slide way out to infinity
    tl.to(fromEl, { scale: 8, opacity: 0, duration: 0.65, ease: 'power3.in' }, '-=0.15')
    // Simultaneously zoom new slide from dot to full
    tl.to(toEl, { scale: 1, opacity: 1, duration: 0.6, ease: 'power3.out' }, '-=0.3')
    tl.add(() => {
      fromEl.classList.remove('active')
      gsap.set(fromEl, { scale: 1, opacity: 1 })
      cur.current = to
      updateChrome(to)
      textIn(to)
    })
  }, [textOut, textIn, updateChrome])

  // ── 4. DIAGONAL SLICE ─────────────────────────────────
  // A skewed panel slices diagonally across the screen
  const doDiagonalSlice = useCallback((from: number, to: number, tl: gsap.core.Timeline) => {
    const diag = diagRef.current
    const bg   = SLIDES[to].bg
    gsap.set(diag, {
      background: bg,
      display: 'block',
      scaleX: 0,
      transformOrigin: 'left center',
      skewX: -12,      // the diagonal magic
    })

    tl.add(textOut(from))
    tl.to(diag, { scaleX: 1, duration: 0.6, ease: 'power4.inOut' }, '-=0.08')
    tl.add(() => swapSlides(from, to))
    tl.to(diag, { scaleX: 0, transformOrigin: 'right center', duration: 0.6, ease: 'power4.inOut' })
    tl.add(() => { gsap.set(diag, { display: 'none', skewX: 0 }); textIn(to) })
  }, [textOut, textIn, swapSlides])

  /* ════════════════════════════════════════════════════════
     MAIN goTo — picks the right transition
  ════════════════════════════════════════════════════════ */
  const goTo = useCallback((next: number) => {
    if (
      next === cur.current ||
      busy.current ||
      next < 0 ||
      next >= SLIDES.length ||
      menuOpenRef.current
    ) return

    busy.current = true
    const from       = cur.current
    const transition = TRANSITIONS[Math.min(from, TRANSITIONS.length - 1)]

    const tl = gsap.timeline({
      onComplete: () => { busy.current = false },
    })

    switch (transition) {
      case 'horizontal-wipe': doHorizontalWipe(from, next, tl); break
      case 'curtain-drop':    doCurtainDrop(from, next, tl);    break
      case 'shatter-zoom':    doShatterZoom(from, next, tl);    break
      case 'diagonal-slice':  doDiagonalSlice(from, next, tl);  break
      default:                doHorizontalWipe(from, next, tl); break
    }
  }, [doHorizontalWipe, doCurtainDrop, doShatterZoom, doDiagonalSlice])

  /* ════════════════════════════════════════════════════════
     MOBILE MENU
  ════════════════════════════════════════════════════════ */
  const toggleMenu = useCallback(() => {
    setMenuOpen(prev => { const n = !prev; menuOpenRef.current = n; return n })
  }, [])

  const handleMobileNav = useCallback((idx: number) => {
    setMenuOpen(false); menuOpenRef.current = false
    setTimeout(() => goTo(idx), 80)
  }, [goTo])

  /* ════════════════════════════════════════════════════════
     BOOT
  ════════════════════════════════════════════════════════ */
  useEffect(() => {
    gsap.registerPlugin(CustomEase)
    CustomEase.create('expo', '.16,1,.3,1')

    // Hide all overlay panels initially
    gsap.set([wipeRef.current, curtainTopRef.current, curtainBotRef.current, diagRef.current], {
      display: 'none',
    })

    if (stageRef.current) stageRef.current.style.background = SLIDES[0].bg
    textIn(0)
    updateChrome(0)

    /* ── Cursor ── */
    const onMove = (e: MouseEvent) => {
      mx.current = e.clientX; my.current = e.clientY
      gsap.set(cursorDot.current, { x: e.clientX, y: e.clientY })
    }
    window.addEventListener('mousemove', onMove)
    let rafId: number
    const loopRing = () => {
      rx.current += (mx.current - rx.current) * 0.11
      ry.current += (my.current - ry.current) * 0.11
      gsap.set(cursorRing.current, { x: rx.current, y: ry.current })
      rafId = requestAnimationFrame(loopRing)
    }
    rafId = requestAnimationFrame(loopRing)

    const grow   = () => gsap.to(cursorRing.current, { width: 60, height: 60, opacity: 0.5, duration: 0.3 })
    const shrink = () => gsap.to(cursorRing.current, { width: 46, height: 46, opacity: 1,   duration: 0.3 })
    document.querySelectorAll('button, a, .nav-dot').forEach(el => {
      el.addEventListener('mouseenter', grow)
      el.addEventListener('mouseleave', shrink)
    })

    /* ── Dot nav magnetic ── */
    dotRefs.current.forEach((dot, i) => {
      if (!dot) return
      dot.addEventListener('click', () => goTo(i))
      dot.addEventListener('mousemove', (e: Event) => {
        const me = e as MouseEvent
        const r  = dot.getBoundingClientRect()
        gsap.to(dot, {
          x: (me.clientX - (r.left + r.width  / 2)) * 0.35,
          y: (me.clientY - (r.top  + r.height / 2)) * 0.35,
          duration: 0.3, ease: 'power2.out',
        })
      })
      dot.addEventListener('mouseleave', () =>
        gsap.to(dot, { x: 0, y: 0, duration: 0.65, ease: 'elastic.out(1,0.5)' })
      )
    })

    mobileDotRefs.current.forEach((dot, i) => {
      dot?.addEventListener('click', () => goTo(i))
    })

    /* ── Wheel ── */
    const onWheel = (e: WheelEvent) => {
      if (menuOpenRef.current) return
      const now = Date.now()
      if (now - lastWheel.current < 1100) return
      lastWheel.current = now
      goTo(e.deltaY > 0 ? cur.current + 1 : cur.current - 1)
    }
    window.addEventListener('wheel', onWheel, { passive: true })

    /* ── Touch ── */
    let ty = 0, tx = 0
    const onTS = (e: TouchEvent) => { ty = e.touches[0].clientY; tx = e.touches[0].clientX }
    const onTE = (e: TouchEvent) => {
      if (menuOpenRef.current) return
      const dy = ty - e.changedTouches[0].clientY
      const dx = tx - e.changedTouches[0].clientX
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 45)
        goTo(dy > 0 ? cur.current + 1 : cur.current - 1)
    }
    window.addEventListener('touchstart', onTS, { passive: true })
    window.addEventListener('touchend',   onTE, { passive: true })

    /* ── Keyboard ── */
    const onKey = (e: KeyboardEvent) => {
      if (menuOpenRef.current) return
      if (['ArrowDown','PageDown'].includes(e.key)) goTo(cur.current + 1)
      if (['ArrowUp',  'PageUp'  ].includes(e.key)) goTo(cur.current - 1)
    }
    window.addEventListener('keydown', onKey)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('mousemove',   onMove)
      window.removeEventListener('wheel',       onWheel)
      window.removeEventListener('touchstart',  onTS)
      window.removeEventListener('touchend',    onTE)
      window.removeEventListener('keydown',     onKey)
    }
  }, [textIn, updateChrome, goTo])

  /* ════════════════════════════════════════════════════════
     RENDER
  ════════════════════════════════════════════════════════ */
  return (
    <>
      {/* ── Cursor ── */}
      <div ref={cursorDot}  className="cursor-dot" />
      <div ref={cursorRing} className="cursor-ring" />

      {/* ══════════════════════════════════════════════════
          TRANSITION OVERLAY PANELS
          All hidden by default; GSAP shows/hides them
      ══════════════════════════════════════════════════ */}

      {/* Horizontal wipe (slide 0→1) */}
      <div ref={wipeRef} style={{
        position: 'fixed', inset: 0, zIndex: 500,
        transformOrigin: 'left center', pointerEvents: 'none',
        willChange: 'transform',
      }} />

      {/* Curtain top (slide 1→2) */}
      <div ref={curtainTopRef} style={{
        position: 'fixed', top: 0, left: 0, right: 0, height: '50%',
        zIndex: 500, transformOrigin: 'top center', pointerEvents: 'none',
        willChange: 'transform',
      }} />

      {/* Curtain bottom (slide 1→2) */}
      <div ref={curtainBotRef} style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, height: '50%',
        zIndex: 500, transformOrigin: 'bottom center', pointerEvents: 'none',
        willChange: 'transform',
      }} />

      {/* Diagonal slice (slide 3→4) */}
      <div ref={diagRef} style={{
        position: 'fixed', inset: '-10% -20%', zIndex: 500,
        transformOrigin: 'left center', pointerEvents: 'none',
        willChange: 'transform',
      }} />

      {/* ══════════════════════════════════════════════════
          NAVBAR
      ══════════════════════════════════════════════════ */}
      <header ref={navbarRef} className="navbar light">
        <button
          className="nav-logo"
          style={{ background: 'none', border: 'none', color: 'inherit', fontFamily: 'Sora, sans-serif', cursor: 'inherit' }}
          onClick={() => goTo(0)}
        >
          <span className="nav-logo-dot" />
          Prose Agency
        </button>

        <ul className="nav-links" style={{ color: 'inherit' }}>
          {NAV_ITEMS.map((item, i) => (
            <li key={item}>
              <a href="#" style={{ color: 'inherit' }}
                onClick={e => { e.preventDefault(); goTo(i) }}>
                {item}
              </a>
            </li>
          ))}
        </ul>

        <button
          className={`nav-burger${menuOpen ? ' open' : ''}`}
          style={{ background: 'none', border: 'none', color: 'inherit' }}
          onClick={toggleMenu}
          aria-label="Toggle menu"
        >
          <span /><span /><span />
        </button>
      </header>

      {/* ══════════════════════════════════════════════════
          MOBILE MENU
      ══════════════════════════════════════════════════ */}
      <div
        className={`mobile-menu${menuOpen ? ' open' : ''}`}
        style={{ background: SLIDES[cur.current]?.bg ?? '#5B3FE4' }}
      >
        {NAV_ITEMS.map((item, i) => (
          <a key={item} href="#"
            onClick={e => { e.preventDefault(); handleMobileNav(i) }}>
            {item}
          </a>
        ))}
        <div className="mobile-menu-sub">Kathmandu, Nepal · +977 9763710391</div>
      </div>

      {/* ══════════════════════════════════════════════════
          DOT NAV (desktop right) + MOBILE BOTTOM DOTS
      ══════════════════════════════════════════════════ */}
      <nav className="dot-nav">
        {SLIDES.map((s, i) => (
          <div key={i}
            ref={el => { dotRefs.current[i] = el }}
            className={`nav-dot${i === 0 ? ' active' : ''}`}
            style={{ background: DOT_COLORS[i] }}
            title={s.label}
          />
        ))}
      </nav>

      <div className="mobile-dots">
        {SLIDES.map((_, i) => (
          <div key={i}
            ref={el => { mobileDotRefs.current[i] = el }}
            className={`mobile-dot${i === 0 ? ' active' : ''}`}
            onClick={() => goTo(i)}
          />
        ))}
      </div>

      {/* ══════════════════════════════════════════════════
          FOOTER CHROME
      ══════════════════════════════════════════════════ */}
      <div ref={pgnumRef}  className="footer-pgnum"  style={{ color: 'rgba(255,255,255,.22)' }}>01 / 05</div>
      <div ref={coordsRef} className="footer-coords" style={{ color: 'rgba(255,255,255,.22)' }}>27°42′N 85°19′E — KTM</div>

      {/* ══════════════════════════════════════════════════
          STAGE
      ══════════════════════════════════════════════════ */}
      <div ref={stageRef} id="stage">

        {/* ────────────────────────────────────────────────
            SLIDE 0 — HERO
            Text: clip-up (lines rise from mask)
        ─────────────────────────────────────────────── */}
        <div ref={el => { slideRefs.current[0] = el }} className="slide active" id="s0">
          <div className="hero-eyebrow">
            <span className="clip">
              <span className="inner">Digital Presence Architects · Kathmandu, Nepal</span>
            </span>
          </div>
          <h1 className="hero-title">
            <span className="hero-line clip"><span className="inner">prose</span></span>
            <span className="hero-line clip"><span className="inner outline">agency.</span></span>
          </h1>
          <div className="hero-scroll">
            <span className="clip">
              <span className="inner" style={{ display: 'block' }}>scroll to explore ↓</span>
            </span>
          </div>
        </div>

        {/* ────────────────────────────────────────────────
            SLIDE 1 — ABOUT
            Text: clip-left (words fly from right)
            Transition OUT: curtain-drop
        ─────────────────────────────────────────────── */}
        <div ref={el => { slideRefs.current[1] = el }} className="slide" id="s1">
          <div className="about-grid">
            <div>
              <h2 className="about-title">
                {[
                  <span key="a">Strategy</span>,
                  <span key="b">meets</span>,
                  <em   key="c">storytelling.</em>,
                ].map((child, i) => (
                  <span key={i} className="about-line clip" style={{ display: 'block' }}>
                    <span className="inner" style={{ display: 'block' }}>{child}</span>
                  </span>
                ))}
              </h2>
              <p className="about-body" style={{ overflow: 'hidden' }}>
                <span className="inner" style={{ display: 'block' }}>
                  A boutique digital studio from Kathmandu. We craft compelling narratives
                  for brands that refuse to be ordinary — rooted in Nepal, reaching everywhere.
                </span>
              </p>
            </div>
            <div className="stats-grid">
              {[
                { n: '100%', l: 'Client Retention' },
                { n: 'KTM',  l: 'Based & Global'  },
              ].map(({ n, l }) => (
                <div key={l} className="stat-card">
                  <div className="stat-num clip">
                    <span className="inner" style={{ display: 'block' }}>{n}</span>
                  </div>
                  <div className="stat-label">{l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ────────────────────────────────────────────────
            SLIDE 2 — SERVICE
            Text: scale-pop (items scale up from 80%)
            Transition OUT: shatter-zoom
        ─────────────────────────────────────────────── */}
        <div ref={el => { slideRefs.current[2] = el }} className="slide" id="s2">
          <div className="service-wrap">
            <div className="service-badge">
              <span className="inner" style={{ display: 'block' }}>◆ What We Do</span>
            </div>
            <div className="service-name" style={{ overflow: 'hidden' }}>
              <span className="inner" style={{ display: 'block' }}>Our Services</span>
            </div>
            <div className="service-divider" style={{ marginTop: '1.5rem' }} />
            <div className="feat-grid">
              {[
                { name: 'Social Media',   desc: 'Strategy, content planning & full account management across platforms' },
                { name: 'Reels',          desc: 'Cinematic short-form videos crafted to stop the scroll and drive reach' },
                { name: 'Posts',          desc: 'On-brand graphics and captions that build a consistent visual identity' },
                { name: 'Web Design',     desc: 'Clean, fast websites that turn visitors into clients' },
              ].map(({ name, desc }) => (
                <div key={name} className="feat-item inner">
                  <div className="feat-name">{name}</div>
                  <div className="feat-desc">{desc}</div>
                </div>
              ))}
            </div>
            <button className="service-btn" onClick={() => goTo(3)}>
              <span className="inner" style={{ display: 'block' }}>Work With Us →</span>
            </button>
          </div>
        </div>

        {/* ────────────────────────────────────────────────
            SLIDE 3 — CONTACT
            Text: tilt-drop (rotation + drop)
            Transition OUT: diagonal-slice
        ─────────────────────────────────────────────── */}
        <div ref={el => { slideRefs.current[3] = el }} className="slide" id="s3">
          <div className="contact-grid">
            <h2 className="contact-title">
              {['ready', 'to', 'begin?'].map((w, i) => (
                <span key={i} className="ct-line clip" style={{ display: 'block' }}>
                  <span className="inner" style={{ display: 'block', color: i === 2 ? '#7B5CF5' : undefined }}>
                    {w}
                  </span>
                </span>
              ))}
            </h2>
            <div>
              {[
                { label: 'Instagram', value: '@proseagency.me'           },
                { label: 'Phone',     value: '+977 9763710391'           },
                { label: 'Email',     value: 'prose.agencyy@gmail.com' },
                { label: 'Location',  value: 'Kathmandu, Nepal'        },
              ].map(({ label, value }) => (
                <div key={label} className="contact-item">
                  <span className="contact-label">{label}</span>
                  <span className="contact-value" style={{ overflow: 'hidden' }}>
                    <span className="inner" style={{ display: 'block' }}>{value}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ────────────────────────────────────────────────
            SLIDE 4 — END
            Text: blur-focus (defocus clears to sharp)
        ─────────────────────────────────────────────── */}
        <div ref={el => { slideRefs.current[4] = el }} className="slide" id="s4">
          <h2 className="end-title">
            {['build', 'something', 'worth it.'].map((w, i) => (
              <span key={i} className="end-line clip" style={{ display: 'block' }}>
                <span className={`inner${i === 2 ? ' outline' : ''}`} style={{ display: 'block' }}>
                  {w}
                </span>
              </span>
            ))}
          </h2>
          <div className="end-sub" style={{ overflow: 'hidden' }}>
            <span className="inner" style={{ display: 'block' }}>
              © 2025 Prose Agency — All Rights Reserved
            </span>
          </div>
        </div>

      </div>
    </>
  )
}
