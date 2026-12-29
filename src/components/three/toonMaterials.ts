import * as THREE from 'three';

let cachedGradient3: THREE.DataTexture | null = null;
let cachedGradient4: THREE.DataTexture | null = null;

/**
 * Shared 3-step cel-shading gradient map for MeshToonMaterial.
 */
export function getToonGradient3(): THREE.DataTexture {
  if (cachedGradient3) return cachedGradient3;
  const data = new Uint8Array([
    105, 105, 120, 255,
    188, 188, 198, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedGradient3 = tex;
  return tex;
}

/**
 * Shared 4-step soft cel-shading gradient map for foliage and fabric.
 */
export function getToonGradient4(): THREE.DataTexture {
  if (cachedGradient4) return cachedGradient4;
  const data = new Uint8Array([
    88, 88, 108, 255,
    148, 148, 165, 255,
    212, 212, 224, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedGradient4 = tex;
  return tex;
}

/**
 * Detect software WebGL renderers strictly for safe pixelRatio / shadow cost scaling.
 */
export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Create a heart THREE.Shape for envelopes, petals, and accents.
 */
export function createHeartShape(scale = 1): THREE.Shape {
  const s = scale;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.35 * s);
  shape.bezierCurveTo(0.45 * s, -0.05 * s, 0.55 * s, 0.42 * s, 0.25 * s, 0.5 * s);
  shape.bezierCurveTo(0.08 * s, 0.55 * s, 0, 0.36 * s, 0, 0.28 * s);
  shape.bezierCurveTo(0, 0.36 * s, -0.08 * s, 0.55 * s, -0.25 * s, 0.5 * s);
  shape.bezierCurveTo(-0.55 * s, 0.42 * s, -0.45 * s, -0.05 * s, 0, -0.35 * s);
  return shape;
}

/**
 * Create a 4-point star THREE.Shape for Bintang's hair clip and floating charm.
 */
export function createStarShape(outer = 0.22, inner = 0.08): THREE.Shape {
  const shape = new THREE.Shape();
  const points = 4;
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}
