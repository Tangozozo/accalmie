import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface CalmOrb3DProps {
  disabled?: boolean;
  calmRatio?: number;
}

const VERTEX_SHADER = `
  uniform float uTime;
  uniform float uAmplitude;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vWave;

  void main() {
    float wave =
      sin(position.x * 2.4 + uTime * 0.65) * 0.45 +
      cos(position.y * 2.2 - uTime * 0.55) * 0.35 +
      sin(position.z * 2.6 + uTime * 0.5) * 0.2;
    vWave = wave;
    vec3 displaced = position + normal * (wave * uAmplitude);
    vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewPos = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = `
  uniform vec3 uBaseColor;
  uniform vec3 uAccentColor;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vWave;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vViewPos);
    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 2.4);
    float sheen = smoothstep(-0.6, 0.8, vWave) * 0.28;
    vec3 color = mix(uBaseColor, uAccentColor, clamp(fresnel * 0.85 + sheen, 0.0, 0.92));
    gl_FragColor = vec4(color, 0.95);
  }
`;

export function CalmOrb3D({ disabled = false, calmRatio = 1 }: CalmOrb3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState<boolean>(false);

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
        powerPreference: 'low-power',
      });
    } catch {
      setFallback(true);
      return;
    }

    const width = Math.max(container.clientWidth, 140);
    const height = Math.max(container.clientHeight, 140);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 20);
    camera.position.set(0, 0, 3.6);

    const geometry = new THREE.IcosahedronGeometry(1.02, 24);
    const uniforms = {
      uTime: { value: 0 },
      uAmplitude: { value: prefersReduced ? 0.03 : 0.075 + (1 - calmRatio) * 0.04 },
      uBaseColor: { value: new THREE.Color('#1a1d2c') },
      uAccentColor: { value: new THREE.Color('#a79bff') },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
    });

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 120);
      const h = Math.max(entry.contentRect.height, 120);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const start = performance.now();

    function animate() {
      const elapsed = (performance.now() - start) / 1000;
      if (!prefersReduced) {
        uniforms.uTime.value = elapsed;
        mesh.rotation.y = elapsed * 0.16;
        mesh.rotation.x = Math.sin(elapsed * 0.25) * 0.12;
      }
      renderer.render(scene, camera);
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(animate);
      }
    }

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      geometry.dispose();
      material.dispose();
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
        className="h-32 w-32 shrink-0 rounded-full border border-[var(--accent)]/35 bg-[radial-gradient(circle_at_35%_30%,rgba(167,155,255,0.38),rgba(24,26,35,0.9)_70%)] shadow-[0_0_40px_rgba(167,155,255,0.18)]"
      />
    );
  }

  return <div ref={containerRef} aria-hidden="true" className="h-36 w-36 shrink-0 sm:h-40 sm:w-40" />;
}
