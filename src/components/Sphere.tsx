import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface SphereProps {
  /** پیشرفت کلی بین ۰ تا ۱. کره با تغییر آرام به سمت این مقدار حرکت می‌کند. */
  level: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

/* ---------- شیدرها ---------- */

const NOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

const SPHERE_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uAmp;
varying vec3 vNormal;
varying vec3 vView;
varying float vNoise;

${NOISE_GLSL}

float surface(vec3 p, float t) {
  float a = snoise(p * 1.8 + vec3(0.0, t * 0.55, 0.0));
  float b = snoise(p * 3.8 + vec3(-t * 0.4, 0.0, 1.3));
  return a * 0.7 + b * 0.3;
}

void main() {
  vec3 p = normalize(position);
  float t = uTime;

  float n = surface(p, t);
  vec3 displaced = p * (1.0 + uAmp * n);

  // نرمال تقریبی با مشتق‌گیری عددی روی سطح
  vec3 up = abs(p.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 tangent = normalize(cross(up, p));
  vec3 bitangent = cross(p, tangent);
  float eps = 0.035;
  vec3 pa = normalize(p + tangent * eps);
  vec3 pb = normalize(p + bitangent * eps);
  vec3 da = pa * (1.0 + uAmp * surface(pa, t));
  vec3 db = pb * (1.0 + uAmp * surface(pb, t));
  vec3 nrm = normalize(cross(da - displaced, db - displaced));
  if (dot(nrm, p) < 0.0) nrm = -nrm;

  vNoise = n;
  vNormal = normalize(normalMatrix * nrm);
  vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`;

const SPHERE_FRAGMENT = /* glsl */ `
uniform float uEnergy;
varying vec3 vNormal;
varying vec3 vView;
varying float vNoise;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vView);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.4);

  vec3 L = normalize(vec3(-0.5, 0.75, 0.6));
  float diffuse = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
  vec3 H = normalize(L + V);
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 46.0);

  // گرادیان آبی عمقی از پایین به بالا
  float g = smoothstep(-0.9, 1.0, N.y * 0.65 + vNoise * 0.4);
  vec3 col = mix(vec3(0.007, 0.03, 0.16), vec3(0.025, 0.14, 0.6), g);
  col = mix(col, vec3(0.11, 0.34, 0.86), smoothstep(0.55, 1.0, g) * 0.62);

  // رگه‌های نورانی که با موج‌ها جابه‌جا می‌شوند
  float vein = smoothstep(0.15, 0.85, vNoise * 0.5 + 0.5);
  col *= 0.55 + 0.75 * diffuse;
  col += vec3(0.3, 0.68, 1.0) * vein * (0.04 + 0.2 * uEnergy);

  // هاله لبه و بازتاب نور
  col += vec3(0.16, 0.42, 0.95) * fresnel * (0.4 + 0.9 * uEnergy);
  col += vec3(0.78, 0.9, 1.0) * spec * (0.18 + 0.45 * uEnergy);
  col += vec3(0.08, 0.28, 0.85) * pow(ndv, 2.5) * (0.1 + 0.38 * uEnergy);

  // هرچه انرژی کمتر، کره آرام‌تر و کم‌نورتر
  col *= mix(0.52, 1.06, uEnergy);

  gl_FragColor = vec4(col, 1.0);
}
`;

const PARTICLE_VERTEX = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute float aSpeed;
uniform float uTime;
uniform float uEnergy;
uniform float uPixelRatio;
varying float vAlpha;
varying float vWarm;

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float twinkle = 0.55 + 0.45 * sin(uTime * aSpeed + aPhase);
  vAlpha = (0.28 + 0.72 * uEnergy) * twinkle;
  vWarm = twinkle * uEnergy;
  gl_PointSize = aSize * uPixelRatio * (1.0 + 0.5 * uEnergy) * (22.0 / max(-mv.z, 0.1));
  gl_Position = projectionMatrix * mv;
}
`;

const PARTICLE_FRAGMENT = /* glsl */ `
varying float vAlpha;
varying float vWarm;

void main() {
  float d = length(gl_PointCoord - vec2(0.5));
  float a = smoothstep(0.5, 0.0, d);
  a = a * a;
  vec3 col = mix(vec3(0.3, 0.56, 1.0), vec3(0.72, 0.94, 1.0), vWarm);
  gl_FragColor = vec4(col, a * vAlpha);
}
`;

const PARTICLE_COUNT = 420;

function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, 'rgba(120, 185, 255, 0.85)');
    gradient.addColorStop(0.28, 'rgba(50, 120, 255, 0.4)');
    gradient.addColorStop(0.6, 'rgba(30, 80, 220, 0.11)');
    gradient.addColorStop(1, 'rgba(20, 60, 200, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export default function Sphere({ level }: SphereProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const levelRef = useRef(level);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    levelRef.current = level;
  }, [level]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFailed(true);
      return;
    }

    const canvas = renderer.domElement;
    canvas.className = 'sphere-canvas';
    host.appendChild(canvas);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, 4.8);

    const world = new THREE.Group();
    world.rotation.z = 0.14;
    scene.add(world);

    // یونیفرم‌های مشترک
    const uTime = { value: 0 };
    const uEnergy = { value: clamp01(levelRef.current) };

    // کره اصلی
    const orbGeo = new THREE.SphereGeometry(1, 128, 96);
    const orbMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime,
        uEnergy,
        uAmp: { value: 0.05 },
      },
      vertexShader: SPHERE_VERTEX,
      fragmentShader: SPHERE_FRAGMENT,
    });
    const orb = new THREE.Mesh(orbGeo, orbMat);
    world.add(orb);

    // نور نرم دور کره (هاله)
    const glowTex = makeGlowTexture();
    const glowMat = new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.5,
    });
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(0, 0, -0.9);
    glow.scale.setScalar(5.8);
    world.add(glow);

    // ذرات کوچک دور کره
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);
    const phases = new Float32Array(PARTICLE_COUNT);
    const speeds = new Float32Array(PARTICLE_COUNT);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const r = 1.5 + Math.pow(Math.random(), 0.75) * 1.05;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.8;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      sizes[i] = 0.55 + Math.random() * 1.6;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.6 + Math.random() * 1.8;
    }
    const partGeo = new THREE.BufferGeometry();
    partGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    partGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    partGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    partGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    const partMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime,
        uEnergy,
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: PARTICLE_VERTEX,
      fragmentShader: PARTICLE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(partGeo, partMat);
    world.add(particles);

    // اندازه و تطبیق با قاب
    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w === 0 || h === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      const aspect = w / h;
      camera.aspect = aspect;
      // در صفحه‌های باریک دوربین کمی عقب‌تر می‌رود تا کره کامل جا شود
      camera.position.z = 4.8 + Math.max(0, 1.15 - aspect) * 2.6;
      camera.updateProjectionMatrix();
      partMat.uniforms.uPixelRatio.value = dpr;
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    window.addEventListener('resize', resize);

    // حرکت آرام با اشاره‌گر
    const pointer = { x: 0, y: 0 };
    let tiltX = 0;
    let tiltY = 0;
    const onPointerMove = (ev: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = ((ev.clientY - rect.top) / rect.height) * 2 - 1;
    };
    const onPointerLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
    };
    host.addEventListener('pointermove', onPointerMove);
    host.addEventListener('pointerleave', onPointerLeave);

    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motion = reduceMotion ? 0.25 : 1;

    const clock = new THREE.Clock();
    let elapsed = 0;
    let energy = clamp01(levelRef.current);
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt * motion;

      const target = clamp01(levelRef.current);
      energy += (target - energy) * Math.min(1, dt * 1.8);

      uTime.value = elapsed;
      uEnergy.value = energy;
      orbMat.uniforms.uAmp.value = 0.01 + 0.032 * energy;
      glowMat.opacity = 0.2 + 0.46 * energy;

      orb.rotation.y += dt * (0.1 + 0.3 * energy) * motion;
      particles.rotation.y = elapsed * (0.05 + 0.04 * energy);
      particles.rotation.x = Math.sin(elapsed * 0.12) * 0.16;
      world.scale.setScalar(0.92 + 0.16 * energy);

      tiltX += (pointer.y * 0.22 - tiltX) * Math.min(1, dt * 3);
      tiltY += (pointer.x * 0.3 - tiltY) * Math.min(1, dt * 3);
      world.rotation.x = tiltX;
      world.rotation.y = tiltY;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', resize);
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      scene.clear();
      orbGeo.dispose();
      orbMat.dispose();
      partGeo.dispose();
      partMat.dispose();
      glowTex.dispose();
      glowMat.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className={failed ? 'sphere-stage sphere-failed' : 'sphere-stage'}
      aria-hidden="true"
    />
  );
}
