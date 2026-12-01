import * as THREE from 'three';

function finalizeCanvasTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTextures {
  thaiFlag: THREE.CanvasTexture;
  schoolSignMain: THREE.CanvasTexture;
  stainlessRoofSign: THREE.CanvasTexture;
  schoolSignGate: THREE.CanvasTexture;
  stageLedScreen: THREE.CanvasTexture;
  basketballCourt: THREE.CanvasTexture;
  footballPitch: THREE.CanvasTexture;
  domeCourt: THREE.CanvasTexture;
  adminSign: THREE.CanvasTexture;
  pttRestroomSign: THREE.CanvasTexture;
  petanqueCourt: THREE.CanvasTexture;
  roadAsphalt: THREE.CanvasTexture;
  crosswalk: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  // 1. Thai National Flag (ธงไตรรงค์)
  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 512;
  flagCanvas.height = 340;
  const fCtx = flagCanvas.getContext('2d')!;
  const h = flagCanvas.height;
  fCtx.fillStyle = '#D91E2A';
  fCtx.fillRect(0, 0, 512, h / 6);
  fCtx.fillStyle = '#FFFFFF';
  fCtx.fillRect(0, h / 6, 512, h / 6);
  fCtx.fillStyle = '#1D296F';
  fCtx.fillRect(0, (h * 2) / 6, 512, (h * 2) / 6);
  fCtx.fillStyle = '#FFFFFF';
  fCtx.fillRect(0, (h * 4) / 6, 512, h / 6);
  fCtx.fillStyle = '#D91E2A';
  fCtx.fillRect(0, (h * 5) / 6, 512, h / 6);
  const thaiFlag = finalizeCanvasTexture(flagCanvas, maxAnisotropy);

  // 2. Main Building Facade Sign (โรงเรียนวัดพุทธบูชา)
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 1024;
  signCanvas.height = 192;
  const sCtx = signCanvas.getContext('2d')!;
  sCtx.fillStyle = '#1E3A8A';
  sCtx.fillRect(0, 0, 1024, 192);
  sCtx.strokeStyle = '#FBBF24';
  sCtx.lineWidth = 10;
  sCtx.strokeRect(10, 10, 1004, 172);
  sCtx.fillStyle = '#FFFFFF';
  sCtx.font = 'bold 84px "Prompt", "Sarabun", sans-serif';
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  sCtx.fillText('โรงเรียนวัดพุทธบูชา', 512, 98);
  const schoolSignMain = finalizeCanvasTexture(signCanvas, maxAnisotropy);

  // 2B. Cut-Out Brushed Stainless-Steel Rooftop Letters (ตัวอักษรสแตนเลสขนาดใหญ่บนหลังคา)
  const stCanvas = document.createElement('canvas');
  stCanvas.width = 2048;
  stCanvas.height = 360;
  const stCtx = stCanvas.getContext('2d')!;
  stCtx.clearRect(0, 0, 2048, 360);

  // Brushed stainless steel vertical sheen gradient
  const steelGrad = stCtx.createLinearGradient(0, 40, 0, 320);
  steelGrad.addColorStop(0, '#FFFFFF');
  steelGrad.addColorStop(0.28, '#E2E8F0');
  steelGrad.addColorStop(0.5, '#94A3B8');
  steelGrad.addColorStop(0.58, '#F8FAFC');
  steelGrad.addColorStop(1, '#CBD5E1');

  stCtx.font = 'bold 172px "Prompt", "Sarabun", sans-serif';
  stCtx.textAlign = 'center';
  stCtx.textBaseline = 'middle';

  // Dark extruded bevel/depth outline so stainless letters pop crisply against sky & roof
  stCtx.lineJoin = 'round';
  stCtx.lineWidth = 18;
  stCtx.strokeStyle = '#1E293B';
  stCtx.strokeText('โรงเรียนวัดพุทธบูชา', 1024, 196);

  // Metallic highlight rim
  stCtx.lineWidth = 7;
  stCtx.strokeStyle = '#F8FAFC';
  stCtx.strokeText('โรงเรียนวัดพุทธบูชา', 1024, 186);

  // Main brushed stainless steel fill
  stCtx.fillStyle = steelGrad;
  stCtx.fillText('โรงเรียนวัดพุทธบูชา', 1024, 186);
  const stainlessRoofSign = finalizeCanvasTexture(stCanvas, maxAnisotropy);

  // 3. Entrance Gate Signboard
  const gateCanvas = document.createElement('canvas');
  gateCanvas.width = 1024;
  gateCanvas.height = 256;
  const gCtx = gateCanvas.getContext('2d')!;
  const grad = gCtx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, '#FFFBEB');
  grad.addColorStop(1, '#FEF3C7');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 1024, 256);
  gCtx.strokeStyle = '#B45309';
  gCtx.lineWidth = 12;
  gCtx.strokeRect(12, 12, 1000, 232);
  gCtx.strokeStyle = '#1E40AF';
  gCtx.lineWidth = 4;
  gCtx.strokeRect(26, 26, 972, 204);

  gCtx.fillStyle = '#1E3A8A';
  gCtx.beginPath();
  gCtx.arc(130, 128, 60, 0, Math.PI * 2);
  gCtx.fill();
  gCtx.strokeStyle = '#F59E0B';
  gCtx.lineWidth = 6;
  gCtx.stroke();
  gCtx.fillStyle = '#FCD34D';
  gCtx.font = 'bold 42px "Prompt", sans-serif';
  gCtx.textAlign = 'center';
  gCtx.textBaseline = 'middle';
  gCtx.fillText('พ.บ.', 130, 130);

  gCtx.fillStyle = '#1E3A8A';
  gCtx.font = 'bold 74px "Prompt", "Sarabun", sans-serif';
  gCtx.fillText('โรงเรียนวัดพุทธบูชา', 575, 105);
  gCtx.fillStyle = '#92400E';
  gCtx.font = '600 30px "Prompt", "Sarabun", sans-serif';
  gCtx.fillText('WAT PHUTTHABUCHA SCHOOL  ·  ถนนพุทธบูชา', 575, 178);
  const schoolSignGate = finalizeCanvasTexture(gateCanvas, maxAnisotropy);

  // 4. Stage LED Screen Graphic
  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = 1024;
  ledCanvas.height = 512;
  const lCtx = ledCanvas.getContext('2d')!;
  const ledGrad = lCtx.createLinearGradient(0, 0, 1024, 512);
  ledGrad.addColorStop(0, '#0F172A');
  ledGrad.addColorStop(0.5, '#1D4ED8');
  ledGrad.addColorStop(1, '#0284C7');
  lCtx.fillStyle = ledGrad;
  lCtx.fillRect(0, 0, 1024, 512);

  lCtx.fillStyle = 'rgba(250, 204, 21, 0.22)';
  lCtx.beginPath();
  lCtx.arc(160, 440, 210, 0, Math.PI * 2);
  lCtx.fill();
  lCtx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  lCtx.beginPath();
  lCtx.arc(880, 100, 190, 0, Math.PI * 2);
  lCtx.fill();

  lCtx.strokeStyle = '#FBBF24';
  lCtx.lineWidth = 14;
  lCtx.strokeRect(20, 20, 984, 472);

  lCtx.fillStyle = '#FDE047';
  lCtx.font = 'bold 42px "Prompt", "Sarabun", sans-serif';
  lCtx.textAlign = 'center';
  lCtx.textBaseline = 'middle';
  lCtx.fillText('ยินดีต้อนรับสู่กิจกรรมโดมโรงเรียน', 512, 155);

  lCtx.fillStyle = '#FFFFFF';
  lCtx.font = 'bold 78px "Prompt", "Sarabun", sans-serif';
  lCtx.fillText('โรงเรียนวัดพุทธบูชา', 512, 265);

  lCtx.fillStyle = '#BAE6FD';
  lCtx.font = '600 32px "Prompt", "Sarabun", sans-serif';
  lCtx.fillText('เวทีกิจกรรม · ดนตรี · กีฬา · นิทรรศการนักเรียน', 512, 365);

  lCtx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let y = 0; y < 512; y += 8) {
    lCtx.fillRect(0, y, 1024, 2);
  }
  const stageLedScreen = finalizeCanvasTexture(ledCanvas, maxAnisotropy);

  // 5. Basketball Court Surface
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 768;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#2B7A78';
  bCtx.fillRect(0, 0, 512, 768);
  bCtx.fillStyle = '#2563EB';
  bCtx.fillRect(36, 44, 440, 680);
  bCtx.fillStyle = '#EA580C';
  bCtx.fillRect(186, 44, 140, 148);
  bCtx.fillRect(186, 576, 140, 148);
  bCtx.strokeStyle = '#FFFFFF';
  bCtx.lineWidth = 6;
  bCtx.strokeRect(36, 44, 440, 680);
  bCtx.beginPath();
  bCtx.moveTo(36, 384);
  bCtx.lineTo(476, 384);
  bCtx.stroke();
  bCtx.beginPath();
  bCtx.arc(256, 384, 56, 0, Math.PI * 2);
  bCtx.stroke();
  bCtx.strokeRect(186, 44, 140, 148);
  bCtx.strokeRect(186, 576, 140, 148);
  bCtx.beginPath();
  bCtx.arc(256, 192, 52, 0, Math.PI);
  bCtx.stroke();
  bCtx.beginPath();
  bCtx.arc(256, 576, 52, Math.PI, Math.PI * 2);
  bCtx.stroke();
  bCtx.beginPath();
  bCtx.arc(256, 86, 165, 0.15, Math.PI - 0.15);
  bCtx.stroke();
  bCtx.beginPath();
  bCtx.arc(256, 682, 165, Math.PI + 0.15, Math.PI * 2 - 0.15);
  bCtx.stroke();
  const basketballCourt = finalizeCanvasTexture(bCanvas, maxAnisotropy);

  // 6. Dome Multi-Purpose Court
  const dCanvas = document.createElement('canvas');
  dCanvas.width = 768;
  dCanvas.height = 512;
  const dCtx = dCanvas.getContext('2d')!;
  dCtx.fillStyle = '#0F766E';
  dCtx.fillRect(0, 0, 768, 512);
  dCtx.fillStyle = '#0284C7';
  dCtx.fillRect(54, 46, 660, 420);
  dCtx.strokeStyle = '#F8FAFC';
  dCtx.lineWidth = 6;
  dCtx.strokeRect(54, 46, 660, 420);
  dCtx.beginPath();
  dCtx.moveTo(384, 46);
  dCtx.lineTo(384, 466);
  dCtx.stroke();
  dCtx.beginPath();
  dCtx.arc(384, 256, 66, 0, Math.PI * 2);
  dCtx.stroke();
  dCtx.beginPath();
  dCtx.arc(54, 256, 95, -Math.PI / 2, Math.PI / 2);
  dCtx.stroke();
  dCtx.beginPath();
  dCtx.arc(714, 256, 95, Math.PI / 2, (Math.PI * 3) / 2);
  dCtx.stroke();
  const domeCourt = finalizeCanvasTexture(dCanvas, maxAnisotropy);

  // 6B. Indoor Football Pitch under Dome (สนามฟุตบอลใต้โดม)
  const fpCanvas = document.createElement('canvas');
  fpCanvas.width = 1024;
  fpCanvas.height = 512;
  const fpCtx = fpCanvas.getContext('2d')!;
  for (let i = 0; i < 10; i++) {
    fpCtx.fillStyle = i % 2 === 0 ? '#16A34A' : '#15803D';
    fpCtx.fillRect(i * (1024 / 10), 0, 1024 / 10 + 1, 512);
  }
  fpCtx.strokeStyle = '#FFFFFF';
  fpCtx.lineWidth = 8;
  fpCtx.strokeRect(38, 32, 948, 448);
  // Halfway line & center circle
  fpCtx.beginPath();
  fpCtx.moveTo(512, 32);
  fpCtx.lineTo(512, 480);
  fpCtx.stroke();
  fpCtx.beginPath();
  fpCtx.arc(512, 256, 76, 0, Math.PI * 2);
  fpCtx.stroke();
  fpCtx.fillStyle = '#FFFFFF';
  fpCtx.beginPath();
  fpCtx.arc(512, 256, 8, 0, Math.PI * 2);
  fpCtx.fill();
  // Penalty areas
  fpCtx.strokeRect(38, 136, 135, 240);
  fpCtx.strokeRect(851, 136, 135, 240);
  fpCtx.strokeRect(38, 188, 56, 136);
  fpCtx.strokeRect(930, 188, 56, 136);
  const footballPitch = finalizeCanvasTexture(fpCanvas, maxAnisotropy);

  // 6C. Administration Building Sign (ป้ายอาคารปกครอง)
  const adCanvas = document.createElement('canvas');
  adCanvas.width = 768;
  adCanvas.height = 192;
  const adCtx = adCanvas.getContext('2d')!;
  adCtx.fillStyle = '#1E3A8A';
  adCtx.fillRect(0, 0, 768, 192);
  adCtx.strokeStyle = '#FBBF24';
  adCtx.lineWidth = 10;
  adCtx.strokeRect(10, 10, 748, 172);
  adCtx.fillStyle = '#FFFFFF';
  adCtx.font = 'bold 74px "Prompt", "Sarabun", sans-serif';
  adCtx.textAlign = 'center';
  adCtx.textBaseline = 'middle';
  adCtx.fillText('อาคารปกครอง', 384, 82);
  adCtx.fillStyle = '#FDE047';
  adCtx.font = '600 28px "Prompt", "Sarabun", sans-serif';
  adCtx.fillText('ฝ่ายบริหารงานทั่วไปและกิจการนักเรียน', 384, 144);
  const adminSign = finalizeCanvasTexture(adCanvas, maxAnisotropy);

  // 6D. PTT Restroom Fascia Signboard (ป้ายห้องน้ำ PTT)
  const pttCanvas = document.createElement('canvas');
  pttCanvas.width = 768;
  pttCanvas.height = 192;
  const pCtx = pttCanvas.getContext('2d')!;
  pCtx.fillStyle = '#FFFFFF';
  pCtx.fillRect(0, 0, 768, 192);
  pCtx.fillStyle = '#0284C7';
  pCtx.fillRect(0, 0, 768, 30);
  pCtx.fillStyle = '#DC2626';
  pCtx.fillRect(0, 166, 768, 26);

  // PTT flame-drop emblem badge on left
  pCtx.fillStyle = '#1D4ED8';
  pCtx.beginPath();
  pCtx.roundRect(30, 46, 132, 102, 18);
  pCtx.fill();
  pCtx.fillStyle = '#EF4444';
  pCtx.beginPath();
  pCtx.arc(138, 72, 18, 0, Math.PI * 2);
  pCtx.fill();
  pCtx.fillStyle = '#FFFFFF';
  pCtx.font = 'bold 46px "Prompt", sans-serif';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.fillText('PTT', 94, 102);

  pCtx.fillStyle = '#0F172A';
  pCtx.font = 'bold 58px "Prompt", "Sarabun", sans-serif';
  pCtx.fillText('ห้องน้ำสะอาด', 456, 84);
  pCtx.fillStyle = '#0284C7';
  pCtx.font = '600 28px "Prompt", "Sarabun", sans-serif';
  pCtx.fillText('ชาย  ·  หญิง  ·  ผู้พิการ', 456, 136);
  const pttRestroomSign = finalizeCanvasTexture(pttCanvas, maxAnisotropy);

  // 6E. Petanque Court Gravel Lanes (สนามเปตอง 3 ลู่)
  const pqCanvas = document.createElement('canvas');
  pqCanvas.width = 512;
  pqCanvas.height = 768;
  const pqCtx = pqCanvas.getContext('2d')!;
  pqCtx.fillStyle = '#D6C3A5';
  pqCtx.fillRect(0, 0, 512, 768);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 97) % 512;
    const y = (i * 193) % 768;
    pqCtx.fillStyle = i % 3 === 0 ? 'rgba(120,85,50,0.12)' : 'rgba(255,250,240,0.16)';
    pqCtx.fillRect(x, y, 4, 4);
  }
  pqCtx.strokeStyle = '#F8FAFC';
  pqCtx.lineWidth = 6;
  pqCtx.strokeRect(20, 26, 472, 716);
  // 3 parallel playing lanes
  [177, 335].forEach((lx) => {
    pqCtx.beginPath();
    pqCtx.moveTo(lx, 26);
    pqCtx.lineTo(lx, 742);
    pqCtx.stroke();
  });
  // Throwing circles at both ends of each lane
  pqCtx.lineWidth = 4;
  [98, 256, 414].forEach((cx) => {
    pqCtx.beginPath();
    pqCtx.arc(cx, 82, 22, 0, Math.PI * 2);
    pqCtx.stroke();
    pqCtx.beginPath();
    pqCtx.arc(cx, 686, 22, 0, Math.PI * 2);
    pqCtx.stroke();
  });
  const petanqueCourt = finalizeCanvasTexture(pqCanvas, maxAnisotropy);

  // 7. Main Road Asphalt
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 256;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#334155';
  rCtx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 256;
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    rCtx.fillRect(x, y, 3, 3);
  }
  rCtx.fillStyle = '#E2E8F0';
  rCtx.fillRect(0, 14, 512, 6);
  rCtx.fillRect(0, 236, 512, 6);
  rCtx.fillStyle = '#FACC15';
  for (let x = 16; x < 512; x += 64) {
    rCtx.fillRect(x, 124, 36, 8);
  }
  const roadAsphalt = finalizeCanvasTexture(rCanvas, maxAnisotropy, 14, 1);

  // 8. Crosswalk Zebra Stripes
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 256;
  cCanvas.height = 256;
  const cCtx = cCanvas.getContext('2d')!;
  cCtx.clearRect(0, 0, 256, 256);
  cCtx.fillStyle = '#F8FAFC';
  for (let x = 16; x < 240; x += 40) {
    cCtx.fillRect(x, 12, 22, 232);
  }
  const crosswalk = finalizeCanvasTexture(cCanvas, maxAnisotropy);

  // 9. Soft Radial Contact Shadow
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  shGrad.addColorStop(0.6, 'rgba(15, 23, 42, 0.14)');
  shGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeCanvasTexture(shCanvas, maxAnisotropy);

  return {
    thaiFlag,
    schoolSignMain,
    stainlessRoofSign,
    schoolSignGate,
    stageLedScreen,
    basketballCourt,
    footballPitch,
    domeCourt,
    adminSign,
    pttRestroomSign,
    petanqueCourt,
    roadAsphalt,
    crosswalk,
    contactShadow,
    dispose: () => {
      thaiFlag.dispose();
      schoolSignMain.dispose();
      stainlessRoofSign.dispose();
      schoolSignGate.dispose();
      stageLedScreen.dispose();
      basketballCourt.dispose();
      footballPitch.dispose();
      domeCourt.dispose();
      adminSign.dispose();
      pttRestroomSign.dispose();
      petanqueCourt.dispose();
      roadAsphalt.dispose();
      crosswalk.dispose();
      contactShadow.dispose();
    },
  };
}
