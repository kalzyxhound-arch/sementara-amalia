import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface Fireworks3DProps {
  active: boolean;
  burstSignal: number;
  colors: string[];
  liteMode?: boolean;
}

interface BurstState {
  origin: THREE.Vector3;
  velocities: Float32Array;
  positions: Float32Array;
  age: number;
  life: number;
  color: THREE.Color;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
}

const SPARKS_PER_BURST_FULL = 56;
const SPARKS_PER_BURST_LITE = 28;
const MAX_BURSTS = 6;

export function Fireworks3D({ active, burstSignal, colors, liteMode = false }: Fireworks3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const burstsRef = useRef<BurstState[]>([]);
  const spawnTimerRef = useRef(0.4);
  const lastSignalRef = useRef(burstSignal);
  const sparkCount = liteMode ? SPARKS_PER_BURST_LITE : SPARKS_PER_BURST_FULL;

  const palette = useMemo(
    () => (colors.length > 0 ? colors : ['#f4a7c9', '#ffd984', '#93bcff', '#8fe3c1']),
    [colors]
  );

  const spawnBurst = (cx?: number, cy?: number) => {
    if (!groupRef.current) return;
    if (burstsRef.current.length >= MAX_BURSTS) {
      const oldest = burstsRef.current.shift();
      if (oldest) {
        groupRef.current.remove(
          groupRef.current.children.find((c) => (c as THREE.Points).geometry === oldest.geometry) ||
            groupRef.current.children[0]
        );
        oldest.geometry.dispose();
        oldest.material.dispose();
      }
    }

    const ox = cx ?? (Math.random() - 0.5) * 6.5;
    const oy = cy ?? 1.2 + Math.random() * 2.4;
    const oz = -1.8 - Math.random() * 2.6;

    const positions = new Float32Array(sparkCount * 3);
    const velocities = new Float32Array(sparkCount * 3);

    for (let i = 0; i < sparkCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 1.4 + Math.random() * 2.4;
      positions[i * 3] = ox;
      positions[i * 3 + 1] = oy;
      positions[i * 3 + 2] = oz;
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.cos(phi) * speed + 0.6;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const color = new THREE.Color(palette[Math.floor(Math.random() * palette.length)]);
    const material = new THREE.PointsMaterial({
      color,
      size: liteMode ? 0.14 : 0.11,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const pts = new THREE.Points(geometry, material);
    pts.frustumCulled = false;
    groupRef.current.add(pts);

    burstsRef.current.push({
      origin: new THREE.Vector3(ox, oy, oz),
      velocities,
      positions,
      age: 0,
      life: 1.7 + Math.random() * 0.5,
      color,
      geometry,
      material,
    });
  };

  useEffect(() => {
    const group = groupRef.current;
    return () => {
      burstsRef.current.forEach((b) => {
        b.geometry.dispose();
        b.material.dispose();
      });
      burstsRef.current = [];
      if (group) {
        while (group.children.length > 0) group.remove(group.children[0]);
      }
    };
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    if (burstSignal !== lastSignalRef.current) {
      lastSignalRef.current = burstSignal;
      spawnBurst((Math.random() - 0.5) * 4.5, 1.3 + Math.random() * 1.8);
      if (!liteMode) {
        spawnBurst((Math.random() - 0.5) * 4.5, 1.8 + Math.random() * 1.5);
      }
    }

    if (active) {
      spawnTimerRef.current -= dt;
      if (spawnTimerRef.current <= 0) {
        spawnBurst();
        spawnTimerRef.current = liteMode ? 1.8 : 1.05 + Math.random() * 0.6;
      }
    }

    const alive: BurstState[] = [];
    for (const b of burstsRef.current) {
      b.age += dt;
      if (b.age >= b.life) {
        const obj = groupRef.current?.children.find(
          (c) => (c as THREE.Points).geometry === b.geometry
        );
        if (obj) groupRef.current?.remove(obj);
        b.geometry.dispose();
        b.material.dispose();
        continue;
      }

      const posAttr = b.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < b.velocities.length / 3; i++) {
        b.velocities[i * 3 + 1] -= 1.6 * dt; // soft gravity
        b.positions[i * 3] += b.velocities[i * 3] * dt;
        b.positions[i * 3 + 1] += b.velocities[i * 3 + 1] * dt;
        b.positions[i * 3 + 2] += b.velocities[i * 3 + 2] * dt;
      }
      posAttr.needsUpdate = true;
      b.material.opacity = Math.max(0, 1 - b.age / b.life);
      alive.push(b);
    }
    burstsRef.current = alive;
  });

  return <group ref={groupRef} />;
}
