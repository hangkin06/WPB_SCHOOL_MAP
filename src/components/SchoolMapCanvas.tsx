import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMPUS_LANDMARKS,
  CampusLandmark,
  OVERVIEW_CAMERA,
} from '../scene/campusData';
import { createProceduralTextures } from '../scene/textures';
import { createCampusMaterials } from '../scene/materials';
import { buildCampusScene } from '../scene/builders';
import { createDayNightSystem } from '../scene/dayNightSystem';

export interface CameraRequest {
  position: [number, number, number];
  target: [number, number, number];
  nonce: number;
}

interface SchoolMapCanvasProps {
  selectedId: string | null;
  onSelectLandmark: (id: string | null) => void;
  cameraRequest: CameraRequest | null;
  timeOfDay: number;
  showLabels: boolean;
  isNightUi: boolean;
}

// Reusable scratch vectors at module scope (zero GC in render loop)
const _projVec = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();
const _posGoal = new THREE.Vector3();
const _mouseVec = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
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

export const SchoolMapCanvas: React.FC<SchoolMapCanvasProps> = ({
  selectedId,
  onSelectLandmark,
  cameraRequest,
  timeOfDay,
  showLabels,
  isNightUi,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [webglError, setWebglError] = useState<string | null>(null);

  // Mutable refs so React prop changes never tear down the WebGL context
  const timeRef = useRef(timeOfDay);
  timeRef.current = timeOfDay;

  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;

  const onSelectRef = useRef(onSelectLandmark);
  onSelectRef.current = onSelectLandmark;

  const activeFlyRef = useRef<{
    active: boolean;
    pos: [number, number, number];
    target: [number, number, number];
  }>({
    active: false,
    pos: OVERVIEW_CAMERA.position,
    target: OVERVIEW_CAMERA.target,
  });

  useEffect(() => {
    if (!cameraRequest) return;
    activeFlyRef.current = {
      active: true,
      pos: cameraRequest.position,
      target: cameraRequest.target,
    };
  }, [cameraRequest]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('เบราว์เซอร์ไม่สามารถเปิดใช้งาน WebGL 3 มิติได้ในขณะนี้');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('การแสดงผล 3 มิติถูกหยุดชั่วคราว กำลังกู้คืน...');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 450);
    camera.position.set(...OVERVIEW_CAMERA.position);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(...OVERVIEW_CAMERA.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.screenSpacePanning = false;
    controls.minDistance = 12;
    controls.maxDistance = 135;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI * 0.465;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 1.05;
    controls.panSpeed = 0.9;
    controls.update();

    const onControlsStart = () => {
      activeFlyRef.current.active = false;
    };
    controls.addEventListener('start', onControlsStart);

    // Build Procedural Textures, Materials, Campus Geometry, and Day/Night Rig
    let textures: ReturnType<typeof createProceduralTextures>;
    let materials: ReturnType<typeof createCampusMaterials>;
    let campus: ReturnType<typeof buildCampusScene>;
    let dayNight: ReturnType<typeof createDayNightSystem>;
    try {
      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      textures = createProceduralTextures(maxAnisotropy);
      materials = createCampusMaterials(isSoftwareGl);
      campus = buildCampusScene(materials, textures, isSoftwareGl);
      scene.add(campus.root);

      dayNight = createDayNightSystem(
        scene,
        materials,
        campus.nightRig,
        campus.starsPoints,
        campus.cloudsGroup,
        isSoftwareGl
      );
      dayNight.update(timeRef.current);
    } catch (err) {
      console.error('3D scene initialization failed:', err);
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
      setWebglError('ไม่สามารถสร้างฉาก 3 มิติได้ กรุณารีเฟรชหน้าเว็บใหม่อีกครั้ง');
      return;
    }

    // Raycasting for direct 3D building clicks (with drag guard)
    const raycaster = new THREE.Raycaster();
    let pointerDownPos = { x: 0, y: 0 };
    let hoveredId: string | null = null;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // User was orbiting/panning

      const rect = canvas.getBoundingClientRect();
      _mouseVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouseVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(_mouseVec, camera);
      const hits = raycaster.intersectObjects(campus.clickableTargets, true);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.landmarkId as string | undefined;
        if (hitId) {
          onSelectRef.current(hitId);
        }
      }
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 65) return;
      lastHoverCheck = now;

      const rect = canvas.getBoundingClientRect();
      _mouseVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouseVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(_mouseVec, camera);
      const hits = raycaster.intersectObjects(campus.clickableTargets, true);
      const nextHover = hits.length > 0 ? (hits[0].object.userData.landmarkId as string) || null : null;
      if (nextHover !== hoveredId) {
        hoveredId = nextHover;
        canvas.style.cursor = hoveredId ? 'pointer' : 'grab';
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointermove', onPointerMove);

    // Resize Handler
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Animation Loop with Software-WebGL afterDraw Pacing
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let lastTimeApplied = -999;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const projectLabels = (w: number, h: number) => {
      const visible = showLabelsRef.current;
      for (let i = 0; i < CAMPUS_LANDMARKS.length; i++) {
        const lm = CAMPUS_LANDMARKS[i];
        const el = labelRefs.current[lm.id];
        if (!el) continue;

        if (!visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }

        _projVec.set(lm.labelPos[0], lm.labelPos[1], lm.labelPos[2]);
        _projVec.project(camera);

        // Hide if behind camera or far outside frustum
        const isBehind = _projVec.z > 1 || _projVec.z < -1;
        const sx = (_projVec.x * 0.5 + 0.5) * w;
        const sy = (-_projVec.y * 0.5 + 0.5) * h;

        if (isBehind || sx < -60 || sx > w + 60 || sy < -40 || sy > h + 40) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        } else {
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        }
      }
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Update Day/Night when timeOfDay changes
      if (Math.abs(lastTimeApplied - timeRef.current) > 0.0005) {
        lastTimeApplied = timeRef.current;
        dayNight.update(lastTimeApplied);
      }

      // Smooth exponential camera fly-to transition
      if (activeFlyRef.current.active) {
        _posGoal.set(...activeFlyRef.current.pos);
        _targetGoal.set(...activeFlyRef.current.target);

        const lambda = 4.8;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _posGoal.x, lambda, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _posGoal.y, lambda, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _posGoal.z, lambda, delta);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetGoal.x, lambda, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetGoal.y, lambda, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetGoal.z, lambda, delta);

        if (
          camera.position.distanceTo(_posGoal) < 0.18 &&
          controls.target.distanceTo(_targetGoal) < 0.12
        ) {
          activeFlyRef.current.active = false;
        }
      }

      // Animate waving Thai National Flag
      const posAttr = campus.flagMesh.geometry.attributes.position as THREE.BufferAttribute;
      const base = campus.flagBasePositions;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const ratio = bx / 3.4;
        const waveZ = Math.sin(bx * 2.1 - elapsed * 4.2) * 0.22 * ratio;
        const waveY = Math.cos(bx * 1.4 - elapsed * 3.1) * 0.07 * ratio;
        posAttr.setZ(i, waveZ);
        posAttr.setY(i, by + waveY);
      }
      posAttr.needsUpdate = true;

      // Animate cute low-poly cars & bus along ถนนพุทธบูชา
      for (let i = 0; i < campus.vehicles.length; i++) {
        const v = campus.vehicles[i];
        v.group.position.x += v.dir * v.speed * delta;
        if (v.dir === 1 && v.group.position.x > v.maxX) v.group.position.x = v.minX;
        if (v.dir === -1 && v.group.position.x < v.minX) v.group.position.x = v.maxX;
      }

      // Gently drift clouds
      campus.cloudsGroup.children.forEach((cl, idx) => {
        cl.position.x += (0.45 + idx * 0.12) * delta;
        if (cl.position.x > 85) cl.position.x = -85;
      });

      controls.update();
      renderer.render(scene, camera);

      const cw = container.clientWidth || window.innerWidth;
      const ch = container.clientHeight || window.innerHeight;
      projectLabels(cw, ch);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    // Initial render & start loop
    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlsStart);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      controls.dispose();
      campus.dispose();
      materials.dispose();
      textures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  const handleLabelClick = (lm: CampusLandmark) => {
    onSelectLandmark(lm.id);
  };

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Floating 3D-Anchored Thai Building Labels (DOM Overlay) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
        {CAMPUS_LANDMARKS.map((lm) => {
          const isSelected = selectedId === lm.id;
          return (
            <button
              key={lm.id}
              ref={(el) => {
                labelRefs.current[lm.id] = el;
              }}
              type="button"
              onClick={() => handleLabelClick(lm)}
              style={{
                left: 0,
                top: 0,
                opacity: 0,
                transition: 'opacity 0.2s ease, background-color 0.2s ease, border-color 0.2s ease',
              }}
              className={`absolute flex flex-col items-center group cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-500`}
              title={`คลิกเพื่อซูมดู ${lm.name}`}
            >
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-display font-semibold whitespace-nowrap shadow-md border transition-colors ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-400 shadow-blue-900/30'
                    : isNightUi
                    ? 'bg-slate-900/92 text-slate-100 border-slate-600/80 hover:bg-blue-600 hover:text-white hover:border-blue-400'
                    : 'bg-white/94 text-slate-800 border-slate-300/90 hover:bg-blue-600 hover:text-white hover:border-blue-500'
                }`}
              >
                <span
                  className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle"
                  style={{ backgroundColor: isSelected ? '#FDE047' : lm.accentColor }}
                />
                {lm.shortLabel}
              </span>
              <span
                className={`w-0 h-0 border-l-[5px] border-r-[5px] border-t-[6px] border-l-transparent border-r-transparent ${
                  isSelected
                    ? 'border-t-blue-600'
                    : isNightUi
                    ? 'border-t-slate-900/92 group-hover:border-t-blue-600'
                    : 'border-t-white/94 group-hover:border-t-blue-600'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Graceful WebGL Fallback Notice */}
      {webglError && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/85 p-6 text-center text-white">
          <div className="max-w-md rounded-xl bg-slate-800 p-6 border border-slate-700 shadow-xl">
            <h2 className="font-display text-lg font-semibold mb-2">แจ้งเตือนการแสดงผล 3 มิติ</h2>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}
    </div>
  );
};
