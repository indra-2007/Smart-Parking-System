import { useState, useEffect, useCallback } from 'react'
import CustomCursor from './components/CustomCursor'
import ParticleField from './components/ParticleField'
import ParkingSimulation from './components/ParkingSimulation'
import SceneOverlay from './components/SceneOverlay'

function App() {
  const [theme, setTheme] = useState('dark')
  const [scene, setScene] = useState('overview')
  const [stats, setStats] = useState({
    occupied: 0,
    total: 0,
    revenue: 0,
    carsServed: 0,
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark')
  }

  const handleStatsUpdate = useCallback((newStats) => {
    setStats(newStats)
  }, [])

  // Keyboard shortcuts for scene switching
  useEffect(() => {
    const handleKey = (e) => {
      const sceneMap = {
        '1': 'overview',
        '2': 'problem',
        '3': 'solution',
        '4': 'control',
        '5': 'dashboard',
      }
      if (sceneMap[e.key]) {
        setScene(sceneMap[e.key])
      }
      if (e.key === 't' || e.key === 'T') {
        toggleTheme()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative' }}>
      <CustomCursor />
      <ParticleField theme={theme} />
      <ParkingSimulation
        theme={theme}
        scene={scene}
        onStatsUpdate={handleStatsUpdate}
      />
      <SceneOverlay
        scene={scene}
        stats={stats}
        onSceneChange={setScene}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    </div>
  )
}

export default App
