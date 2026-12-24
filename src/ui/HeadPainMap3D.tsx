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
  radius: number;
}

const PAIN_ZONES: readonly PainZoneDef[] = [
  {
    id: 'front',
    label: 'Front',
    location: 'Front',
    position: [0, 0.42, 0.84],
    radius: 0.21,
  },
  {
    id: 'tempe-gauche',
    label: 'Tempe gauche',
    location: 'Tempe',
    sideHint: 'left',
    position: [0.76, 0.22, 0.28],
    radius: 0.19,
  },
  {
    id: 'tempe-droite',
    label: 'Tempe droite',
    location: 'Tempe',
    sideHint: 'right',
    position: [-0.76, 0.22, 0.28],
    radius: 0.19,
  },
  {
    id: 'oeil-gauche',
    label: 'Œil gauche',
    location: 'Autour de l’œil',
    sideHint: 'left',
    position: [0.3, 0.14, 0.88],
    radius: 0.16,
  },
  {
    id: 'oeil-droit',
    label: 'Œil droit',
    location: 'Autour de l’œil',
    sideHint: 'right',
    position: [-0.3, 0.14, 0.88],
    radius: 0.16,
  },
  {
    id: 'arriere',
    label: 'Arrière du crâne',
    location: 'Arrière du crâne',
    position: [0, 0.14, -0.92],
    radius: 0.24,
  },
  {
    id: 'nuque',
    label: 'Nuque',
    location: 'Nuque',
    position: [0, -0.68, -0.42],
    radius: 0.22,
  },
  {
    id: 'diffus',
    label: 'Sommet (diffus)',
    location: 'Diffus',
    position: [0, 1.05, 0],
    radius: 0.22,
  },
];

const VIEW_PRESETS: ReadonlyArray<{ label: string; yaw: number; pitch: number }> = [
  { label: 'Face', yaw: 0, pitch: 0.08 },
  { label: 'Gauche', yaw: -1.15, pitch: 0.05 },
  { label: 'Droite', yaw: 1.15, pitch: 0.05 },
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

export function HeadPainMap3D({
  locations,
  painSide,
  intensity,
  disabled = false,
  onSelectZone,
}: HeadPainMap3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const targetRotRef = useRef<{ yaw: number; pitch: number }>({ yaw: 0.28, pitch: 0.08 });
  const currentRotRef = useRef<{ yaw: number; pitch: number }>({ yaw: 0.28, pitch: 0.08 });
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
        powerPreference: 'low-power',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = Math.max(container.clientWidth, 280);
    const height = Math.max(container.clientHeight, 260);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 0.1, 4.15);

    // Éclairage nocturne doux (zéro éblouissement)
    scene.add(new THREE.AmbientLight(0xc9c4ff, 0.55));
    const keyLight = new THREE.DirectionalLight(0xdad4ff, 1.35);
    keyLight.position.set(2.4, 3.2, 3.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8e80ff, 1.05);
    rimLight.position.set(-2.6, 1.4, -2.5);
    scene.add(rimLight);

    // Groupe principal de la tête sculptée
    const headGroup = new THREE.Group();
    scene.add(headGroup);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const skinMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d2030,
      roughness: 0.52,
      metalness: 0.08,
      clearcoat: 0.25,
      clearcoatRoughness: 0.6,
    });
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xa79bff,
      wireframe: true,
      transparent: true,
      opacity: 0.08,
    });
    materials.push(skinMat, wireMat);

    // Crâne principal
    const craniumGeo = new THREE.SphereGeometry(0.95, 36, 28);
    craniumGeo.scale(0.86, 1.08, 0.96);
    geometries.push(craniumGeo);
    const cranium = new THREE.Mesh(craniumGeo, skinMat);
    cranium.position.set(0, 0.16, 0);
    headGroup.add(cranium);

    const craniumWire = new THREE.Mesh(craniumGeo, wireMat);
    craniumWire.position.copy(cranium.position);
    craniumWire.scale.setScalar(1.008);
    headGroup.add(craniumWire);

    // Mâchoire / menton stylisé
    const jawGeo = new THREE.SphereGeometry(0.64, 24, 20);
    jawGeo.scale(0.82, 0.95, 0.85);
    geometries.push(jawGeo);
    const jaw = new THREE.Mesh(jawGeo, skinMat);
    jaw.position.set(0, -0.34, 0.2);
    headGroup.add(jaw);

    // Arête nasale discrète (repère d'orientation face/profil)
    const noseGeo = new THREE.ConeGeometry(0.11, 0.36, 12);
    geometries.push(noseGeo);
    const nose = new THREE.Mesh(noseGeo, skinMat);
    nose.position.set(0, -0.02, 0.9);
    nose.rotation.x = 0.28;
    headGroup.add(nose);

    // Oreilles (repères latéraux gauche/droite)
    const earGeo = new THREE.SphereGeometry(0.16, 16, 12);
    earGeo.scale(0.45, 1.25, 0.85);
    geometries.push(earGeo);
    const leftEar = new THREE.Mesh(earGeo, skinMat);
    leftEar.position.set(0.82, -0.02, -0.04);
    headGroup.add(leftEar);
    const rightEar = new THREE.Mesh(earGeo, skinMat);
    rightEar.position.set(-0.82, -0.02, -0.04);
    headGroup.add(rightEar);

    // Cou / nuque
    const neckGeo = new THREE.CylinderGeometry(0.38, 0.46, 0.72, 24);
    geometries.push(neckGeo);
    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.set(0, -0.84, -0.14);
    headGroup.add(neck);

    // Hotspots interactifs de douleur
    const zoneMeshes: Array<{
      def: PainZoneDef;
      core: THREE.Mesh;
      halo: THREE.Mesh;
      coreMat: THREE.MeshStandardMaterial;
      haloMat: THREE.MeshBasicMaterial;
    }> = [];

    for (const def of PAIN_ZONES) {
      const coreGeo = new THREE.SphereGeometry(def.radius, 20, 16);
      const haloGeo = new THREE.SphereGeometry(def.radius * 1.45, 20, 16);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xa79bff,
        emissive: 0x7b6cf6,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.32,
        roughness: 0.3,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xbcb2ff,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      });
      geometries.push(coreGeo, haloGeo);
      materials.push(coreMat, haloMat);

      const core = new THREE.Mesh(coreGeo, coreMat);
      core.position.set(...def.position);
      core.userData = { zoneDef: def };
      headGroup.add(core);

      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.set(...def.position);
      headGroup.add(halo);

      zoneMeshes.push({ def, core, halo, coreMat, haloMat });
    }

    // Interaction pointeur : glisser = rotation, clic court = sélection de zone
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let dragging = false;
    let movedDistance = 0;
    let lastX = 0;
    let lastY = 0;

    const occluders: THREE.Object3D[] = [cranium, jaw, neck];

    function pickZone(clientX: number, clientY: number): PainZoneDef | null {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        [...zoneMeshes.map((z) => z.core), ...occluders],
        false,
      );
      const first = hits[0];
      if (!first) return null;
      return (first.object.userData as { zoneDef?: PainZoneDef }).zoneDef ?? null;
    }

    function onPointerDown(e: PointerEvent) {
      dragging = true;
      movedDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    }

    function onPointerMove(e: PointerEvent) {
      if (dragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        movedDistance += Math.hypot(dx, dy);
        lastX = e.clientX;
        lastY = e.clientY;
        targetRotRef.current.yaw += dx * 0.011;
        targetRotRef.current.pitch = Math.max(
          -0.55,
          Math.min(0.65, targetRotRef.current.pitch + dy * 0.008),
        );
      } else {
        const hit = pickZone(e.clientX, e.clientY);
        setHoveredLabel(hit ? hit.label : '');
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
          onSelectZoneRef.current(hit.location, hit.sideHint);
        }
      }
    }

    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 260);
      const h = Math.max(entry.contentRect.height, 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const startTime = performance.now();

    function renderFrame() {
      const elapsed = (performance.now() - startTime) / 1000;
      const lerpFactor = prefersReduced ? 1 : 0.14;
      currentRotRef.current.yaw += (targetRotRef.current.yaw - currentRotRef.current.yaw) * lerpFactor;
      currentRotRef.current.pitch +=
        (targetRotRef.current.pitch - currentRotRef.current.pitch) * lerpFactor;

      headGroup.rotation.y = currentRotRef.current.yaw;
      headGroup.rotation.x = currentRotRef.current.pitch;

      const intensityScale = 0.85 + (intensityRef.current / 10) * 0.45;
      const pulse = prefersReduced ? 1 : 1 + Math.sin(elapsed * 2.1) * 0.08;

      for (const item of zoneMeshes) {
        const active = isZoneActive(item.def, locationsRef.current, painSideRef.current);
        if (active) {
          item.coreMat.opacity = 0.88;
          item.coreMat.emissiveIntensity = 0.95;
          item.haloMat.opacity = 0.28;
          item.core.scale.setScalar(1.06 * pulse);
          item.halo.scale.setScalar(intensityScale * pulse);
        } else {
          item.coreMat.opacity = 0.24;
          item.coreMat.emissiveIntensity = 0.18;
          item.haloMat.opacity = 0.04;
          item.core.scale.setScalar(0.92);
          item.halo.scale.setScalar(0.95);
        }
      }

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderFrame);
    }

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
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

  return (
    <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/80 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            Pointer la douleur en 3D
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            Touchez une zone sur la tête ou faites glisser pour tourner.
          </p>
        </div>
        {hoveredLabel && (
          <span className="rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)]">
            {hoveredLabel}
          </span>
        )}
      </div>

      <div
        ref={containerRef}
        aria-label="Modèle 3D interactif de la tête pour sélectionner les zones de douleur"
        className="relative h-64 w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[radial-gradient(circle_at_50%_40%,rgba(167,155,255,0.12),rgba(18,19,24,0.96)_72%)] sm:h-72"
      />

      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Angles de vue 3D">
        {VIEW_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              targetRotRef.current = { yaw: preset.yaw, pitch: preset.pitch };
            }}
            className="min-h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)]/60"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}
