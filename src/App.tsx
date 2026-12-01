import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { NavBar, Footer } from './components/layout/Shell'
import Home from './pages/Home'
import Garage from './pages/Garage'
import CircuitLab from './pages/CircuitLab'
import CircuitDetail from './pages/CircuitDetail'
import Guide from './pages/Guide'
import DriverLab from './pages/DriverLab'
import RaceSetup from './pages/RaceSetup'
import RaceControl from './pages/RaceControl'
import Results from './pages/Results'
import WhatIfLab from './pages/WhatIfLab'
import Sources from './pages/Sources'
import { useGameStore } from './store/useGameStore'

const titles: Record<string, [string, string]> = {
  '/': ['WHAT IF? — APEX LAB', 'WHAT IF? — APEX LAB'],
  '/garage': ['Garage — APEX LAB', '车库 — APEX LAB'],
  '/circuits': ['Circuit Lab — APEX LAB', '赛道实验室 — APEX LAB'],
  '/guide': ['How It Works — APEX LAB', '使用指南 — APEX LAB'],
  '/drivers': ['Driver Lab — APEX LAB', '车手实验室 — APEX LAB'],
  '/setup': ['Race Setup — APEX LAB', '比赛准备 — APEX LAB'],
  '/race': ['Race Control — APEX LAB', '比赛控制 — APEX LAB'],
  '/results': ['Analysis — APEX LAB', '赛后分析 — APEX LAB'],
  '/what-if': ['What If Lab — APEX LAB', '假设实验室 — APEX LAB'],
  '/sources': ['Sources & Credits — APEX LAB', '数据与版权 — APEX LAB'],
}

export default function App() {
  const location = useLocation()
  const lang = useGameStore((s) => s.lang)
  const theme = useGameStore((s) => s.theme)
  const isRace = location.pathname === '/race'

  useEffect(() => {
    window.scrollTo(0, 0)
    const entry =
      titles[location.pathname] ??
      (location.pathname.startsWith('/circuits/')
        ? (['Circuit — APEX LAB', '赛道详情 — APEX LAB'] as [string, string])
        : undefined)
    document.title = entry ? entry[lang === 'zh' ? 1 : 0] : 'WHAT IF? — APEX LAB'
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  }, [location.pathname, lang])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'light' ? '#F3F1EC' : '#090B10')
  }, [theme])

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex min-h-screen flex-col">
      {!isRace && <NavBar />}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: isRace ? 0 : 0.25, ease: 'easeOut' }}
          className="flex flex-1 flex-col"
        >
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/garage" element={<Garage />} />
            <Route path="/circuits" element={<CircuitLab />} />
            <Route path="/circuits/:id" element={<CircuitDetail />} />
            <Route path="/guide" element={<Guide />} />
            <Route path="/drivers" element={<DriverLab />} />
            <Route path="/setup" element={<RaceSetup />} />
            <Route path="/briefing" element={<Navigate to="/setup" replace />} />
            <Route path="/race" element={<RaceControl />} />
            <Route path="/results" element={<Results />} />
            <Route path="/what-if" element={<WhatIfLab />} />
            <Route path="/sources" element={<Sources />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
      {!isRace && <Footer />}
    </div>
    </MotionConfig>
  )
}
