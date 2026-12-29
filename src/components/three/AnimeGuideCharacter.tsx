import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createHeartShape, createStarShape } from './toonMaterials';
import {
  createBlushTexture,
  createBowLoopGeometry,
  createCatEarGeometry,
  createKittyEyeTexture,
  createTaperedTube,
} from './kittyTextures';

interface AnimeGuideCharacterProps {
  accentColor: string;
  secondaryColor: string;
  position?: [number, number, number];
  scale?: number;
  wavingBoost?: number;
  onTap?: () => void;
}

/**
 * Dimensional "Anime 4D" celestial white kitty companion:
 * Combines our seamless sculpted full-3D kitty (glossy procedural iris eyes,
 * real blinking/winking eyelids, curved lashes, tapered whiskers, continuous
 * LatheGeometry princess dress, back bow, 3D pink toe beans, S-curve tail)
 * with dimensional astral layers:
 * - Soft luminous Fresnel rim aura glow shader
 * - Dual tilted orbiting celestial star rings + crystal diamonds
 * - Twin flowing translucent undulating silk ribbons
 * - Floating golden moon-star halo tiara
 * - Expanding shockwave pulse ring + floating 3D heart burst on tap
 */
export function AnimeGuideCharacter({
  accentColor,
  secondaryColor,
  position = [0, -0.82, 0],
  scale = 1,
  wavingBoost = 0,
  onTap,
}: AnimeGuideCharacterProps) {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftEarRef = useRef<THREE.Group>(null);
  const rightEarRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftLidRef = useRef<THREE.Mesh>(null);
  const rightLidRef = useRef<THREE.Mesh>(null);
  const tailRef = useRef<THREE.Group>(null);
  const skirtRef = useRef<THREE.Group>(null);
  const heartPopRef = useRef<THREE.Group>(null);
  const blushLeftRef = useRef<THREE.Mesh>(null);
  const blushRightRef = useRef<THREE.Mesh>(null);

  // 4D Dimensional orbit & aura refs
  const orbitOuterRef = useRef<THREE.Group>(null);
  const orbitInnerRef = useRef<THREE.Group>(null);
  const ribbonLeftRef = useRef<THREE.Mesh>(null);
  const ribbonRightRef = useRef<THREE.Mesh>(null);
  const tiaraRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);
  const sparkleGroupRef = useRef<THREE.Group>(null);

  const blinkTimerRef = useRef(2.4);
  const blinkPhaseRef = useRef(0);
  const earTimerRef = useRef(1.9);
  const earTwitchRef = useRef(0);
  const earSideRef = useRef(0);
  const boostDecayRef = useRef(0);
  const spinPhaseRef = useRef(0);
  const lastBoostProp = useRef(wavingBoost);

  const eyeTex = useMemo(() => createKittyEyeTexture(), []);
  const blushTex = useMemo(() => createBlushTexture(), []);

  // Luminous soft outer aura shader (gives dreamy anime backlighting against any sky)
  const auraMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColorA: { value: new THREE.Color(accentColor) },
          uColorB: { value: new THREE.Color(secondaryColor) },
          uPulse: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColorA;
          uniform vec3 uColorB;
          uniform float uPulse;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv * 2.0 - 1.0;
            float d = length(p);
            float halo = smoothstep(1.0, 0.08, d);
            float core = pow(halo, 2.2) * (0.34 + uPulse * 0.35);
            vec3 col = mix(uColorB, uColorA, smoothstep(-0.7, 0.7, p.y));
            gl_FragColor = vec4(col, core);
          }
        `,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    auraMaterial.uniforms.uColorA.value.set(accentColor);
    auraMaterial.uniforms.uColorB.value.set(secondaryColor);
  }, [auraMaterial, accentColor, secondaryColor]);

  const geometries = useMemo(() => {
    // 1. Continuous smooth princess dress (bodice → waist → flared skirt → hem)
    const dressPts: THREE.Vector2[] = [
      new THREE.Vector2(0.01, -0.44),
      new THREE.Vector2(0.58, -0.44),
      new THREE.Vector2(0.62, -0.40),
      new THREE.Vector2(0.59, -0.31),
      new THREE.Vector2(0.50, -0.13),
      new THREE.Vector2(0.36, 0.07),
      new THREE.Vector2(0.24, 0.23),
      new THREE.Vector2(0.26, 0.37),
      new THREE.Vector2(0.28, 0.51),
      new THREE.Vector2(0.23, 0.60),
      new THREE.Vector2(0.11, 0.63),
      new THREE.Vector2(0.01, 0.62),
    ];
    const dressGeo = new THREE.LatheGeometry(dressPts, 40);
    dressGeo.computeVertexNormals();

    const hemRuffleGeo = new THREE.TorusGeometry(0.585, 0.052, 16, 52);

    // 2. Plush tapered S-curve white cat tail
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.06, 0.08, -0.22),
      new THREE.Vector3(0.24, 0.34, -0.36),
      new THREE.Vector3(0.42, 0.70, -0.32),
      new THREE.Vector3(0.34, 1.02, -0.22),
      new THREE.Vector3(0.46, 1.24, -0.14),
    ]);
    const tailGeo = createTaperedTube(tailCurve, 32, 14, (t) => {
      if (t > 0.92) {
        return Math.max(0.01, 0.11 * Math.cos(((t - 0.92) / 0.08) * (Math.PI / 2)));
      }
      return 0.085 + Math.sin(t * Math.PI * 0.85) * 0.036;
    });

    // 3. Flowing ethereal 4D silk ribbons trailing from shoulders
    const ribbonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.28, -0.14, -0.18),
      new THREE.Vector3(0.62, -0.36, -0.32),
      new THREE.Vector3(0.86, -0.78, -0.24),
      new THREE.Vector3(0.72, -1.12, -0.05),
    ]);
    const silkRibbonGeo = createTaperedTube(ribbonCurve, 28, 8, (t) => {
      return 0.042 * (1 - t * 0.55) + Math.sin(t * Math.PI) * 0.025;
    });

    // 4. Sculpted rounded cat ears
    const outerEarGeo = createCatEarGeometry(1.0);
    const innerEarGeo = createCatEarGeometry(0.62);

    // 5. Pillowy sculpted bow loop + tail
    const bowLoopGeo = createBowLoopGeometry();
    const ribTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.04, -0.09, -0.01),
      new THREE.Vector3(0.11, -0.22, -0.03),
    ]);
    const bowTailGeo = createTaperedTube(ribTailCurve, 12, 8, (t) => 0.028 + t * 0.016);

    // 6. Curved upper eyelash arch
    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.145, 0.01, -0.015),
      new THREE.Vector3(-0.075, 0.085, 0.025),
      new THREE.Vector3(0.0, 0.105, 0.038),
      new THREE.Vector3(0.078, 0.082, 0.025),
      new THREE.Vector3(0.155, 0.035, -0.01),
      new THREE.Vector3(0.195, 0.068, -0.028),
    ]);
    const lashGeo = createTaperedTube(lashCurve, 22, 8, (t) => {
      if (t < 0.12) return 0.008 + t * 0.07;
      if (t > 0.86) return 0.018 * (1 - (t - 0.86) / 0.14) + 0.004;
      return 0.019;
    });

    // 7. Graceful curved tapered whiskers
    const whiskerCurveA = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.11, 0.015, -0.015),
      new THREE.Vector3(0.22, 0.005, -0.045),
    ]);
    const whiskerCurveB = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.1, -0.02, -0.015),
      new THREE.Vector3(0.2, -0.055, -0.045),
    ]);
    const whiskerGeoA = createTaperedTube(whiskerCurveA, 12, 6, (t) => 0.0075 * (1 - t * 0.72));
    const whiskerGeoB = createTaperedTube(whiskerCurveB, 12, 6, (t) => 0.0072 * (1 - t * 0.72));

    // 8. Soft forehead fur tuft locks
    const tuftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.02, 0.09, 0.03),
      new THREE.Vector3(0.09, 0.13, 0.04),
    ]);
    const tuftGeo = createTaperedTube(tuftCurve, 12, 8, (t) => 0.055 * (1 - t * 0.82));

    // 9. Extruded Heart & 4-point Astral Star
    const heartGeo = new THREE.ExtrudeGeometry(createHeartShape(0.22), {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 3,
    });
    heartGeo.center();

    const starGeo = new THREE.ExtrudeGeometry(createStarShape(0.14, 0.045), {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    starGeo.center();

    // 10. Rounded soft triangular kitty nose
    const noseShape = new THREE.Shape();
    noseShape.moveTo(0, -0.028);
    noseShape.quadraticCurveTo(0.046, 0.012, 0.032, 0.026);
    noseShape.quadraticCurveTo(0, 0.036, -0.032, 0.026);
    noseShape.quadraticCurveTo(-0.046, 0.012, 0, -0.028);
    const noseGeo = new THREE.ExtrudeGeometry(noseShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: 4,
    });
    noseGeo.center();

    // 11. Cute :3 smile curve
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.008, -0.01),
      new THREE.Vector3(-0.042, -0.022, 0.005),
      new THREE.Vector3(0, 0.006, 0.01),
      new THREE.Vector3(0.042, -0.022, 0.005),
      new THREE.Vector3(0.08, 0.008, -0.01),
    ]);
    const smileGeo = createTaperedTube(smileCurve, 22, 8, () => 0.0095);

    return {
      dressGeo,
      hemRuffleGeo,
      tailGeo,
      silkRibbonGeo,
      outerEarGeo,
      innerEarGeo,
      bowLoopGeo,
      bowTailGeo,
      lashGeo,
      whiskerGeoA,
      whiskerGeoB,
      tuftGeo,
      heartGeo,
      starGeo,
      noseGeo,
      smileGeo,
    };
  }, []);

  const materials = useMemo(() => {
    return {
      fur: new THREE.MeshPhysicalMaterial({
        color: '#fffafd',
        roughness: 0.62,
        metalness: 0.0,
        sheen: 0.72,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color('#ffeef8'),
      }),
      innerEar: new THREE.MeshPhysicalMaterial({
        color: '#ffb5cb',
        roughness: 0.68,
        metalness: 0.0,
        sheen: 0.45,
      }),
      pawPad: new THREE.MeshStandardMaterial({
        color: '#ff9cb9',
        roughness: 0.4,
        metalness: 0.0,
      }),
      dress: new THREE.MeshPhysicalMaterial({
        color: accentColor,
        roughness: 0.42,
        metalness: 0.08,
        sheen: 0.85,
        sheenRoughness: 0.35,
        sheenColor: new THREE.Color('#ffffff'),
      }),
      ruffle: new THREE.MeshPhysicalMaterial({
        color: '#fff8fc',
        roughness: 0.56,
        metalness: 0.0,
        sheen: 0.6,
      }),
      ribbon: new THREE.MeshPhysicalMaterial({
        color: secondaryColor,
        roughness: 0.25,
        metalness: 0.16,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
      }),
      silkGlow: new THREE.MeshPhysicalMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.42,
        roughness: 0.22,
        metalness: 0.1,
        transparent: true,
        opacity: 0.82,
      }),
      astralRingA: new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.58,
      }),
      astralRingB: new THREE.MeshBasicMaterial({
        color: secondaryColor,
        transparent: true,
        opacity: 0.46,
      }),
      starGem: new THREE.MeshStandardMaterial({
        color: '#fff4cf',
        emissive: '#ffd573',
        emissiveIntensity: 0.85,
        roughness: 0.14,
        metalness: 0.65,
      }),
      bell: new THREE.MeshStandardMaterial({
        color: '#ffdc7c',
        roughness: 0.16,
        metalness: 0.9,
        emissive: '#ffbe4a',
        emissiveIntensity: 0.22,
      }),
      eyeSurface: new THREE.MeshPhysicalMaterial({
        map: eyeTex,
        roughness: 0.05,
        metalness: 0.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
      }),
      lash: new THREE.MeshStandardMaterial({
        color: '#24182e',
        roughness: 0.42,
      }),
      nose: new THREE.MeshPhysicalMaterial({
        color: '#ff85ac',
        roughness: 0.2,
        clearcoat: 0.9,
      }),
      mouth: new THREE.MeshStandardMaterial({
        color: '#b85073',
        roughness: 0.45,
      }),
      whisker: new THREE.MeshStandardMaterial({
        color: '#4e3e5e',
        roughness: 0.5,
      }),
      blush: new THREE.MeshBasicMaterial({
        map: blushTex,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
      heart: new THREE.MeshPhysicalMaterial({
        color: '#ff7aa8',
        emissive: '#ff4280',
        emissiveIntensity: 0.45,
        roughness: 0.22,
        clearcoat: 0.95,
      }),
      shoe: new THREE.MeshPhysicalMaterial({
        color: accentColor,
        roughness: 0.26,
        metalness: 0.12,
        clearcoat: 0.72,
      }),
    };
  }, [accentColor, secondaryColor, eyeTex, blushTex]);

  useEffect(() => {
    return () => {
      eyeTex.dispose();
      blushTex.dispose();
      auraMaterial.dispose();
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [eyeTex, blushTex, auraMaterial, geometries, materials]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    if (wavingBoost !== lastBoostProp.current) {
      lastBoostProp.current = wavingBoost;
      boostDecayRef.current = 2.2;
      spinPhaseRef.current = Math.PI * 2;
    }
    if (boostDecayRef.current > 0) {
      boostDecayRef.current = Math.max(0, boostDecayRef.current - dt);
    }
    const excited = Math.min(1, boostDecayRef.current);

    auraMaterial.uniforms.uPulse.value = THREE.MathUtils.damp(
      auraMaterial.uniforms.uPulse.value,
      excited,
      6,
      dt
    );

    // Smooth joyful full-body levitation / hop + 360° tap twirl
    if (rootRef.current) {
      const idleFloat = Math.sin(t * 1.9) * 0.065;
      const happyJump = excited > 0 ? Math.abs(Math.sin(t * 8.0)) * 0.22 * excited : 0;
      rootRef.current.position.y = THREE.MathUtils.damp(
        rootRef.current.position.y,
        position[1] + idleFloat + happyJump,
        10,
        dt
      );
      if (spinPhaseRef.current > 0.01) {
        spinPhaseRef.current = Math.max(0, spinPhaseRef.current - dt * 5.6);
      }
      const targetRotY =
        state.pointer.x * 0.34 + Math.sin(t * 0.9) * 0.1 + spinPhaseRef.current;
      rootRef.current.rotation.y = THREE.MathUtils.damp(
        rootRef.current.rotation.y,
        targetRotY,
        6,
        dt
      );
    }

    // Subtle squash-and-stretch breathing & cute idle dance sway
    if (bodyRef.current) {
      const breathe = Math.sin(t * 2.8) * 0.018;
      const stretch = excited > 0 ? Math.sin(t * 16.4) * 0.05 * excited : 0;
      bodyRef.current.scale.set(
        1 - breathe * 0.55 - stretch * 0.45,
        1 + breathe + stretch,
        1 - breathe * 0.55 - stretch * 0.45
      );
      bodyRef.current.rotation.z =
        Math.sin(t * 1.65) * 0.036 + (excited > 0 ? Math.sin(t * 8.5) * 0.075 * excited : 0);
    }

    // Head gaze follows touch/pointer with gentle affectionate tilt
    if (headRef.current) {
      const yaw = THREE.MathUtils.clamp(state.pointer.x * 0.42, -0.45, 0.45);
      const pitch = THREE.MathUtils.clamp(-state.pointer.y * 0.26, -0.22, 0.22);
      headRef.current.rotation.y = THREE.MathUtils.damp(headRef.current.rotation.y, yaw, 6.5, dt);
      headRef.current.rotation.x = THREE.MathUtils.damp(headRef.current.rotation.x, pitch, 6.5, dt);
      headRef.current.rotation.z =
        Math.sin(t * 1.5 + 0.4) * 0.06 + (excited > 0 ? Math.sin(t * 7) * 0.09 * excited : 0);
    }

    // Independent ear twitches
    earTimerRef.current -= dt;
    if (earTimerRef.current <= 0) {
      earTwitchRef.current = 0.3;
      earSideRef.current = Math.random() > 0.5 ? 1 : 0;
      earTimerRef.current = 1.8 + Math.random() * 2.6;
    }
    let lTwitch = 0;
    let rTwitch = 0;
    if (earTwitchRef.current > 0) {
      earTwitchRef.current = Math.max(0, earTwitchRef.current - dt);
      const w = Math.sin((earTwitchRef.current / 0.3) * Math.PI * 2) * 0.16;
      if (earSideRef.current === 0) lTwitch = w;
      else rTwitch = -w;
    }
    if (leftEarRef.current) leftEarRef.current.rotation.z = 0.36 + lTwitch + Math.sin(t * 2.1) * 0.025;
    if (rightEarRef.current) rightEarRef.current.rotation.z = -0.36 + rTwitch - Math.sin(t * 2.1) * 0.025;

    // Fluffy tail smooth wagging
    if (tailRef.current) {
      const speed = excited > 0 ? 11.5 : 3.0;
      const amp = excited > 0 ? 0.48 : 0.24;
      tailRef.current.rotation.z = Math.sin(t * speed) * amp;
      tailRef.current.rotation.y = Math.cos(t * speed * 0.5) * 0.14;
    }

    // Articulated paw arms waving happily
    if (rightArmRef.current) {
      const wSpeed = excited > 0 ? 12 : 3.6;
      const wAmp = excited > 0 ? 0.42 : 0.2;
      rightArmRef.current.rotation.z = -2.18 + Math.sin(t * wSpeed) * wAmp;
      rightArmRef.current.rotation.x = Math.sin(t * wSpeed * 0.5) * 0.1;
    }
    if (leftArmRef.current) {
      leftArmRef.current.rotation.z =
        excited > 0
          ? 2.05 + Math.sin(t * 11) * 0.32
          : 0.42 + Math.sin(t * 2.2 + 0.7) * 0.08;
    }

    // Gentle feet bounce / kick
    if (leftLegRef.current && rightLegRef.current) {
      const kSpeed = excited > 0 ? 10.5 : 2.1;
      const kAmp = excited > 0 ? 0.24 : 0.06;
      leftLegRef.current.rotation.x = Math.sin(t * kSpeed) * kAmp;
      rightLegRef.current.rotation.x = -Math.sin(t * kSpeed) * kAmp;
    }

    if (skirtRef.current) {
      skirtRef.current.rotation.y =
        Math.sin(t * 1.7) * 0.06 + (excited > 0 ? Math.sin(t * 9.5) * 0.12 * excited : 0);
    }

    // Flowing 4D astral silk ribbons undulation
    if (ribbonLeftRef.current) {
      ribbonLeftRef.current.rotation.z = Math.sin(t * 2.1) * 0.16;
      ribbonLeftRef.current.rotation.x = Math.cos(t * 1.6) * 0.12;
    }
    if (ribbonRightRef.current) {
      ribbonRightRef.current.rotation.z = -Math.sin(t * 2.1 + 0.7) * 0.16;
      ribbonRightRef.current.rotation.x = Math.cos(t * 1.6 + 0.7) * 0.12;
    }

    // Dimensional orbiting rings & tiara halo with parallax speed-up on tap
    const spinBoost = 1 + excited * 2.6;
    if (orbitOuterRef.current) {
      orbitOuterRef.current.rotation.z += dt * 0.35 * spinBoost;
      orbitOuterRef.current.rotation.x = 1.24 + state.pointer.y * 0.12;
      orbitOuterRef.current.rotation.y = state.pointer.x * 0.16;
    }
    if (orbitInnerRef.current) {
      orbitInnerRef.current.rotation.z -= dt * 0.52 * spinBoost;
      orbitInnerRef.current.rotation.x = 1.1 - state.pointer.y * 0.1;
      orbitInnerRef.current.rotation.y = -0.35 - state.pointer.x * 0.14;
    }
    if (tiaraRef.current) {
      tiaraRef.current.rotation.y = t * 0.75 * spinBoost;
      tiaraRef.current.position.y = 2.48 + Math.sin(t * 2.6) * 0.04;
    }
    if (sparkleGroupRef.current) {
      sparkleGroupRef.current.rotation.y = -t * 0.45 * spinBoost;
    }

    // Expanding luminous shockwave ring when tapped
    if (pulseRingRef.current) {
      if (excited > 0.02) {
        pulseRingRef.current.visible = true;
        const progress = 1 - excited;
        const sc = 0.75 + progress * 2.4;
        pulseRingRef.current.scale.set(sc, sc, 1);
        (pulseRingRef.current.material as THREE.MeshBasicMaterial).opacity = excited * 0.75;
      } else {
        pulseRingRef.current.visible = false;
      }
    }

    // True sweeping eyelid blink & playful wink on tap
    blinkTimerRef.current -= dt;
    if (blinkTimerRef.current <= 0) {
      blinkPhaseRef.current = 0.22;
      blinkTimerRef.current = 2.6 + Math.random() * 2.8;
    }
    let leftClose = 0;
    let rightClose = 0;
    if (excited > 0.35) {
      rightClose = 1;
    } else if (blinkPhaseRef.current > 0) {
      blinkPhaseRef.current = Math.max(0, blinkPhaseRef.current - dt);
      const closeVal = Math.sin((blinkPhaseRef.current / 0.22) * Math.PI);
      leftClose = closeVal;
      rightClose = closeVal;
    }
    if (leftLidRef.current) {
      leftLidRef.current.rotation.x = THREE.MathUtils.damp(
        leftLidRef.current.rotation.x,
        -1.35 + leftClose * 1.4,
        24,
        dt
      );
    }
    if (rightLidRef.current) {
      rightLidRef.current.rotation.x = THREE.MathUtils.damp(
        rightLidRef.current.rotation.x,
        -1.35 + rightClose * 1.4,
        24,
        dt
      );
    }

    const bOpacity = excited > 0 ? 0.92 : 0.56;
    if (blushLeftRef.current) {
      (blushLeftRef.current.material as THREE.MeshBasicMaterial).opacity = bOpacity;
    }
    if (blushRightRef.current) {
      (blushRightRef.current.material as THREE.MeshBasicMaterial).opacity = bOpacity;
    }

    // Floating heart burst above head on tap
    if (heartPopRef.current) {
      if (excited > 0.05) {
        heartPopRef.current.visible = true;
        heartPopRef.current.position.y = 2.6 + (1 - excited) * 0.45;
        const popScale = Math.sin(excited * Math.PI) * 1.15;
        heartPopRef.current.scale.set(popScale, popScale, popScale);
        heartPopRef.current.rotation.y = t * 2.4;
      } else {
        heartPopRef.current.visible = false;
      }
    }
  });

  return (
    <group
      ref={rootRef}
      position={position}
      scale={scale}
      onClick={(e) => {
        if (onTap) {
          e.stopPropagation();
          onTap();
        }
      }}
    >
      {/* Dreamy glowing 4D anime Fresnel halo aura behind character */}
      <mesh position={[0, 1.32, -0.55]} material={auraMaterial}>
        <planeGeometry args={[4.4, 4.4]} />
      </mesh>

      {/* Subtle grounded pedestal shadow & dual luminous rune rings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[0.88, 36]} />
        <meshBasicMaterial color="#070512" transparent opacity={0.34} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.014, 0]}>
        <ringGeometry args={[0.68, 0.75, 56]} />
        <meshBasicMaterial color={accentColor} transparent opacity={0.48} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.012, 0]}>
        <ringGeometry args={[0.92, 0.955, 64]} />
        <meshBasicMaterial color={secondaryColor} transparent opacity={0.32} depthWrite={false} />
      </mesh>

      {/* Expanding 4D pulse wave ring on tap */}
      <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} visible={false}>
        <ringGeometry args={[0.72, 0.86, 48]} />
        <meshBasicMaterial color={accentColor} transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Tilted dimensional astral orbit ring (outer) */}
      <group ref={orbitOuterRef} position={[0, 1.15, 0]} rotation={[1.24, 0.1, 0]}>
        <mesh material={materials.astralRingA}>
          <torusGeometry args={[1.38, 0.016, 8, 72]} />
        </mesh>
        <mesh geometry={geometries.starGeo} material={materials.starGem} position={[1.38, 0, 0]} scale={0.78} />
        <mesh geometry={geometries.starGeo} material={materials.starGem} position={[-1.38, 0, 0]} scale={0.62} />
      </group>

      {/* Tilted dimensional astral orbit ring (inner) */}
      <group ref={orbitInnerRef} position={[0, 1.28, 0]} rotation={[1.1, -0.35, 0.4]}>
        <mesh material={materials.astralRingB}>
          <torusGeometry args={[1.08, 0.012, 8, 64]} />
        </mesh>
        <mesh geometry={geometries.starGeo} material={materials.starGem} position={[0, 1.08, 0]} scale={0.58} />
        <mesh geometry={geometries.starGeo} material={materials.starGem} position={[0, -1.08, 0]} scale={0.5} />
      </group>

      {/* Orbiting floating crystal sparkles */}
      <group ref={sparkleGroupRef} position={[0, 1.15, 0]}>
        {[0, 1, 2, 3, 4].map((i) => {
          const ang = (i / 5) * Math.PI * 2;
          const r = 1.2 + (i % 2) * 0.25;
          const y = -0.35 + (i % 3) * 0.42;
          return (
            <mesh
              key={i}
              position={[Math.cos(ang) * r, y, Math.sin(ang) * r]}
              material={materials.starGem}
              scale={0.55 + (i % 2) * 0.2}
            >
              <octahedronGeometry args={[0.068, 0]} />
            </mesh>
          );
        })}
      </group>

      {/* Floating golden star-moon tiara halo above ears */}
      <group ref={tiaraRef} position={[0, 2.48, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.starGem}>
          <torusGeometry args={[0.36, 0.014, 8, 40]} />
        </mesh>
        <mesh geometry={geometries.starGeo} material={materials.starGem} position={[0, 0.02, 0.36]} scale={0.85} />
      </group>

      {/* Joyful popping hearts on tap */}
      <group ref={heartPopRef} position={[0, 2.6, 0.12]} visible={false}>
        <mesh geometry={geometries.heartGeo} material={materials.heart} position={[-0.4, 0.12, 0]} rotation={[0, 0, 0.24]} />
        <mesh geometry={geometries.heartGeo} material={materials.heart} position={[0.02, 0.36, 0.06]} scale={1.2} />
        <mesh geometry={geometries.heartGeo} material={materials.heart} position={[0.42, 0.1, 0]} rotation={[0, 0, -0.24]} />
      </group>

      {/* Articulated full-body container */}
      <group ref={bodyRef}>
        {/* Flowing ethereal 4D silk ribbons trailing from shoulders */}
        <mesh
          ref={ribbonRightRef}
          geometry={geometries.silkRibbonGeo}
          material={materials.silkGlow}
          position={[0.16, 1.24, -0.18]}
        />
        <mesh
          ref={ribbonLeftRef}
          geometry={geometries.silkRibbonGeo}
          material={materials.silkGlow}
          position={[-0.16, 1.24, -0.18]}
          scale={[-1, 1, 1]}
        />

        {/* Plush tapered S-curve white cat tail */}
        <group ref={tailRef} position={[0, 0.42, -0.26]}>
          <mesh geometry={geometries.tailGeo} material={materials.fur} />
        </group>

        {/* Left articulated plush leg & Mary-Jane shoe */}
        <group ref={leftLegRef} position={[-0.17, 0.36, 0.03]}>
          <mesh position={[0, -0.14, 0]} material={materials.fur}>
            <capsuleGeometry args={[0.105, 0.14, 10, 16]} />
          </mesh>
          <mesh position={[0, -0.29, 0.055]} scale={[1.05, 0.78, 1.32]} material={materials.shoe}>
            <sphereGeometry args={[0.115, 18, 14]} />
          </mesh>
          <mesh position={[0, -0.22, 0.035]} rotation={[0.4, 0, 0]} material={materials.ruffle}>
            <torusGeometry args={[0.095, 0.018, 10, 22]} />
          </mesh>
          <mesh position={[0, -0.37, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={materials.pawPad}>
            <circleGeometry args={[0.062, 14]} />
          </mesh>
        </group>

        {/* Right articulated plush leg & Mary-Jane shoe */}
        <group ref={rightLegRef} position={[0.17, 0.36, 0.03]}>
          <mesh position={[0, -0.14, 0]} material={materials.fur}>
            <capsuleGeometry args={[0.105, 0.14, 10, 16]} />
          </mesh>
          <mesh position={[0, -0.29, 0.055]} scale={[1.05, 0.78, 1.32]} material={materials.shoe}>
            <sphereGeometry args={[0.115, 18, 14]} />
          </mesh>
          <mesh position={[0, -0.22, 0.035]} rotation={[0.4, 0, 0]} material={materials.ruffle}>
            <torusGeometry args={[0.095, 0.018, 10, 22]} />
          </mesh>
          <mesh position={[0, -0.37, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={materials.pawPad}>
            <circleGeometry args={[0.062, 14]} />
          </mesh>
        </group>

        {/* Continuous seamless LatheGeometry princess dress */}
        <group ref={skirtRef} position={[0, 0.74, 0]}>
          <mesh geometry={geometries.dressGeo} material={materials.dress} />
          <mesh
            geometry={geometries.hemRuffleGeo}
            material={materials.ruffle}
            position={[0, -0.405, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.ribbon}>
            <torusGeometry args={[0.245, 0.036, 12, 32]} />
          </mesh>
          {/* Front waist bow */}
          <group position={[0, 0.22, 0.265]}>
            <mesh material={materials.ribbon}>
              <sphereGeometry args={[0.055, 14, 14]} />
            </mesh>
            <mesh geometry={geometries.bowLoopGeo} material={materials.ribbon} position={[0.01, 0, 0]} />
            <mesh geometry={geometries.bowLoopGeo} material={materials.ribbon} position={[-0.01, 0, 0]} scale={[-1, 1, 1]} />
          </group>
          {/* Finished BACK waist bow */}
          <group position={[0, 0.21, -0.27]} rotation={[0, Math.PI, 0]}>
            <mesh material={materials.ribbon}>
              <sphereGeometry args={[0.068, 14, 14]} />
            </mesh>
            <mesh geometry={geometries.bowLoopGeo} material={materials.ribbon} scale={1.18} />
            <mesh geometry={geometries.bowLoopGeo} material={materials.ribbon} scale={[-1.18, 1.18, 1.18]} />
            <mesh geometry={geometries.bowTailGeo} material={materials.ribbon} position={[0.02, -0.02, 0.02]} rotation={[0.15, 0, 0.1]} />
            <mesh geometry={geometries.bowTailGeo} material={materials.ribbon} position={[-0.02, -0.02, 0.02]} scale={[-1, 1, 1]} rotation={[0.15, 0, -0.1]} />
          </group>
        </group>

        {/* Smooth neck connecting torso & head */}
        <mesh position={[0, 1.32, 0.01]} material={materials.fur}>
          <cylinderGeometry args={[0.135, 0.16, 0.24, 20]} />
        </mesh>

        {/* Satin collar + gleaming metallic golden cat bell */}
        <mesh position={[0, 1.31, 0.01]} rotation={[Math.PI / 2, 0, 0]} material={materials.ribbon}>
          <torusGeometry args={[0.215, 0.04, 12, 32]} />
        </mesh>
        <group position={[0, 1.25, 0.235]}>
          <mesh material={materials.bell}>
            <sphereGeometry args={[0.072, 20, 18]} />
          </mesh>
          <mesh position={[0, -0.015, 0.06]} material={materials.lash}>
            <torusGeometry args={[0.022, 0.008, 8, 14]} />
          </mesh>
        </group>

        {/* Left puffed sleeve + plush arm + 3D raised pink toe beans */}
        <group ref={leftArmRef} position={[-0.27, 1.22, 0.02]}>
          <mesh position={[0, -0.02, 0]} scale={[1.05, 0.92, 1.05]} material={materials.dress}>
            <sphereGeometry args={[0.125, 18, 14]} />
          </mesh>
          <mesh position={[0, -0.2, 0]} material={materials.fur}>
            <capsuleGeometry args={[0.078, 0.24, 10, 14]} />
          </mesh>
          <group position={[0, -0.35, 0.02]}>
            <mesh scale={[1.0, 0.95, 0.9]} material={materials.fur}>
              <sphereGeometry args={[0.095, 16, 14]} />
            </mesh>
            <mesh position={[0.068, 0.015, 0.035]} material={materials.fur}>
              <sphereGeometry args={[0.04, 12, 10]} />
            </mesh>
            <mesh position={[0, -0.022, 0.078]} scale={[1.1, 0.85, 0.45]} material={materials.pawPad}>
              <sphereGeometry args={[0.036, 10, 10]} />
            </mesh>
            <mesh position={[-0.038, 0.022, 0.076]} material={materials.pawPad}>
              <sphereGeometry args={[0.016, 8, 8]} />
            </mesh>
            <mesh position={[0, 0.034, 0.08]} material={materials.pawPad}>
              <sphereGeometry args={[0.016, 8, 8]} />
            </mesh>
            <mesh position={[0.038, 0.022, 0.076]} material={materials.pawPad}>
              <sphereGeometry args={[0.016, 8, 8]} />
            </mesh>
          </group>
        </group>

        {/* Right puffed sleeve + waving plush arm + 3D toe beans */}
        <group ref={rightArmRef} position={[0.27, 1.22, 0.02]} rotation={[0, 0, -2.18]}>
          <mesh position={[0, -0.02, 0]} scale={[1.05, 0.92, 1.05]} material={materials.dress}>
            <sphereGeometry args={[0.125, 18, 14]} />
          </mesh>
          <mesh position={[0, -0.2, 0]} material={materials.fur}>
            <capsuleGeometry args={[0.078, 0.24, 10, 14]} />
          </mesh>
          <group position={[0, -0.35, 0.02]}>
            <mesh scale={[1.0, 0.95, 0.9]} material={materials.fur}>
              <sphereGeometry args={[0.095, 16, 14]} />
            </mesh>
            <mesh position={[-0.068, 0.015, 0.035]} material={materials.fur}>
              <sphereGeometry args={[0.04, 12, 10]} />
            </mesh>
            <mesh position={[0, -0.022, 0.078]} scale={[1.1, 0.85, 0.45]} material={materials.pawPad}>
              <sphereGeometry args={[0.036, 10, 10]} />
            </mesh>
            <mesh position={[-0.038, 0.022, 0.076]} material={materials.pawPad}>
              <sphereGeometry args={[0.016, 8, 8]} />
            </mesh>
            <mesh position={[0, 0.034, 0.08]} material={materials.pawPad}>
              <sphereGeometry args={[0.016, 8, 8]} />
            </mesh>
            <mesh position={[0.038, 0.022, 0.076]} material={materials.pawPad}>
              <sphereGeometry args={[0.016, 8, 8]} />
            </mesh>
          </group>
        </group>

        {/* Seamless Sculpted White Kitty Head */}
        <group ref={headRef} position={[0, 1.76, 0.03]}>
          <mesh scale={[1.14, 0.98, 1.04]} material={materials.fur}>
            <sphereGeometry args={[0.53, 40, 32]} />
          </mesh>
          <mesh position={[0, -0.145, 0.34]} scale={[1.18, 0.68, 0.68]} material={materials.fur}>
            <sphereGeometry args={[0.25, 24, 18]} />
          </mesh>

          <mesh geometry={geometries.tuftGeo} material={materials.fur} position={[-0.04, 0.47, 0.14]} rotation={[0.25, 0.15, -0.1]} />
          <mesh geometry={geometries.tuftGeo} material={materials.fur} position={[0.05, 0.46, 0.18]} scale={0.78} rotation={[0.35, -0.2, 0.25]} />

          <group ref={leftEarRef} position={[-0.36, 0.42, 0.02]} rotation={[0.08, 0.14, 0.36]}>
            <mesh geometry={geometries.outerEarGeo} material={materials.fur} />
            <mesh geometry={geometries.innerEarGeo} material={materials.innerEar} position={[0, -0.025, 0.085]} />
          </group>

          <group ref={rightEarRef} position={[0.36, 0.42, 0.02]} rotation={[0.08, -0.14, -0.36]}>
            <mesh geometry={geometries.outerEarGeo} material={materials.fur} />
            <mesh geometry={geometries.innerEarGeo} material={materials.innerEar} position={[0, -0.025, 0.085]} />
            <group position={[-0.1, -0.16, 0.16]} rotation={[0.08, 0, 0.32]} scale={0.9}>
              <mesh material={materials.dress}>
                <sphereGeometry args={[0.055, 14, 14]} />
              </mesh>
              <mesh geometry={geometries.bowLoopGeo} material={materials.dress} />
              <mesh geometry={geometries.bowLoopGeo} material={materials.dress} scale={[-1, 1, 1]} />
              <mesh geometry={geometries.bowTailGeo} material={materials.dress} position={[0.015, -0.02, 0.01]} rotation={[0.1, 0, 0.12]} />
              <mesh geometry={geometries.bowTailGeo} material={materials.dress} position={[-0.015, -0.02, 0.01]} scale={[-1, 1, 1]} rotation={[0.1, 0, -0.12]} />
            </group>
          </group>

          {/* Left Glossy Procedural Anime Eye */}
          <group position={[-0.22, 0.01, 0.445]} rotation={[0, -0.24, 0]}>
            <mesh scale={[1.05, 1.18, 0.56]} material={materials.eyeSurface}>
              <sphereGeometry args={[0.148, 28, 24]} />
            </mesh>
            <mesh
              ref={leftLidRef}
              scale={[1.08, 1.22, 0.61]}
              rotation={[-1.35, 0, 0]}
              material={materials.fur}
            >
              <sphereGeometry args={[0.151, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
            </mesh>
            <mesh geometry={geometries.lashGeo} material={materials.lash} position={[0, 0.072, 0.068]} scale={[-1, 1, 1]} />
          </group>

          {/* Right Glossy Procedural Anime Eye */}
          <group position={[0.22, 0.01, 0.445]} rotation={[0, 0.24, 0]}>
            <mesh scale={[1.05, 1.18, 0.56]} material={materials.eyeSurface}>
              <sphereGeometry args={[0.148, 28, 24]} />
            </mesh>
            <mesh
              ref={rightLidRef}
              scale={[1.08, 1.22, 0.61]}
              rotation={[-1.35, 0, 0]}
              material={materials.fur}
            >
              <sphereGeometry args={[0.151, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
            </mesh>
            <mesh geometry={geometries.lashGeo} material={materials.lash} position={[0, 0.072, 0.068]} />
          </group>

          <mesh ref={blushLeftRef} position={[-0.37, -0.14, 0.44]} rotation={[0, -0.52, 0]} material={materials.blush}>
            <planeGeometry args={[0.24, 0.16]} />
          </mesh>
          <mesh ref={blushRightRef} position={[0.37, -0.14, 0.44]} rotation={[0, 0.52, 0]} material={materials.blush}>
            <planeGeometry args={[0.24, 0.16]} />
          </mesh>

          <mesh geometry={geometries.noseGeo} material={materials.nose} position={[0, -0.095, 0.545]} />
          <mesh geometry={geometries.smileGeo} material={materials.mouth} position={[0, -0.155, 0.53]} />

          <group position={[-0.4, -0.115, 0.36]} rotation={[0, -0.52, 0.05]} scale={[-1, 1, 1]}>
            <mesh geometry={geometries.whiskerGeoA} material={materials.whisker} position={[0, 0.025, 0]} />
            <mesh geometry={geometries.whiskerGeoB} material={materials.whisker} position={[0, -0.02, 0]} />
          </group>
          <group position={[0.4, -0.115, 0.36]} rotation={[0, 0.52, -0.05]}>
            <mesh geometry={geometries.whiskerGeoA} material={materials.whisker} position={[0, 0.025, 0]} />
            <mesh geometry={geometries.whiskerGeoB} material={materials.whisker} position={[0, -0.02, 0]} />
          </group>
        </group>
      </group>
    </group>
  );
}
