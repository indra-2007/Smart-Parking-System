import { useRef, useEffect, useState, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/* ---- Individual Parking Slot ---- */
function ParkingSlot({ position, occupied, delay }) {
  const meshRef = useRef()
  const glowRef = useRef()
  const [hovered, setHovered] = useState(false)
  const targetColor = occupied
    ? new THREE.Color('#FF6644')
    : new THREE.Color('#00FF88')
  const currentColor = useRef(new THREE.Color('#111'))

  useFrame((state, delta) => {
    if (!meshRef.current) return
    currentColor.current.lerp(targetColor, delta * 2)
    meshRef.current.material.color.copy(currentColor.current)
    meshRef.current.material.emissive.copy(currentColor.current)
    meshRef.current.material.emissiveIntensity = hovered ? 0.8 : 0.3

    // Subtle float
    meshRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.5 + delay) * 0.02
  })

  return (
    <group position={position}>
      {/* Slot base */}
      <mesh
        ref={meshRef}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <boxGeometry args={[0.8, 0.05, 1.2]} />
        <meshStandardMaterial
          transparent
          opacity={0.7}
          roughness={0.3}
          metalness={0.8}
        />
      </mesh>

      {/* Car mesh if occupied */}
      {occupied && <CarMesh delay={delay} />}

      {/* Slot border */}
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(0.85, 0.01, 1.25)]} />
        <lineBasicMaterial color={occupied ? '#FF6644' : '#00FF88'} transparent opacity={0.3} />
      </lineSegments>
    </group>
  )
}

/* ---- Car Mesh ---- */
function CarMesh({ delay }) {
  const ref = useRef()
  const [scale, setScale] = useState(0)

  useFrame((state, delta) => {
    if (!ref.current) return
    // Animate in
    setScale(prev => Math.min(prev + delta * 2, 1))
    ref.current.scale.setScalar(scale)
    ref.current.position.y = 0.12
    ref.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.2 + delay) * 0.02
  })

  return (
    <group ref={ref}>
      {/* Car body */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[0.5, 0.15, 0.9]} />
        <meshStandardMaterial color="#1a1a2e" metalness={0.9} roughness={0.1} />
      </mesh>
      {/* Car top */}
      <mesh position={[0, 0.1, -0.05]}>
        <boxGeometry args={[0.4, 0.12, 0.5]} />
        <meshStandardMaterial color="#16213e" metalness={0.9} roughness={0.1} />
      </mesh>
      {/* Headlights */}
      <mesh position={[0.15, 0, 0.45]}>
        <sphereGeometry args={[0.03, 8, 8]} />
        <meshStandardMaterial color="#FFE066" emissive="#FFE066" emissiveIntensity={2} />
      </mesh>
      <mesh position={[-0.15, 0, 0.45]}>
        <sphereGeometry args={[0.03, 8, 8]} />
        <meshStandardMaterial color="#FFE066" emissive="#FFE066" emissiveIntensity={2} />
      </mesh>
    </group>
  )
}

/* ---- Data Flow Lines ---- */
function DataFlowLines() {
  const ref = useRef()

  const points = useMemo(() => {
    const pts = []
    for (let i = 0; i < 40; i++) {
      pts.push(new THREE.Vector3(
        (Math.random() - 0.5) * 10,
        0.01,
        (Math.random() - 0.5) * 8
      ))
    }
    return pts
  }, [])

  useFrame((state) => {
    if (!ref.current) return
    ref.current.material.dashOffset = -state.clock.elapsedTime * 0.5
  })

  // Create connected lines between nearby points
  const linePoints = useMemo(() => {
    const lines = []
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        if (points[i].distanceTo(points[j]) < 2.5) {
          lines.push(points[i], points[j])
        }
      }
    }
    return lines
  }, [points])

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(linePoints)
    return geo
  }, [linePoints])

  return (
    <lineSegments ref={ref} geometry={geometry}>
      <lineDashedMaterial
        color="#00FF88"
        transparent
        opacity={0.12}
        dashSize={0.15}
        gapSize={0.1}
        linewidth={1}
      />
    </lineSegments>
  )
}

/* ---- Grid Floor ---- */
function GridFloor() {
  return (
    <gridHelper
      args={[14, 28, '#00FF88', '#00FF88']}
      position={[0, -0.05, 0]}
      material-transparent={true}
      material-opacity={0.04}
    />
  )
}

/* ---- Main Scene ---- */
function ParkingScene() {
  const groupRef = useRef()
  const ROWS = 6
  const COLS = 8
  const SPACING_X = 1.1
  const SPACING_Z = 1.6

  // Generate occupancy pattern that changes over time
  const [occupied, setOccupied] = useState(() => {
    const occ = []
    for (let i = 0; i < ROWS * COLS; i++) {
      occ.push(Math.random() > 0.5)
    }
    return occ
  })

  useEffect(() => {
    const interval = setInterval(() => {
      setOccupied(prev => {
        const next = [...prev]
        // Randomly toggle 1-3 slots
        const count = Math.floor(Math.random() * 3) + 1
        for (let i = 0; i < count; i++) {
          const idx = Math.floor(Math.random() * next.length)
          next[idx] = !next[idx]
        }
        return next
      })
    }, 2000)
    return () => clearInterval(interval)
  }, [])

  useFrame((state) => {
    if (!groupRef.current) return
    // Gentle breathing rotation
    groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.1) * 0.05
    groupRef.current.rotation.x = -0.8 + Math.sin(state.clock.elapsedTime * 0.08) * 0.02
  })

  const offsetX = -(COLS - 1) * SPACING_X / 2
  const offsetZ = -(ROWS - 1) * SPACING_Z / 2

  return (
    <group ref={groupRef} rotation={[-0.8, 0, 0]} position={[0, 0, 1]}>
      {Array.from({ length: ROWS }).map((_, row) =>
        Array.from({ length: COLS }).map((_, col) => {
          const idx = row * COLS + col
          return (
            <ParkingSlot
              key={`${row}-${col}`}
              position={[
                offsetX + col * SPACING_X,
                0,
                offsetZ + row * SPACING_Z
              ]}
              occupied={occupied[idx]}
              delay={idx * 0.2}
            />
          )
        })
      )}
      <DataFlowLines />
      <GridFloor />
    </group>
  )
}

export default function ParkingGrid3D() {
  return (
    <Canvas
      camera={{ position: [0, 8, 5], fov: 45 }}
      style={{ position: 'absolute', inset: 0 }}
      gl={{ antialias: true, alpha: true }}
      dpr={[1, 2]}
    >
      <ambientLight intensity={0.3} />
      <pointLight position={[5, 10, 5]} intensity={0.8} color="#00FF88" />
      <pointLight position={[-5, 8, -5]} intensity={0.4} color="#00D4FF" />
      <pointLight position={[0, 5, 0]} intensity={0.3} color="#ffffff" />
      <ParkingScene />
    </Canvas>
  )
}
