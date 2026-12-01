import * as THREE from 'three';

export interface CampusMaterials {
  // Grounds & Roads
  terrainOuter: THREE.MeshStandardMaterial;
  campusPad: THREE.MeshStandardMaterial;
  lawnGrass: THREE.MeshStandardMaterial;
  drivewayAsphalt: THREE.MeshStandardMaterial;
  sidewalkTile: THREE.MeshStandardMaterial;
  curbRed: THREE.MeshStandardMaterial;
  curbWhite: THREE.MeshStandardMaterial;

  // Walls & Structural
  creamWall: THREE.MeshStandardMaterial;
  crimsonWall: THREE.MeshStandardMaterial;
  buildingWallOrange: THREE.MeshStandardMaterial;
  buildingAccentOrange: THREE.MeshStandardMaterial;
  warmPeachWall: THREE.MeshStandardMaterial;
  softYellowWall: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  concreteSlab: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  silverMetal: THREE.MeshStandardMaterial;
  goldAccent: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;

  // Roofs
  roofSkyBlue: THREE.MeshStandardMaterial;
  roofRoyalBlue: THREE.MeshStandardMaterial;
  roofTerracotta: THREE.MeshStandardMaterial;
  roofCoral: THREE.MeshStandardMaterial;
  roofTeal: THREE.MeshStandardMaterial;
  roofSilverDome: THREE.MeshStandardMaterial;
  roofRed: THREE.MeshStandardMaterial;
  roofGreen: THREE.MeshStandardMaterial;

  // Furniture, Cafe Glass & Sports
  cafeGlass: THREE.MeshPhysicalMaterial;
  woodWarm: THREE.MeshStandardMaterial;
  benchBlue: THREE.MeshStandardMaterial;
  benchOrange: THREE.MeshStandardMaterial;
  ringCanvas: THREE.MeshStandardMaterial;
  ropeRed: THREE.MeshStandardMaterial;
  ropeWhite: THREE.MeshStandardMaterial;
  ropeBlue: THREE.MeshStandardMaterial;
  hoopOrange: THREE.MeshStandardMaterial;
  backboardGlass: THREE.MeshPhysicalMaterial;

  // Night-Illuminated Materials
  windowWarmA: THREE.MeshStandardMaterial;
  windowWarmB: THREE.MeshStandardMaterial;
  windowCoolOffice: THREE.MeshStandardMaterial;
  lampBulbGlow: THREE.MeshStandardMaterial;
  floodlightGlow: THREE.MeshStandardMaterial;
  headlightGlow: THREE.MeshStandardMaterial;
  signBoardGlow: THREE.MeshStandardMaterial;

  // Foliage & Sky
  trunkBrown: THREE.MeshStandardMaterial;
  foliageBase: THREE.MeshStandardMaterial;
  cloudMat: THREE.MeshStandardMaterial;

  all: THREE.Material[];
  nightWindows: THREE.MeshStandardMaterial[];
  nightLamps: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export function createCampusMaterials(isSoftwareGl: boolean): CampusMaterials {
  const all: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    all.push(m);
    return m;
  };

  // Grounds & Roads
  const terrainOuter = reg(
    new THREE.MeshStandardMaterial({ color: 0x99d98c, roughness: 0.95, metalness: 0.0 })
  );
  const campusPad = reg(
    new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.9, metalness: 0.02 })
  );
  const lawnGrass = reg(
    new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.88, metalness: 0.0, flatShading: true })
  );
  const drivewayAsphalt = reg(
    new THREE.MeshStandardMaterial({ color: 0x3b4758, roughness: 0.88, metalness: 0.05 })
  );
  const sidewalkTile = reg(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.82, metalness: 0.02 })
  );
  const curbRed = reg(
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.72, metalness: 0.02 })
  );
  const curbWhite = reg(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72, metalness: 0.02 })
  );

  // Walls & Structural
  const creamWall = reg(
    new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.8, metalness: 0.02 })
  );
  const crimsonWall = reg(
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.78, metalness: 0.04 })
  );
  const buildingWallOrange = reg(
    new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.76, metalness: 0.02 })
  );
  const buildingAccentOrange = reg(
    new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.74, metalness: 0.02 })
  );
  const warmPeachWall = reg(
    new THREE.MeshStandardMaterial({ color: 0xfde2c8, roughness: 0.78, metalness: 0.02 })
  );
  const softYellowWall = reg(
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78, metalness: 0.02 })
  );
  const whiteTrim = reg(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.05 })
  );
  const concreteSlab = reg(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.86, metalness: 0.04 })
  );
  const darkSteel = reg(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 })
  );
  const silverMetal = reg(
    new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.28, metalness: 0.78 })
  );
  const goldAccent = reg(
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.24, metalness: 0.86 })
  );
  const terracotta = reg(
    new THREE.MeshStandardMaterial({ color: 0xe07a5f, roughness: 0.74, metalness: 0.03 })
  );

  // Roofs
  const roofSkyBlue = reg(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45, metalness: 0.14, flatShading: true })
  );
  const roofRoyalBlue = reg(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.2, flatShading: true })
  );
  const roofTerracotta = reg(
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.58, metalness: 0.08, flatShading: true })
  );
  const roofCoral = reg(
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55, metalness: 0.08, flatShading: true })
  );
  const roofTeal = reg(
    new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.5, metalness: 0.12, flatShading: true })
  );
  const roofSilverDome = reg(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.65, flatShading: true })
  );
  const roofRed = reg(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.18, flatShading: true })
  );
  const roofGreen = reg(
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.44, metalness: 0.14, flatShading: true })
  );

  // Cafe Glass & Sports
  const cafeGlass = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xbfe8ff,
      roughness: 0.08,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.42 : 0.88,
      ior: 1.5,
      depthWrite: false,
    })
  );
  const woodWarm = reg(
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78, metalness: 0.02 })
  );
  const benchBlue = reg(
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.52, metalness: 0.1 })
  );
  const benchOrange = reg(
    new THREE.MeshStandardMaterial({ color: 0xfb923c, roughness: 0.52, metalness: 0.1 })
  );
  const ringCanvas = reg(
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.75, metalness: 0.0 })
  );
  const ropeRed = reg(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6, metalness: 0.05 })
  );
  const ropeWhite = reg(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6, metalness: 0.05 })
  );
  const ropeBlue = reg(
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6, metalness: 0.05 })
  );
  const hoopOrange = reg(
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.5 })
  );
  const backboardGlass = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      roughness: 0.12,
      metalness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.75,
      transparent: true,
      opacity: isSoftwareGl ? 0.55 : 0.92,
      ior: 1.5,
    })
  );

  // Night-Illuminated Windows & Lamps
  const windowWarmA = reg(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.22,
      metalness: 0.35,
      emissive: new THREE.Color(0xffcc66),
      emissiveIntensity: 0,
    })
  );
  const windowWarmB = reg(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.24,
      metalness: 0.3,
      emissive: new THREE.Color(0xffe49e),
      emissiveIntensity: 0,
    })
  );
  const windowCoolOffice = reg(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.2,
      metalness: 0.4,
      emissive: new THREE.Color(0xbbe6ff),
      emissiveIntensity: 0,
    })
  );
  const lampBulbGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      roughness: 0.25,
      metalness: 0.0,
      emissive: new THREE.Color(0xffd166),
      emissiveIntensity: 0.1,
    })
  );
  const floodlightGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.2,
      metalness: 0.1,
      emissive: new THREE.Color(0xfff5d6),
      emissiveIntensity: 0.1,
    })
  );
  const headlightGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.2,
      metalness: 0.1,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: 0.1,
    })
  );
  const signBoardGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.05,
      emissive: new THREE.Color(0xfffbeb),
      emissiveIntensity: 0,
    })
  );

  // Foliage & Clouds
  const trunkBrown = reg(
    new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.9, metalness: 0.0, flatShading: true })
  );
  const foliageBase = reg(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.0, flatShading: true })
  );
  const cloudMat = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
      flatShading: true,
    })
  );

  return {
    terrainOuter,
    campusPad,
    lawnGrass,
    drivewayAsphalt,
    sidewalkTile,
    curbRed,
    curbWhite,
    creamWall,
    crimsonWall,
    buildingWallOrange,
    buildingAccentOrange,
    warmPeachWall,
    softYellowWall,
    whiteTrim,
    concreteSlab,
    darkSteel,
    silverMetal,
    goldAccent,
    terracotta,
    roofSkyBlue,
    roofRoyalBlue,
    roofTerracotta,
    roofCoral,
    roofTeal,
    roofSilverDome,
    roofRed,
    roofGreen,
    cafeGlass,
    woodWarm,
    benchBlue,
    benchOrange,
    ringCanvas,
    ropeRed,
    ropeWhite,
    ropeBlue,
    hoopOrange,
    backboardGlass,
    windowWarmA,
    windowWarmB,
    windowCoolOffice,
    lampBulbGlow,
    floodlightGlow,
    headlightGlow,
    signBoardGlow,
    trunkBrown,
    foliageBase,
    cloudMat,
    all,
    nightWindows: [windowWarmA, windowWarmB, windowCoolOffice],
    nightLamps: [lampBulbGlow, floodlightGlow, headlightGlow],
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}
