import * as THREE from 'three';

/**
 * Procedural high-resolution glossy anime cat eye CanvasTexture (SRGBColorSpace).
 * Produces rich gradient aqua-emerald iris, delicate radial starburst fibers,
 * deep soft pupil, lower crescent glow, and crisp dual specular catchlights.
 */
export function createKittyEyeTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);

  // Clean pearly sclera background
  ctx.fillStyle = '#fcfbff';
  ctx.fillRect(0, 0, size, size);

  // Soft outer rim shadow under upper eyelid
  const topShadow = ctx.createLinearGradient(0, 0, 0, size * 0.42);
  topShadow.addColorStop(0, 'rgba(130, 128, 165, 0.42)');
  topShadow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, size, size * 0.45);

  const cx = size * 0.5;
  const cy = size * 0.52;
  const rx = size * 0.34;
  const ry = size * 0.38;

  // Clip to iris oval
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  // Base vertical iris gradient (deep teal-indigo top → luminous aqua → pale mint glow bottom)
  const irisGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
  irisGrad.addColorStop(0.0, '#104963');
  irisGrad.addColorStop(0.32, '#1e88a8');
  irisGrad.addColorStop(0.68, '#46c7d9');
  irisGrad.addColorStop(0.92, '#a8f2e8');
  irisGrad.addColorStop(1.0, '#e3fffb');
  ctx.fillStyle = irisGrad;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

  // Delicate radial iris starburst lines
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 42; i++) {
    const angle = (i / 42) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(10, 62, 84, 0.25)';
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 58, Math.sin(angle) * 65);
    ctx.lineTo(Math.cos(angle) * rx * 0.96, Math.sin(angle) * ry * 0.96);
    ctx.stroke();
  }
  ctx.restore();

  // Luminous lower crescent bounce light
  const glow = ctx.createRadialGradient(cx, cy + ry * 0.45, 10, cx, cy + ry * 0.45, rx * 0.95);
  glow.addColorStop(0, 'rgba(218, 255, 248, 0.85)');
  glow.addColorStop(0.55, 'rgba(130, 240, 232, 0.35)');
  glow.addColorStop(1, 'rgba(130, 240, 232, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

  // Soft dark upper inner shadow for depth
  const upperIrisShade = ctx.createLinearGradient(0, cy - ry, 0, cy);
  upperIrisShade.addColorStop(0, 'rgba(15, 24, 52, 0.65)');
  upperIrisShade.addColorStop(1, 'rgba(15, 24, 52, 0)');
  ctx.fillStyle = upperIrisShade;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry);

  // Deep velvety pupil
  const pupilGrad = ctx.createRadialGradient(cx, cy - 6, 8, cx, cy, rx * 0.48);
  pupilGrad.addColorStop(0, '#0d0c1a');
  pupilGrad.addColorStop(0.75, '#191936');
  pupilGrad.addColorStop(1, 'rgba(20, 50, 75, 0)');
  ctx.fillStyle = pupilGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 4, rx * 0.46, ry * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Primary large glossy white catchlight (top-left)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.34, cy - ry * 0.34, 34, 28, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Secondary tiny sparkle highlight (bottom-right)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(cx + rx * 0.32, cy + ry * 0.3, 15, 0, Math.PI * 2);
  ctx.fill();

  // Tiny soft star glint dot (top-right)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(cx + rx * 0.25, cy - ry * 0.42, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Crisp subtle limbal ring around iris
  ctx.strokeStyle = '#1b3552';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial rosy blush CanvasTexture with zero hard circular edge.
 */
export function createBlushTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 128, 168, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 150, 186, 0.42)');
  grad.addColorStop(1, 'rgba(255, 168, 200, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Build a smooth variable-radius tapered tube geometry (for fluffy tail & curved whiskers/tufts).
 */
export function createTaperedTube(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusFn: (t: number) => number
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    const r = radiusFn(t);

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z
      ).normalize();

      vertex.copy(P).addScaledVector(normal, r);
      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegments, t);
    }
  }

  for (let i = 1; i <= tubularSegments; i++) {
    for (let j = 1; j <= radialSegments; j++) {
      const a = (radialSegments + 1) * (i - 1) + (j - 1);
      const b = (radialSegments + 1) * i + (j - 1);
      const c = (radialSegments + 1) * i + j;
      const d = (radialSegments + 1) * (i - 1) + j;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Create a smooth plump bow loop geometry for ear/waist/back bows.
 */
export function createBowLoopGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.11, 0.085, 0.02),
      new THREE.Vector3(0.22, 0.04, 0.015),
      new THREE.Vector3(0.21, -0.055, -0.01),
      new THREE.Vector3(0.1, -0.065, -0.015),
      new THREE.Vector3(0, 0, 0),
    ],
    true
  );
  return createTaperedTube(curve, 24, 10, (t) => {
    // Plump outward edge, pinched toward knot
    const lobe = Math.sin(t * Math.PI);
    return 0.026 + lobe * 0.038;
  });
}

/**
 * Sculpted rounded cat ear geometry (soft outer contour, flat inner concavity ready).
 */
export function createCatEarGeometry(scale = 1): THREE.BufferGeometry {
  const s = scale;
  const shape = new THREE.Shape();
  shape.moveTo(-0.22 * s, 0);
  shape.bezierCurveTo(-0.24 * s, 0.16 * s, -0.14 * s, 0.42 * s, 0, 0.46 * s);
  shape.bezierCurveTo(0.14 * s, 0.42 * s, 0.24 * s, 0.16 * s, 0.22 * s, 0);
  shape.quadraticCurveTo(0, -0.06 * s, -0.22 * s, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.09 * s,
    bevelEnabled: true,
    bevelThickness: 0.065 * s,
    bevelSize: 0.045 * s,
    bevelSegments: 5,
    curveSegments: 16,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}
