import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createHeartShape, getToonGradient3 } from './toonMaterials';

interface Envelope3DProps {
  isOpen: boolean;
  accentColor: string;
  onTap?: () => void;
}

export function Envelope3D({ isOpen, accentColor, onTap }: Envelope3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const flapRef = useRef<THREE.Group>(null);
  const letterRef = useRef<THREE.Mesh>(null);
  const sealRef = useRef<THREE.Mesh>(null);

  const grad3 = useMemo(() => getToonGradient3(), []);

  const flapGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-1.5, 0);
    shape.lineTo(1.5, 0);
    shape.lineTo(0, -1.05);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
  }, []);

  const heartGeo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(createHeartShape(0.45), {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    g.center();
    return g;
  }, []);

  const mats = useMemo(
    () => ({
      paper: new THREE.MeshToonMaterial({ color: '#fdf5ee', gradientMap: grad3 }),
      paperInner: new THREE.MeshToonMaterial({ color: '#f2e4d8', gradientMap: grad3 }),
      trim: new THREE.MeshToonMaterial({ color: accentColor, gradientMap: grad3 }),
      letter: new THREE.MeshToonMaterial({ color: '#fffaf4', gradientMap: grad3 }),
      seal: new THREE.MeshToonMaterial({
        color: '#c94f75',
        emissive: '#8f294d',
        emissiveIntensity: 0.25,
        gradientMap: grad3,
      }),
    }),
    [grad3, accentColor]
  );

  useEffect(() => {
    return () => {
      flapGeo.dispose();
      heartGeo.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [flapGeo, heartGeo, mats]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(t * 1.6) * 0.09;
      groupRef.current.rotation.y = THREE.MathUtils.damp(
        groupRef.current.rotation.y,
        state.pointer.x * 0.28 + Math.sin(t * 0.7) * 0.06,
        4,
        dt
      );
      groupRef.current.rotation.x = THREE.MathUtils.damp(
        groupRef.current.rotation.x,
        -state.pointer.y * 0.14 - 0.1,
        4,
        dt
      );
    }

    if (flapRef.current) {
      const targetAngle = isOpen ? -Math.PI * 0.88 : 0;
      flapRef.current.rotation.x = THREE.MathUtils.damp(
        flapRef.current.rotation.x,
        targetAngle,
        4.2,
        dt
      );
    }

    if (letterRef.current) {
      const targetY = isOpen ? 1.02 : 0;
      letterRef.current.position.y = THREE.MathUtils.damp(
        letterRef.current.position.y,
        targetY,
        3.2,
        dt
      );
    }

    if (sealRef.current) {
      const targetScale = isOpen ? 0.01 : 1 + Math.sin(t * 2.5) * 0.04;
      const next = THREE.MathUtils.damp(sealRef.current.scale.x, targetScale, 5.5, dt);
      sealRef.current.scale.set(next, next, next);
    }
  });

  return (
    <group
      ref={groupRef}
      position={[0, 0.15, 0]}
      onClick={(e) => {
        if (onTap) {
          e.stopPropagation();
          onTap();
        }
      }}
    >
      {/* Envelope body back */}
      <mesh position={[0, 0, -0.06]} material={mats.paperInner}>
        <boxGeometry args={[3.04, 1.94, 0.08]} />
      </mesh>

      {/* Rising letter card */}
      <mesh ref={letterRef} position={[0, 0, -0.01]} material={mats.letter}>
        <boxGeometry args={[2.68, 1.68, 0.035]} />
      </mesh>

      {/* Envelope front pocket */}
      <mesh position={[0, -0.1, 0.04]} material={mats.paper}>
        <boxGeometry args={[3.04, 1.72, 0.06]} />
      </mesh>

      {/* Gold / accent border trim */}
      <mesh position={[0, -0.94, 0.075]} material={mats.trim}>
        <boxGeometry args={[3.06, 0.06, 0.02]} />
      </mesh>

      {/* Hinged top flap */}
      <group ref={flapRef} position={[0, 0.94, 0.06]}>
        <mesh geometry={flapGeo} position={[0, 0, -0.01]} material={mats.paper} />
      </group>

      {/* Heart wax seal */}
      <mesh
        ref={sealRef}
        geometry={heartGeo}
        material={mats.seal}
        position={[0, -0.06, 0.12]}
      />
    </group>
  );
}
