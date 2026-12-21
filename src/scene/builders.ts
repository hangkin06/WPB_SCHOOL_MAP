import * as THREE from 'three';
import { CampusMaterials } from './materials';
import { ProceduralTextures } from './textures';
import { NightLightRig } from './dayNightSystem';

export interface BuiltCampusScene {
  root: THREE.Group;
  clickableTargets: THREE.Object3D[];
  flagMesh: THREE.Mesh;
  flagBasePositions: Float32Array;
  vehicles: { group: THREE.Group; speed: number; minX: number; maxX: number; dir: 1 | -1 }[];
  cloudsGroup: THREE.Group;
  starsPoints: THREE.Points;
  nightRig: NightLightRig;
  dispose: () => void;
}

function tagLandmark(obj: THREE.Object3D, landmarkId: string) {
  obj.userData.landmarkId = landmarkId;
  obj.traverse((child) => {
    child.userData.landmarkId = landmarkId;
  });
}

function createExtrudedArchRoof(
  width: number,
  depth: number,
  archHeight: number,
  thickness: number
): THREE.ExtrudeGeometry {
  const halfW = width / 2;
  const shape = new THREE.Shape();
  const segments = 16;
  shape.moveTo(-halfW, 0);
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const x = -halfW + t * width;
    const y = Math.sin(t * Math.PI) * archHeight;
    shape.lineTo(x, y);
  }
  for (let i = segments; i >= 0; i--) {
    const t = i / segments;
    const x = -halfW + t * width;
    const y = Math.sin(t * Math.PI) * archHeight - thickness;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function createGableRoofGeometry(width: number, depth: number, peakHeight: number): THREE.ExtrudeGeometry {
  const halfW = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(halfW, 0);
  shape.lineTo(0, peakHeight);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export function buildCampusScene(
  materials: CampusMaterials,
  textures: ProceduralTextures,
  isSoftwareGl: boolean
): BuiltCampusScene {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];
  const clickableTargets: THREE.Object3D[] = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    extraMaterials.push(m);
    return m;
  };

  const nightRig: NightLightRig = {
    streetLights: [],
    domeLights: [],
    canteenLights: [],
    boxingLight: null,
    courtLights: [],
    buildingGlowLights: [],
    stageLights: [],
    ledMat: null,
  };

  const addShadow = (mesh: THREE.Object3D, cast = true, receive = true) => {
    mesh.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = cast;
        c.receiveShadow = receive;
      }
    });
  };

  const addContactShadow = (parent: THREE.Group, w: number, d: number, y = 0.03) => {
    const mat = regMat(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    const plane = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(w, d)), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = y;
    parent.add(plane);
  };

  // =========================================================================
  // 1. EXTENDED GROUND, CAMPUS PAD, ROADS & PERIMETER FENCE
  // =========================================================================
  const groundGroup = new THREE.Group();

  const outerGround = new THREE.Mesh(
    regGeo(new THREE.PlaneGeometry(540, 540)),
    materials.terrainOuter
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  outerGround.receiveShadow = true;
  groundGroup.add(outerGround);

  // Extended campus pad matching stepped rear fence:
  // Front-to-academic zone: x in [-72, 54], z in [-27.0, 34.5]
  const campusPad = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(126, 0.16, 61.5)),
    materials.campusPad
  );
  campusPad.position.set(-9, -0.04, 3.75);
  campusPad.receiveShadow = true;
  groundGroup.add(campusPad);

  // Rear annex pad behind 5F building: x in [-21.8, 13.7], z in [-57.0, -27.0]
  const rearAnnexPad = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(35.5, 0.16, 30.0)),
    materials.campusPad
  );
  rearAnnexPad.position.set(-4.05, -0.04, -42.0);
  rearAnnexPad.receiveShadow = true;
  groundGroup.add(rearAnnexPad);

  // Paved West Courtyard beside PE Building for PTT Restroom & Petanque Court
  const westCourtyardPad = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(28.5, 0.08, 32.0)),
    materials.sidewalkTile
  );
  westCourtyardPad.position.set(-56.75, 0.04, 17.0);
  westCourtyardPad.receiveShadow = true;
  groundGroup.add(westCourtyardPad);

  // Main Road (ถนนพุทธบูชา - North / Front at z = 40.5)
  const roadMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.roadAsphalt,
      roughness: 0.85,
      metalness: 0.04,
    })
  );
  const mainRoad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(210, 0.12, 10)), roadMat);
  mainRoad.position.set(-10, -0.02, 40.5);
  mainRoad.receiveShadow = true;
  groundGroup.add(mainRoad);

  // Side alleys (ซอยพุทธบูชา 30 on left outside expanded fence, ซอยพุทธบูชา 32 on right)
  const sideAlleyLeft = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(6.5, 0.1, 78)),
    materials.drivewayAsphalt
  );
  sideAlleyLeft.position.set(-75.5, -0.02, 6.5);
  sideAlleyLeft.receiveShadow = true;
  groundGroup.add(sideAlleyLeft);

  const sideAlleyRight = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(6.5, 0.1, 78)),
    materials.drivewayAsphalt
  );
  sideAlleyRight.position.set(57.5, -0.02, 6.5);
  sideAlleyRight.receiveShadow = true;
  groundGroup.add(sideAlleyRight);

  const frontSidewalk = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(132, 0.14, 2.2)),
    materials.sidewalkTile
  );
  frontSidewalk.position.set(-9, 0.01, 34.8);
  frontSidewalk.receiveShadow = true;
  groundGroup.add(frontSidewalk);

  const crossMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.crosswalk,
      transparent: true,
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const crosswalk = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(7, 8.2)), crossMat);
  crosswalk.rotation.x = -Math.PI / 2;
  crosswalk.position.set(-2, 0.06, 40.5);
  groundGroup.add(crosswalk);

  // Internal Campus Asphalt Driveways
  const entryDrive = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(6.8, 0.08, 39)),
    materials.drivewayAsphalt
  );
  entryDrive.position.set(-5.8, 0.04, 14);
  entryDrive.receiveShadow = true;
  groundGroup.add(entryDrive);

  const mainPlazaRoad = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(103, 0.08, 5.0)),
    materials.drivewayAsphalt
  );
  mainPlazaRoad.position.set(-9.5, 0.04, -4.5);
  mainPlazaRoad.receiveShadow = true;
  groundGroup.add(mainPlazaRoad);

  // Front walkway linking entry drive to flagpole near dome & front plaza
  const frontWalkPath = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(44, 0.08, 2.4)),
    materials.sidewalkTile
  );
  frontWalkPath.position.set(14, 0.04, 25.4);
  frontWalkPath.receiveShadow = true;
  groundGroup.add(frontWalkPath);

  // Rear walkway connecting 5F building to the 2 single-story buildings, elongated industrial building, and banana farm
  const rearWalkPath = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(33.5, 0.08, 31.2)),
    materials.sidewalkTile
  );
  rearWalkPath.position.set(-4.05, 0.03, -40.2);
  rearWalkPath.receiveShadow = true;
  groundGroup.add(rearWalkPath);

  // Red-White Painted Curbs along central entrance driveway
  const curbGeo = regGeo(new THREE.BoxGeometry(0.35, 0.16, 1.8));
  for (let i = 0; i < 10; i++) {
    const zPos = 1 + i * 2.1;
    const mat = i % 2 === 0 ? materials.curbRed : materials.curbWhite;
    const cL = new THREE.Mesh(curbGeo, mat);
    cL.position.set(-9.2, 0.08, zPos);
    groundGroup.add(cL);
    const cR = new THREE.Mesh(curbGeo, mat);
    cR.position.set(-2.4, 0.08, zPos);
    groundGroup.add(cR);
  }

  // Campus Perimeter Fence in Maroon (สีแดงเลือดหมู)
  const buildFenceSegment = (x1: number, z1: number, x2: number, z2: number, segments: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const wallMesh = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.38, 1.55, len)),
      materials.crimsonWall
    );
    wallMesh.position.set((x1 + x2) / 2, 0.78, (z1 + z2) / 2);
    wallMesh.rotation.y = angle;
    addShadow(wallMesh, true, true);
    groundGroup.add(wallMesh);

    const pillarGeo = regGeo(new THREE.BoxGeometry(0.62, 1.95, 0.62));
    const capGeo = regGeo(new THREE.BoxGeometry(0.76, 0.24, 0.76));
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const pillar = new THREE.Mesh(pillarGeo, materials.crimsonWall);
      pillar.position.set(px, 0.98, pz);
      addShadow(pillar, true, true);
      groundGroup.add(pillar);

      const cap = new THREE.Mesh(capGeo, materials.whiteTrim);
      cap.position.set(px, 2.02, pz);
      groundGroup.add(cap);
    }
  };

  buildFenceSegment(-71.5, 33.6, -8.5, 33.6, 12);
  buildFenceSegment(4.5, 33.6, 11.6, 33.6, 2);
  buildFenceSegment(15.2, 33.6, 53.5, 33.6, 8);
  buildFenceSegment(-71.5, 33.6, -71.5, -26.5, 13);
  buildFenceSegment(53.5, 33.6, 53.5, -26.5, 13);
  // Stepped rear fence: close behind the 4F academic wings (z = -26.5) and wrapping around rear buildings & farm behind 5F building
  buildFenceSegment(-71.5, -26.5, -21.3, -26.5, 10);
  buildFenceSegment(-21.3, -26.5, -21.3, -56.5, 6);
  buildFenceSegment(-21.3, -56.5, 13.2, -56.5, 7);
  buildFenceSegment(13.2, -56.5, 13.2, -26.5, 6);
  buildFenceSegment(13.2, -26.5, 53.5, -26.5, 8);

  // Bus Stop Shelter along ถนนพุทธบูชา (shifted clear of left-side school sign)
  const busStop = new THREE.Group();
  busStop.position.set(-24.5, 0, 35.4);
  const bsBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.4, 0.14, 1.8)), materials.concreteSlab);
  bsBase.position.y = 0.07;
  const bsRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.6, 0.18, 2.1)), materials.roofSkyBlue);
  bsRoof.position.y = 2.45;
  const bsPostGeo = regGeo(new THREE.CylinderGeometry(0.08, 0.08, 2.35, 8));
  [-1.9, 1.9].forEach((px) => {
    const post = new THREE.Mesh(bsPostGeo, materials.darkSteel);
    post.position.set(px, 1.25, -0.65);
    busStop.add(post);
  });
  const bsBench = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.2, 0.14, 0.55)), materials.benchBlue);
  bsBench.position.set(0, 0.52, -0.35);
  busStop.add(bsBase, bsRoof, bsBench);
  addShadow(busStop);
  groundGroup.add(busStop);

  root.add(groundGroup);

  // =========================================================================
  // 2. MAIN GATE, LEFT-SIDE SCHOOL SIGN, GUARDHOUSE & SHRINE (NORTH FRONT)
  // (ย้ายป้ายโรงเรียนหน้าโรงเรียนมาอยู่ด้านซ้าย และเอาป้ายตรงประตูออก)
  // =========================================================================
  const gateGroup = new THREE.Group();
  gateGroup.position.set(-2, 0, 33.5);

  const colGeo = regGeo(new THREE.BoxGeometry(1.5, 5.2, 1.5));
  const colCapGeo = regGeo(new THREE.ConeGeometry(1.3, 1.2, 4));
  [-6.2, 6.2].forEach((gx) => {
    const col = new THREE.Mesh(colGeo, materials.creamWall);
    col.position.set(gx, 2.6, 0);
    gateGroup.add(col);
    const trim = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.7, 0.35, 1.7)), materials.roofRoyalBlue);
    trim.position.set(gx, 5.25, 0);
    gateGroup.add(trim);
    const cap = new THREE.Mesh(colCapGeo, materials.goldAccent);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(gx, 6.0, 0);
    gateGroup.add(cap);
  });

  // Open gate entrance (no overhead roof/arch beam across main gate)

  // School Signboard moved to the Left side of the gate (ด้านซ้ายของประตู)
  const signWall = new THREE.Mesh(regGeo(new THREE.BoxGeometry(10.8, 3.2, 0.65)), materials.creamWall);
  signWall.position.set(-12.6, 1.6, 0.3);
  gateGroup.add(signWall);

  const gateSignMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.schoolSignGate,
      roughness: 0.4,
      metalness: 0.05,
      emissive: new THREE.Color(0xfffbeb),
      emissiveMap: textures.schoolSignGate,
      emissiveIntensity: 0.15,
    })
  );
  const gateSignFace = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(9.8, 2.45)), gateSignMat);
  gateSignFace.position.set(-12.6, 1.75, 0.65);
  gateGroup.add(gateSignFace);

  const leafGeo = regGeo(new THREE.BoxGeometry(2.8, 1.7, 0.12));
  [-4.2, 4.2].forEach((lx) => {
    const leaf = new THREE.Mesh(leafGeo, materials.darkSteel);
    leaf.position.set(lx, 0.95, 0);
    gateGroup.add(leaf);
  });

  const guardHouse = new THREE.Group();
  guardHouse.position.set(-7.6, 0, -2.2);
  const ghBody = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.0, 2.6, 2.6)), materials.buildingWallOrange);
  ghBody.position.y = 1.3;
  const ghRoof = new THREE.Mesh(createGableRoofGeometry(3.6, 3.2, 1.3), materials.roofTerracotta);
  ghRoof.position.y = 2.6;
  const ghWin = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.7, 1.0, 0.15)), materials.windowWarmA);
  ghWin.position.set(0, 1.5, 1.32);
  guardHouse.add(ghBody, ghRoof, ghWin);
  gateGroup.add(guardHouse);

  const shrine = new THREE.Group();
  shrine.position.set(10.5, 0, -3.5);
  const shBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.2, 0.45, 4.2)), materials.whiteTrim);
  shBase.position.y = 0.22;
  const shPillarGeo = regGeo(new THREE.CylinderGeometry(0.12, 0.14, 2.6, 8));
  [
    [-1.5, -1.5],
    [1.5, -1.5],
    [-1.5, 1.5],
    [1.5, 1.5],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(shPillarGeo, materials.whiteTrim);
    p.position.set(px, 1.7, pz);
    shrine.add(p);
  });
  const shRoof1 = new THREE.Mesh(regGeo(new THREE.ConeGeometry(3.3, 1.4, 4)), materials.roofRoyalBlue);
  shRoof1.rotation.y = Math.PI / 4;
  shRoof1.position.y = 3.65;
  const shRoof2 = new THREE.Mesh(regGeo(new THREE.ConeGeometry(2.1, 1.3, 4)), materials.goldAccent);
  shRoof2.rotation.y = Math.PI / 4;
  shRoof2.position.y = 4.55;
  const shPedestal = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.2, 0.9, 1.2)), materials.goldAccent);
  shPedestal.position.y = 0.9;
  const shStatue = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.45, 1.1, 6)), materials.goldAccent);
  shStatue.position.y = 1.85;
  shrine.add(shBase, shRoof1, shRoof2, shPedestal, shStatue);
  gateGroup.add(shrine);

  const gateProxy = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(30, 7, 9)),
    regMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  gateProxy.position.set(-2, 3.5, -1);
  gateGroup.add(gateProxy);

  addShadow(gateGroup);
  tagLandmark(gateGroup, 'main-gate');
  clickableTargets.push(gateGroup);
  root.add(gateGroup);

  // =========================================================================
  // 3A. FLAGPOLE NEAR WALL BESIDE DOME (ย้ายเสาธงมาไว้ใกล้กำแพง ข้างโดม)
  // =========================================================================
  const flagpoleSite = new THREE.Group();
  flagpoleSite.position.set(22.5, 0, 29.6);

  const flagPlaza = new THREE.Mesh(regGeo(new THREE.BoxGeometry(8.2, 0.22, 6.8)), materials.sidewalkTile);
  flagPlaza.position.y = 0.08;
  const pod1 = new THREE.Mesh(regGeo(new THREE.BoxGeometry(5.2, 0.35, 5.2)), materials.whiteTrim);
  pod1.position.y = 0.35;
  const pod2 = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.6, 0.35, 3.6)), materials.whiteTrim);
  pod2.position.y = 0.68;
  const pod3 = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(1.05, 1.2, 0.4, 8)), materials.creamWall);
  pod3.position.y = 1.05;
  flagpoleSite.add(flagPlaza, pod1, pod2, pod3);

  const pole = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.08, 0.14, 12.2, 10)),
    materials.silverMetal
  );
  pole.position.y = 7.3;
  const finial = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.24, 10, 10)), materials.goldAccent);
  finial.position.y = 13.55;
  flagpoleSite.add(pole, finial);

  const flagGeo = regGeo(new THREE.PlaneGeometry(3.4, 2.2, 14, 6));
  flagGeo.translate(1.7, 0, 0);
  const flagBasePositions = new Float32Array(flagGeo.attributes.position.array);
  const flagMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.thaiFlag,
      side: THREE.DoubleSide,
      roughness: 0.65,
      metalness: 0.02,
    })
  );
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0.08, 12.1, 0);
  flagMesh.castShadow = true;
  flagpoleSite.add(flagMesh);

  addShadow(flagpoleSite);
  tagLandmark(flagpoleSite, 'flagpole-lawn');
  clickableTargets.push(flagpoleSite);
  root.add(flagpoleSite);

  // =========================================================================
  // 3A-2. SMALL GATE BESIDE SHRINE NEAR MAIN GATE & MINI-DOME COVERED WALKWAY
  // (ย้ายประตูเล็กมาอยู่ข้างศาลา ใกล้ๆประตูใหญ่)
  // =========================================================================
  const smallGateGroup = new THREE.Group();
  smallGateGroup.position.set(13.4, 0, 33.6);

  // Walkway slab connecting front sidewalk (z=+1.3) inward to frontWalkPath (z=-8.2)
  const sgWalkSlab = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(3.2, 0.12, 9.6)),
    materials.sidewalkTile
  );
  sgWalkSlab.position.set(0, 0.04, -3.45);
  sgWalkSlab.receiveShadow = true;
  smallGateGroup.add(sgWalkSlab);

  const sgCurbGeo = regGeo(new THREE.BoxGeometry(0.18, 0.16, 9.4));
  [-1.65, 1.65].forEach((cx) => {
    const curb = new THREE.Mesh(sgCurbGeo, materials.whiteTrim);
    curb.position.set(cx, 0.09, -3.45);
    smallGateGroup.add(curb);
  });

  // Small Gate Pillars & Open Steel Leaves (no roof over the gate)
  const sgPillarGeo = regGeo(new THREE.BoxGeometry(0.74, 2.35, 0.74));
  const sgCapGeo = regGeo(new THREE.BoxGeometry(0.9, 0.2, 0.9));
  const sgFinialGeo = regGeo(new THREE.ConeGeometry(0.32, 0.42, 4));
  [-1.8, 1.8].forEach((px) => {
    const pillar = new THREE.Mesh(sgPillarGeo, materials.creamWall);
    pillar.position.set(px, 1.18, 0);
    const cap = new THREE.Mesh(sgCapGeo, materials.whiteTrim);
    cap.position.set(px, 2.42, 0);
    const fin = new THREE.Mesh(sgFinialGeo, materials.goldAccent);
    fin.rotation.y = Math.PI / 4;
    fin.position.set(px, 2.72, 0);
    smallGateGroup.add(pillar, cap, fin);
  });

  // Slightly ajar pedestrian gate leaves
  const sgLeafGeo = regGeo(new THREE.BoxGeometry(1.15, 1.45, 0.08));
  const sgLeafL = new THREE.Mesh(sgLeafGeo, materials.darkSteel);
  sgLeafL.position.set(-1.15, 0.82, -0.42);
  sgLeafL.rotation.y = 0.75;
  const sgLeafR = new THREE.Mesh(sgLeafGeo, materials.darkSteel);
  sgLeafR.position.set(1.15, 0.82, -0.42);
  sgLeafR.rotation.y = -0.75;
  smallGateGroup.add(sgLeafL, sgLeafR);

  // Cute Mini-Dome Walkway Canopies (ทางเดินเข้ามีโดมเล็กๆ)
  const sgPostGeo = regGeo(new THREE.CylinderGeometry(0.07, 0.08, 2.75, 8));
  [-0.9, -2.9, -4.9, -6.9].forEach((pz) => {
    [-1.48, 1.48].forEach((px) => {
      const post = new THREE.Mesh(sgPostGeo, materials.silverMetal);
      post.position.set(px, 1.4, pz);
      smallGateGroup.add(post);
    });
  });

  // Two sequential small barrel-dome canopies along the entrance path
  const miniDomeGeo = regGeo(createExtrudedArchRoof(3.35, 3.1, 0.92, 0.18));
  const miniRibGeo = regGeo(createExtrudedArchRoof(3.42, 0.2, 0.95, 0.22));
  [-2.3, -5.6].forEach((dz) => {
    const miniDome = new THREE.Mesh(miniDomeGeo, materials.roofSkyBlue);
    miniDome.position.set(0, 2.75, dz);
    smallGateGroup.add(miniDome);

    [-1.5, 1.5].forEach((rz) => {
      const rib = new THREE.Mesh(miniRibGeo, materials.whiteTrim);
      rib.position.set(0, 2.75, dz + rz);
      smallGateGroup.add(rib);
    });
  });

  const sgBulbGeo = regGeo(new THREE.SphereGeometry(0.18, 8, 8));
  [-2.3, -5.6].forEach((bz) => {
    const bulb = new THREE.Mesh(sgBulbGeo, materials.lampBulbGlow);
    bulb.position.set(0, 3.35, bz);
    smallGateGroup.add(bulb);
  });

  addShadow(smallGateGroup);
  tagLandmark(smallGateGroup, 'small-gate');
  clickableTargets.push(smallGateGroup);
  root.add(smallGateGroup);

  // =========================================================================
  // 3B. CENTRAL PAVED COURTYARD & LARGE 1-STORY 360° GLASS ADMIN BUILDING
  // (เอาสนามหญ้าออก · อาคารกระจกชั้นเดียวเป็นอาคารปกครอง ปรับใหญ่ขึ้นและเปลี่ยนแนววาง)
  // =========================================================================
  const adminGroup = new THREE.Group();
  adminGroup.position.set(3.0, 0, 10.2);
  addContactShadow(adminGroup, 13.0, 19.5, 0.03);

  const adminGlassMeshes: THREE.Mesh[] = [];

  // Clean paved courtyard slab replacing the former lawn
  const courtyardPad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(11.6, 0.14, 21.0)), materials.sidewalkTile);
  courtyardPad.position.set(0, 0.05, 0);
  courtyardPad.receiveShadow = true;
  adminGroup.add(courtyardPad);

  // Raised concrete + stone terrace plinth (oriented North-South along Z)
  const adPlinth = new THREE.Mesh(regGeo(new THREE.BoxGeometry(10.0, 0.3, 16.8)), materials.concreteSlab);
  adPlinth.position.y = 0.22;
  const adFloor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(8.2, 0.1, 14.8)), materials.sidewalkTile);
  adFloor.position.y = 0.42;
  adminGroup.add(adPlinth, adFloor);

  // Wrap-around terrace balcony railings around the Admin Building walkway
  const adRailPostGeo = regGeo(new THREE.BoxGeometry(0.1, 0.82, 0.1));
  const adRailNS = (rz: number) => {
    const bar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(9.6, 0.08, 0.1)), materials.darkSteel);
    bar.position.set(0, 1.15, rz);
    const mid = new THREE.Mesh(regGeo(new THREE.BoxGeometry(9.6, 0.28, 0.08)), materials.whiteTrim);
    mid.position.set(0, 0.56, rz);
    adminGroup.add(bar, mid);
    [-4.8, -2.4, 0, 2.4, 4.8].forEach((px) => {
      const p = new THREE.Mesh(adRailPostGeo, materials.whiteTrim);
      p.position.set(px, 0.78, rz);
      adminGroup.add(p);
    });
  };
  adRailNS(-8.2);
  adRailNS(8.2);
  const adRailEBar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.1, 0.08, 16.4)), materials.darkSteel);
  adRailEBar.position.set(4.8, 1.15, 0);
  const adRailEBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.28, 16.4)), materials.whiteTrim);
  adRailEBase.position.set(4.8, 0.56, 0);
  adminGroup.add(adRailEBar, adRailEBase);
  [-5.5, -2.7, 0, 2.7, 5.5].forEach((pz) => {
    const p = new THREE.Mesh(adRailPostGeo, materials.whiteTrim);
    p.position.set(4.8, 0.78, pz);
    adminGroup.add(p);
  });
  [-5.1, 5.1].forEach((wz) => {
    const wBar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.1, 0.08, 6.2)), materials.darkSteel);
    wBar.position.set(-4.8, 1.15, wz);
    const wBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.28, 6.2)), materials.whiteTrim);
    wBase.position.set(-4.8, 0.56, wz);
    adminGroup.add(wBar, wBase);
  });

  // Low orange perimeter curb wall around the glass hall (open at West -X main entrance)
  const adW = 7.8;
  const adD = 14.4;
  const curbN = new THREE.Mesh(regGeo(new THREE.BoxGeometry(adW, 0.52, 0.24)), materials.buildingWallOrange);
  curbN.position.set(0, 0.72, -adD / 2);
  const curbS = new THREE.Mesh(regGeo(new THREE.BoxGeometry(adW, 0.52, 0.24)), materials.buildingWallOrange);
  curbS.position.set(0, 0.72, adD / 2);
  const curbE = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.52, adD)), materials.buildingWallOrange);
  curbE.position.set(adW / 2, 0.72, 0);
  const curbWLeft = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.52, 5.6)), materials.buildingWallOrange);
  curbWLeft.position.set(-adW / 2, 0.72, -4.4);
  const curbWRight = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.52, 5.6)), materials.buildingWallOrange);
  curbWRight.position.set(-adW / 2, 0.72, 4.4);
  adminGroup.add(curbN, curbS, curbE, curbWLeft, curbWRight);

  // 360-Degree Wrap-Around Glass Curtain Walls
  const addAdminGlass = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const gm = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, d)), materials.cafeGlass);
    gm.position.set(x, y, z);
    gm.renderOrder = 2;
    adminGlassMeshes.push(gm);
    adminGroup.add(gm);
  };

  addAdminGlass(adW - 0.2, 2.7, 0.1, 0, 2.33, -adD / 2); // North (-Z) glass wall
  addAdminGlass(adW - 0.2, 2.7, 0.1, 0, 2.33, adD / 2); // South (+Z) glass wall
  addAdminGlass(0.1, 2.7, adD - 0.2, adW / 2, 2.33, 0); // East (+X) glass wall
  addAdminGlass(0.1, 2.7, 5.4, -adW / 2, 2.33, -4.4); // West (-X) north wing glass
  addAdminGlass(0.1, 2.7, 5.4, -adW / 2, 2.33, 4.4); // West (-X) south wing glass
  // Center West glass double entrance doors
  addAdminGlass(0.08, 3.05, 1.35, -adW / 2, 2.0, -0.72);
  addAdminGlass(0.08, 3.05, 1.35, -adW / 2, 2.0, 0.72);

  // Gold vertical door handles on West entrance
  const adHdlGeo = regGeo(new THREE.BoxGeometry(0.12, 0.52, 0.06));
  [-0.16, 0.16].forEach((hz) => {
    const hdl = new THREE.Mesh(adHdlGeo, materials.goldAccent);
    hdl.position.set(-adW / 2 - 0.04, 1.72, hz);
    adminGroup.add(hdl);
  });

  // Dark Steel Curtain-Wall Mullions & Frame Beams around all 4 sides
  const adMullionGeo = regGeo(new THREE.BoxGeometry(0.15, 3.3, 0.15));
  const mulX = [-adW / 2, 0, adW / 2];
  const mulZ = [-adD / 2, -adD / 4, -1.5, 1.5, adD / 4, adD / 2];
  mulZ.forEach((mz) => {
    [-adW / 2, adW / 2].forEach((mx) => {
      const m = new THREE.Mesh(adMullionGeo, materials.darkSteel);
      m.position.set(mx, 2.1, mz);
      adminGroup.add(m);
    });
  });
  mulX.forEach((mx) => {
    [-adD / 2, adD / 2].forEach((mz) => {
      const m = new THREE.Mesh(adMullionGeo, materials.darkSteel);
      m.position.set(mx, 2.1, mz);
      adminGroup.add(m);
    });
  });

  const topFrameNSGeo = regGeo(new THREE.BoxGeometry(adW + 0.2, 0.18, 0.18));
  [-adD / 2, adD / 2].forEach((fz) => {
    const tf = new THREE.Mesh(topFrameNSGeo, materials.darkSteel);
    tf.position.set(0, 3.74, fz);
    adminGroup.add(tf);
  });
  const topFrameEWGeo = regGeo(new THREE.BoxGeometry(0.18, 0.18, adD + 0.2));
  [-adW / 2, adW / 2].forEach((fx) => {
    const tf = new THREE.Mesh(topFrameEWGeo, materials.darkSteel);
    tf.position.set(fx, 3.74, 0);
    adminGroup.add(tf);
  });

  // Visible Interior Administration / Disciplinary Office Furniture
  // Reception counter inside entrance
  const recCounter = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.85, 1.0, 4.0)), materials.woodWarm);
  recCounter.position.set(-1.3, 0.96, 0);
  const recTop = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.95, 0.1, 4.15)), materials.whiteTrim);
  recTop.position.set(-1.3, 1.5, 0);
  adminGroup.add(recCounter, recTop);

  // 4 Teacher / Admin Desks with Monitors & Chairs
  const deskGeo = regGeo(new THREE.BoxGeometry(1.4, 0.72, 0.85));
  const monGeo = regGeo(new THREE.BoxGeometry(0.55, 0.38, 0.08));
  const chairGeo = regGeo(new THREE.BoxGeometry(0.46, 0.56, 0.46));
  [
    [1.6, -4.6],
    [1.6, -2.0],
    [1.6, 2.0],
    [1.6, 4.6],
  ].forEach(([dx, dz]) => {
    const desk = new THREE.Mesh(deskGeo, materials.woodWarm);
    desk.position.set(dx, 0.82, dz);
    const mon = new THREE.Mesh(monGeo, materials.darkSteel);
    mon.position.set(dx, 1.38, dz - 0.15);
    const ch = new THREE.Mesh(chairGeo, materials.benchBlue);
    ch.position.set(dx + 0.85, 0.74, dz);
    adminGroup.add(desk, mon, ch);
  });

  // Counseling / Meeting Table on North side
  const meetTable = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.6, 0.74, 3.0)), materials.whiteTrim);
  meetTable.position.set(-1.5, 0.84, -4.4);
  adminGroup.add(meetTable);
  [-5.3, -3.5].forEach((cz) => {
    [-2.5, -0.5].forEach((cx) => {
      const mc = new THREE.Mesh(chairGeo, materials.benchOrange);
      mc.position.set(cx, 0.74, cz);
      adminGroup.add(mc);
    });
  });

  // Filing Cabinets along East/South interior
  const cabGeo = regGeo(new THREE.BoxGeometry(0.7, 1.9, 1.1));
  [-5.8, -4.5, 4.5, 5.8].forEach((cz) => {
    const cab = new THREE.Mesh(cabGeo, materials.silverMetal);
    cab.position.set(3.2, 1.4, cz);
    adminGroup.add(cab);
  });

  // Interior Pendant Lights & Night Illumination
  const adCordGeo = regGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6));
  const adGlobeGeo = regGeo(new THREE.SphereGeometry(0.22, 10, 10));
  [-4.2, 0, 4.2].forEach((lz) => {
    const cord = new THREE.Mesh(adCordGeo, materials.darkSteel);
    cord.position.set(0, 3.4, lz);
    const globe = new THREE.Mesh(adGlobeGeo, materials.lampBulbGlow);
    globe.position.set(0, 3.05, lz);
    adminGroup.add(cord, globe);
  });

  // Overhanging Roof Oriented Along Z + West Entrance Porch & Signs
  const adSoffit = new THREE.Mesh(regGeo(new THREE.BoxGeometry(9.2, 0.18, 15.8)), materials.woodWarm);
  adSoffit.position.y = 3.88;
  const adFascia = new THREE.Mesh(regGeo(new THREE.BoxGeometry(9.4, 0.28, 16.0)), materials.whiteTrim);
  adFascia.position.y = 4.06;
  const adRoof = new THREE.Mesh(
    regGeo(createGableRoofGeometry(9.6, 16.2, 2.0)),
    materials.roofRoyalBlue
  );
  adRoof.position.y = 4.2;
  const adRidge = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.32, 0.28, 16.3)), materials.goldAccent);
  adRidge.position.y = 6.22;
  adminGroup.add(adSoffit, adFascia, adRoof, adRidge);

  // West Entrance Steps & Canopy + Signboard ("อาคารปกครอง")
  const adStep = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.4, 0.18, 3.8)), materials.whiteTrim);
  adStep.position.set(-adW / 2 - 1.15, 0.18, 0);
  const adCanopy = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.2, 0.22, 4.4)), materials.roofRoyalBlue);
  adCanopy.position.set(-adW / 2 - 1.0, 3.45, 0);
  adminGroup.add(adStep, adCanopy);

  const adSignMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.adminSign,
      roughness: 0.35,
      metalness: 0.06,
      emissive: new THREE.Color(0xfffbeb),
      emissiveMap: textures.adminSign,
      emissiveIntensity: 0.2,
    })
  );
  // Sign facing West (-X) above entrance canopy
  const adSignWest = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(3.8, 0.95)), adSignMat);
  adSignWest.rotation.y = -Math.PI / 2;
  adSignWest.position.set(-adW / 2 - 2.12, 3.65, 0);
  // Sign facing North/Front (+Z) visible from default camera angle
  const adSignSouth = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(4.4, 1.1)), adSignMat);
  adSignSouth.position.set(0, 4.55, adD / 2 + 0.92);
  adminGroup.add(adSignWest, adSignSouth);

  addShadow(adminGroup);
  adminGlassMeshes.forEach((gm) => {
    gm.castShadow = false;
  });
  tagLandmark(adminGroup, 'admin-building');
  clickableTargets.push(adminGroup);
  root.add(adminGroup);

  // =========================================================================
  // 4. BACK ACADEMIC ROW: 5-STORY SIGNED BUILDING + TWO 4-STORY FLANKING WINGS
  // =========================================================================
  const createAcademicWing = (
    landmarkId: string,
    x: number,
    z: number,
    width: number,
    floors: number,
    withRoofStainlessSign: boolean,
    withMarbleBenches = false
  ) => {
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    addContactShadow(bg, width + 3, 13.5, 0.03);

    const mbD = 9.5;
    const flH = 3.6;
    const mbH = floors * flH;
    const corridorD = 2.15;

    const plinth = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width + 1.0, 0.5, mbD + 1.2)),
      materials.concreteSlab
    );
    plinth.position.y = 0.25;
    bg.add(plinth);

    // Ground floor front corridor apron (ระเบียงทางเดินชั้น 1)
    const groundCorridor = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width + 0.8, 0.48, corridorD + 0.2)),
      materials.sidewalkTile
    );
    groundCorridor.position.set(0, 0.24, mbD / 2 + corridorD / 2);
    bg.add(groundCorridor);

    const body = new THREE.Mesh(regGeo(new THREE.BoxGeometry(width, mbH, mbD)), materials.buildingWallOrange);
    body.position.y = 0.5 + mbH / 2;
    bg.add(body);

    const ledgeGeo = regGeo(new THREE.BoxGeometry(width + 0.55, 0.28, mbD + 0.85));
    const balconySlabGeo = regGeo(new THREE.BoxGeometry(width + 0.5, 0.24, corridorD + 0.1));
    const parapetWallGeo = regGeo(new THREE.BoxGeometry(width + 0.3, 0.66, 0.16));
    const parapetCapGeo = regGeo(new THREE.BoxGeometry(width + 0.38, 0.1, 0.22));
    const handrailGeo = regGeo(new THREE.BoxGeometry(width + 0.3, 0.07, 0.07));
    const balusterGeo = regGeo(new THREE.BoxGeometry(0.08, 0.38, 0.08));

    for (let fl = 1; fl <= floors; fl++) {
      const ly = 0.5 + fl * flH;
      const ledge = new THREE.Mesh(ledgeGeo, materials.whiteTrim);
      ledge.position.y = ly;
      bg.add(ledge);

      if (fl < floors) {
        // Upper-floor front classroom corridor balcony (ระเบียงทางเดินหน้าห้อง)
        const bSlab = new THREE.Mesh(balconySlabGeo, materials.concreteSlab);
        bSlab.position.set(0, ly, mbD / 2 + corridorD / 2);
        const pWall = new THREE.Mesh(parapetWallGeo, materials.creamWall);
        pWall.position.set(0, ly + 0.45, mbD / 2 + corridorD - 0.1);
        const pCap = new THREE.Mesh(parapetCapGeo, materials.whiteTrim);
        pCap.position.set(0, ly + 0.82, mbD / 2 + corridorD - 0.1);
        const rail = new THREE.Mesh(handrailGeo, materials.darkSteel);
        rail.position.set(0, ly + 1.16, mbD / 2 + corridorD - 0.1);
        bg.add(bSlab, pWall, pCap, rail);

        const balCount = Math.max(6, Math.floor(width / 2.2));
        for (let bi = 0; bi <= balCount; bi++) {
          const bx = -width / 2 + 0.5 + (bi * (width - 1.0)) / balCount;
          const bal = new THREE.Mesh(balusterGeo, materials.darkSteel);
          bal.position.set(bx, ly + 0.98, mbD / 2 + corridorD - 0.1);
          bg.add(bal);
        }
      }
    }

    // Top-floor corridor shading eave
    const corridorEave = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width + 1.6, 0.24, corridorD + 0.35)),
      materials.roofSkyBlue
    );
    corridorEave.position.set(0, 0.5 + mbH + 0.16, mbD / 2 + corridorD / 2 + 0.05);
    const corridorFascia = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width + 1.66, 0.16, 0.14)),
      materials.whiteTrim
    );
    corridorFascia.position.set(0, 0.5 + mbH + 0.12, mbD / 2 + corridorD + 0.18);
    bg.add(corridorEave, corridorFascia);

    // Front corridor columns along outer balcony edge + wall pilasters (always odd count so x=0 is open for central entrance)
    const rawColCount = Math.max(4, Math.floor(width / 4.2));
    const colCount = rawColCount % 2 === 0 ? rawColCount + 1 : rawColCount;
    const pillarGeoMB = regGeo(new THREE.BoxGeometry(0.46, mbH, 0.46));
    const wallPilasterGeo = regGeo(new THREE.BoxGeometry(0.42, mbH, 0.36));
    const colXs: number[] = [];
    for (let i = 0; i <= colCount; i++) {
      const px = -width / 2 + 1.0 + (i * (width - 2.0)) / colCount;
      colXs.push(px);
      const pOuter = new THREE.Mesh(pillarGeoMB, materials.buildingAccentOrange);
      pOuter.position.set(px, 0.5 + mbH / 2, mbD / 2 + corridorD - 0.14);
      const pWall = new THREE.Mesh(wallPilasterGeo, materials.buildingAccentOrange);
      pWall.position.set(px, 0.5 + mbH / 2, mbD / 2 + 0.12);
      bg.add(pOuter, pWall);
    }

    // Long Continuous 1st-Floor Canopy Awning (กันสาดชั้น 1 แนวยาว)
    const canopyBackZ = mbD / 2 + corridorD - 0.05;
    const canopy1D = 2.45;
    const canopy1Tilt = 0.18;
    const canopy1AttachY = 0.5 + flH - 0.18; // 3.92
    const canopy1FrontZ = canopyBackZ + canopy1D * Math.cos(canopy1Tilt);
    const canopy1FrontY = canopy1AttachY - canopy1D * Math.sin(canopy1Tilt);
    const canopy1CenterZ = (canopyBackZ + canopy1FrontZ) / 2;
    const canopy1CenterY = (canopy1AttachY + canopy1FrontY) / 2;
    const canopyPostZ = canopy1FrontZ - 0.24;

    const canopyWalk = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width + 1.0, 0.2, canopy1D + 0.12)),
      materials.sidewalkTile
    );
    canopyWalk.position.set(0, 0.1, canopy1CenterZ + 0.04);
    bg.add(canopyWalk);

    const canopy1Sheet = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width + 1.0, 0.14, canopy1D)),
      materials.roofRoyalBlue
    );
    canopy1Sheet.position.set(0, canopy1CenterY, canopy1CenterZ);
    canopy1Sheet.rotation.x = canopy1Tilt;
    bg.add(canopy1Sheet);

    const canopy1Fascia = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width + 1.06, 0.22, 0.1)),
      materials.whiteTrim
    );
    canopy1Fascia.position.set(0, canopy1FrontY - 0.04, canopy1FrontZ);
    bg.add(canopy1Fascia);

    const canopy1Ledger = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width + 0.6, 0.18, 0.16)),
      materials.darkSteel
    );
    canopy1Ledger.position.set(0, canopy1AttachY - 0.14, canopyBackZ);
    bg.add(canopy1Ledger);

    const canopy1Purlin = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width + 0.6, 0.16, 0.14)),
      materials.darkSteel
    );
    canopy1Purlin.position.set(0, canopy1FrontY - 0.08, canopyPostZ);
    bg.add(canopy1Purlin);

    // Cantilevered Steel Beams & Diagonal Knee-Brace Struts (ใช้คานยื่นแทนเสากันสาด)
    const canopy1RafterGeo = regGeo(new THREE.BoxGeometry(0.14, 0.16, canopy1D - 0.06));
    const braceDZ = 1.78;
    const braceDY = 0.56;
    const braceLen = Math.hypot(braceDZ, braceDY);
    const braceAngle = Math.atan2(braceDY, braceDZ);
    const canopy1BraceGeo = regGeo(new THREE.BoxGeometry(0.11, 0.13, braceLen));
    const canopyCollarGeo = regGeo(new THREE.BoxGeometry(0.54, 0.24, 0.18));
    const canopyBulbGeo = regGeo(new THREE.SphereGeometry(0.14, 8, 8));
    colXs.forEach((px, idx) => {
      // Main cantilevered steel rafter beam projecting from the column under the awning sheet
      const rafter = new THREE.Mesh(canopy1RafterGeo, materials.darkSteel);
      rafter.position.set(px, canopy1CenterY - 0.11, canopy1CenterZ);
      rafter.rotation.x = canopy1Tilt;
      bg.add(rafter);

      // Diagonal cantilever support beam anchored into the building column
      const brace = new THREE.Mesh(canopy1BraceGeo, materials.darkSteel);
      brace.position.set(px, canopy1AttachY - 0.92 + braceDY / 2, canopyBackZ + braceDZ / 2);
      brace.rotation.x = -braceAngle;
      bg.add(brace);

      // Steel anchor collar bracket on the building column
      const collar = new THREE.Mesh(canopyCollarGeo, materials.darkSteel);
      collar.position.set(px, canopy1AttachY - 0.92, canopyBackZ - 0.02);
      bg.add(collar);

      if (idx % 2 === 0 && idx > 0 && idx < colXs.length - 1) {
        const bulb = new THREE.Mesh(canopyBulbGeo, materials.lampBulbGlow);
        bulb.position.set(px, canopy1CenterY - 0.1, canopy1CenterZ);
        bg.add(bulb);
      }
    });

    // Marble Bench Table Sets (ชุดโต๊ะม้าหินอ่อน) spaced evenly under the 1st-floor awning
    if (withMarbleBenches) {
      const marbleTopMat = regMat(
        new THREE.MeshStandardMaterial({
          color: 0xf5f5f4,
          roughness: 0.24,
          metalness: 0.08,
        })
      );
      const marbleBaseMat = regMat(
        new THREE.MeshStandardMaterial({
          color: 0x9ca3af,
          roughness: 0.42,
          metalness: 0.05,
        })
      );
      const mTableTopGeo = regGeo(new THREE.BoxGeometry(1.52, 0.08, 0.72));
      const mTableRimGeo = regGeo(new THREE.BoxGeometry(1.58, 0.045, 0.78));
      const mTableLegGeo = regGeo(new THREE.BoxGeometry(0.14, 0.62, 0.46));
      const mTableFootGeo = regGeo(new THREE.BoxGeometry(0.24, 0.06, 0.58));
      const mSeatGeo = regGeo(new THREE.BoxGeometry(1.42, 0.07, 0.32));
      const mSeatRimGeo = regGeo(new THREE.BoxGeometry(1.46, 0.04, 0.35));
      const mSeatLegGeo = regGeo(new THREE.BoxGeometry(0.12, 0.38, 0.24));

      const floorY = 0.2; // canopyWalk top surface
      const benchCenterZ = canopy1CenterZ;
      for (let i = 0; i < colXs.length - 1; i++) {
        const bayX = (colXs[i] + colXs[i + 1]) / 2;
        if (Math.abs(bayX) < 2.2) continue; // Keep central entrance stairs clear

        const mSet = new THREE.Group();
        mSet.position.set(bayX, floorY, benchCenterZ);

        const tTop = new THREE.Mesh(mTableTopGeo, marbleTopMat);
        tTop.position.set(0, 0.68, 0);
        const tRim = new THREE.Mesh(mTableRimGeo, marbleBaseMat);
        tRim.position.set(0, 0.635, 0);
        mSet.add(tTop, tRim);

        [-0.48, 0.48].forEach((lx) => {
          const leg = new THREE.Mesh(mTableLegGeo, marbleBaseMat);
          leg.position.set(lx, 0.31, 0);
          const foot = new THREE.Mesh(mTableFootGeo, marbleTopMat);
          foot.position.set(lx, 0.03, 0);
          mSet.add(leg, foot);
        });

        [-0.6, 0.6].forEach((bz) => {
          const seat = new THREE.Mesh(mSeatGeo, marbleTopMat);
          seat.position.set(0, 0.405, bz);
          const sRim = new THREE.Mesh(mSeatRimGeo, marbleBaseMat);
          sRim.position.set(0, 0.36, bz);
          mSet.add(seat, sRim);
          [-0.46, 0.46].forEach((lx) => {
            const sLeg = new THREE.Mesh(mSeatLegGeo, marbleBaseMat);
            sLeg.position.set(lx, 0.19, bz);
            mSet.add(sLeg);
          });
        });

        bg.add(mSet);
      }
    }

    // Central Ground Entrance with Raised Landing, Wide Stairs, Handrails & Gable Hood (ทางเข้าตรงกลางพร้อมบันได)
    const stairW = 2.8;
    const landingD = 1.6;
    const landingZ = mbD / 2 + corridorD + landingD / 2; // 6.9 + 0.8 = 7.7
    const entranceLanding = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(stairW + 0.56, 0.48, landingD + 0.1)),
      materials.sidewalkTile
    );
    entranceLanding.position.set(0, 0.24, landingZ - 0.05);
    bg.add(entranceLanding);

    const stepHeights = [0.37, 0.26, 0.15];
    stepHeights.forEach((topH, sIdx) => {
      const sz = mbD / 2 + corridorD + landingD + 0.18 + sIdx * 0.34;
      const stepBase = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(stairW, topH - 0.04, 0.36)),
        materials.concreteSlab
      );
      stepBase.position.set(0, (topH - 0.04) / 2, sz);
      const stepTread = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(stairW + 0.06, 0.05, 0.38)),
        materials.whiteTrim
      );
      stepTread.position.set(0, topH - 0.025, sz);
      bg.add(stepBase, stepTread);
    });

    // Stepped cheek walls & dark-steel handrails flanking the central staircase
    const cheekX = stairW / 2 + 0.12;
    [-cheekX, cheekX].forEach((cx) => {
      const cheek = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.18, 0.62, landingD + 1.15)),
        materials.creamWall
      );
      cheek.position.set(cx, 0.31, landingZ + 0.45);
      const cheekCap = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.24, 0.08, landingD + 1.2)),
        materials.buildingAccentOrange
      );
      cheekCap.position.set(cx, 0.64, landingZ + 0.45);
      const railTop = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.06, 0.06, 1.38)),
        materials.darkSteel
      );
      railTop.position.set(cx, 0.92, mbD / 2 + corridorD + landingD + 0.44);
      railTop.rotation.x = 0.28;
      const postHi = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.06, 0.46, 0.06)), materials.darkSteel);
      postHi.position.set(cx, 0.88, mbD / 2 + corridorD + landingD - 0.12);
      const postLo = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.06, 0.48, 0.06)), materials.darkSteel);
      postLo.position.set(cx, 0.52, mbD / 2 + corridorD + landingD + 1.02);
      bg.add(cheek, cheekCap, railTop, postHi, postLo);
    });

    // Raised entrance gable pediment on top of the long awning directly over the central stairs
    const entryHoodGable = new THREE.Mesh(
      regGeo(createGableRoofGeometry(4.4, 2.55, 1.15)),
      materials.roofRoyalBlue
    );
    entryHoodGable.position.set(0, canopy1FrontY + 0.04, canopy1CenterZ + 0.35);
    const entryHoodTrim = new THREE.Mesh(
      regGeo(createGableRoofGeometry(4.56, 0.16, 1.2)),
      materials.whiteTrim
    );
    entryHoodTrim.position.set(0, canopy1FrontY + 0.04, canopy1FrontZ + 0.32);
    const entryHoodRidge = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.24, 0.14, 2.62)),
      materials.goldAccent
    );
    entryHoodRidge.position.set(0, canopy1FrontY + 1.22, canopy1CenterZ + 0.35);
    bg.add(entryHoodGable, entryHoodTrim, entryHoodRidge);

    // Central ground-floor double entrance doorway frame & glass/wood doors
    const entryDoorZ = withRoofStainlessSign ? mbD / 2 + 0.69 : mbD / 2 + 0.18;
    const entryFrame = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(3.4, 2.95, withRoofStainlessSign ? 0.18 : 0.36)),
      materials.whiteTrim
    );
    entryFrame.position.set(0, 0.5 + 1.475, entryDoorZ);
    const entryLintel = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(3.68, 0.24, withRoofStainlessSign ? 0.28 : 0.44)),
      materials.roofRoyalBlue
    );
    entryLintel.position.set(0, 0.5 + 2.92, entryDoorZ + 0.04);
    const entryDoorMat = materials.woodWarm;
    [-0.64, 0.64].forEach((dx) => {
      const dLeaf = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.16, 2.12, 0.12)), entryDoorMat);
      dLeaf.position.set(dx, 0.5 + 1.06, entryDoorZ + (withRoofStainlessSign ? 0.08 : 0.18));
      const dGlass = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.76, 0.95, 0.06)), materials.windowWarmA);
      dGlass.position.set(dx, 0.5 + 1.42, entryDoorZ + (withRoofStainlessSign ? 0.12 : 0.22));
      const dHandle = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.06, 0.32, 0.08)), materials.goldAccent);
      dHandle.position.set(dx > 0 ? dx - 0.42 : dx + 0.42, 0.5 + 1.02, entryDoorZ + (withRoofStainlessSign ? 0.14 : 0.24));
      bg.add(dLeaf, dGlass, dHandle);
    });
    const entryTransom = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(2.5, 0.46, 0.1)),
      materials.windowWarmA
    );
    entryTransom.position.set(0, 0.5 + 2.48, entryDoorZ + (withRoofStainlessSign ? 0.08 : 0.18));
    bg.add(entryFrame, entryLintel, entryTransom);

    // Upper-Floor Sloped Rain Awnings along Balcony Fronts (กันสาดชั้น 2 ขึ้นไป)
    const upperAwningD = 1.12;
    const upperAwningTilt = 0.26;
    const upperFrontZ = canopyBackZ + upperAwningD * Math.cos(upperAwningTilt);
    const upperCenterZ = (canopyBackZ + upperFrontZ) / 2;
    const upperAwningSheetGeo = regGeo(new THREE.BoxGeometry(width + 0.65, 0.11, upperAwningD));
    const upperAwningFasciaGeo = regGeo(new THREE.BoxGeometry(width + 0.7, 0.14, 0.08));
    const upperBracketGeo = regGeo(new THREE.BoxGeometry(0.06, 0.06, 0.85));

    for (let fl = 2; fl < floors; fl++) {
      const ly = 0.5 + fl * flH;
      const attachY = ly - 0.14;
      const frontY = attachY - upperAwningD * Math.sin(upperAwningTilt);
      const centerY = (attachY + frontY) / 2;

      const uSheet = new THREE.Mesh(upperAwningSheetGeo, materials.roofRoyalBlue);
      uSheet.position.set(0, centerY, upperCenterZ);
      uSheet.rotation.x = upperAwningTilt;
      const uFascia = new THREE.Mesh(upperAwningFasciaGeo, materials.whiteTrim);
      uFascia.position.set(0, frontY - 0.02, upperFrontZ);
      bg.add(uSheet, uFascia);

      colXs.forEach((px) => {
        const br = new THREE.Mesh(upperBracketGeo, materials.darkSteel);
        br.position.set(px, attachY - 0.24, canopyBackZ + 0.36);
        br.rotation.x = -0.32;
        bg.add(br);
      });
    }

    const roofPeak = withRoofStainlessSign ? 4.1 : 3.7;
    const blueRoof = new THREE.Mesh(
      regGeo(createGableRoofGeometry(mbD + 2.2, width + 2.0, roofPeak)),
      materials.roofSkyBlue
    );
    blueRoof.rotation.y = Math.PI / 2;
    blueRoof.position.y = 0.5 + mbH + 0.15;
    bg.add(blueRoof);

    const ridgeTrim = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width + 2.1, 0.3, 0.4)),
      materials.goldAccent
    );
    ridgeTrim.position.y = 0.5 + mbH + roofPeak + 0.15;
    bg.add(ridgeTrim);

    const winGeoMB = regGeo(new THREE.BoxGeometry(1.9, 1.6, 0.18));
    const doorGeoMB = regGeo(new THREE.BoxGeometry(0.95, 2.05, 0.16));
    const winCols = Math.floor((width - 2.5) / 3.4);
    for (let fl = 0; fl < floors; fl++) {
      const wy = 0.5 + fl * flH + 1.85;
      const dy = 0.5 + fl * flH + 1.08;
      for (let c = 0; c < winCols; c++) {
        const wx = -((winCols - 1) * 3.4) / 2 + c * 3.4;
        const skipFrontForCenter = (withRoofStainlessSign && Math.abs(wx) < 2.8) || (fl === 0 && Math.abs(wx) < 2.2);
        const wMat = (fl + c) % 3 === 0 ? materials.windowWarmB : materials.windowWarmA;
        if (!skipFrontForCenter) {
          const winF = new THREE.Mesh(winGeoMB, wMat);
          winF.position.set(wx, wy, mbD / 2 + 0.05);
          bg.add(winF);
        }

        const skipDoorForCenter = Math.abs(wx + 1.55) <= 2.2 && (withRoofStainlessSign || fl === 0);
        if (c % 2 === 0 && !skipDoorForCenter && Math.abs(wx + 1.65) > 2.2) {
          const doorF = new THREE.Mesh(doorGeoMB, materials.woodWarm);
          doorF.position.set(wx + 1.55, dy, mbD / 2 + 0.05);
          bg.add(doorF);
        }

        const winB = new THREE.Mesh(winGeoMB, wMat);
        winB.position.set(wx, wy, -mbD / 2 - 0.05);
        bg.add(winB);
      }
    }

    if (withRoofStainlessSign) {
      const centerPorch = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(6.8, mbH + 0.7, 0.85)),
        materials.buildingAccentOrange
      );
      centerPorch.position.set(0, 0.5 + (mbH + 0.7) / 2, mbD / 2 + 0.25);
      bg.add(centerPorch);

      const centerGable = new THREE.Mesh(
        regGeo(createGableRoofGeometry(8.2, 2.6, 3.4)),
        materials.roofRoyalBlue
      );
      centerGable.position.set(0, 0.5 + mbH + 0.45, mbD / 2 - 0.2);
      bg.add(centerGable);

      // Extra-Large Cut-Out Stainless-Steel Roof Sign (2x Larger) with Compact Steel Truss (smaller than sign)
      const roofSignGroup = new THREE.Group();
      const signBaseY = 0.5 + mbH + 1.8;
      const signWidth = 42.0;
      const signHeight = 8.0;
      const trussWidth = 22.0;
      const trussZ = 1.25;

      roofSignGroup.position.set(0, signBaseY, trussZ);

      const postCols = 7;
      const bayWidth = trussWidth / (postCols - 1);
      const barBotY = 3.1;
      const barTopY = 5.1;
      const bayHeight = barTopY - barBotY;
      const diagLen = Math.hypot(bayWidth, bayHeight);
      const diagAngle = Math.atan2(bayWidth, bayHeight);

      const postGeo = regGeo(new THREE.CylinderGeometry(0.11, 0.13, 5.3, 8));
      const braceGeo = regGeo(new THREE.CylinderGeometry(0.08, 0.1, 4.4, 8));
      const horizBarGeo = regGeo(new THREE.BoxGeometry(trussWidth, 0.16, 0.16));

      [barBotY, barTopY].forEach((hy) => {
        const bar = new THREE.Mesh(horizBarGeo, materials.darkSteel);
        bar.position.set(0, hy, 0);
        roofSignGroup.add(bar);
      });

      for (let i = 0; i < postCols; i++) {
        const px = -trussWidth / 2 + i * bayWidth;
        const vPost = new THREE.Mesh(postGeo, materials.darkSteel);
        vPost.position.set(px, 2.45, 0);
        roofSignGroup.add(vPost);

        const strut = new THREE.Mesh(braceGeo, materials.darkSteel);
        strut.rotation.x = 0.62;
        strut.position.set(px, 2.75, -1.45);
        roofSignGroup.add(strut);
      }

      const xBraceGeo = regGeo(new THREE.BoxGeometry(0.09, diagLen, 0.09));
      const midY = (barBotY + barTopY) / 2;
      for (let i = 0; i < postCols - 1; i++) {
        const mx = -trussWidth / 2 + (i + 0.5) * bayWidth;
        const dA = new THREE.Mesh(xBraceGeo, materials.silverMetal);
        dA.position.set(mx, midY, -0.04);
        dA.rotation.z = diagAngle;
        const dB = new THREE.Mesh(xBraceGeo, materials.silverMetal);
        dB.position.set(mx, midY, -0.04);
        dB.rotation.z = -diagAngle;
        roofSignGroup.add(dA, dB);
      }

      const steelLetterBackMat = regMat(
        new THREE.MeshStandardMaterial({
          map: textures.stainlessRoofSign,
          alphaTest: 0.35,
          transparent: false,
          side: THREE.DoubleSide,
          color: 0x334155,
          roughness: 0.45,
          metalness: 0.7,
        })
      );
      const steelLetterFrontMat = regMat(
        new THREE.MeshStandardMaterial({
          map: textures.stainlessRoofSign,
          alphaTest: 0.35,
          transparent: false,
          side: THREE.DoubleSide,
          color: 0xf8fafc,
          roughness: 0.16,
          metalness: 0.9,
          emissive: new THREE.Color(0xe2e8f0),
          emissiveMap: textures.stainlessRoofSign,
          emissiveIntensity: 0.18,
        })
      );

      const signGeo = regGeo(new THREE.PlaneGeometry(signWidth, signHeight));
      const layerBack = new THREE.Mesh(signGeo, steelLetterBackMat);
      layerBack.position.set(0, 4.4, 0.22);
      const layerMid = new THREE.Mesh(signGeo, steelLetterBackMat);
      layerMid.position.set(0, 4.4, 0.32);
      const layerFront = new THREE.Mesh(signGeo, steelLetterFrontMat);
      layerFront.position.set(0, 4.4, 0.44);
      roofSignGroup.add(layerBack, layerMid, layerFront);

      bg.add(roofSignGroup);
    }

    const bLight = new THREE.PointLight(0xffd27d, 0, 36, 1.65);
    bLight.position.set(0, mbH * 0.45, mbD / 2 + 4.0);
    bg.add(bLight);
    nightRig.buildingGlowLights.push(bLight);

    addShadow(bg);
    tagLandmark(bg, landmarkId);
    clickableTargets.push(bg);
    root.add(bg);
  };

  createAcademicWing('main-building-4f', -5.8, -18.5, 26, 5, true);
  createAcademicWing('wing-4f-left', -35.3, -18.5, 30, 4, false);
  createAcademicWing('wing-4f-right', 23.7, -18.5, 30, 4, false, true);

  // Covered Skybridges connecting both building cores, balconies & continuous awnings
  [-19.55, 7.95].forEach((bx) => {
    const bridge = new THREE.Group();
    bridge.position.set(bx, 0, -18.5);
    const bridgeCanopyBackZ = 4.75 + 2.15 - 0.05;
    const bridgeCanopy1D = 2.45;
    const bridgeCanopy1Tilt = 0.18;
    const bridgeAttach1Y = 0.5 + 3.6 - 0.18;
    const bridgeFront1Z = bridgeCanopyBackZ + bridgeCanopy1D * Math.cos(bridgeCanopy1Tilt);
    const bridgeFront1Y = bridgeAttach1Y - bridgeCanopy1D * Math.sin(bridgeCanopy1Tilt);
    const bridgeWalk = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(2.0, 0.2, bridgeCanopy1D + 0.12)),
      materials.sidewalkTile
    );
    bridgeWalk.position.set(0, 0.1, (bridgeCanopyBackZ + bridgeFront1Z) / 2 + 0.04);
    const bridgeAwning1 = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(2.05, 0.14, bridgeCanopy1D)),
      materials.roofRoyalBlue
    );
    bridgeAwning1.position.set(0, (bridgeAttach1Y + bridgeFront1Y) / 2, (bridgeCanopyBackZ + bridgeFront1Z) / 2);
    bridgeAwning1.rotation.x = bridgeCanopy1Tilt;
    const bridgeFascia1 = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(2.05, 0.22, 0.1)),
      materials.whiteTrim
    );
    bridgeFascia1.position.set(0, bridgeFront1Y - 0.04, bridgeFront1Z);
    const bridgePurlin1 = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(2.05, 0.14, 0.14)),
      materials.darkSteel
    );
    bridgePurlin1.position.set(0, bridgeFront1Y - 0.04, bridgeFront1Z - 0.24);
    bridge.add(bridgeWalk, bridgeAwning1, bridgeFascia1, bridgePurlin1);

    for (let fl = 1; fl <= 3; fl++) {
      const ly = 0.5 + fl * 3.6;
      const deck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.8, 0.3, 4.2)), materials.whiteTrim);
      deck.position.y = ly;
      const frontDeck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.8, 0.24, 2.15)), materials.concreteSlab);
      frontDeck.position.set(0, ly, 4.75 + 1.075);
      const frontRail = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.8, 0.68, 0.16)), materials.creamWall);
      frontRail.position.set(0, ly + 0.46, 4.75 + 2.05);
      bridge.add(deck, frontDeck, frontRail);

      if (fl >= 2) {
        const uD = 1.12;
        const uTilt = 0.26;
        const uAttachY = ly - 0.14;
        const uFrontZ = bridgeCanopyBackZ + uD * Math.cos(uTilt);
        const uFrontY = uAttachY - uD * Math.sin(uTilt);
        const uSheet = new THREE.Mesh(
          regGeo(new THREE.BoxGeometry(2.0, 0.11, uD)),
          materials.roofRoyalBlue
        );
        uSheet.position.set(0, (uAttachY + uFrontY) / 2, (bridgeCanopyBackZ + uFrontZ) / 2);
        uSheet.rotation.x = uTilt;
        const uFascia = new THREE.Mesh(
          regGeo(new THREE.BoxGeometry(2.0, 0.14, 0.08)),
          materials.whiteTrim
        );
        uFascia.position.set(0, uFrontY - 0.02, uFrontZ);
        bridge.add(uSheet, uFascia);
      }
    }
    const bridgeRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.0, 0.35, 7.2)), materials.roofRoyalBlue);
    bridgeRoof.position.set(0, 0.5 + 14.5, 1.2);
    bridge.add(bridgeRoof);
    addShadow(bridge);
    root.add(bridge);
  });

  // =========================================================================
  // 4B. TWO SINGLE-STORY BUILDINGS BEHIND 5F MAIN BUILDING (อาคารชั้นเดียว 2 หลัง)
  // =========================================================================
  const singleBuildingsGroup = new THREE.Group();

  const buildSingleStoryUnit = (cx: number, cz: number, roofMat: THREE.Material) => {
    const ug = new THREE.Group();
    ug.position.set(cx, 0, cz);
    addContactShadow(ug, 14.5, 8.2, 0.03);

    const w = 12.4;
    const d = 6.2;
    const h = 3.5;
    const verandaD = 2.0;

    const base = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w + 0.8, 0.4, d + verandaD + 0.8)), materials.concreteSlab);
    base.position.set(0, 0.2, verandaD / 2);
    const body = new THREE.Mesh(regGeo(new THREE.BoxGeometry(w, h, d)), materials.buildingWallOrange);
    body.position.y = 0.4 + h / 2;

    // Front corridor balcony columns, parapet railings & entry steps (ระเบียงทางเดินหน้าห้อง)
    const vColGeo = regGeo(new THREE.CylinderGeometry(0.12, 0.13, h, 8));
    [-5.6, -1.6, 1.6, 5.6].forEach((vx) => {
      const vc = new THREE.Mesh(vColGeo, materials.whiteTrim);
      vc.position.set(vx, 0.4 + h / 2, d / 2 + verandaD - 0.15);
      ug.add(vc);
    });

    const parWall1 = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.1, 0.58, 0.16)), materials.creamWall);
    const parCap1 = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.2, 0.1, 0.22)), materials.whiteTrim);
    const parRail1 = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.1, 0.07, 0.07)), materials.darkSteel);
    [-3.7, 3.7].forEach((px) => {
      const pw = parWall1.clone();
      pw.position.set(px, 0.69, d / 2 + verandaD - 0.15);
      const pc = parCap1.clone();
      pc.position.set(px, 1.02, d / 2 + verandaD - 0.15);
      const pr = parRail1.clone();
      pr.position.set(px, 1.28, d / 2 + verandaD - 0.15);
      ug.add(pw, pc, pr);
    });
    const entryStep = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.8, 0.2, 0.7)), materials.whiteTrim);
    entryStep.position.set(0, 0.1, d / 2 + verandaD + 0.45);
    ug.add(entryStep);

    // Pitched Roof + front veranda eave
    const roof = new THREE.Mesh(
      regGeo(createGableRoofGeometry(d + 2.4, w + 1.6, 2.4)),
      roofMat
    );
    roof.rotation.y = Math.PI / 2;
    roof.position.set(0, 0.4 + h, 0.25);
    const verandaEave = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(w + 1.5, 0.18, verandaD + 0.4)),
      roofMat
    );
    verandaEave.position.set(0, 0.4 + h - 0.06, d / 2 + verandaD / 2 + 0.1);
    ug.add(verandaEave);

    // Glowing Windows & Doors
    const winGeo1 = regGeo(new THREE.BoxGeometry(1.9, 1.45, 0.18));
    [-3.6, 3.6].forEach((wx) => {
      const wF = new THREE.Mesh(winGeo1, materials.windowWarmA);
      wF.position.set(wx, 2.2, d / 2 + 0.05);
      const wB = new THREE.Mesh(winGeo1, materials.windowWarmB);
      wB.position.set(wx, 2.2, -d / 2 - 0.05);
      ug.add(wF, wB);
    });
    const door = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.5, 2.3, 0.2)), materials.woodWarm);
    door.position.set(0, 1.55, d / 2 + 0.06);

    ug.add(base, body, roof, door);
    return ug;
  };

  singleBuildingsGroup.add(
    buildSingleStoryUnit(-13.3, -29.8, materials.roofRoyalBlue),
    buildSingleStoryUnit(1.7, -29.8, materials.roofTeal)
  );

  addShadow(singleBuildingsGroup);
  tagLandmark(singleBuildingsGroup, 'single-story-buildings');
  clickableTargets.push(singleBuildingsGroup);
  root.add(singleBuildingsGroup);

  // =========================================================================
  // 4C. ELONGATED INDUSTRIAL BUILDING GOING TOWARD BACK + BANANA FARM BESIDE IT
  // (อาคารอุตสาหกรรมแนวยาวไปด้านหลัง และข้างอาคารอุตสาหกรรมเป็นแปลงเกษตรมีต้นกล้วย)
  // =========================================================================
  const indGroup = new THREE.Group();
  indGroup.position.set(-10.3, 0, -45.0);
  addContactShadow(indGroup, 10.6, 22.0, 0.03);

  const indW = 8.4; // Width along X
  const indD = 20.0; // Length along Z toward the back fence
  const indH = 4.6;

  const indBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(indW + 1.0, 0.4, indD + 1.2)), materials.concreteSlab);
  indBase.position.y = 0.2;
  const indBody = new THREE.Mesh(regGeo(new THREE.BoxGeometry(indW, indH, indD)), materials.buildingWallOrange);
  indBody.position.y = 0.4 + indH / 2;

  // Industrial Safety Accent Band
  const indStripe = new THREE.Mesh(regGeo(new THREE.BoxGeometry(indW + 0.18, 0.45, indD + 0.18)), materials.goldAccent);
  indStripe.position.y = 4.35;
  indGroup.add(indBase, indBody, indStripe);

  // Industrial Gable Roof + Clerestory Monitor running lengthwise along Z
  const indRoof = new THREE.Mesh(
    regGeo(createGableRoofGeometry(indW + 1.4, indD + 1.2, 2.2)),
    materials.roofRoyalBlue
  );
  indRoof.position.y = 0.4 + indH;
  indGroup.add(indRoof);

  const monitorBox = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(2.2, 0.9, indD * 0.74)),
    materials.darkSteel
  );
  monitorBox.position.y = 0.4 + indH + 1.85;
  const monitorRoof = new THREE.Mesh(
    regGeo(createGableRoofGeometry(2.8, indD * 0.78, 0.85)),
    materials.roofSilverDome
  );
  monitorRoof.position.y = 0.4 + indH + 2.3;
  indGroup.add(monitorBox, monitorRoof);

  // Rooftop Turbine Exhaust Vents down the length
  const ventGeo = regGeo(new THREE.CylinderGeometry(0.45, 0.55, 0.75, 10));
  [-6, -2, 2, 6].forEach((vz) => {
    const v = new THREE.Mesh(ventGeo, materials.silverMetal);
    v.position.set(0, 0.4 + indH + 3.35, vz);
    indGroup.add(v);
  });

  // Front Rolling Shutter Door (+Z) + East Side Workshop Shutters (+X) & Windows
  const frontShutter = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.2, 3.2, 0.2)), materials.silverMetal);
  frontShutter.position.set(0, 2.0, indD / 2 + 0.06);
  indGroup.add(frontShutter);

  const sideShutterGeo = regGeo(new THREE.BoxGeometry(0.2, 3.0, 3.6));
  const indSideWinGeo = regGeo(new THREE.BoxGeometry(0.18, 1.2, 2.4));
  [-5.5, 5.5].forEach((sz) => {
    const shE = new THREE.Mesh(sideShutterGeo, materials.silverMetal);
    shE.position.set(indW / 2 + 0.06, 1.9, sz);
    const wW = new THREE.Mesh(indSideWinGeo, materials.windowCoolOffice);
    wW.position.set(-indW / 2 - 0.05, 2.9, sz);
    indGroup.add(shE, wW);
  });
  [0, -1.8, 1.8].forEach((wz, idx) => {
    if (idx === 0) {
      const wE = new THREE.Mesh(indSideWinGeo, materials.windowCoolOffice);
      wE.position.set(indW / 2 + 0.06, 2.9, wz);
      const wW = new THREE.Mesh(indSideWinGeo, materials.windowCoolOffice);
      wW.position.set(-indW / 2 - 0.05, 2.9, wz);
      indGroup.add(wE, wW);
    }
  });

  // Covered side corridor walkway along East (+X) workshop entrance side (ระเบียงทางเดินหน้าห้อง)
  const indPorchD = 1.85;
  const indPorchFloor = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(indPorchD, 0.36, indD)),
    materials.sidewalkTile
  );
  indPorchFloor.position.set(indW / 2 + indPorchD / 2, 0.18, 0);
  const indPorchRoof = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(indPorchD + 0.35, 0.18, indD + 0.6)),
    materials.roofRoyalBlue
  );
  indPorchRoof.rotation.z = -0.14;
  indPorchRoof.position.set(indW / 2 + indPorchD / 2 + 0.05, 3.95, 0);
  indGroup.add(indPorchFloor, indPorchRoof);

  const indPostGeo = regGeo(new THREE.CylinderGeometry(0.08, 0.09, 3.55, 8));
  [-9.2, -3.4, 3.4, 9.2].forEach((pz) => {
    const post = new THREE.Mesh(indPostGeo, materials.whiteTrim);
    post.position.set(indW / 2 + indPorchD - 0.15, 2.05, pz);
    indGroup.add(post);
  });
  // Safety railing segments between the 2 side shutters
  const indRailBar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.07, 6.6)), materials.darkSteel);
  indRailBar.position.set(indW / 2 + indPorchD - 0.15, 1.25, 0);
  const indRailWall = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.14, 0.55, 6.6)), materials.creamWall);
  indRailWall.position.set(indW / 2 + indPorchD - 0.15, 0.65, 0);
  indGroup.add(indRailBar, indRailWall);

  addShadow(indGroup);
  tagLandmark(indGroup, 'industrial-building');
  clickableTargets.push(indGroup);
  root.add(indGroup);

  // Agricultural Plot with Banana Trees right beside the Industrial Building
  // (ข้างอาคารอุตสาหกรรมเป็นแปลงเกษตรมีต้นกล้วย)
  const agriGroup = new THREE.Group();
  agriGroup.position.set(3.2, 0, -45.0);

  const agriGround = new THREE.Mesh(regGeo(new THREE.BoxGeometry(13.6, 0.16, 18.0)), materials.lawnGrass);
  agriGround.position.y = 0.06;
  agriGround.receiveShadow = true;
  agriGroup.add(agriGround);

  // Low timber border rails
  const borderNSGeo = regGeo(new THREE.BoxGeometry(13.8, 0.24, 0.24));
  const borderEWGeo = regGeo(new THREE.BoxGeometry(0.24, 0.24, 18.0));
  [-9.0, 9.0].forEach((bz) => {
    const b = new THREE.Mesh(borderNSGeo, materials.woodWarm);
    b.position.set(0, 0.2, bz);
    agriGroup.add(b);
  });
  [-6.8, 6.8].forEach((bx) => {
    const b = new THREE.Mesh(borderEWGeo, materials.woodWarm);
    b.position.set(bx, 0.2, 0);
    agriGroup.add(b);
  });

  // Raised Soil & Leafy Vegetable Beds on West side of Agricultural Plot
  const soilMat = regMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.95 }));
  const bedFrameGeo = regGeo(new THREE.BoxGeometry(4.4, 0.34, 2.2));
  const soilGeo = regGeo(new THREE.BoxGeometry(4.1, 0.12, 1.9));
  const vegGeo = regGeo(new THREE.DodecahedronGeometry(0.26, 0));
  [-5.8, -2.2, 1.4, 5.0].forEach((bz) => {
    const frame = new THREE.Mesh(bedFrameGeo, materials.woodWarm);
    frame.position.set(-3.4, 0.22, bz);
    const soil = new THREE.Mesh(soilGeo, soilMat);
    soil.position.set(-3.4, 0.36, bz);
    agriGroup.add(frame, soil);
    for (let vx = -1.4; vx <= 1.4; vx += 0.9) {
      for (let vz = -0.45; vz <= 0.45; vz += 0.9) {
        const veg = new THREE.Mesh(vegGeo, materials.lawnGrass);
        veg.position.set(-3.4 + vx, 0.56, bz + vz);
        agriGroup.add(veg);
      }
    }
  });

  // Cute Low-Poly Banana Trees (ต้นกล้วย) with broad arching fronds & banana bunches
  const bananaStemMat = regMat(new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85 }));
  const bananaLeafMat = regMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72, flatShading: true }));
  const bananaBunchMat = regMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }));
  const blossomMat = regMat(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 }));

  const bStemGeo = regGeo(new THREE.CylinderGeometry(0.15, 0.24, 2.5, 7));
  const bLeafGeo = regGeo(new THREE.BoxGeometry(0.54, 0.06, 2.1));
  bLeafGeo.translate(0, 0, 1.05);
  const bBunchGeo = regGeo(new THREE.CylinderGeometry(0.16, 0.12, 0.55, 7));
  const bBlossomGeo = regGeo(new THREE.ConeGeometry(0.12, 0.28, 6));

  const bananaCoords: [number, number, number][] = [
    [1.6, -6.6, 1.0],
    [4.4, -6.2, 1.12],
    [1.4, -2.8, 0.95],
    [4.6, -2.5, 1.05],
    [1.7, 1.0, 1.1],
    [4.5, 1.3, 0.92],
    [1.5, 4.8, 1.04],
    [4.4, 5.2, 1.08],
    [3.0, 7.3, 0.96],
  ];

  bananaCoords.forEach(([bx, bz, sc], treeIdx) => {
    const bTree = new THREE.Group();
    bTree.position.set(bx, 0.12, bz);
    bTree.scale.setScalar(sc);

    const stem = new THREE.Mesh(bStemGeo, bananaStemMat);
    stem.position.y = 1.25;
    bTree.add(stem);

    const leafCount = 7;
    for (let li = 0; li < leafCount; li++) {
      const leafPivot = new THREE.Group();
      leafPivot.position.y = 2.38 + (li % 2) * 0.14;
      leafPivot.rotation.y = (li / leafCount) * Math.PI * 2 + treeIdx * 0.4;
      leafPivot.rotation.x = 0.25 + (li % 3) * 0.16;
      const leaf = new THREE.Mesh(bLeafGeo, bananaLeafMat);
      leafPivot.add(leaf);
      bTree.add(leafPivot);
    }

    // Hanging banana bunch + maroon blossom (หัวปลี)
    const bunch = new THREE.Mesh(bBunchGeo, bananaBunchMat);
    bunch.position.set(0.32, 1.9, 0.18);
    bunch.rotation.z = -0.25;
    const blossom = new THREE.Mesh(bBlossomGeo, blossomMat);
    blossom.position.set(0.38, 1.52, 0.22);
    blossom.rotation.x = Math.PI;
    bTree.add(bunch, blossom);

    agriGroup.add(bTree);
  });

  // Garden watering tank
  const waterTank = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.7, 0.7, 1.5, 10)), materials.roofSkyBlue);
  waterTank.position.set(-4.8, 0.9, 7.6);
  agriGroup.add(waterTank);

  addShadow(agriGroup);
  tagLandmark(agriGroup, 'agri-garden');
  clickableTargets.push(agriGroup);
  root.add(agriGroup);

  // =========================================================================
  // 5. MULTI-PURPOSE DOME HALL (RED ROOF) WITH FOOTBALL PITCH + STAGE-SIDE BASKETBALL
  // (ใต้โดมเป็นสนามฟุตบอล และสนามบาส สนามบาสอยู่ฝั่งเวที)
  // =========================================================================
  const domeGroup = new THREE.Group();
  domeGroup.position.set(20.8, 0, 10.0);
  domeGroup.rotation.y = Math.PI / 2;
  addContactShadow(domeGroup, 26, 24, 0.03);

  const domeBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(23.2, 0.35, 21.2)), materials.concreteSlab);
  domeBase.position.y = 0.175;
  domeGroup.add(domeBase);

  // West Half (local z = -5.1, away from stage): Football Pitch (สนามฟุตบอล)
  const footballMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.footballPitch,
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  const footballMesh = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(17.6, 9.2)), footballMat);
  footballMesh.rotation.x = -Math.PI / 2;
  footballMesh.position.set(0.4, 0.37, -5.1);
  footballMesh.receiveShadow = true;
  domeGroup.add(footballMesh);

  // 2 White 3D Football Goals on the Football Pitch
  const buildGoal = (gx: number, faceDir: 1 | -1) => {
    const gg = new THREE.Group();
    gg.position.set(gx, 0.36, -5.1);
    const postGeo = regGeo(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6));
    [-1.25, 1.25].forEach((gz) => {
      const post = new THREE.Mesh(postGeo, materials.whiteTrim);
      post.position.set(0, 0.75, gz);
      const backPost = new THREE.Mesh(postGeo, materials.whiteTrim);
      backPost.position.set(-faceDir * 0.75, 0.7, gz);
      const topSide = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.8, 0.08, 0.08)), materials.whiteTrim);
      topSide.position.set(-faceDir * 0.38, 1.46, gz);
      gg.add(post, backPost, topSide);
    });
    const crossbar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.1, 0.1, 2.6)), materials.whiteTrim);
    crossbar.position.set(0, 1.5, 0);
    const netMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    const netBack = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(2.5, 1.4)), netMat);
    netBack.rotation.y = Math.PI / 2;
    netBack.position.set(-faceDir * 0.75, 0.72, 0);
    gg.add(crossbar, netBack);
    return gg;
  };
  domeGroup.add(buildGoal(-8.0, 1), buildGoal(8.8, -1));

  // East Half (local z = +5.1, Stage Side!): Basketball Court (สนามบาสอยู่ฝั่งเวที)
  const domeBballMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.basketballCourt,
      roughness: 0.62,
      metalness: 0.04,
    })
  );
  const domeBballMesh = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(9.2, 17.6)), domeBballMat);
  domeBballMesh.rotation.x = -Math.PI / 2;
  domeBballMesh.rotation.z = Math.PI / 2;
  domeBballMesh.position.set(0.4, 0.37, 5.1);
  domeBballMesh.receiveShadow = true;
  domeGroup.add(domeBballMesh);

  // 2 3D Basketball Hoops under Dome (Stage Side)
  const buildDomeHoop = (hx: number, faceDir: 1 | -1) => {
    const hg = new THREE.Group();
    hg.position.set(hx, 0.36, 5.1);
    const pole = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.09, 0.11, 3.0, 8)), materials.darkSteel);
    pole.position.y = 1.5;
    const arm = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.85, 0.12, 0.12)), materials.darkSteel);
    arm.position.set(faceDir * 0.4, 2.85, 0);
    const board = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 1.0, 1.55)), materials.backboardGlass);
    board.position.set(faceDir * 0.85, 2.95, 0);
    const rim = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.24, 0.035, 8, 14)), materials.hoopOrange);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(faceDir * 1.12, 2.65, 0);
    hg.add(pole, arm, board, rim);
    return hg;
  };
  domeGroup.add(buildDomeHoop(-8.0, 1), buildDomeHoop(8.8, -1));

  // Dome Columns, White Eaves & Red Arched Roof
  const dColGeo = regGeo(new THREE.CylinderGeometry(0.24, 0.28, 7.2, 8));
  for (let i = -2; i <= 2; i++) {
    const cz = i * 4.5;
    [-10.6, 10.6].forEach((cx) => {
      const col = new THREE.Mesh(dColGeo, materials.roofRoyalBlue);
      col.position.set(cx, 3.8, cz);
      domeGroup.add(col);
    });
  }

  const eaveGeo = regGeo(new THREE.BoxGeometry(0.9, 1.4, 22.0));
  [-10.8, 10.8].forEach((ex) => {
    const eave = new THREE.Mesh(eaveGeo, materials.whiteTrim);
    eave.position.set(ex, 7.5, 0);
    domeGroup.add(eave);
  });

  const domeRoof = new THREE.Mesh(
    regGeo(createExtrudedArchRoof(23.4, 22.2, 5.4, 0.55)),
    materials.roofRed
  );
  domeRoof.position.y = 7.4;
  domeGroup.add(domeRoof);

  const endArchGeo = regGeo(createExtrudedArchRoof(23.6, 0.7, 5.5, 0.75));
  [-11.0, 11.0].forEach((ez) => {
    const endArch = new THREE.Mesh(endArchGeo, materials.roofRed);
    endArch.position.set(0, 7.4, ez);
    domeGroup.add(endArch);
  });

  for (let step = 0; step < 3; step++) {
    const bleacher = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.6, 0.42 + step * 0.38, 16)),
      materials.benchBlue
    );
    bleacher.position.set(-9.9 + step * 0.6, 0.55 + step * 0.19, 0);
    domeGroup.add(bleacher);
  }

  const dBulbGeo = regGeo(new THREE.SphereGeometry(0.42, 10, 10));
  [-4.8, 4.8].forEach((lz) => {
    const bulb = new THREE.Mesh(dBulbGeo, materials.floodlightGlow);
    bulb.position.set(0, 11.4, lz);
    domeGroup.add(bulb);
  });
  const dLight = new THREE.PointLight(0xffe8b0, 0, 38, 1.5);
  dLight.position.set(0, 10.7, 0);
  domeGroup.add(dLight);
  nightRig.domeLights.push(dLight);

  // 4 Grandstands along the Road-Facing Side of the Dome (เพิ่มสแตนข้างโดม ฝั่งถนน 4 สแตน)
  // Note: inside domeGroup (rotation.y = +PI/2), local -X points toward +Z (road side!)
  const roadStandColors = [
    materials.benchBlue,
    materials.benchOrange,
    materials.roofSkyBlue,
    materials.benchBlue,
  ];
  const standBaseGeo = regGeo(new THREE.BoxGeometry(2.8, 0.24, 4.4));
  const standCheekGeo = regGeo(new THREE.BoxGeometry(2.6, 1.75, 0.14));
  const standRailGeo = regGeo(new THREE.BoxGeometry(0.12, 0.7, 4.4));
  const standPostGeo = regGeo(new THREE.CylinderGeometry(0.06, 0.07, 2.8, 6));
  const standRoofGeo = regGeo(new THREE.BoxGeometry(3.0, 0.14, 4.6));

  [-7.8, -2.6, 2.6, 7.8].forEach((sz, standIdx) => {
    const sg = new THREE.Group();
    // Place just outside the road-facing side (-X local -> world z = 22.8)
    sg.position.set(-12.8, 0, sz);

    const sBase = new THREE.Mesh(standBaseGeo, materials.concreteSlab);
    sBase.position.y = 0.12;
    sg.add(sBase);

    // 4 stepped seating tiers facing +X (inward toward the dome)
    for (let tier = 0; tier < 4; tier++) {
      const seat = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.62, 0.36 + tier * 0.38, 4.15)),
        roadStandColors[standIdx]
      );
      seat.position.set(0.95 - tier * 0.62, 0.42 + tier * 0.19, 0);
      sg.add(seat);
    }

    // Crisp white side cheeks & rear road-side safety rail + shade canopy
    [-2.15, 2.15].forEach((cz) => {
      const cheek = new THREE.Mesh(standCheekGeo, materials.whiteTrim);
      cheek.position.set(0, 1.0, cz);
      const post = new THREE.Mesh(standPostGeo, materials.darkSteel);
      post.position.set(-1.1, 1.65, cz);
      sg.add(cheek, post);
    });
    const rearRail = new THREE.Mesh(standRailGeo, materials.whiteTrim);
    rearRail.position.set(-1.25, 2.15, 0);
    const canopy = new THREE.Mesh(standRoofGeo, materials.roofGreen);
    canopy.rotation.z = -0.14;
    canopy.position.set(-0.05, 3.1, 0);
    sg.add(rearRail, canopy);

    domeGroup.add(sg);
  });

  addShadow(domeGroup);
  tagLandmark(domeGroup, 'dome-hall');
  clickableTargets.push(domeGroup);
  root.add(domeGroup);

  // =========================================================================
  // 5B. STAGE WITH GLOWING LED SCREEN FACING TOWARD THE DOME (หันเวทีมาทางโดม -X)
  // =========================================================================
  const stageGroup = new THREE.Group();
  stageGroup.position.set(34.5, 0, 10);
  stageGroup.rotation.y = Math.PI;
  addContactShadow(stageGroup, 6.8, 13.5, 0.03);

  const stageBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.6, 1.05, 11.2)), materials.concreteSlab);
  stageBase.position.y = 0.525;
  const stageFloor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.5, 0.14, 11.0)), materials.woodWarm);
  stageFloor.position.y = 1.1;
  const stageApron = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.18, 1.05, 11.24)), materials.roofRoyalBlue);
  stageApron.position.set(2.32, 0.54, 0);
  const stageGoldTrim = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.22, 0.16, 11.28)), materials.goldAccent);
  stageGoldTrim.position.set(2.33, 1.05, 0);
  stageGroup.add(stageBase, stageFloor, stageApron, stageGoldTrim);

  const stepGeo = regGeo(new THREE.BoxGeometry(1.6, 0.34, 1.2));
  [-6.1, 6.1].forEach((sz) => {
    for (let st = 0; st < 3; st++) {
      const step = new THREE.Mesh(stepGeo, materials.whiteTrim);
      step.position.set(0.4, 0.17 + st * 0.34, sz > 0 ? sz - st * 0.25 : sz + st * 0.25);
      stageGroup.add(step);
    }
  });

  const trussPoleGeo = regGeo(new THREE.BoxGeometry(0.28, 6.2, 0.28));
  [-4.4, 4.4].forEach((tz) => {
    const tPole = new THREE.Mesh(trussPoleGeo, materials.darkSteel);
    tPole.position.set(-1.3, 4.1, tz);
    stageGroup.add(tPole);
  });
  const trussTop = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.35, 0.35, 9.4)), materials.darkSteel);
  trussTop.position.set(-1.3, 7.15, 0);
  const stageCanopy = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.4, 0.22, 10.6)), materials.roofRoyalBlue);
  stageCanopy.position.set(0.1, 7.35, 0);
  stageGroup.add(trussTop, stageCanopy);

  const ledBacking = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.28, 3.65, 7.2)), materials.darkSteel);
  ledBacking.position.set(-1.05, 4.0, 0);
  stageGroup.add(ledBacking);

  const ledScreenMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.stageLedScreen,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: textures.stageLedScreen,
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.08,
    })
  );
  nightRig.ledMat = ledScreenMat;

  const ledDisplay = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(6.8, 3.35)), ledScreenMat);
  ledDisplay.rotation.y = Math.PI / 2;
  ledDisplay.position.set(-0.88, 4.0, 0);
  stageGroup.add(ledDisplay);

  const spkGeo = regGeo(new THREE.BoxGeometry(0.7, 1.3, 0.8));
  [-4.1, 4.1].forEach((sz) => {
    const spk = new THREE.Mesh(spkGeo, materials.darkSteel);
    spk.position.set(-0.8, 1.85, sz);
    stageGroup.add(spk);
  });

  const podium = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.65, 1.15, 0.75)), materials.woodWarm);
  podium.position.set(1.25, 1.72, 0);
  stageGroup.add(podium);

  const planterGeo = regGeo(new THREE.BoxGeometry(0.55, 0.45, 1.6));
  const bushGeo = regGeo(new THREE.DodecahedronGeometry(0.32, 0));
  [-3.8, -1.8, 1.8, 3.8].forEach((pz) => {
    const pl = new THREE.Mesh(planterGeo, materials.terracotta);
    pl.position.set(2.05, 1.35, pz);
    const bush = new THREE.Mesh(bushGeo, materials.lawnGrass);
    bush.position.set(2.05, 1.72, pz);
    stageGroup.add(pl, bush);
  });

  const stSpotGeo = regGeo(new THREE.CylinderGeometry(0.14, 0.2, 0.35, 8));
  [-2.5, 0, 2.5].forEach((sz) => {
    const spot = new THREE.Mesh(stSpotGeo, materials.floodlightGlow);
    spot.rotation.z = -0.35;
    spot.position.set(1.3, 7.1, sz);
    stageGroup.add(spot);
  });
  const sLight = new THREE.PointLight(0xfff0c2, 0, 28, 1.55);
  sLight.position.set(1.6, 6.2, 0);
  stageGroup.add(sLight);
  nightRig.stageLights.push(sLight);

  addShadow(stageGroup);
  tagLandmark(stageGroup, 'dome-stage');
  clickableTargets.push(stageGroup);
  root.add(stageGroup);

  // Small Sound & LED Control Booth right beside the LED Stage (ป้อมเล็กๆ ข้างเวทีจอ LED)
  const boothGroup = new THREE.Group();
  boothGroup.position.set(34.8, 0, 0.2);
  addContactShadow(boothGroup, 4.0, 4.0, 0.03);

  const btBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.2, 0.24, 3.2)), materials.concreteSlab);
  btBase.position.y = 0.12;
  const btLower = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.6, 1.12, 2.6)), materials.buildingWallOrange);
  btLower.position.y = 0.24 + 0.56;
  const btUpperCore = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.56, 1.1, 2.56)), materials.creamWall);
  btUpperCore.position.y = 0.24 + 1.12 + 0.55;
  const btBand = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.68, 0.12, 2.68)), materials.whiteTrim);
  btBand.position.y = 0.24 + 1.12;

  // Observation glass windows facing the dome (-X) and stage (+Z)
  const btWinMat = materials.windowCoolOffice;
  const btWinStage = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.9, 0.82, 0.1)), btWinMat);
  btWinStage.position.set(0, 1.88, 1.29);
  const btWinDome = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.1, 0.82, 1.9)), btWinMat);
  btWinDome.position.set(-1.29, 1.88, 0);
  const btWinMullV = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.86, 0.14)), materials.darkSteel);
  btWinMullV.position.set(0, 1.88, 1.29);
  const btWinMullD = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.14, 0.86, 0.08)), materials.darkSteel);
  btWinMullD.position.set(-1.29, 1.88, 0);

  // Small door on East (+X) side
  const btDoor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.1, 1.95, 0.92)), materials.roofRoyalBlue);
  btDoor.position.set(1.31, 0.24 + 0.975, 0.25);
  const btKnob = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.06, 8, 8)), materials.goldAccent);
  btKnob.position.set(1.38, 1.16, -0.04);

  // Tiny operator console shelf & mini glowing LED screen facing outward under stage window
  const btShelf = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.8, 0.08, 0.42)), materials.darkSteel);
  btShelf.position.set(0, 1.42, 1.46);
  const btMiniLed = new THREE.Mesh(
    regGeo(new THREE.PlaneGeometry(1.25, 0.62)),
    ledScreenMat
  );
  btMiniLed.position.set(0, 2.92, 1.69);
  const btMiniLedBack = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.38, 0.74, 0.1)), materials.darkSteel);
  btMiniLedBack.position.set(0, 2.92, 1.63);

  // Cantilevered royal-blue roof with crisp white fascia trim
  const btRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.45, 0.2, 3.45)), materials.roofRoyalBlue);
  btRoof.position.set(0, 2.56, 0);
  btRoof.rotation.x = 0.06;
  const btFascia = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.52, 0.14, 3.52)), materials.whiteTrim);
  btFascia.position.set(0, 2.48, 0);
  btFascia.rotation.x = 0.06;

  boothGroup.add(
    btBase,
    btLower,
    btUpperCore,
    btBand,
    btWinStage,
    btWinDome,
    btWinMullV,
    btWinMullD,
    btDoor,
    btKnob,
    btShelf,
    btMiniLedBack,
    btMiniLed,
    btRoof,
    btFascia
  );

  addShadow(boothGroup);
  tagLandmark(boothGroup, 'dome-stage');
  clickableTargets.push(boothGroup);
  root.add(boothGroup);

  // =========================================================================
  // 6. SMALLER BOXING RING RIGHT BESIDE STAGE (เวทีมวยอยู่ข้างเวที)
  // =========================================================================
  const boxingGroup = new THREE.Group();
  boxingGroup.position.set(35.2, 0, 20.4);
  boxingGroup.scale.setScalar(0.64);
  addContactShadow(boxingGroup, 10.0, 10.0, 0.03);

  const bxPad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(9.0, 0.3, 9.0)), materials.concreteSlab);
  bxPad.position.y = 0.15;
  boxingGroup.add(bxPad);

  const bxColGeo = regGeo(new THREE.CylinderGeometry(0.14, 0.16, 5.4, 8));
  [
    [-4.0, -4.0],
    [4.0, -4.0],
    [-4.0, 4.0],
    [4.0, 4.0],
  ].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(bxColGeo, materials.darkSteel);
    col.position.set(cx, 2.8, cz);
    boxingGroup.add(col);
  });

  const bxRoof = new THREE.Mesh(regGeo(new THREE.ConeGeometry(6.8, 2.2, 4)), materials.roofCoral);
  bxRoof.rotation.y = Math.PI / 4;
  bxRoof.position.y = 6.5;
  boxingGroup.add(bxRoof);

  const ringBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(6.0, 0.85, 6.0)), materials.darkSteel);
  ringBase.position.y = 0.72;
  const ringMat = new THREE.Mesh(regGeo(new THREE.BoxGeometry(5.6, 0.14, 5.6)), materials.ringCanvas);
  ringMat.position.y = 1.2;
  boxingGroup.add(ringBase, ringMat);

  const cornerSpecs: [number, number, THREE.Material][] = [
    [-2.5, -2.5, materials.ropeRed],
    [2.5, 2.5, materials.ropeBlue],
    [-2.5, 2.5, materials.ropeWhite],
    [2.5, -2.5, materials.ropeWhite],
  ];
  const cornerGeo = regGeo(new THREE.CylinderGeometry(0.14, 0.14, 1.45, 8));
  cornerSpecs.forEach(([px, pz, mat]) => {
    const cp = new THREE.Mesh(cornerGeo, mat);
    cp.position.set(px, 1.95, pz);
    boxingGroup.add(cp);
  });

  const ropeMaterials = [materials.ropeRed, materials.ropeWhite, materials.ropeBlue];
  const ropeBarGeo = regGeo(new THREE.CylinderGeometry(0.035, 0.035, 5.0, 6));
  ropeMaterials.forEach((rMat, tier) => {
    const ry = 1.65 + tier * 0.36;
    [-2.5, 2.5].forEach((rz) => {
      const rFB = new THREE.Mesh(ropeBarGeo, rMat);
      rFB.rotation.z = Math.PI / 2;
      rFB.position.set(0, ry, rz);
      boxingGroup.add(rFB);
    });
    [-2.5, 2.5].forEach((rx) => {
      const rLR = new THREE.Mesh(ropeBarGeo, rMat);
      rLR.rotation.x = Math.PI / 2;
      rLR.position.set(rx, ry, 0);
      boxingGroup.add(rLR);
    });
  });

  const ringBulb = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.55, 0.75, 0.4, 8)), materials.floodlightGlow);
  ringBulb.position.y = 5.2;
  boxingGroup.add(ringBulb);

  addShadow(boxingGroup);
  tagLandmark(boxingGroup, 'boxing-ring');
  clickableTargets.push(boxingGroup);
  root.add(boxingGroup);

  // =========================================================================
  // 7. CANTEENS (โรงอาหารฝั่งขวา และ โรงอาหารฝั่งอาคารพละใกล้กำแพง)
  // =========================================================================
  const createCanteen = (
    id: string,
    x: number,
    z: number,
    width: number,
    depth: number,
    roofMat: THREE.Material,
    rotateY = 0
  ) => {
    const cg = new THREE.Group();
    cg.position.set(x, 0, z);
    cg.rotation.y = rotateY;
    addContactShadow(cg, width + 2, depth + 2, 0.03);

    const floor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(width, 0.32, depth)), materials.concreteSlab);
    floor.position.y = 0.16;
    cg.add(floor);

    const stallWall = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width - 0.6, 3.3, 1.8)),
      materials.buildingWallOrange
    );
    stallWall.position.set(0, 1.95, -depth / 2 + 1.1);
    cg.add(stallWall);

    const counter = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(width - 0.8, 0.95, 0.8)),
      materials.terracotta
    );
    counter.position.set(0, 0.78, -depth / 2 + 2.3);
    cg.add(counter);

    const colGeoC = regGeo(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8));
    const colSteps = width > 24 ? [-2, -1, 0, 1, 2] : [-1, 0, 1];
    const maxColIdx = colSteps[colSteps.length - 1];
    colSteps.forEach((ix) => {
      for (let iz = -1; iz <= 1; iz += 2) {
        const col = new THREE.Mesh(colGeoC, materials.whiteTrim);
        col.position.set((ix / maxColIdx) * (width / 2 - 0.6), 2.1, iz * (depth / 2 - 0.6));
        cg.add(col);
      }
    });

    const roof = new THREE.Mesh(
      regGeo(createExtrudedArchRoof(depth + 1.6, width + 1.6, 2.6, 0.36)),
      roofMat
    );
    roof.rotation.y = Math.PI / 2;
    roof.position.y = 3.82;
    cg.add(roof);

    const canteenArchTrimGeo = regGeo(createExtrudedArchRoof(depth + 1.68, 0.4, 2.65, 0.42));
    [-(width / 2 + 0.65), width / 2 + 0.65].forEach((tx) => {
      const trim = new THREE.Mesh(canteenArchTrimGeo, materials.whiteTrim);
      trim.rotation.y = Math.PI / 2;
      trim.position.set(tx, 3.82, 0);
      cg.add(trim);
    });

    const canteenEaveGeo = regGeo(new THREE.BoxGeometry(width + 1.7, 0.2, 0.35));
    [-(depth / 2 + 0.72), depth / 2 + 0.72].forEach((ez) => {
      const eave = new THREE.Mesh(canteenEaveGeo, materials.whiteTrim);
      eave.position.set(0, 3.88, ez);
      cg.add(eave);
    });

    const tableGeo = regGeo(new THREE.BoxGeometry(2.1, 0.14, 0.9));
    const tableLegGeo = regGeo(new THREE.BoxGeometry(0.12, 0.65, 0.7));
    const rows = Math.max(2, Math.floor((depth - 4) / 3.2));
    const cols = Math.max(2, Math.floor((width - 2) / 3.4));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tx = -((cols - 1) * 3.1) / 2 + c * 3.1;
        const tz = -depth / 2 + 4.2 + r * 3.0;
        const tMat = (r + c) % 2 === 0 ? materials.benchOrange : materials.benchBlue;
        const top = new THREE.Mesh(tableGeo, tMat);
        top.position.set(tx, 0.92, tz);
        const leg = new THREE.Mesh(tableLegGeo, materials.darkSteel);
        leg.position.set(tx, 0.58, tz);
        cg.add(top, leg);
      }
    }

    const pBulbGeo = regGeo(new THREE.SphereGeometry(0.26, 8, 8));
    const bulbOffsets = width > 24 ? [-width * 0.34, 0, width * 0.34] : [-width * 0.25, width * 0.25];
    bulbOffsets.forEach((lx) => {
      const bulb = new THREE.Mesh(pBulbGeo, materials.lampBulbGlow);
      bulb.position.set(lx, 3.55, 0);
      cg.add(bulb);
    });
    const cLight = new THREE.PointLight(0xffcf7a, 0, 34, 1.6);
    cLight.position.set(0, 3.4, 0.5);
    cg.add(cLight);
    nightRig.canteenLights.push(cLight);

    addShadow(cg);
    tagLandmark(cg, id);
    clickableTargets.push(cg);
    root.add(cg);
  };

  // Extended Right Canteen running all the way to the front road fence (ยาวมาถึงรั้วติดถนน)
  createCanteen('canteen-right', 46.5, 14.2, 36.8, 9.0, materials.roofRoyalBlue, -Math.PI / 2);
  // Left Canteen flush to front road fence
  createCanteen('canteen-left', -36.5, 26.8, 12.0, 11.8, materials.roofTeal, Math.PI);

  // =========================================================================
  // 7B. RESTROOMS BESIDE BOTH 4-STORY BUILDINGS (ห้องน้ำข้างตึก 4 ชั้น ฝั่งขวาและฝั่งซ้าย)
  // =========================================================================
  const createStudentRestrooms = (landmarkId: string, rx: number, rz: number) => {
    const rg = new THREE.Group();
    rg.position.set(rx, 0, rz);
    addContactShadow(rg, 9.2, 6.6, 0.03);

    const rrBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(8.2, 0.35, 5.4)), materials.concreteSlab);
    rrBase.position.y = 0.175;
    const rrBody = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.6, 3.1, 4.8)), materials.buildingWallOrange);
    rrBody.position.y = 0.35 + 1.55;
    const rrRoof = new THREE.Mesh(
      regGeo(createGableRoofGeometry(5.6, 8.4, 1.65)),
      materials.roofRoyalBlue
    );
    rrRoof.rotation.y = Math.PI / 2;
    rrRoof.position.y = 3.45;
    rg.add(rrBase, rrBody, rrRoof);

    // Male (Blue) & Female (Coral) Doors + Ventilation Louver Slats facing front walkway (+Z)
    const rrDoorM = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.1, 2.1, 0.18)), materials.roofSkyBlue);
    rrDoorM.position.set(-1.6, 1.4, 2.42);
    const rrDoorF = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.1, 2.1, 0.18)), materials.roofCoral);
    rrDoorF.position.set(1.6, 1.4, 2.42);
    const rrLouver = new THREE.Mesh(regGeo(new THREE.BoxGeometry(5.8, 0.45, 0.16)), materials.darkSteel);
    rrLouver.position.set(0, 2.95, 2.42);
    // Washbasin counter outside
    const rrSink = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.2, 0.85, 0.6)), materials.whiteTrim);
    rrSink.position.set(0, 0.78, 2.65);
    rg.add(rrDoorM, rrDoorF, rrLouver, rrSink);

    addShadow(rg);
    tagLandmark(rg, landmarkId);
    clickableTargets.push(rg);
    root.add(rg);
  };

  // Right restrooms beside right 4-story wing & canteen
  createStudentRestrooms('restrooms', 45.2, -10.8);
  // Left restrooms beside left 4-story wing (ห้องน้ำข้างอาคาร 4 ชั้น ฝั่งซ้าย)
  createStudentRestrooms('restrooms-left', -57.6, -13.6);

  // =========================================================================
  // 8. SIX-STORY BUILDING NEXT TO LEFT CANTEEN + RIGHT-SIDE ELEVATOR SHAFT
  // (เลื่อนตึก 6 ชั้นมาอยู่ข้างโรงอาหาร และเพิ่มช่องลิฟท์ด้านขวาของตึก)
  // =========================================================================
  const bldg6F = new THREE.Group();
  bldg6F.position.set(-20.5, 0, 24.5);
  addContactShadow(bldg6F, 21, 14, 0.03);

  const b6W = 14.5;
  const b6D = 10.5;
  const floorH = 3.3;
  const b6H = floorH * 6; // 19.8m
  const b6CorrD = 2.05;

  const b6Plinth = new THREE.Mesh(regGeo(new THREE.BoxGeometry(b6W + 1.0, 0.5, b6D + 1.0)), materials.concreteSlab);
  b6Plinth.position.y = 0.25;
  bldg6F.add(b6Plinth);

  // Road-side ground floor corridor walkway (ระเบียงทางเดินชั้น 1 ฝั่งถนน)
  const b6GroundWalk = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(b6W + 0.8, 0.48, b6CorrD + 0.2)),
    materials.sidewalkTile
  );
  b6GroundWalk.position.set(0, 0.24, b6D / 2 + b6CorrD / 2);
  bldg6F.add(b6GroundWalk);

  const b6Body = new THREE.Mesh(regGeo(new THREE.BoxGeometry(b6W, b6H, b6D)), materials.buildingWallOrange);
  b6Body.position.y = 0.5 + b6H / 2;
  bldg6F.add(b6Body);

  const bandGeo6 = regGeo(new THREE.BoxGeometry(b6W + 0.7, 0.34, b6D + 0.7));
  const b6BalconyGeo = regGeo(new THREE.BoxGeometry(b6W + 0.5, 0.24, b6CorrD + 0.1));
  const b6ParapetGeo = regGeo(new THREE.BoxGeometry(b6W + 0.3, 0.62, 0.16));
  const b6CapGeo = regGeo(new THREE.BoxGeometry(b6W + 0.36, 0.1, 0.22));
  const b6RailGeo = regGeo(new THREE.BoxGeometry(b6W + 0.3, 0.07, 0.07));
  const b6BalGeo = regGeo(new THREE.BoxGeometry(0.08, 0.36, 0.08));

  for (let fl = 1; fl <= 6; fl++) {
    const ly = 0.5 + fl * floorH;
    const band = new THREE.Mesh(bandGeo6, fl === 6 ? materials.roofRoyalBlue : materials.whiteTrim);
    band.position.y = ly;
    bldg6F.add(band);

    if (fl < 6) {
      // 6-Story Classroom Corridor Balconies on road-facing side (+Z) (ระเบียงทางเดินหน้าห้องฝั่งถนน)
      const deck = new THREE.Mesh(b6BalconyGeo, materials.concreteSlab);
      deck.position.set(0, ly, b6D / 2 + b6CorrD / 2);
      const pWall = new THREE.Mesh(b6ParapetGeo, materials.creamWall);
      pWall.position.set(0, ly + 0.43, b6D / 2 + b6CorrD - 0.1);
      const pCap = new THREE.Mesh(b6CapGeo, materials.whiteTrim);
      pCap.position.set(0, ly + 0.78, b6D / 2 + b6CorrD - 0.1);
      const rail = new THREE.Mesh(b6RailGeo, materials.darkSteel);
      rail.position.set(0, ly + 1.1, b6D / 2 + b6CorrD - 0.1);
      bldg6F.add(deck, pWall, pCap, rail);

      for (let bi = 0; bi <= 6; bi++) {
        const bx = -b6W / 2 + 0.5 + (bi * (b6W - 1.0)) / 6;
        const bal = new THREE.Mesh(b6BalGeo, materials.darkSteel);
        bal.position.set(bx, ly + 0.94, b6D / 2 + b6CorrD - 0.1);
        bldg6F.add(bal);
      }
    }
  }

  // Corridor Columns along road-facing outer edge (+Z) & 6th-floor overhang canopy
  const b6ColGeo = regGeo(new THREE.BoxGeometry(0.42, b6H, 0.42));
  for (let i = 0; i <= 3; i++) {
    const cx = -b6W / 2 + 0.85 + (i * (b6W - 1.7)) / 3;
    const col = new THREE.Mesh(b6ColGeo, materials.buildingAccentOrange);
    col.position.set(cx, 0.5 + b6H / 2, b6D / 2 + b6CorrD - 0.14);
    bldg6F.add(col);
  }
  const b6TopCorrRoof = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(b6W + 1.1, 0.24, b6CorrD + 0.3)),
    materials.roofRoyalBlue
  );
  b6TopCorrRoof.position.set(0, 0.5 + b6H + 0.15, b6D / 2 + b6CorrD / 2 + 0.05);
  bldg6F.add(b6TopCorrRoof);

  // Entrance Canopy Porch on Campus-side (-Z) rear doorway
  const b6Canopy = new THREE.Mesh(regGeo(new THREE.BoxGeometry(5.2, 0.3, 1.8)), materials.roofRoyalBlue);
  b6Canopy.position.set(0, 3.4, -b6D / 2 - 0.9);
  bldg6F.add(b6Canopy);

  // 6 Floors of Windows & Road-Side Corridor Classroom Doors
  const win6Geo = regGeo(new THREE.BoxGeometry(1.65, 1.55, 0.2));
  const door6Geo = regGeo(new THREE.BoxGeometry(0.9, 1.95, 0.16));
  for (let fl = 0; fl < 6; fl++) {
    const wy = 0.5 + fl * floorH + 1.7;
    const dy = 0.5 + fl * floorH + 1.02;
    [-4.8, -1.8, 1.2, 4.2].forEach((wx, idx) => {
      const wMat = (fl + idx) % 2 === 0 ? materials.windowWarmA : materials.windowWarmB;
      const wF = new THREE.Mesh(win6Geo, wMat);
      wF.position.set(wx, wy, b6D / 2 + 0.05);
      bldg6F.add(wF);

      if (idx % 2 === 0) {
        const dF = new THREE.Mesh(door6Geo, materials.woodWarm);
        dF.position.set(wx + 1.45, dy, b6D / 2 + 0.05);
        bldg6F.add(dF);
      }

      const wB = new THREE.Mesh(win6Geo, wMat);
      wB.position.set(wx, wy, -b6D / 2 - 0.05);
      bldg6F.add(wB);
    });
    // Left side windows
    [-2.8, 2.8].forEach((wz, idx) => {
      const wMat = (fl + idx) % 2 === 0 ? materials.windowWarmB : materials.windowWarmA;
      const wS = new THREE.Mesh(win6Geo, wMat);
      wS.rotation.y = Math.PI / 2;
      wS.position.set(-b6W / 2 - 0.05, wy, wz);
      bldg6F.add(wS);
    });
  }

  const roofCap6 = new THREE.Mesh(
    regGeo(createGableRoofGeometry(b6D + 1.2, b6W + 1.2, 2.3)),
    materials.roofRoyalBlue
  );
  roofCap6.rotation.y = Math.PI / 2;
  roofCap6.position.y = 0.5 + b6H + 0.2;
  bldg6F.add(roofCap6);

  const tankGeo = regGeo(new THREE.CylinderGeometry(0.7, 0.7, 1.7, 10));
  [-4.5, -2.7].forEach((tx) => {
    const tank = new THREE.Mesh(tankGeo, materials.silverMetal);
    tank.position.set(tx, 0.5 + b6H + 1.2, -2.5);
    bldg6F.add(tank);
  });

  // =========================================================================
  // ELEVATOR SHAFT TOWER AT ROAD-SIDE CORNER OF 6F BUILDING & BALCONY
  // (ย้ายช่องลิฟท์ตึก 6 ชั้นมาอยู่มุมตึกฝั่งถนน เชื่อมต่อระเบียงฝั่งถนน)
  // =========================================================================
  const elevGroup = new THREE.Group();
  const elevW = 3.0;
  const elevD = 3.6;
  const elevH = b6H + 2.6; // Rises cleanly above the 6th floor for machine room
  elevGroup.position.set(b6W / 2 + elevW / 2 - 0.05, 0, b6D / 2 + b6CorrD - elevD / 2);

  const elevPlinth = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(elevW + 0.4, 0.5, elevD + 0.4)),
    materials.concreteSlab
  );
  elevPlinth.position.y = 0.25;
  elevGroup.add(elevPlinth);

  // Main shaft structure in sleek slate-steel & light concrete framing
  const elevCore = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(elevW, elevH, elevD)),
    materials.darkSteel
  );
  elevCore.position.y = 0.5 + elevH / 2;
  elevGroup.add(elevCore);

  // Outer Vertical Frame Pillars & Floor Rings on Shaft
  const elevCornerGeo = regGeo(new THREE.BoxGeometry(0.32, elevH + 0.2, 0.32));
  [
    [-elevW / 2 + 0.14, -elevD / 2 + 0.14],
    [elevW / 2 - 0.14, -elevD / 2 + 0.14],
    [-elevW / 2 + 0.14, elevD / 2 - 0.14],
    [elevW / 2 - 0.14, elevD / 2 - 0.14],
  ].forEach(([cx, cz]) => {
    const cP = new THREE.Mesh(elevCornerGeo, materials.silverMetal);
    cP.position.set(cx, 0.5 + elevH / 2, cz);
    elevGroup.add(cP);
  });

  const elevRingGeo = regGeo(new THREE.BoxGeometry(elevW + 0.18, 0.24, elevD + 0.18));
  for (let fl = 1; fl <= 6; fl++) {
    const ring = new THREE.Mesh(elevRingGeo, materials.whiteTrim);
    ring.position.y = 0.5 + fl * floorH;
    elevGroup.add(ring);
  }

  // Tall Panoramic Glass Strip along East (+X), North (+Z), and South (-Z) faces of Elevator Shaft
  const glassEast = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.16, b6H - 0.4, 1.7)),
    materials.windowCoolOffice
  );
  glassEast.position.set(elevW / 2 + 0.04, 0.5 + b6H / 2, 0);
  elevGroup.add(glassEast);

  const glassFront = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(1.5, b6H - 0.4, 0.16)),
    materials.windowCoolOffice
  );
  glassFront.position.set(0, 0.5 + b6H / 2, elevD / 2 + 0.04);
  elevGroup.add(glassFront);

  const glassBack = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(1.5, b6H - 0.4, 0.16)),
    materials.windowCoolOffice
  );
  glassBack.position.set(0, 0.5 + b6H / 2, -elevD / 2 - 0.04);
  elevGroup.add(glassBack);

  // Machine Room Cap & Blue Roof Trim on top of Elevator Shaft
  const elevCap = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(elevW + 0.5, 0.45, elevD + 0.5)),
    materials.roofRoyalBlue
  );
  elevCap.position.y = 0.5 + elevH + 0.2;
  elevGroup.add(elevCap);

  bldg6F.add(elevGroup);

  addShadow(bldg6F);
  tagLandmark(bldg6F, 'building-6f');
  clickableTargets.push(bldg6F);
  root.add(bldg6F);

  // =========================================================================
  // 9. OUTDOOR BASKETBALL COURT BESIDE LEFT CANTEEN (ย้ายสนามบาสมาอยู่ข้างโรงอาหาร)
  // =========================================================================
  const courtGroup = new THREE.Group();
  courtGroup.position.set(-47.36, 0, 24.6);

  const courtMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.basketballCourt,
      roughness: 0.65,
      metalness: 0.04,
    })
  );
  const courtSlab = new THREE.Mesh(regGeo(new THREE.BoxGeometry(7.6, 0.16, 15.6)), materials.concreteSlab);
  courtSlab.position.y = 0.08;
  const courtSurface = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(7.1, 15.0)), courtMat);
  courtSurface.rotation.x = -Math.PI / 2;
  courtSurface.position.y = 0.18;
  courtSurface.receiveShadow = true;
  courtGroup.add(courtSlab, courtSurface);

  const buildHoop = (zPos: number, faceDir: 1 | -1) => {
    const hg = new THREE.Group();
    hg.position.set(0, 0.16, zPos);
    const poleH = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.1, 0.12, 3.3, 8)), materials.darkSteel);
    poleH.position.y = 1.65;
    const arm = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.13, 0.13, 1.05)), materials.darkSteel);
    arm.position.set(0, 3.1, faceDir * 0.48);
    const backboard = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(1.75, 1.1, 0.08)),
      materials.backboardGlass
    );
    backboard.position.set(0, 3.2, faceDir * 1.0);
    const rim = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.26, 0.04, 8, 16)), materials.hoopOrange);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 2.86, faceDir * 1.32);
    const net = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.24, 0.15, 0.4, 10, 1, true)),
      materials.whiteTrim
    );
    net.position.set(0, 2.66, faceDir * 1.32);
    hg.add(poleH, arm, backboard, rim, net);
    return hg;
  };
  courtGroup.add(buildHoop(-6.75, 1), buildHoop(6.75, -1));

  const flPoleGeo = regGeo(new THREE.CylinderGeometry(0.075, 0.11, 6.4, 8));
  const flHeadGeo = regGeo(new THREE.BoxGeometry(0.75, 0.3, 0.35));
  [
    [-3.65, -5.4],
    [3.65, -5.4],
    [-3.65, 5.4],
    [3.65, 5.4],
  ].forEach(([fx, fz], idx) => {
    const poleF = new THREE.Mesh(flPoleGeo, materials.darkSteel);
    poleF.position.set(fx, 3.2, fz);
    const headF = new THREE.Mesh(flHeadGeo, materials.floodlightGlow);
    headF.position.set(fx > 0 ? fx - 0.22 : fx + 0.22, 6.4, fz);
    headF.lookAt(0, 1, fz);
    courtGroup.add(poleF, headF);
  });
  const courtMainLight = new THREE.PointLight(0xfff4d4, 0, 34, 1.5);
  courtMainLight.position.set(0, 6.2, 0);
  courtGroup.add(courtMainLight);
  nightRig.courtLights.push(courtMainLight);

  // Player bench at the open North end facing the court
  const courtBenchN = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.2, 0.45, 0.62)), materials.benchOrange);
  courtBenchN.position.set(0, 0.3, -8.25);
  courtGroup.add(courtBenchN);

  addShadow(courtGroup);
  tagLandmark(courtGroup, 'basketball-court');
  clickableTargets.push(courtGroup);
  root.add(courtGroup);

  // =========================================================================
  // 9B. TWO EVENT TENTS REPLACING THE FORMER BASKETBALL COURT
  // (เพิ่มเต้นท์ 2 หลังแทนที่สนามบาสเกตบอลเดิม)
  // =========================================================================
  const tentsGroup = new THREE.Group();
  tentsGroup.position.set(-36.5, 0, 15.2);
  addContactShadow(tentsGroup, 14.4, 7.2, 0.03);

  const tentPad = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(13.8, 0.14, 6.8)),
    materials.concreteSlab
  );
  tentPad.position.y = 0.07;
  tentPad.receiveShadow = true;
  tentsGroup.add(tentPad);

  const canvasBlueMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.72,
      metalness: 0.04,
    })
  );

  // Rotate the connected tent row crosswise (east-west along X)
  const tentsRow = new THREE.Group();
  tentsRow.rotation.y = Math.PI / 2;
  tentsGroup.add(tentsRow);

  const buildEventTent = (tz: number, valanceMat: THREE.Material, isWest: boolean) => {
    const tg = new THREE.Group();
    tg.position.set(0, 0.14, tz);
    const tW = 4.6;
    const tD = 6.6;
    const eaveY = 2.45;

    // Arched blue canvas roof running end-to-end so both tents join seamlessly
    const canopy = new THREE.Mesh(
      regGeo(createExtrudedArchRoof(tW + 0.44, tD + 0.08, 1.15, 0.12)),
      canvasBlueMat
    );
    canopy.position.y = eaveY;
    tg.add(canopy);

    // Colored valance skirt along the long sides & outer gable end (joined end stays open)
    const valSideGeo = regGeo(new THREE.BoxGeometry(0.11, 0.32, tD + 0.12));
    const valEndGeo = regGeo(new THREE.BoxGeometry(tW + 0.48, 0.32, 0.11));
    [-tW / 2 - 0.18, tW / 2 + 0.18].forEach((vx) => {
      const v = new THREE.Mesh(valSideGeo, valanceMat);
      v.position.set(vx, eaveY - 0.08, 0);
      tg.add(v);
    });
    const outerZ = isWest ? -tD / 2 - 0.02 : tD / 2 + 0.02;
    const vEnd = new THREE.Mesh(valEndGeo, valanceMat);
    vEnd.position.set(0, eaveY - 0.08, outerZ);
    tg.add(vEnd);

    // Steel corner & mid legs + horizontal tie bars
    const legGeoT = regGeo(new THREE.CylinderGeometry(0.055, 0.06, eaveY, 6));
    const zCols = [-tD / 2 + 0.12, 0, tD / 2 - 0.12];
    zCols.forEach((lz) => {
      [-tW / 2 + 0.1, tW / 2 - 0.1].forEach((lx) => {
        const leg = new THREE.Mesh(legGeoT, materials.silverMetal);
        leg.position.set(lx, eaveY / 2, lz);
        tg.add(leg);
      });
      const tie = new THREE.Mesh(regGeo(new THREE.BoxGeometry(tW - 0.1, 0.065, 0.065)), materials.silverMetal);
      tie.position.set(0, eaveY - 0.16, lz);
      tg.add(tie);
    });

    // Compact rows of folding benches inside each joined tent
    const tBenchGeo = regGeo(new THREE.BoxGeometry(0.5, 0.1, 2.3));
    const tBenchLegGeo = regGeo(new THREE.BoxGeometry(0.38, 0.4, 0.1));
    [-1.25, 1.25].forEach((bx) => {
      [-1.5, 1.5].forEach((bz) => {
        const seat = new THREE.Mesh(tBenchGeo, materials.benchBlue);
        seat.position.set(bx, 0.46, bz);
        [-0.85, 0.85].forEach((lz) => {
          const bl = new THREE.Mesh(tBenchLegGeo, materials.darkSteel);
          bl.position.set(bx, 0.2, bz + lz);
          tg.add(bl);
        });
        tg.add(seat);
      });
    });

    // Soft hanging night bulb inside the tent
    const tBulb = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.16, 8, 8)), materials.lampBulbGlow);
    tBulb.position.set(0, eaveY + 0.38, 0);
    tg.add(tBulb);

    tentsRow.add(tg);
  };

  buildEventTent(-3.32, materials.roofRoyalBlue, true);
  buildEventTent(3.32, materials.roofRoyalBlue, false);

  // Single shared warm PointLight illuminating both connected tents
  const tLight = new THREE.PointLight(0xfff0c2, 0, 26, 1.55);
  tLight.position.set(0, 2.75, 0);
  tentsRow.add(tLight);
  nightRig.canteenLights.push(tLight);

  // Subtle steel gutter seam ring highlighting where the 2 tents connect at center
  const tentSeam = new THREE.Mesh(
    regGeo(createExtrudedArchRoof(5.12, 0.22, 1.2, 0.16)),
    materials.silverMetal
  );
  tentSeam.position.set(0, 0.14 + 2.45, 0);
  tentsRow.add(tentSeam);

  addShadow(tentsGroup);
  tagLandmark(tentsGroup, 'school-tents');
  clickableTargets.push(tentsGroup);
  root.add(tentsGroup);

  // =========================================================================
  // 10. PHYSICAL EDUCATION BUILDING (ขยับไปชิดห้องน้ำ PTT และสนามเปตอง)
  // =========================================================================
  const peGroup = new THREE.Group();
  peGroup.position.set(-57.6, 0, 17.5);
  addContactShadow(peGroup, 10.8, 28, 0.03);

  const peW = 8.4;
  const peD = 26.0;
  const peH = 5.4;

  const peBase = new THREE.Mesh(regGeo(new THREE.BoxGeometry(peW + 0.8, 0.4, peD + 0.8)), materials.concreteSlab);
  peBase.position.y = 0.2;
  const peBody = new THREE.Mesh(regGeo(new THREE.BoxGeometry(peW, peH, peD)), materials.buildingWallOrange);
  peBody.position.y = 0.4 + peH / 2;

  const peRoof = new THREE.Mesh(
    regGeo(createExtrudedArchRoof(peW + 1.4, peD + 1.2, 3.1, 0.42)),
    materials.roofSilverDome
  );
  peRoof.position.y = 0.4 + peH;

  const peArchTrimGeo = regGeo(createExtrudedArchRoof(peW + 1.5, 0.55, 3.15, 0.5));
  [-peD / 2 - 0.35, peD / 2 + 0.35].forEach((tz) => {
    const t = new THREE.Mesh(peArchTrimGeo, materials.roofRoyalBlue);
    t.position.set(0, 0.4 + peH, tz);
    peGroup.add(t);
  });

  const peWinGeo = regGeo(new THREE.BoxGeometry(0.18, 1.35, 3.0));
  for (let i = -2; i <= 2; i++) {
    const wz = i * 4.2;
    [-peW / 2 - 0.05, peW / 2 + 0.05].forEach((wx) => {
      const pw = new THREE.Mesh(peWinGeo, materials.windowWarmA);
      pw.position.set(wx, 4.3, wz);
      peGroup.add(pw);
    });
  }

  const peDoor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 2.8, 3.6)), materials.roofRoyalBlue);
  peDoor.position.set(peW / 2 + 0.06, 1.8, -2);
  const peCanopy = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.15, 0.24, peD + 0.6)), materials.roofTeal);
  peCanopy.position.set(peW / 2 + 1.0, 3.45, 0);

  // Full-length front corridor porch along East (+X) face (ระเบียงทางเดินหน้าอาคารพละ)
  const pePorchDeck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.0, 0.38, peD)), materials.sidewalkTile);
  pePorchDeck.position.set(peW / 2 + 0.98, 0.19, 0);
  const pePostGeo = regGeo(new THREE.CylinderGeometry(0.09, 0.1, 3.25, 8));
  [-12.2, -6.5, 1.2, 6.8, 12.2].forEach((pz) => {
    const post = new THREE.Mesh(pePostGeo, materials.whiteTrim);
    post.position.set(peW / 2 + 1.82, 1.85, pz);
    peGroup.add(post);
  });
  // Safety balcony railings on both sides of the main entrance at z = -2
  const peRailWallN = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.14, 0.56, 7.6)), materials.creamWall);
  peRailWallN.position.set(peW / 2 + 1.82, 0.66, -8.8);
  const peRailBarN = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.07, 7.6)), materials.darkSteel);
  peRailBarN.position.set(peW / 2 + 1.82, 1.24, -8.8);
  const peRailWallS = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.14, 0.56, 11.4)), materials.creamWall);
  peRailWallS.position.set(peW / 2 + 1.82, 0.66, 6.8);
  const peRailBarS = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.07, 11.4)), materials.darkSteel);
  peRailBarS.position.set(peW / 2 + 1.82, 1.24, 6.8);

  peGroup.add(peBase, peBody, peRoof, peDoor, peCanopy, pePorchDeck, peRailWallN, peRailBarN, peRailWallS, peRailBarS);
  addShadow(peGroup);
  tagLandmark(peGroup, 'pe-building');
  clickableTargets.push(peGroup);
  root.add(peGroup);

  // =========================================================================
  // 10B. PTT RESTROOM BUILDING AGAINST WEST FENCE BESIDE PE BUILDING
  // (สลับห้องน้ำ PTT ไปอยู่โซนด้านในติดรั้วข้างอาคารพละ)
  // =========================================================================
  const pttGroup = new THREE.Group();
  pttGroup.position.set(-67.8, 0, 11.5);
  pttGroup.rotation.y = Math.PI / 2; // Back along West fence (-71.5), front facing PE building (+X)
  addContactShadow(pttGroup, 9.8, 7.4, 0.03);

  const pttW = 8.4;
  const pttD = 4.6;
  const pttDeck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(pttW + 0.8, 0.32, pttD + 2.2)), materials.sidewalkTile);
  pttDeck.position.set(0, 0.16, 0.7);
  const pttBody = new THREE.Mesh(regGeo(new THREE.BoxGeometry(pttW, 3.25, pttD)), materials.creamWall);
  pttBody.position.set(0, 0.32 + 1.625, -0.2);

  // Modern PTT Blue-White-Red flat cantilevered roof & fascia
  const pttRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(pttW + 1.4, 0.36, pttD + 2.6)), materials.whiteTrim);
  pttRoof.position.set(0, 3.76, 0.55);
  const pttBlueBand = new THREE.Mesh(regGeo(new THREE.BoxGeometry(pttW + 1.48, 0.26, pttD + 2.68)), materials.roofSkyBlue);
  pttBlueBand.position.set(0, 3.98, 0.55);
  const pttRedStripe = new THREE.Mesh(regGeo(new THREE.BoxGeometry(pttW + 1.5, 0.12, pttD + 2.7)), materials.roofRed);
  pttRedStripe.position.set(0, 3.62, 0.55);
  pttGroup.add(pttDeck, pttBody, pttRoof, pttBlueBand, pttRedStripe);

  // Front canopy posts & green planters
  const pttPostGeo = regGeo(new THREE.CylinderGeometry(0.1, 0.11, 3.3, 8));
  [-3.8, -1.3, 1.3, 3.8].forEach((px) => {
    const post = new THREE.Mesh(pttPostGeo, materials.silverMetal);
    post.position.set(px, 1.97, pttD / 2 + 1.25);
    pttGroup.add(post);
  });

  // PTT Restroom Doors (Male Blue, Female Coral, Accessible SkyBlue) + Center Washbasin
  const pttDoorM = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.15, 2.2, 0.16)), materials.roofRoyalBlue);
  pttDoorM.position.set(-2.5, 1.42, pttD / 2 - 0.16);
  const pttDoorF = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.15, 2.2, 0.16)), materials.roofCoral);
  pttDoorF.position.set(0, 1.42, pttD / 2 - 0.16);
  const pttDoorA = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.15, 2.2, 0.16)), materials.roofSkyBlue);
  pttDoorA.position.set(2.5, 1.42, pttD / 2 - 0.16);
  const pttSink = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.4, 0.85, 0.55)), materials.whiteTrim);
  pttSink.position.set(-1.25, 0.74, pttD / 2 + 0.18);
  pttGroup.add(pttDoorM, pttDoorF, pttDoorA, pttSink);

  // Illuminated PTT Restroom Fascia Signs on Front (+X world) & Road-facing Side (+Z world)
  const pttSignMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.pttRestroomSign,
      roughness: 0.3,
      metalness: 0.05,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: textures.pttRestroomSign,
      emissiveIntensity: 0.28,
    })
  );
  const pttSignFront = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(5.2, 1.3)), pttSignMat);
  pttSignFront.position.set(0, 4.78, pttD / 2 + 1.35);
  const pttSignRoad = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(4.4, 1.1)), pttSignMat);
  pttSignRoad.rotation.y = -Math.PI / 2;
  pttSignRoad.position.set(-pttW / 2 - 0.72, 4.7, 0.55);
  const pttSignCourt = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(4.4, 1.1)), pttSignMat);
  pttSignCourt.rotation.y = Math.PI / 2;
  pttSignCourt.position.set(pttW / 2 + 0.72, 4.7, 0.55);
  pttGroup.add(pttSignFront, pttSignRoad, pttSignCourt);

  // Decorative PTT garden planter boxes
  const pttPlanterGeo = regGeo(new THREE.BoxGeometry(1.1, 0.42, 0.7));
  const pttBushGeo = regGeo(new THREE.DodecahedronGeometry(0.32, 0));
  [-3.8, 3.8].forEach((px) => {
    const box = new THREE.Mesh(pttPlanterGeo, materials.terracotta);
    box.position.set(px, 0.52, pttD / 2 + 0.9);
    const bush = new THREE.Mesh(pttBushGeo, materials.lawnGrass);
    bush.position.set(px, 0.86, pttD / 2 + 0.9);
    pttGroup.add(box, bush);
  });

  addShadow(pttGroup);
  tagLandmark(pttGroup, 'ptt-restrooms');
  clickableTargets.push(pttGroup);
  root.add(pttGroup);

  // =========================================================================
  // 10C. COMPACT PETANQUE COURT BESIDE PE BUILDING & FRONT FENCE
  // (สลับสนามเปตองมาด้านหน้าถัดจากห้องน้ำ PTT และปรับขนาดให้เล็กลง)
  // =========================================================================
  const petanqueGroup = new THREE.Group();
  petanqueGroup.position.set(-66.6, 0, 25.0);

  const pqPad = new THREE.Mesh(regGeo(new THREE.BoxGeometry(6.6, 0.16, 10.6)), materials.concreteSlab);
  pqPad.position.y = 0.08;
  const pqMat = regMat(
    new THREE.MeshStandardMaterial({
      map: textures.petanqueCourt,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const pqSurface = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(6.0, 9.8)), pqMat);
  pqSurface.rotation.x = -Math.PI / 2;
  pqSurface.position.y = 0.18;
  pqSurface.receiveShadow = true;
  petanqueGroup.add(pqPad, pqSurface);

  // Timber border curbs framing the compact gravel lanes
  const pqRailNS = regGeo(new THREE.BoxGeometry(6.2, 0.24, 0.24));
  const pqRailEW = regGeo(new THREE.BoxGeometry(0.24, 0.24, 10.2));
  [-5.0, 5.0].forEach((rz) => {
    const r = new THREE.Mesh(pqRailNS, materials.woodWarm);
    r.position.set(0, 0.24, rz);
    petanqueGroup.add(r);
  });
  [-3.1, 3.1].forEach((rx) => {
    const r = new THREE.Mesh(pqRailEW, materials.woodWarm);
    r.position.set(rx, 0.24, 0);
    petanqueGroup.add(r);
  });

  // Metallic silver boules (ลูกเปตอง) & small target jack (ลูกเป้า) on the lanes
  const bouleGeo = regGeo(new THREE.SphereGeometry(0.11, 10, 10));
  const jackGeo = regGeo(new THREE.SphereGeometry(0.065, 8, 8));
  [
    [-1.85, 2.6],
    [-1.6, 3.05],
    [0.15, -2.3],
    [-0.25, -2.7],
    [1.75, 2.0],
    [2.1, 2.35],
  ].forEach(([bx, bz]) => {
    const boule = new THREE.Mesh(bouleGeo, materials.silverMetal);
    boule.position.set(bx, 0.26, bz);
    petanqueGroup.add(boule);
  });
  [
    [-1.75, 2.85],
    [-0.05, -2.5],
    [1.92, 2.18],
  ].forEach(([jx, jz]) => {
    const jack = new THREE.Mesh(jackGeo, materials.hoopOrange);
    jack.position.set(jx, 0.23, jz);
    petanqueGroup.add(jack);
  });

  // Compact Player Shade Canopy & Bench at the North (-Z) end facing into the court
  const pqBench = new THREE.Mesh(regGeo(new THREE.BoxGeometry(3.6, 0.42, 0.72)), materials.benchBlue);
  pqBench.position.set(0, 0.3, -5.85);
  const pqShadeRoof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(4.2, 0.15, 1.5)), materials.roofTeal);
  pqShadeRoof.position.set(0, 2.6, -5.95);
  const pqShadePostGeo = regGeo(new THREE.CylinderGeometry(0.06, 0.07, 2.45, 6));
  [-1.75, 1.75].forEach((sx) => {
    const post = new THREE.Mesh(pqShadePostGeo, materials.darkSteel);
    post.position.set(sx, 1.32, -6.1);
    petanqueGroup.add(post);
  });
  petanqueGroup.add(pqBench, pqShadeRoof);

  // Night Floodlights along the West fence side of the Petanque Court
  const pqPoleGeo = regGeo(new THREE.CylinderGeometry(0.07, 0.1, 4.8, 8));
  const pqHeadGeo = regGeo(new THREE.BoxGeometry(0.6, 0.25, 0.3));
  [-3.6, 3.6].forEach((fz) => {
    const pole = new THREE.Mesh(pqPoleGeo, materials.darkSteel);
    pole.position.set(-3.5, 2.4, fz);
    const head = new THREE.Mesh(pqHeadGeo, materials.floodlightGlow);
    head.position.set(-3.3, 4.8, fz);
    head.lookAt(0, 0.5, fz);
    petanqueGroup.add(pole, head);
  });

  addShadow(petanqueGroup);
  tagLandmark(petanqueGroup, 'petanque-court');
  clickableTargets.push(petanqueGroup);
  root.add(petanqueGroup);

  // =========================================================================
  // 10D. PING-PONG PLAZA (5 TABLES) & SHADE TREES IN FRONT OF LEFT 4F BUILDING
  // (ขยับโต๊ะปิงปอง 5 โต๊ะและต้นไม้ข้ามถนนมาอยู่หน้าตึก 4 ชั้นฝั่งซ้าย เลยทางเข้าตึกด้านซ้าย)
  // =========================================================================
  const pingPongGroup = new THREE.Group();
  pingPongGroup.position.set(-44.1, 0, -8.12);

  const ppPad = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(14.2, 0.14, 2.2)),
    materials.sidewalkTile
  );
  ppPad.position.set(0, 0.07, 0);
  ppPad.receiveShadow = true;
  pingPongGroup.add(ppPad);

  const ppTopMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.42,
      metalness: 0.06,
    })
  );
  const ppPaddleMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.5,
      metalness: 0.04,
    })
  );
  const ppTableW = 2.0;
  const ppTableD = 1.18;
  const ppTopGeo = regGeo(new THREE.BoxGeometry(ppTableW, 0.08, ppTableD));
  const ppBorderNSGeo = regGeo(new THREE.BoxGeometry(ppTableW + 0.01, 0.012, 0.045));
  const ppBorderEWGeo = regGeo(new THREE.BoxGeometry(0.045, 0.012, ppTableD + 0.01));
  const ppCenterLineGeo = regGeo(new THREE.BoxGeometry(ppTableW, 0.012, 0.03));
  const ppNetGeo = regGeo(new THREE.BoxGeometry(0.04, 0.16, ppTableD + 0.14));
  const ppClampGeo = regGeo(new THREE.BoxGeometry(0.065, 0.18, 0.065));
  const ppLegGeo = regGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.68, 6));
  const ppFrameGeo = regGeo(new THREE.BoxGeometry(ppTableW - 0.4, 0.05, ppTableD - 0.28));
  const ppPaddleGeo = regGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 10));
  const ppBallGeo = regGeo(new THREE.SphereGeometry(0.036, 8, 8));

  const ppOffsets = [-5.4, -2.7, 0, 2.7, 5.4];
  ppOffsets.forEach((px, idx) => {
    const tbl = new THREE.Group();
    tbl.position.set(px, 0.14, 0);
    tbl.rotation.y = Math.PI / 2; // Orient crosswise perpendicular to the building front

    const top = new THREE.Mesh(ppTopGeo, ppTopMat);
    top.position.y = 0.74;
    const frame = new THREE.Mesh(ppFrameGeo, materials.darkSteel);
    frame.position.y = 0.68;
    const bN = new THREE.Mesh(ppBorderNSGeo, materials.whiteTrim);
    bN.position.set(0, 0.785, -ppTableD / 2 + 0.022);
    const bS = new THREE.Mesh(ppBorderNSGeo, materials.whiteTrim);
    bS.position.set(0, 0.785, ppTableD / 2 - 0.022);
    const bW = new THREE.Mesh(ppBorderEWGeo, materials.whiteTrim);
    bW.position.set(-ppTableW / 2 + 0.022, 0.785, 0);
    const bE = new THREE.Mesh(ppBorderEWGeo, materials.whiteTrim);
    bE.position.set(ppTableW / 2 - 0.022, 0.785, 0);
    const cLine = new THREE.Mesh(ppCenterLineGeo, materials.whiteTrim);
    cLine.position.set(0, 0.785, 0);
    const net = new THREE.Mesh(ppNetGeo, materials.whiteTrim);
    net.position.set(0, 0.86, 0);
    const clampN = new THREE.Mesh(ppClampGeo, materials.darkSteel);
    clampN.position.set(0, 0.84, -ppTableD / 2 - 0.04);
    const clampS = new THREE.Mesh(ppClampGeo, materials.darkSteel);
    clampS.position.set(0, 0.84, ppTableD / 2 + 0.04);

    tbl.add(top, frame, bN, bS, bW, bE, cLine, net, clampN, clampS);

    [
      [-ppTableW / 2 + 0.24, -ppTableD / 2 + 0.16],
      [ppTableW / 2 - 0.24, -ppTableD / 2 + 0.16],
      [-ppTableW / 2 + 0.24, ppTableD / 2 - 0.16],
      [ppTableW / 2 - 0.24, ppTableD / 2 - 0.16],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(ppLegGeo, materials.darkSteel);
      leg.position.set(lx, 0.34, lz);
      tbl.add(leg);
    });

    // Small paddle & ping-pong ball details on alternating tables
    const paddle = new THREE.Mesh(ppPaddleGeo, ppPaddleMat);
    paddle.position.set(idx % 2 === 0 ? -0.62 : 0.62, 0.795, idx % 2 === 0 ? 0.24 : -0.22);
    const ball = new THREE.Mesh(ppBallGeo, materials.whiteTrim);
    ball.position.set(idx % 2 === 0 ? 0.44 : -0.44, 0.815, 0.06);
    tbl.add(paddle, ball);

    pingPongGroup.add(tbl);
  });

  // Low planter curbs for the shade trees along the front facade of the left 4F building
  const planterRimGeo = regGeo(new THREE.BoxGeometry(1.12, 0.22, 1.12));
  const planterSoilGeo = regGeo(new THREE.BoxGeometry(0.9, 0.14, 0.9));
  // Local coordinates relative to (-44.1, -8.12):
  const ppTreeLocalSpots: [number, number][] = [
    [-8.0, 0.27],   // world (-52.1, -7.85) — left end beside ping-pong tables
    [-8.2, -3.28],  // world (-52.3, -11.4) — beside west wall of left 4F wing
    [11.9, 0.27],   // world (-32.2, -7.85) — right side of entrance
    [16.6, 0.27],   // world (-27.5, -7.85)
    [21.3, 0.27],   // world (-22.8, -7.85)
  ];
  ppTreeLocalSpots.forEach(([tx, tz]) => {
    const rim = new THREE.Mesh(planterRimGeo, materials.whiteTrim);
    rim.position.set(tx, 0.11, tz);
    const turf = new THREE.Mesh(planterSoilGeo, materials.lawnGrass);
    turf.position.set(tx, 0.18, tz);
    pingPongGroup.add(rim, turf);
  });

  addShadow(pingPongGroup);
  tagLandmark(pingPongGroup, 'wing-4f-left');
  clickableTargets.push(pingPongGroup);
  root.add(pingPongGroup);

  // =========================================================================
  // 11. INSTANCED PERIMETER TREES (ต้นไม้รอบรั้ว)
  // =========================================================================
  const treePositions: [number, number][] = [];
  // Right fence tree line (up to stepped rear fence z = -26.5)
  for (let z = -23.5; z <= 30; z += 5.4) {
    if (z > -6 && z < 32) continue;
    treePositions.push([51.8, z]);
  }
  for (let z = -4; z <= 31; z += 4.8) {
    treePositions.push([52.3, z]);
  }
  // Trees along rear annex fence (around industrial & banana farm) and open rear corners
  [-19.3, 11.4].forEach((ax) => {
    for (let z = -52; z <= -34; z += 8.5) {
      treePositions.push([ax, z]);
    }
  });
  [-65.0, -59.5, 44.5, 49.5].forEach((bx) => {
    treePositions.push([bx, -24.4]);
  });
  // Expanded West fence tree line (clear of PTT Restroom & Petanque Court, up to z = -26.5)
  for (let z = -23.5; z <= -2; z += 6.2) {
    treePositions.push([-69.8, z]);
  }
  // Front boulevard trees outside fence along ถนนพุทธบูชา
  for (let x = -66; x <= -28; x += 9.5) {
    treePositions.push([x, 35.4]);
  }
  [18.5, 29.0, 39.5, 48.0].forEach((x) => {
    treePositions.push([x, 35.4]);
  });
  // Decorative interior trees
  treePositions.push(
    [-9.8, 13],
    [-11.2, -1.6],
    [41.5, -24],
    [35.8, 29.0],
    [29.5, 29.5],
    [-65.8, -15.2],
    [-64.5, -2.0],
    // Shade trees across the road directly in front of the left 4-story building
    [-52.1, -7.85],
    [-52.3, -11.4],
    [-32.2, -7.85],
    [-27.5, -7.85],
    [-22.8, -7.85]
  );

  const treeCount = treePositions.length;
  const trunkGeo = regGeo(new THREE.CylinderGeometry(0.24, 0.38, 2.1, 7));
  trunkGeo.translate(0, 1.05, 0);
  const canopyLowGeo = regGeo(new THREE.IcosahedronGeometry(1.5, 0));
  canopyLowGeo.translate(0, 2.85, 0);
  const canopyTopGeo = regGeo(new THREE.IcosahedronGeometry(1.08, 0));
  canopyTopGeo.translate(0.15, 4.0, -0.1);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, materials.trunkBrown, treeCount);
  const canopyLowInst = new THREE.InstancedMesh(canopyLowGeo, materials.foliageBase, treeCount);
  const canopyTopInst = new THREE.InstancedMesh(canopyTopGeo, materials.foliageBase, treeCount);

  trunkInst.castShadow = !isSoftwareGl;
  canopyLowInst.castShadow = !isSoftwareGl;
  canopyLowInst.receiveShadow = true;
  canopyTopInst.castShadow = !isSoftwareGl;
  canopyTopInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const greenPalette = [
    new THREE.Color(0x22c55e),
    new THREE.Color(0x16a34a),
    new THREE.Color(0x4ade80),
    new THREE.Color(0x15803d),
    new THREE.Color(0x65a30d),
  ];

  treePositions.forEach(([tx, tz], i) => {
    const scaleVar = 0.82 + ((i * 37) % 28) * 0.01;
    dummy.position.set(tx, 0, tz);
    dummy.rotation.set(0, ((i * 73) % 360) * (Math.PI / 180), 0);
    dummy.scale.set(scaleVar, scaleVar * (0.95 + (i % 3) * 0.08), scaleVar);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    canopyLowInst.setMatrixAt(i, dummy.matrix);
    canopyTopInst.setMatrixAt(i, dummy.matrix);

    const col = greenPalette[i % greenPalette.length];
    canopyLowInst.setColorAt(i, col);
    canopyTopInst.setColorAt(i, greenPalette[(i + 2) % greenPalette.length]);
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  canopyLowInst.instanceMatrix.needsUpdate = true;
  canopyTopInst.instanceMatrix.needsUpdate = true;
  if (canopyLowInst.instanceColor) canopyLowInst.instanceColor.needsUpdate = true;
  if (canopyTopInst.instanceColor) canopyTopInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyLowInst.computeBoundingSphere();
  canopyTopInst.computeBoundingSphere();

  root.add(trunkInst, canopyLowInst, canopyTopInst);

  // =========================================================================
  // 12. STREET LAMPS & CAMPUS PATHWAY LIGHTS
  // =========================================================================
  const lampPositions: [number, number, boolean][] = [
    [-60, 34.8, false],
    [-42, 34.8, false],
    [-26, 34.8, true],
    [-10, 34.8, false],
    [10, 34.8, true],
    [26, 34.8, false],
    [42, 34.8, false],
    [-47.6, 13.5, true],
    [-57.6, -4, false],
    [-9.5, 19, false],
    [-9.5, 6, false],
    [-9.5, -2.15, false],
    [9.4, 20, false],
    [9.4, 8, false],
    [9.4, -2.15, false],
    [40.4, 22, false],
    [40.4, 1.5, false],
    [-25, -2.15, false],
    [8.2, -26.5, false],
    [-18.8, -38.5, false],
    [11.7, -45.0, false],
  ];

  const lampPostGeo = regGeo(new THREE.CylinderGeometry(0.08, 0.12, 4.4, 7));
  const lampArmGeo = regGeo(new THREE.BoxGeometry(0.1, 0.1, 0.8));
  const lampGlobeGeo = regGeo(new THREE.SphereGeometry(0.28, 10, 10));

  lampPositions.forEach(([lx, lz, hasPointLight]) => {
    const lg = new THREE.Group();
    lg.position.set(lx, 0, lz);
    const post = new THREE.Mesh(lampPostGeo, materials.darkSteel);
    post.position.y = 2.2;
    const arm = new THREE.Mesh(lampArmGeo, materials.darkSteel);
    arm.position.set(0, 4.35, 0.25);
    const bulb = new THREE.Mesh(lampGlobeGeo, materials.lampBulbGlow);
    bulb.position.set(0, 4.22, 0.55);
    lg.add(post, arm, bulb);

    if (hasPointLight) {
      const pLight = new THREE.PointLight(0xffcb69, 0, 19, 1.75);
      pLight.position.set(0, 4.0, 0.55);
      lg.add(pLight);
      nightRig.streetLights.push(pLight);
    }

    addShadow(lg, false, false);
    root.add(lg);
  });

  // =========================================================================
  // 13. ANIMATED LOW-POLY VEHICLES ON MAIN ROAD
  // =========================================================================
  const vehicles: BuiltCampusScene['vehicles'] = [];
  const buildCuteVehicle = (bodyColor: number, isBus: boolean, dir: 1 | -1) => {
    const vg = new THREE.Group();
    const bodyMat = regMat(new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.4, metalness: 0.15 }));
    const len = isBus ? 5.8 : 3.4;
    const hBody = isBus ? 1.8 : 0.95;

    const lower = new THREE.Mesh(regGeo(new THREE.BoxGeometry(len, hBody, 1.9)), bodyMat);
    lower.position.y = 0.45 + hBody / 2;
    vg.add(lower);

    if (!isBus) {
      const cabin = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.9, 0.78, 1.65)), materials.whiteTrim);
      cabin.position.set(-0.15, 1.72, 0);
      vg.add(cabin);
    } else {
      const stripe = new THREE.Mesh(regGeo(new THREE.BoxGeometry(len + 0.04, 0.26, 1.94)), materials.roofRoyalBlue);
      stripe.position.y = 1.25;
      vg.add(stripe);
    }

    const wheelGeo = regGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 10));
    [
      [-len * 0.3, -0.92],
      [-len * 0.3, 0.92],
      [len * 0.3, -0.92],
      [len * 0.3, 0.92],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, materials.darkSteel);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.36, wz);
      vg.add(w);
    });

    const hlGeo = regGeo(new THREE.BoxGeometry(0.12, 0.22, 0.34));
    [-0.6, 0.6].forEach((hz) => {
      const hl = new THREE.Mesh(hlGeo, materials.headlightGlow);
      hl.position.set(len / 2 + 0.04, 0.75, hz);
      vg.add(hl);
    });

    if (dir === -1) vg.rotation.y = Math.PI;
    addShadow(vg);
    return vg;
  };

  const bus = buildCuteVehicle(0xfbbf24, true, 1);
  bus.position.set(-48, 0.05, 42.6);
  root.add(bus);
  vehicles.push({ group: bus, speed: 6.2, minX: -95, maxX: 75, dir: 1 });

  const carA = buildCuteVehicle(0x38bdf8, false, -1);
  carA.position.set(30, 0.05, 38.2);
  root.add(carA);
  vehicles.push({ group: carA, speed: 8.5, minX: -95, maxX: 75, dir: -1 });

  const carB = buildCuteVehicle(0xf43f5e, false, 1);
  carB.position.set(14, 0.05, 42.6);
  root.add(carB);
  vehicles.push({ group: carB, speed: 7.4, minX: -75, maxX: 75, dir: 1 });

  // =========================================================================
  // 14. LOW-POLY CLOUDS & NIGHT STARFIELD
  // =========================================================================
  const cloudsGroup = new THREE.Group();
  const puffGeo = regGeo(new THREE.IcosahedronGeometry(2.6, 1));
  const cloudSpots: [number, number, number, number][] = [
    [-46, 36, -42, 1.3],
    [10, 40, -48, 1.5],
    [48, 35, -30, 1.15],
    [-34, 38, 22, 1.1],
    [32, 39, 34, 1.25],
  ];
  cloudSpots.forEach(([cx, cy, cz, sc]) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    const p1 = new THREE.Mesh(puffGeo, materials.cloudMat);
    const p2 = new THREE.Mesh(puffGeo, materials.cloudMat);
    p2.position.set(2.3, -0.35, 0.4);
    p2.scale.setScalar(0.78);
    const p3 = new THREE.Mesh(puffGeo, materials.cloudMat);
    p3.position.set(-2.2, -0.4, -0.3);
    p3.scale.setScalar(0.72);
    cg.add(p1, p2, p3);
    cloudsGroup.add(cg);
  });
  root.add(cloudsGroup);

  const starCount = 320;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = ((i * 137.5) % 360) * (Math.PI / 180);
    const phi = 0.15 + (((i * 29) % 100) / 100) * 1.15;
    const r = 165;
    starPos[i * 3] = r * Math.cos(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.sin(phi) + 12;
    starPos[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta);
  }
  const starGeo = regGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = regMat(
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.4,
      transparent: true,
      opacity: 0,
      sizeAttenuation: true,
      depthWrite: false,
    })
  );
  const starsPoints = new THREE.Points(starGeo, starMat);
  starsPoints.visible = false;
  root.add(starsPoints);

  return {
    root,
    clickableTargets,
    flagMesh,
    flagBasePositions,
    vehicles,
    cloudsGroup,
    starsPoints,
    nightRig,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      extraMaterials.forEach((m) => m.dispose());
    },
  };
}
