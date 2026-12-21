import * as THREE from 'three';
import { CampusMaterials } from './materials';

export interface NightLightRig {
  streetLights: THREE.PointLight[];
  domeLights: THREE.PointLight[];
  canteenLights: THREE.PointLight[];
  boxingLight: THREE.PointLight | null;
  courtLights: THREE.PointLight[];
  buildingGlowLights: THREE.PointLight[];
  stageLights: THREE.PointLight[];
  ledMat: THREE.MeshStandardMaterial | null;
}

export interface DayNightController {
  sunLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  starsPoints: THREE.Points;
  cloudsGroup: THREE.Group;
  update: (timeOfDay: number) => {
    nightFactor: number;
    sunsetFactor: number;
    isNight: boolean;
  };
}

// Reusable scratch colors to prevent GC in animation loop
const _skyDay = new THREE.Color(0x8fd6ff);
const _skySunrise = new THREE.Color(0xffa97a);
const _skySunset = new THREE.Color(0xf97362);
const _skyNight = new THREE.Color(0x0b132b);
const _skyCurrent = new THREE.Color();

const _hemiSkyDay = new THREE.Color(0xc7ecff);
const _hemiSkySunset = new THREE.Color(0xffb48a);
const _hemiSkyNight = new THREE.Color(0x283e6e);
const _hemiSkyCurrent = new THREE.Color();

const _hemiGroundDay = new THREE.Color(0x5ea85b);
const _hemiGroundNight = new THREE.Color(0x111827);
const _hemiGroundCurrent = new THREE.Color();

const _sunDayColor = new THREE.Color(0xfff7e2);
const _sunSunsetColor = new THREE.Color(0xff8c42);
const _moonColor = new THREE.Color(0x9ab8ff);
const _sunCurrentColor = new THREE.Color();

export function createDayNightSystem(
  scene: THREE.Scene,
  materials: CampusMaterials,
  nightRig: NightLightRig,
  starsPoints: THREE.Points,
  cloudsGroup: THREE.Group,
  isSoftwareGl: boolean
): DayNightController {
  // Warm/Cool outdoor lighting rig
  const hemiLight = new THREE.HemisphereLight(0xc7ecff, 0x5ea85b, 0.85);
  hemiLight.position.set(0, 60, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff7e2, 2.0);
  sunLight.position.set(42, 68, 44);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 220;
  const d = 84;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.03;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Soft cool fill light from opposite side
  const fillLight = new THREE.DirectionalLight(0xbbe1ff, 0.45);
  fillLight.position.set(-45, 28, -35);
  scene.add(fillLight);

  // Horizon-matched fog
  scene.background = _skyDay.clone();
  scene.fog = new THREE.FogExp2(0x8fd6ff, 0.0032);

  const update = (timeOfDay: number) => {
    const t = ((timeOfDay % 24) + 24) % 24;

    // Sun elevation: rises around 06:00, peaks at 12:00, sets around 18:00
    const sunAngle = ((t - 6) / 12) * Math.PI;
    const sunElevation = Math.sin(sunAngle); // > 0 in daytime, < 0 at night

    // Compute smooth factors
    const dayFactor = THREE.MathUtils.smoothstep(sunElevation, -0.15, 0.35);
    const nightFactor = 1 - dayFactor;

    // Sunset / Sunrise warmth peaks around elevation ~ 0.05
    const twilightBell = Math.exp(-Math.pow((sunElevation - 0.06) / 0.22, 2));
    const isMorning = t < 12;

    // Sky color interpolation
    if (sunElevation >= 0) {
      _skyCurrent.copy(_skyDay).lerp(isMorning ? _skySunrise : _skySunset, twilightBell * 0.85);
      _hemiSkyCurrent.copy(_hemiSkyDay).lerp(_hemiSkySunset, twilightBell * 0.7);
      _sunCurrentColor.copy(_sunDayColor).lerp(_sunSunsetColor, twilightBell * 0.88);
    } else {
      _skyCurrent.copy(_skyNight).lerp(isMorning ? _skySunrise : _skySunset, twilightBell * 0.72);
      _hemiSkyCurrent.copy(_hemiSkyNight).lerp(_hemiSkySunset, twilightBell * 0.5);
      _sunCurrentColor.copy(_moonColor);
    }

    _hemiGroundCurrent.copy(_hemiGroundNight).lerp(_hemiGroundDay, dayFactor);

    (scene.background as THREE.Color).copy(_skyCurrent);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(_skyCurrent);
      scene.fog.density = THREE.MathUtils.lerp(0.0046, 0.0029, dayFactor);
    }

    // Sun or Moon arc positioning
    if (sunElevation >= -0.05) {
      const orbitRadius = 85;
      const sx = -Math.cos(sunAngle) * orbitRadius;
      const sy = Math.max(10, Math.sin(sunAngle) * 78);
      const sz = 36;
      sunLight.position.set(sx, sy, sz);
      sunLight.intensity = THREE.MathUtils.lerp(0.35, 2.2, dayFactor);
    } else {
      // Moonlight position
      const moonAngle = sunAngle + Math.PI;
      const mx = -Math.cos(moonAngle) * 80;
      const my = Math.max(18, Math.sin(moonAngle) * 68);
      sunLight.position.set(mx, my, 32);
      sunLight.intensity = 0.55 * nightFactor;
    }
    sunLight.color.copy(_sunCurrentColor);

    hemiLight.color.copy(_hemiSkyCurrent);
    hemiLight.groundColor.copy(_hemiGroundCurrent);
    hemiLight.intensity = THREE.MathUtils.lerp(0.36, 0.88, dayFactor);

    fillLight.intensity = THREE.MathUtils.lerp(0.18, 0.45, dayFactor);

    // Scale PBR environment map intensity so night scenes look authentically dark & cozy
    scene.environmentIntensity = THREE.MathUtils.lerp(0.22, 0.95, dayFactor);

    // Night illumination ramp (starts turning on around dusk 17:15 -> full at 19:00)
    const lightOn = THREE.MathUtils.smoothstep(nightFactor, 0.18, 0.72);

    // Building windows glow warmly at night
    materials.windowWarmA.emissiveIntensity = lightOn * 2.1;
    materials.windowWarmB.emissiveIntensity = lightOn * 1.55;
    materials.windowCoolOffice.emissiveIntensity = lightOn * 1.35;

    // Street lamps, floodlights & headlights
    materials.lampBulbGlow.emissiveIntensity = 0.1 + lightOn * 2.8;
    materials.floodlightGlow.emissiveIntensity = 0.1 + lightOn * 2.6;
    materials.headlightGlow.emissiveIntensity = 0.1 + lightOn * 3.0;
    materials.signBoardGlow.emissiveIntensity = lightOn * 0.55;

    // PointLights for street lamps, dome, canteens, boxing ring, basketball court, and building warmth
    const pointLightsVisible = lightOn > 0.01;
    for (let i = 0; i < nightRig.streetLights.length; i++) {
      nightRig.streetLights[i].visible = pointLightsVisible;
      nightRig.streetLights[i].intensity = lightOn * 28;
    }
    for (let i = 0; i < nightRig.domeLights.length; i++) {
      nightRig.domeLights[i].visible = pointLightsVisible;
      nightRig.domeLights[i].intensity = lightOn * 42;
    }
    for (let i = 0; i < nightRig.canteenLights.length; i++) {
      nightRig.canteenLights[i].visible = pointLightsVisible;
      nightRig.canteenLights[i].intensity = lightOn * 30;
    }
    if (nightRig.boxingLight) {
      nightRig.boxingLight.visible = pointLightsVisible;
      nightRig.boxingLight.intensity = lightOn * 24;
    }
    for (let i = 0; i < nightRig.courtLights.length; i++) {
      nightRig.courtLights[i].visible = pointLightsVisible;
      nightRig.courtLights[i].intensity = lightOn * 36;
    }
    for (let i = 0; i < nightRig.buildingGlowLights.length; i++) {
      nightRig.buildingGlowLights[i].visible = pointLightsVisible;
      nightRig.buildingGlowLights[i].intensity = lightOn * 26;
    }
    for (let i = 0; i < nightRig.stageLights.length; i++) {
      nightRig.stageLights[i].visible = pointLightsVisible;
      nightRig.stageLights[i].intensity = lightOn * 30;
    }
    if (nightRig.ledMat) {
      nightRig.ledMat.emissiveIntensity = 0.72 + lightOn * 0.95;
    }

    // Stars fade in at night, clouds soften/fade out at night
    const starMat = starsPoints.material as THREE.PointsMaterial;
    starMat.opacity = THREE.MathUtils.smoothstep(nightFactor, 0.35, 0.85) * 0.92;
    starsPoints.visible = starMat.opacity > 0.02;

    materials.cloudMat.opacity = THREE.MathUtils.lerp(0.15, 0.92, dayFactor);
    cloudsGroup.visible = dayFactor > 0.15;

    return {
      nightFactor,
      sunsetFactor: twilightBell,
      isNight: nightFactor > 0.55,
    };
  };

  return {
    sunLight,
    fillLight,
    hemiLight,
    starsPoints,
    cloudsGroup,
    update,
  };
}
