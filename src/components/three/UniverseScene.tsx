import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AppSection, ThemeConfig } from '../../types';
import { Envelope3D } from './Envelope3D';
import { Fireworks3D } from './Fireworks3D';
import { ReasonTree3D } from './ReasonTree3D';
import { detectSoftwareWebGL } from './toonMaterials';

interface UniverseSceneProps {
  theme: ThemeConfig;
  section: AppSection | 'gate' | 'amplop';
  envelopeOpen?: boolean;
  liteMode?: boolean;
  fireworkSignal?: number;
  openedReasons?: number[];
  onEnvelopeTap?: () => void;
  onSelectReason?: (index: number) => void;
}

class CanvasErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/**
 * Living cosmic sky dome with animated nebula clouds & soft aurora ribbons
 */
function NebulaAuroraDome({
  topColor,
  bottomColor,
  accent,
  secondary,
  liteMode,
}: {
  topColor: string;
  bottomColor: string;
  accent: string;
  secondary: string;
  liteMode: boolean;
}) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: new THREE.Color(topColor) },
          uBottom: { value: new THREE.Color(bottomColor) },
          uAccent: { value: new THREE.Color(accent) },
          uSecondary: { value: new THREE.Color(secondary) },
          uTime: { value: 0 },
          uLite: { value: liteMode ? 1 : 0 },
        },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 uTop;
          uniform vec3 uBottom;
          uniform vec3 uAccent;
          uniform vec3 uSecondary;
          uniform float uTime;
          uniform float uLite;
          varying vec3 vWorldPos;

          float wave(vec3 p, float t) {
            return sin(p.x * 2.6 + t * 0.14) * cos(p.y * 2.2 - t * 0.10) +
                   sin(p.z * 2.1 + t * 0.11) * 0.6;
          }

          void main() {
            vec3 dir = normalize(vWorldPos);
            float h = dir.y * 0.5 + 0.5;
            vec3 col = mix(uBottom, uTop, smoothstep(0.16, 0.86, h));

            // Soft drifting nebula clouds (purple/pink/electric blue tint)
            float n1 = wave(dir * 1.4, uTime);
            float n2 = wave(dir * 2.3 + vec3(1.7, -0.8, 0.5), -uTime * 0.8);
            float nebula = smoothstep(-0.35, 1.2, n1 * 0.65 + n2 * 0.45);
            float band = exp(-pow((dir.y - 0.18) / 0.42, 2.0));
            float strength = mix(0.24, 0.10, uLite);
            col += mix(uAccent, uSecondary, smoothstep(-0.6, 0.6, dir.x)) * nebula * band * strength;

            // Gentle upper aurora curtain shimmer
            if (uLite < 0.5) {
              float auroraPath = sin(dir.x * 3.8 + uTime * 0.22) * 0.08 + 0.36;
              float aurora = exp(-pow((dir.y - auroraPath) / 0.14, 2.0)) *
                             (0.5 + 0.5 * sin(dir.x * 8.0 - uTime * 0.45 + dir.z * 3.0));
              col += mix(uSecondary, uAccent, 0.5 + 0.5 * sin(uTime * 0.18 + dir.x)) * aurora * 0.12;
            }

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    []
  );

  useEffect(() => {
    mat.uniforms.uTop.value.set(topColor);
    mat.uniforms.uBottom.value.set(bottomColor);
    mat.uniforms.uAccent.value.set(accent);
    mat.uniforms.uSecondary.value.set(secondary);
    mat.uniforms.uLite.value = liteMode ? 1 : 0;
  }, [mat, topColor, bottomColor, accent, secondary, liteMode]);

  useFrame((_, rawDelta) => {
    mat.uniforms.uTime.value += Math.min(rawDelta, 0.05);
  });

  useEffect(() => () => mat.dispose(), [mat]);

  return (
    <mesh material={mat}>
      <sphereGeometry args={[34, 28, 20]} />
    </mesh>
  );
}

/**
 * 3D Perspective drifting stars / petals / bubbles / rain / code sparks
 */
function ThemeParticles({
  theme,
  liteMode,
}: {
  theme: ThemeConfig;
  liteMode: boolean;
}) {
  const pointsRef = useRef<THREE.Points>(null);
  const count = liteMode ? 110 : 320;

  const { geometry, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 2] = -14 + Math.random() * 19;
      spd[i] = 0.25 + Math.random() * 0.9;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { geometry: g, speeds: spd };
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: theme.particleColor,
        size: theme.particleType === 'petals' ? 0.14 : theme.particleType === 'bubbles' ? 0.12 : 0.088,
        transparent: true,
        opacity: theme.particleType === 'rain' ? 0.58 : 0.86,
        depthWrite: false,
      }),
    [theme.particleColor, theme.particleType]
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const pos = geometry.getAttribute('position') as THREE.BufferAttribute;
    const t = state.clock.elapsedTime;

    for (let i = 0; i < count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      if (theme.particleType === 'rain') {
        y -= dt * (4.4 + speeds[i] * 2.2);
        x -= dt * 0.6;
        if (y < -7) {
          y = 7;
          x = (Math.random() - 0.5) * 20;
        }
      } else if (theme.particleType === 'bubbles') {
        y += dt * (0.45 + speeds[i] * 0.45);
        x += Math.sin(t * 0.9 + i) * dt * 0.2;
        if (y > 7) y = -7;
      } else if (theme.particleType === 'petals') {
        y -= dt * (0.55 + speeds[i] * 0.4);
        x += Math.sin(t * 0.7 + i * 1.3) * dt * 0.45;
        if (y < -7) {
          y = 7;
          x = (Math.random() - 0.5) * 20;
        }
      } else {
        // Gentle 3D forward starfield drift for true depth perception
        z += dt * (0.28 + speeds[i] * 0.35);
        y += Math.sin(t * 0.5 + i) * dt * 0.05;
        if (z > 5.5) {
          z = -14;
          x = (Math.random() - 0.5) * 20;
          y = (Math.random() - 0.5) * 14;
        }
      }

      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;

    if (pointsRef.current) {
      pointsRef.current.rotation.y = state.pointer.x * 0.07;
      pointsRef.current.rotation.x = -state.pointer.y * 0.03;
    }
  });

  return <points ref={pointsRef} geometry={geometry} material={material} />;
}

/**
 * Periodic shooting stars streaking diagonally across the cosmos
 */
function ShootingStars({ accent, secondary }: { accent: string; secondary: string }) {
  const star1 = useRef<THREE.Mesh>(null);
  const star2 = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const animate = (mesh: THREE.Mesh | null, offset: number, period: number) => {
      if (!mesh) return;
      const p = ((t + offset) % period) / period;
      if (p < 0.16) {
        const u = p / 0.16;
        mesh.visible = true;
        mesh.position.set(5.5 - u * 11.5, 4.2 - u * 5.0, -7.5);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(u * Math.PI) * 0.85;
      } else {
        mesh.visible = false;
      }
    };
    animate(star1.current, 1.2, 7.5);
    animate(star2.current, 4.8, 10.5);
  });

  return (
    <group>
      <mesh ref={star1} rotation={[0, 0, 0.42]}>
        <planeGeometry args={[1.9, 0.035]} />
        <meshBasicMaterial color={accent} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh ref={star2} rotation={[0, 0, 0.36]}>
        <planeGeometry args={[1.5, 0.028]} />
        <meshBasicMaterial color={secondary} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Futuristic subtle digital grid horizon beneath the universe
 */
function DigitalGridHorizon({ accent, secondary }: { accent: string; secondary: string }) {
  const gridRef = useRef<THREE.GridHelper>(null);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const mats = Array.isArray(grid.material) ? grid.material : [grid.material];
    mats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.14;
      m.depthWrite = false;
    });
  }, []);

  useFrame((state) => {
    if (!gridRef.current) return;
    gridRef.current.position.z = ((state.clock.elapsedTime * 0.55) % 1.0) - 4.5;
  });

  return (
    <group position={[0, -3.1, 0]}>
      <gridHelper ref={gridRef} args={[28, 28, accent, secondary]} />
    </group>
  );
}

function CelestialRings({ accent, secondary }: { accent: string; secondary: string }) {
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const haloRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ring1Ref.current) ring1Ref.current.rotation.z = t * 0.14;
    if (ring2Ref.current) ring2Ref.current.rotation.z = -t * 0.09;
    if (haloRef.current) {
      const s = 1 + Math.sin(t * 1.1) * 0.05;
      haloRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group position={[0, 0.25, -2.5]}>
      {/* Soft center glow right behind the anime companion */}
      <mesh ref={haloRef} position={[0, 0.15, -1.6]}>
        <circleGeometry args={[2.9, 48]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={0.075}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ring1Ref} rotation={[1.25, 0.2, 0]}>
        <torusGeometry args={[3.4, 0.025, 8, 64]} />
        <meshBasicMaterial color={accent} transparent opacity={0.34} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[1.15, -0.3, 0.4]}>
        <torusGeometry args={[4.45, 0.018, 8, 72]} />
        <meshBasicMaterial color={secondary} transparent opacity={0.24} />
      </mesh>
    </group>
  );
}

const _camTargetPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function CameraRig({ section }: { section: AppSection | 'gate' | 'amplop' }) {
  const { camera } = useThree();

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const px = state.pointer.x * 0.35;
    const py = state.pointer.y * 0.18;

    if (section === 'amplop') {
      _camTargetPos.set(px * 0.6, 0.25 + py * 0.5, 5.2);
      _lookTarget.set(0, 0.1, 0);
    } else if (section === 'pohon') {
      _camTargetPos.set(px, 1.1 + py, 6.2);
      _lookTarget.set(0, 0.85, -0.4);
    } else if (section === 'hitung-mundur') {
      _camTargetPos.set(px, 0.8 + py, 6.8);
      _lookTarget.set(0, 1.1, -1.5);
    } else if (section === 'beranda' || section === 'gate') {
      _camTargetPos.set(px, 0.78 + py, 4.95);
      _lookTarget.set(0, 0.52, 0);
    } else {
      _camTargetPos.set(px * 0.8, 0.85 + py * 0.6, 6.6);
      _lookTarget.set(0, 0.45, -1.0);
    }

    camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 3.2, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 3.2, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 3.2, dt);
    camera.lookAt(_lookTarget);
  });

  return null;
}

export function UniverseScene({
  theme,
  section,
  envelopeOpen = false,
  liteMode = false,
  fireworkSignal = 0,
  openedReasons = [],
  onEnvelopeTap,
  onSelectReason,
}: UniverseSceneProps) {
  const [contextLost, setContextLost] = useState(false);
  const isSoftGl = useMemo(() => detectSoftwareWebGL(), []);

  const effectiveLite = liteMode || isSoftGl;

  const fallback = (
    <div
      className="fixed inset-0 z-0"
      style={{
        background: `radial-gradient(circle at 50% 25%, ${theme.skyBottom}, ${theme.skyTop} 75%)`,
      }}
    />
  );

  if (contextLost) return fallback;

  return (
    <CanvasErrorBoundary fallback={fallback}>
      <div className="fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <Canvas
          dpr={effectiveLite ? 1 : [1, 1.75]}
          camera={{ position: [0, 0.65, 5.3], fov: 44, near: 0.1, far: 80 }}
          gl={{
            antialias: !effectiveLite,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.08,
          }}
          onCreated={({ gl, scene }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace;
            const pmrem = new THREE.PMREMGenerator(gl);
            scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
            pmrem.dispose();
            const canvas = gl.domElement;
            const onLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            const onRestored = () => setContextLost(false);
            canvas.addEventListener('webglcontextlost', onLost, false);
            canvas.addEventListener('webglcontextrestored', onRestored, false);
          }}
        >
          <fog attach="fog" args={[theme.fog, 9, 30]} />
          <NebulaAuroraDome
            topColor={theme.skyTop}
            bottomColor={theme.skyBottom}
            accent={theme.accent}
            secondary={theme.secondary}
            liteMode={effectiveLite}
          />

          <hemisphereLight args={['#fff5fb', theme.groundColor, 0.95]} />
          <directionalLight position={[3.8, 5.5, 5.2]} intensity={1.3} color={theme.lightWarm} />
          <directionalLight position={[-4.2, 3.2, -3.5]} intensity={0.85} color={theme.lightCool} />
          <pointLight position={[0, 1.4, 3.2]} intensity={0.65} color="#fff7f0" distance={9} />

          <ThemeParticles theme={theme} liteMode={effectiveLite} />
          {!effectiveLite && (
            <ShootingStars accent={theme.accent} secondary={theme.secondary} />
          )}
          {!effectiveLite && (
            <DigitalGridHorizon accent={theme.accent} secondary={theme.secondary} />
          )}
          <CelestialRings accent={theme.accent} secondary={theme.secondary} />
          <CameraRig section={section} />

          {section === 'amplop' && (
            <Envelope3D
              isOpen={envelopeOpen}
              accentColor={theme.accent}
              onTap={onEnvelopeTap}
            />
          )}

          {section === 'pohon' && (
            <ReasonTree3D
              accentColor={theme.accent}
              secondaryColor={theme.secondary}
              openedIndices={openedReasons}
              onSelectReason={onSelectReason}
            />
          )}

          <Fireworks3D
            active={section === 'hitung-mundur'}
            burstSignal={fireworkSignal}
            colors={[theme.accent, theme.secondary, '#ffd984', '#ffffff']}
            liteMode={effectiveLite}
          />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
