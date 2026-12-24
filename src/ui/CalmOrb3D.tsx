import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface CalmOrb3DProps {
  disabled?: boolean;
  calmRatio?: number;
  breathingActive?: boolean;
}

const AURORA_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const AURORA_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uBreath;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.02 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * 2.2 + uPointer * 0.18;
    float t = uTime * 0.16;

    vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(3.2, -t * 0.8)));
    float f = fbm(p + q * 1.45 + vec2(t * 0.35, -t * 0.25));

    vec3 deepNight = vec3(0.071, 0.075, 0.098);
    vec3 indigo = vec3(0.145, 0.138, 0.27);
    vec3 lavender = vec3(0.655, 0.608, 1.0);

    vec3 col = mix(deepNight, indigo, smoothstep(0.22, 0.78, f));
    float ribbon = smoothstep(0.55, 0.92, f) * (0.26 + uBreath * 0.14);
    col += lavender * ribbon;

    // Vignette douce pour garder un contraste parfait sous le texte
    float vig = smoothstep(1.35, 0.2, length(uv - vec2(0.68, 0.45)));
    col = mix(deepNight, col, 0.45 + vig * 0.55);

    gl_FragColor = vec4(col, 0.92);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const ORB_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uAmplitude;
  uniform float uBreath;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vWave;

  void main() {
    float wave =
      sin(position.x * 2.5 + uTime * 0.7) * 0.45 +
      cos(position.y * 2.3 - uTime * 0.58) * 0.35 +
      sin(position.z * 2.7 + uTime * 0.52) * 0.2;
    vWave = wave;
    float scale = 1.0 + uBreath * 0.16;
    vec3 displaced = position * scale + normal * (wave * uAmplitude);
    vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewPos = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const ORB_FRAGMENT = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uAccentColor;
  uniform float uBreath;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vWave;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vViewPos);
    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 2.3);
    float sheen = smoothstep(-0.6, 0.85, vWave) * (0.28 + uBreath * 0.15);
    vec3 color = mix(uBaseColor, uAccentColor, clamp(fresnel * 0.88 + sheen, 0.0, 0.95));
    gl_FragColor = vec4(color, 0.96);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function CalmOrb3D({
  disabled = false,
  calmRatio = 1,
  breathingActive = false,
}: CalmOrb3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const breathingRef = useRef(breathingActive);
  const pointerTarget = useRef({ x: 0, y: 0 });
  const pointerCurrent = useRef({ x: 0, y: 0 });
  const [fallback, setFallback] = useState<boolean>(false);

  breathingRef.current = breathingActive;

  useEffect(() => {
    if (disabled) return;
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setFallback(true);
      return;
    }

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 180);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 20);
    camera.position.set(0, 0, 4.2);

    // 1. Fond Aurora GLSL
    const bgGeo = new THREE.PlaneGeometry(2, 2);
    const auroraUniforms = {
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uBreath: { value: 0 },
    };
    const bgMat = new THREE.ShaderMaterial({
      vertexShader: AURORA_VERTEX,
      fragmentShader: AURORA_FRAGMENT,
      uniforms: auroraUniforms,
      depthTest: false,
      depthWrite: false,
    });
    const bgQuad = new THREE.Mesh(bgGeo, bgMat);
    bgQuad.renderOrder = -1;
    scene.add(bgQuad);

    // 2. Orbe cristallin respirant
    const orbGeo = new THREE.IcosahedronGeometry(0.95, 28);
    const orbUniforms = {
      uTime: { value: 0 },
      uAmplitude: { value: prefersReduced ? 0.025 : 0.068 + (1 - calmRatio) * 0.035 },
      uBreath: { value: 0 },
      uBaseColor: { value: new THREE.Color('#181b2a') },
      uAccentColor: { value: new THREE.Color('#a79bff') },
    };
    const orbMat = new THREE.ShaderMaterial({
      vertexShader: ORB_VERTEX,
      fragmentShader: ORB_FRAGMENT,
      uniforms: orbUniforms,
      transparent: true,
    });
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.set(width > 520 ? 1.05 : 0, 0, 0);
    scene.add(orb);

    // 3. Anneau orbital fin
    const haloGeo = new THREE.TorusGeometry(1.32, 0.008, 8, 96);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xa79bff,
      transparent: true,
      opacity: 0.28,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.copy(orb.position);
    halo.rotation.set(1.18, 0.35, 0);
    scene.add(halo);

    function onWindowPointerMove(e: PointerEvent) {
      if (e.pointerType !== 'mouse') return;
      pointerTarget.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    }
    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    io.observe(container);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 200);
      const h = Math.max(entry.contentRect.height, 160);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      const offsetX = w > 520 ? 1.1 : 0;
      orb.position.x = offsetX;
      halo.position.x = offsetX;
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const start = performance.now();

    function animate() {
      rafId = window.requestAnimationFrame(animate);
      if (!isVisible || document.visibilityState === 'hidden') return;

      const elapsed = (performance.now() - start) / 1000;
      pointerCurrent.current.x += (pointerTarget.current.x - pointerCurrent.current.x) * 0.06;
      pointerCurrent.current.y += (pointerTarget.current.y - pointerCurrent.current.y) * 0.06;

      // Cycle de respiration 10 s (4 s inspir / 6 s expir) si actif, sinon respiration douce
      const cycle = elapsed % 10;
      const breath = breathingRef.current
        ? cycle < 4
          ? 0.5 - 0.5 * Math.cos((cycle / 4) * Math.PI)
          : 0.5 + 0.5 * Math.cos(((cycle - 4) / 6) * Math.PI)
        : 0.2 + 0.15 * Math.sin(elapsed * 0.7);

      if (!prefersReduced) {
        auroraUniforms.uTime.value = elapsed;
        auroraUniforms.uPointer.value.set(pointerCurrent.current.x, pointerCurrent.current.y);
        auroraUniforms.uBreath.value = breath;

        orbUniforms.uTime.value = elapsed;
        orbUniforms.uBreath.value = breath;
        orb.rotation.y = elapsed * 0.18 + pointerCurrent.current.x * 0.35;
        orb.rotation.x = Math.sin(elapsed * 0.25) * 0.14 + pointerCurrent.current.y * 0.22;
        halo.rotation.z = elapsed * 0.12;
        halo.scale.setScalar(1 + breath * 0.12);
      }

      renderer.render(scene, camera);
    }

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onWindowPointerMove);
      bgGeo.dispose();
      bgMat.dispose();
      orbGeo.dispose();
      orbMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [calmRatio, disabled]);

  if (disabled || fallback) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_40%,rgba(167,155,255,0.22),rgba(18,19,24,0.92)_68%)]"
      />
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    />
  );
}
