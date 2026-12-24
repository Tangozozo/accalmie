import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { PainSide } from '../domain/types';

export interface HeadPainMap3DProps {
  locations: readonly string[];
  painSide: PainSide;
  intensity: number;
  disabled?: boolean;
  onSelectZone: (location: string, sideHint?: 'left' | 'right') => void;
}

interface PainZoneDef {
  id: string;
  label: string;
  location: string;
  sideHint?: 'left' | 'right';
  position: [number, number, number];
  hitRadius: number;
}

const PAIN_ZONES: readonly PainZoneDef[] = [
  { id: 'front', label: 'Front', location: 'Front', position: [0, 0.44, 0.84], hitRadius: 0.28 },
  {
    id: 'tempe-gauche',
    label: 'Tempe gauche',
    location: 'Tempe',
    sideHint: 'left',
    position: [0.76, 0.24, 0.26],
    hitRadius: 0.26,
  },
  {
    id: 'tempe-droite',
    label: 'Tempe droite',
    location: 'Tempe',
    sideHint: 'right',
    position: [-0.76, 0.24, 0.26],
    hitRadius: 0.26,
  },
  {
    id: 'oeil-gauche',
    label: 'Œil gauche',
    location: 'Autour de l’œil',
    sideHint: 'left',
    position: [0.3, 0.14, 0.85],
    hitRadius: 0.22,
  },
  {
    id: 'oeil-droit',
    label: 'Œil droit',
    location: 'Autour de l’œil',
    sideHint: 'right',
    position: [-0.3, 0.14, 0.85],
    hitRadius: 0.22,
  },
  {
    id: 'arriere',
    label: 'Arrière du crâne',
    location: 'Arrière du crâne',
    position: [0, 0.18, -0.92],
    hitRadius: 0.34,
  },
  {
    id: 'nuque',
    label: 'Nuque',
    location: 'Nuque',
    position: [0, -0.74, -0.36],
    hitRadius: 0.3,
  },
  {
    id: 'diffus',
    label: 'Sommet (diffus)',
    location: 'Diffus',
    position: [0, 1.06, 0.02],
    hitRadius: 0.3,
  },
];

const VIEW_PRESETS: ReadonlyArray<{ label: string; yaw: number; pitch: number }> = [
  { label: '3/4', yaw: 0.42, pitch: 0.08 },
  { label: 'Face', yaw: 0, pitch: 0.06 },
  { label: 'Gauche', yaw: -1.2, pitch: 0.04 },
  { label: 'Droite', yaw: 1.2, pitch: 0.04 },
  { label: 'Arrière', yaw: Math.PI, pitch: 0.08 },
];

function isZoneActive(
  zone: PainZoneDef,
  locations: readonly string[],
  painSide: PainSide,
): boolean {
  if (!locations.includes(zone.location)) return false;
  if (!zone.sideHint) return true;
  if (painSide === 'unilateral_left') return zone.sideHint === 'left';
  if (painSide === 'unilateral_right') return zone.sideHint === 'right';
  return true;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Sculptage procédural d'une tête anatomique harmonieuse (crâne, arcades, orbites, nez, mâchoire).
 */
function buildSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 72, 56);
  const pos = geo.attributes.position;
  if (!pos) return geo;

  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Proportions crâniennes générales
    x *= 0.84;
    y *= 1.1;
    z *= 0.96;

    // Affinement progressif des joues vers le menton (y < 0.05)
    const lowerFace = smoothstep(0.08, -0.92, y);
    x *= 1 - lowerFace * 0.34;
    if (z > 0) {
      z += lowerFace * 0.14 * (1 - Math.abs(x) * 0.8);
    } else {
      // Base occipitale légèrement rentrée vers la nuque
      z *= 1 - lowerFace * 0.36;
    }

    // Dôme frontal légèrement avancé
    const forehead = Math.exp(-((y - 0.44) ** 2 / 0.16 + x ** 2 / 0.36)) * smoothstep(0.1, 0.6, z);
    z += forehead * 0.06;

    // Arcade sourcilière subtile
    const brow = Math.exp(-((y - 0.25) ** 2 / 0.014 + x ** 2 / 0.22)) * smoothstep(0.3, 0.75, z);
    z += brow * 0.055;

    // Creux orbitaires doux (yeux gauche et droit)
    const eyeL = Math.exp(-((x - 0.28) ** 2 / 0.025 + (y - 0.11) ** 2 / 0.018));
    const eyeR = Math.exp(-((x + 0.28) ** 2 / 0.025 + (y - 0.11) ** 2 / 0.018));
    if (z > 0.35) {
      z -= (eyeL + eyeR) * 0.095;
    }

    // Arête nasale sculptée
    const nose =
      Math.exp(-(x ** 2 / 0.012 + (y + 0.04) ** 2 / 0.036)) * smoothstep(0.4, 0.8, z);
    z += nose * 0.16;

    // Pommettes douces
    const cheekL = Math.exp(-((x - 0.42) ** 2 / 0.045 + (y + 0.06) ** 2 / 0.04));
    const cheekR = Math.exp(-((x + 0.42) ** 2 / 0.045 + (y + 0.06) ** 2 / 0.04));
    if (z > 0.1) {
      x += Math.sign(x) * (cheekL + cheekR) * 0.04;
      z += (cheekL + cheekR) * 0.04;
    }

    pos.setXYZ(i, x, y + 0.1, z);
  }

  geo.computeVertexNormals();
  return geo;
}

function buildNeckShouldersGeometry(): THREE.BufferGeometry {
  const points = [
    new THREE.Vector2(0.01, -1.38),
    new THREE.Vector2(0.95, -1.36),
    new THREE.Vector2(0.76, -1.16),
    new THREE.Vector2(0.45, -0.96),
    new THREE.Vector2(0.37, -0.66),
    new THREE.Vector2(0.39, -0.42),
  ];
  const geo = new THREE.LatheGeometry(points, 44);
  geo.scale(1.04, 1, 0.78);
  geo.translate(0, 0, -0.1);
  geo.computeVertexNormals();
  return geo;
}

const BUST_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewPos = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const BUST_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uZonePos[8];
  uniform float uZoneActive[8];
  uniform int uHoverIndex;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);

    // Éclairage sculptural nocturne
    vec3 keyDir = normalize(vec3(0.55, 0.72, 0.85));
    vec3 rimDir = normalize(vec3(-0.75, 0.35, -0.65));
    float diff = max(dot(N, keyDir), 0.0);
    float rim = max(dot(N, rimDir), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);

    vec3 obsidian = vec3(0.085, 0.095, 0.145);
    vec3 slate = vec3(0.16, 0.18, 0.28);
    vec3 lavender = vec3(0.655, 0.608, 1.0);
    vec3 softGlow = vec3(0.82, 0.77, 1.0);

    vec3 color = mix(obsidian, slate, diff * 0.78 + 0.16);
    color += lavender * (fresnel * 0.52 + rim * 0.16);

    // Lignes topographiques ultra-fines (signature sculpturale)
    float contour = smoothstep(0.92, 0.99, abs(sin(vLocalPos.y * 26.0 + vLocalPos.z * 6.0)));
    color += lavender * contour * (0.045 + fresnel * 0.07);

    // Heatmap de douleur projetée directement sur la surface 3D
    float heat = 0.0;
    float ripple = 0.0;
    float hoverGlow = 0.0;
    float intensityScale = 0.55 + (uIntensity / 10.0) * 0.75;

    for (int i = 0; i < 8; i++) {
      float dist = distance(vLocalPos, uZonePos[i]);
      if (uZoneActive[i] > 0.5) {
        float core = exp(-dist * dist * 8.2);
        float wave = sin(dist * 17.0 - uTime * 2.8) * 0.5 + 0.5;
        float ring = smoothstep(0.55, 0.08, dist) * wave * 0.42;
        heat += (core + ring) * intensityScale;
        ripple += ring;
      }
      if (i == uHoverIndex) {
        hoverGlow += exp(-dist * dist * 13.0) * 0.55;
      }
    }

    heat = clamp(heat, 0.0, 1.35);
    color = mix(color, lavender, clamp(heat * 0.78, 0.0, 0.92));
    color += softGlow * (ripple * 0.35 + hoverGlow * 0.5);

    gl_FragColor = vec4(color, 0.98);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const PARTICLES_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  attribute float aScale;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    p.y += sin(uTime * 0.55 + position.x * 3.0) * 0.05;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = aScale * (140.0 / -mvPosition.z);
    vAlpha = 0.25 + 0.2 * sin(uTime * 0.9 + position.z * 4.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const PARTICLES_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float soft = smoothstep(0.5, 0.05, d);
    gl_FragColor = vec4(0.655, 0.608, 1.0, soft * vAlpha);
  }
`;

export function HeadPainMap3D({
  locations,
  painSide,
  intensity,
  disabled = false,
  onSelectZone,
}: HeadPainMap3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const targetRotRef = useRef<{ yaw: number; pitch: number }>({ yaw: 0.42, pitch: 0.08 });
  const currentRotRef = useRef<{ yaw: number; pitch: number }>({ yaw: 0.42, pitch: 0.08 });
  const velocityRef = useRef<{ yaw: number; pitch: number }>({ yaw: 0, pitch: 0 });
  const hoveredIndexRef = useRef<number>(-1);
  const locationsRef = useRef(locations);
  const painSideRef = useRef(painSide);
  const intensityRef = useRef(intensity);
  const onSelectZoneRef = useRef(onSelectZone);

  const [hoveredLabel, setHoveredLabel] = useState<string>('');
  const [webglUnavailable, setWebglUnavailable] = useState<boolean>(false);

  locationsRef.current = locations;
  painSideRef.current = painSide;
  intensityRef.current = intensity;
  onSelectZoneRef.current = onSelectZone;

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
      setWebglUnavailable(true);
      return;
    }

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 280);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 30);
    camera.position.set(0, 0.05, 4.25);

    const headGroup = new THREE.Group();
    scene.add(headGroup);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const zonePositions = PAIN_ZONES.map((z) => new THREE.Vector3(...z.position));
    const zoneActiveArr = new Array<number>(8).fill(0);

    const bustUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: intensityRef.current },
      uZonePos: { value: zonePositions },
      uZoneActive: { value: zoneActiveArr },
      uHoverIndex: { value: -1 },
    };

    const bustMaterial = new THREE.ShaderMaterial({
      vertexShader: BUST_VERTEX_SHADER,
      fragmentShader: BUST_FRAGMENT_SHADER,
      uniforms: bustUniforms,
    });
    materials.push(bustMaterial);

    const headGeo = buildSculptedHeadGeometry();
    const neckGeo = buildNeckShouldersGeometry();
    geometries.push(headGeo, neckGeo);

    const headMesh = new THREE.Mesh(headGeo, bustMaterial);
    const neckMesh = new THREE.Mesh(neckGeo, bustMaterial);
    headGroup.add(headMesh, neckMesh);

    // Oreilles discrètes pour le repère profil
    const earGeo = new THREE.SphereGeometry(0.14, 16, 12);
    earGeo.scale(0.42, 1.28, 0.76);
    geometries.push(earGeo);
    const leftEar = new THREE.Mesh(earGeo, bustMaterial);
    leftEar.position.set(0.79, 0.04, -0.04);
    const rightEar = new THREE.Mesh(earGeo, bustMaterial);
    rightEar.position.set(-0.79, 0.04, -0.04);
    headGroup.add(leftEar, rightEar);

    // Anneaux orbitaux fins (profondeur spatiale)
    const ringGeo1 = new THREE.TorusGeometry(1.48, 0.0055, 8, 96);
    const ringGeo2 = new THREE.TorusGeometry(1.66, 0.004, 8, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xa79bff,
      transparent: true,
      opacity: 0.22,
    });
    geometries.push(ringGeo1, ringGeo2);
    materials.push(ringMat);

    const ring1 = new THREE.Mesh(ringGeo1, ringMat);
    ring1.rotation.set(1.22, 0.25, 0);
    const ring2 = new THREE.Mesh(ringGeo2, ringMat);
    ring2.rotation.set(1.85, -0.45, 0.2);
    scene.add(ring1, ring2);

    // Particules neurales douces
    const particleCount = 64;
    const pPositions = new Float32Array(particleCount * 3);
    const pScales = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i += 1) {
      const theta = (i / particleCount) * Math.PI * 2 + (i % 7) * 0.4;
      const phi = Math.acos(2 * ((i * 0.6180339) % 1) - 1);
      const radius = 1.45 + ((i * 0.37) % 0.85);
      pPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      pPositions[i * 3 + 1] = radius * Math.cos(phi) * 0.9;
      pPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
      pScales[i] = 0.7 + ((i * 0.29) % 1.1);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    particleGeo.setAttribute('aScale', new THREE.BufferAttribute(pScales, 1));
    const particleUniforms = { uTime: { value: 0 } };
    const particleMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLES_VERTEX_SHADER,
      fragmentShader: PARTICLES_FRAGMENT_SHADER,
      uniforms: particleUniforms,
      transparent: true,
      depthWrite: false,
    });
    geometries.push(particleGeo);
    materials.push(particleMat);
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // Repères cliquables discrets (hitboxes + points lumineux fins)
    const hitMeshes: THREE.Mesh[] = [];
    const pinMats: THREE.MeshBasicMaterial[] = [];

    PAIN_ZONES.forEach((def, index) => {
      const hitGeo = new THREE.SphereGeometry(def.hitRadius, 14, 12);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const pinGeo = new THREE.SphereGeometry(0.032, 12, 10);
      const pinMat = new THREE.MeshBasicMaterial({
        color: 0xd0c9ff,
        transparent: true,
        opacity: 0.45,
      });
      geometries.push(hitGeo, pinGeo);
      materials.push(hitMat, pinMat);

      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set(...def.position);
      hit.userData = { zoneDef: def, zoneIndex: index };
      headGroup.add(hit);
      hitMeshes.push(hit);

      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.set(...def.position);
      headGroup.add(pin);
      pinMats.push(pinMat);
    });

    const occluders: THREE.Object3D[] = [headMesh, neckMesh];
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let dragging = false;
    let movedDistance = 0;
    let lastX = 0;
    let lastY = 0;

    function pickZone(clientX: number, clientY: number): { def: PainZoneDef; index: number } | null {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects([...hitMeshes, ...occluders], false);
      const first = hits[0];
      if (!first) return null;
      const data = first.object.userData as { zoneDef?: PainZoneDef; zoneIndex?: number };
      if (!data.zoneDef || data.zoneIndex === undefined) return null;
      return { def: data.zoneDef, index: data.zoneIndex };
    }

    function onPointerDown(e: PointerEvent) {
      dragging = true;
      movedDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      velocityRef.current = { yaw: 0, pitch: 0 };
      renderer.domElement.setPointerCapture(e.pointerId);
    }

    function onPointerMove(e: PointerEvent) {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        movedDistance += Math.hypot(dx, dy);
        lastX = e.clientX;
        lastY = e.clientY;
        const dyaw = dx * 0.011;
        const dpitch = dy * 0.008;
        targetRotRef.current.yaw += dyaw;
        targetRotRef.current.pitch = Math.max(
          -0.55,
          Math.min(0.6, targetRotRef.current.pitch + dpitch),
        );
        velocityRef.current = { yaw: dyaw * 0.45, pitch: dpitch * 0.35 };
      } else {
        const hit = pickZone(e.clientX, e.clientY);
        hoveredIndexRef.current = hit ? hit.index : -1;
        setHoveredLabel(hit ? hit.def.label : '');
        renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      }
    }

    function onPointerUp(e: PointerEvent) {
      if (!dragging) return;
      dragging = false;
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
      if (movedDistance < 8) {
        const hit = pickZone(e.clientX, e.clientY);
        if (hit) {
          onSelectZoneRef.current(hit.def.location, hit.def.sideHint);
        }
      }
    }

    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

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
      const w = Math.max(entry.contentRect.width, 260);
      const h = Math.max(entry.contentRect.height, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const startTime = performance.now();

    function renderFrame() {
      rafId = window.requestAnimationFrame(renderFrame);
      if (!isVisible || document.visibilityState === 'hidden') {
        return;
      }

      const elapsed = (performance.now() - startTime) / 1000;

      // Split strict Track (1:1 doigt/souris sans latence) vs Release (inertie douce amortie)
      if (dragging) {
        currentRotRef.current.yaw = targetRotRef.current.yaw;
        currentRotRef.current.pitch = targetRotRef.current.pitch;
      } else {
        if (!prefersReduced) {
          targetRotRef.current.yaw += velocityRef.current.yaw;
          velocityRef.current.yaw *= 0.91;
          velocityRef.current.pitch *= 0.88;
        }
        const lerpFactor = prefersReduced ? 1 : 0.14;
        currentRotRef.current.yaw +=
          (targetRotRef.current.yaw - currentRotRef.current.yaw) * lerpFactor;
        currentRotRef.current.pitch +=
          (targetRotRef.current.pitch - currentRotRef.current.pitch) * lerpFactor;
      }

      headGroup.rotation.y = currentRotRef.current.yaw;
      headGroup.rotation.x = currentRotRef.current.pitch;

      if (!prefersReduced) {
        const speed = 0.08 + (intensityRef.current / 10) * 0.08;
        ring1.rotation.z = elapsed * speed;
        ring2.rotation.z = -elapsed * speed * 0.7;
        particles.rotation.y = elapsed * 0.04;
      }

      bustUniforms.uTime.value = prefersReduced ? 0 : elapsed;
      bustUniforms.uIntensity.value = intensityRef.current;
      bustUniforms.uHoverIndex.value = hoveredIndexRef.current;
      particleUniforms.uTime.value = prefersReduced ? 0 : elapsed;

      for (let i = 0; i < PAIN_ZONES.length; i += 1) {
        const def = PAIN_ZONES[i];
        const active = def ? isZoneActive(def, locationsRef.current, painSideRef.current) : false;
        zoneActiveArr[i] = active ? 1 : 0;
        const pinMat = pinMats[i];
        if (pinMat) {
          pinMat.opacity = active ? 0.95 : hoveredIndexRef.current === i ? 0.85 : 0.32;
        }
      }

      renderer.render(scene, camera);
    }

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [disabled]);

  if (disabled || webglUnavailable) {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/80 p-4 text-xs text-[var(--text-secondary)]">
        {disabled
          ? 'Modèle 3D en pause (Mode repos visuel actif). Sélectionnez directement les zones ci-dessous.'
          : 'Aperçu 3D non disponible sur cet appareil — utilisez les boutons de localisation ci-dessous.'}
      </div>
    );
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = 0.28;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      targetRotRef.current.yaw -= step;
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      targetRotRef.current.yaw += step;
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      targetRotRef.current.pitch = Math.max(-0.55, targetRotRef.current.pitch - 0.18);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      targetRotRef.current.pitch = Math.min(0.6, targetRotRef.current.pitch + 0.18);
    }
  }

  return (
    <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/85 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Où avez-vous mal ? (3D)
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Touchez une zone ou faites glisser pour tourner (flèches au clavier).
          </p>
        </div>
        {hoveredLabel && (
          <span className="rounded-lg border border-[var(--border-strong)] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)]">
            {hoveredLabel}
          </span>
        )}
      </div>

      <div
        ref={containerRef}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        aria-label="Modèle 3D interactif de la tête pour sélectionner les zones de douleur. Utilisez les flèches pour tourner."
        className="relative h-72 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[radial-gradient(circle_at_50%_42%,rgba(167,155,255,0.16),rgba(18,19,24,0.98)_72%)] sm:h-80"
      />

      <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5" role="group" aria-label="Angles de vue 3D">
        {VIEW_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              velocityRef.current = { yaw: 0, pitch: 0 };
              targetRotRef.current = { yaw: preset.yaw, pitch: preset.pitch };
            }}
            className="min-h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}
