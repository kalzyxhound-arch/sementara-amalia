import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getToonGradient4 } from './toonMaterials';

interface ReasonTree3DProps {
  accentColor: string;
  secondaryColor: string;
  openedIndices: number[];
  onSelectReason?: (index: number) => void;
}

export function ReasonTree3D({
  accentColor,
  secondaryColor,
  openedIndices,
  onSelectReason,
}: ReasonTree3DProps) {
  const treeGroupRef = useRef<THREE.Group>(null);
  const grad4 = useMemo(() => getToonGradient4(), []);

  const mats = useMemo(
    () => ({
      bark: new THREE.MeshToonMaterial({ color: '#5b3f36', gradientMap: grad4 }),
      canopyA: new THREE.MeshToonMaterial({ color: accentColor, gradientMap: grad4 }),
      canopyB: new THREE.MeshToonMaterial({ color: secondaryColor, gradientMap: grad4 }),
      orbClosed: new THREE.MeshToonMaterial({
        color: '#ffe5a3',
        emissive: '#ffb86c',
        emissiveIntensity: 0.45,
        gradientMap: grad4,
      }),
      orbOpen: new THREE.MeshToonMaterial({
        color: '#ffffff',
        emissive: accentColor,
        emissiveIntensity: 0.65,
        gradientMap: grad4,
      }),
      ground: new THREE.MeshToonMaterial({ color: '#2b243d', gradientMap: grad4 }),
    }),
    [grad4, accentColor, secondaryColor]
  );

  // Deterministic placement of 30 glowing blossom/lantern nodes around the canopy
  const nodes = useMemo(() => {
    const arr: { idx: number; pos: [number, number, number] }[] = [];
    for (let i = 0; i < 30; i++) {
      const golden = i * 2.39996;
      const y = 1.65 + (i % 6) * 0.27;
      const ringRadius = 1.05 + ((i * 7) % 5) * 0.21;
      const x = Math.cos(golden) * ringRadius;
      const z = Math.sin(golden) * ringRadius;
      arr.push({ idx: i, pos: [x, y, z] });
    }
    return arr;
  }, []);

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    if (treeGroupRef.current) {
      treeGroupRef.current.rotation.y += dt * 0.14;
      treeGroupRef.current.rotation.z = Math.sin(t * 0.6) * 0.015;
    }
  });

  const openedSet = useMemo(() => new Set(openedIndices), [openedIndices]);

  return (
    <group ref={treeGroupRef} position={[0, -1.25, -0.5]}>
      {/* Ground hill mound */}
      <mesh position={[0, 0.05, 0]} material={mats.ground}>
        <cylinderGeometry args={[1.6, 2.2, 0.28, 24]} />
      </mesh>

      {/* Composite tree trunk & branching limbs */}
      <mesh position={[0, 0.9, 0]} material={mats.bark}>
        <cylinderGeometry args={[0.16, 0.34, 1.7, 12]} />
      </mesh>
      <mesh position={[-0.45, 1.55, 0.1]} rotation={[0.1, 0, 0.68]} material={mats.bark}>
        <cylinderGeometry args={[0.07, 0.13, 1.1, 10]} />
      </mesh>
      <mesh position={[0.48, 1.62, -0.15]} rotation={[-0.2, 0, -0.62]} material={mats.bark}>
        <cylinderGeometry args={[0.07, 0.13, 1.05, 10]} />
      </mesh>
      <mesh position={[0.08, 1.72, 0.44]} rotation={[0.62, 0, -0.1]} material={mats.bark}>
        <cylinderGeometry args={[0.06, 0.11, 0.95, 10]} />
      </mesh>

      {/* Layered cel-shaded canopy puffs */}
      <mesh position={[0, 2.55, 0]} material={mats.canopyA}>
        <dodecahedronGeometry args={[1.08, 1]} />
      </mesh>
      <mesh position={[-0.85, 2.15, 0.25]} material={mats.canopyB}>
        <dodecahedronGeometry args={[0.78, 1]} />
      </mesh>
      <mesh position={[0.85, 2.2, -0.2]} material={mats.canopyA}>
        <dodecahedronGeometry args={[0.82, 1]} />
      </mesh>
      <mesh position={[0.15, 2.35, 0.78]} material={mats.canopyB}>
        <dodecahedronGeometry args={[0.72, 1]} />
      </mesh>
      <mesh position={[-0.2, 2.28, -0.78]} material={mats.canopyA}>
        <dodecahedronGeometry args={[0.75, 1]} />
      </mesh>

      {/* 30 interactive glowing reason lanterns */}
      {nodes.map(({ idx, pos }) => {
        const isOpen = openedSet.has(idx);
        return (
          <mesh
            key={idx}
            position={pos}
            material={isOpen ? mats.orbOpen : mats.orbClosed}
            onClick={(e) => {
              if (onSelectReason) {
                e.stopPropagation();
                onSelectReason(idx);
              }
            }}
          >
            <sphereGeometry args={[isOpen ? 0.115 : 0.095, 10, 10]} />
          </mesh>
        );
      })}
    </group>
  );
}
