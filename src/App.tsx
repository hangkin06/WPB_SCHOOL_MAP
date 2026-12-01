import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  MapPin,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import { CameraRequest, SchoolMapCanvas } from './components/SchoolMapCanvas';
import {
  CAMPUS_LANDMARKS,
  CampusZone,
  OVERVIEW_CAMERA,
  ZONE_TITLES,
} from './scene/campusData';

const ZONE_ORDER: CampusZone[] = ['north', 'center', 'right', 'left'];

const TIME_PRESETS = [
  { label: 'เช้า', hour: 7.0, icon: Sunrise },
  { label: 'กลางวัน', hour: 12.0, icon: Sun },
  { label: 'เย็น', hour: 17.75, icon: Sunset },
  { label: 'กลางคืน', hour: 20.5, icon: Moon },
] as const;

function formatThaiTime(hourFloat: number): { clock: string; period: string } {
  const normalized = ((hourFloat % 24) + 24) % 24;
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  const clock = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} น.`;

  let period = 'กลางคืน';
  if (normalized >= 5.5 && normalized < 8.5) period = 'ยามเช้า';
  else if (normalized >= 8.5 && normalized < 12) period = 'ช่วงสาย';
  else if (normalized >= 12 && normalized < 16.5) period = 'ช่วงบ่าย';
  else if (normalized >= 16.5 && normalized < 19) period = 'ยามเย็น (เปิดไฟอาคาร)';
  else period = 'กลางคืน (เปิดไฟถนนและอาคาร)';

  return { clock, period };
}

export default function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cameraRequest, setCameraRequest] = useState<CameraRequest | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<number>(10.5);
  const [autoCycle, setAutoCycle] = useState<boolean>(false);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [leftMenuOpen, setLeftMenuOpen] = useState<boolean>(true);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(true);

  const isNightUi = timeOfDay < 6.0 || timeOfDay >= 18.25;

  const selectedLandmark = useMemo(
    () => CAMPUS_LANDMARKS.find((l) => l.id === selectedId) ?? null,
    [selectedId]
  );

  const groupedLandmarks = useMemo(() => {
    return ZONE_ORDER.map((zone) => ({
      zone,
      title: ZONE_TITLES[zone],
      items: CAMPUS_LANDMARKS.filter((l) => l.zone === zone),
    }));
  }, []);

  // Optional smooth auto day/night progression
  useEffect(() => {
    if (!autoCycle) return;
    let last = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      setTimeOfDay((prev) => (prev + dt * 0.85) % 24);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [autoCycle]);

  const handleSelectLandmark = (id: string | null) => {
    setSelectedId(id);
    if (!id) return;
    const target = CAMPUS_LANDMARKS.find((l) => l.id === id);
    if (!target) return;
    setCameraRequest({
      position: target.cameraPos,
      target: target.targetPos,
      nonce: Date.now() + Math.random(),
    });
  };

  const handleResetOverview = () => {
    setSelectedId(null);
    setCameraRequest({
      position: OVERVIEW_CAMERA.position,
      target: OVERVIEW_CAMERA.target,
      nonce: Date.now() + Math.random(),
    });
  };

  const handleStepLandmark = (dir: -1 | 1) => {
    if (!selectedLandmark) {
      handleSelectLandmark(CAMPUS_LANDMARKS[0].id);
      return;
    }
    const idx = CAMPUS_LANDMARKS.findIndex((l) => l.id === selectedLandmark.id);
    const nextIdx = (idx + dir + CAMPUS_LANDMARKS.length) % CAMPUS_LANDMARKS.length;
    handleSelectLandmark(CAMPUS_LANDMARKS[nextIdx].id);
  };

  const { clock, period } = formatThaiTime(timeOfDay);

  // Adaptive Day/Night surface classes (zero backdrop-filter over WebGL!)
  const surfaceClass = isNightUi
    ? 'bg-slate-900/95 text-slate-100 border-slate-700/90 shadow-xl shadow-black/40'
    : 'bg-white/95 text-slate-900 border-slate-200/95 shadow-lg shadow-slate-900/10';

  const mutedTextClass = isNightUi ? 'text-slate-400' : 'text-slate-500';
  const dividerClass = isNightUi ? 'border-slate-800' : 'border-slate-200/80';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-sky-200">
      {/* Full-Viewport 3D Interactive School Map */}
      <SchoolMapCanvas
        selectedId={selectedId}
        onSelectLandmark={handleSelectLandmark}
        cameraRequest={cameraRequest}
        timeOfDay={timeOfDay}
        showLabels={showLabels}
        isNightUi={isNightUi}
      />

      {/* Top Header Strip */}
      <header className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center px-3 w-full max-w-2xl">
        <div
          className={`pointer-events-auto flex items-center gap-4 px-4 py-2 rounded-xl border transition-colors duration-200 ${surfaceClass}`}
        >
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Inline Thai School Crest SVG */}
            <svg
              width="28"
              height="28"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <circle cx="16" cy="16" r="14" fill="#1E3A8A" stroke="#FBBF24" strokeWidth="2.2" />
              <path d="M16 6L22 14H10L16 6Z" fill="#FBBF24" />
              <rect x="11" y="15" width="10" height="8" rx="1.5" fill="#FFFFFF" />
              <rect x="14.5" y="18" width="3" height="5" fill="#1E3A8A" />
            </svg>
            <div className="leading-tight">
              <h1 className="font-display text-sm sm:text-base font-bold tracking-tight whitespace-nowrap">
                โรงเรียนวัดพุทธบูชา
              </h1>
              <p className={`text-[11px] whitespace-nowrap ${mutedTextClass}`}>
                แผนที่ 3 มิติ · ด้านหน้าติดถนนพุทธบูชา (ทิศเหนือ)
              </p>
            </div>
          </div>

          <div className={`h-6 w-px ${isNightUi ? 'bg-slate-700' : 'bg-slate-200'}`} />

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleResetOverview}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                selectedId === null
                  ? 'bg-blue-600 text-white'
                  : isNightUi
                  ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              title="กลับสู่มุมมองภาพรวมทั้งโรงเรียน"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ภาพรวม</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLabels((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isNightUi
                  ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              title={showLabels ? 'ซ่อนป้ายชื่ออาคารบนแผนที่' : 'แสดงป้ายชื่ออาคารบนแผนที่'}
            >
              {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{showLabels ? 'ซ่อนป้าย' : 'แสดงป้าย'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Left Menu: Building Directory (เมนูด้านซ้ายสำหรับเลือกกดไปดูแต่ละอาคาร) */}
      <aside className="pointer-events-none absolute top-18 sm:top-4 left-3 z-20 flex items-start gap-2">
        {leftMenuOpen ? (
          <nav
            aria-label="รายการอาคารและสถานที่"
            className={`pointer-events-auto w-60 sm:w-64 max-h-[calc(100vh-8.5rem)] flex flex-col rounded-xl border transition-colors duration-200 ${surfaceClass}`}
          >
            <div className={`flex items-center justify-between px-3.5 py-2.5 border-b ${dividerClass}`}>
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="font-display text-xs font-bold truncate">
                  สถานที่ภายในโรงเรียน
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLeftMenuOpen(false)}
                className={`p-1 rounded-md transition-colors cursor-pointer ${
                  isNightUi ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
                title="พับเมนูด้านซ้าย"
                aria-label="พับเมนูด้านซ้าย"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="campus-scroll overflow-y-auto px-2.5 py-2 space-y-3">
              {groupedLandmarks.map((group) => (
                <div key={group.zone}>
                  <div
                    className={`px-2 pb-1 text-[11px] font-display font-semibold ${mutedTextClass}`}
                  >
                    {group.title}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const active = selectedId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectLandmark(item.id)}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-blue-600 text-white font-semibold'
                              : isNightUi
                              ? 'text-slate-200 hover:bg-slate-800/90'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: active ? '#FDE047' : item.accentColor,
                            }}
                          />
                          <span className="truncate">{item.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </nav>
        ) : (
          <button
            type="button"
            onClick={() => setLeftMenuOpen(true)}
            className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-display font-semibold transition-colors cursor-pointer ${surfaceClass}`}
            title="เปิดเมนูเลือกอาคาร"
          >
            <MapPin className="w-4 h-4 text-blue-600" />
            <span>อาคาร</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </aside>

      {/* Right Panel: Day / Night Time Control (แถบปรับเวลา กลางวัน/กลางคืน ด้านขวา) */}
      <aside className="pointer-events-none absolute top-18 sm:top-4 right-3 z-20 flex items-start justify-end">
        {rightPanelOpen ? (
          <section
            aria-label="ควบคุมเวลา กลางวัน-กลางคืน"
            className={`pointer-events-auto w-60 sm:w-64 rounded-xl border p-3.5 transition-colors duration-200 ${surfaceClass}`}
          >
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                {isNightUi ? (
                  <Moon className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                )}
                <span className="font-display text-xs font-bold">เวลา กลางวัน / กลางคืน</span>
              </div>
              <button
                type="button"
                onClick={() => setRightPanelOpen(false)}
                className={`p-1 rounded-md transition-colors cursor-pointer ${
                  isNightUi ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
                title="พับแถบเวลา"
                aria-label="พับแถบเวลา"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Live Clock & Period Display */}
            <div className="flex items-baseline justify-between mb-2">
              <span className="font-display text-lg font-bold tabular-nums">{clock}</span>
              <span className={`text-[11px] truncate ml-2 ${mutedTextClass}`}>{period}</span>
            </div>

            {/* 24h Slider with Sky Gradient Track */}
            <div className="mb-3">
              <input
                type="range"
                min={0}
                max={23.95}
                step={0.1}
                value={timeOfDay}
                onChange={(e) => {
                  setAutoCycle(false);
                  setTimeOfDay(parseFloat(e.target.value));
                }}
                aria-label="ปรับเวลา 00:00 ถึง 24:00"
                className="time-slider w-full cursor-pointer"
                style={{
                  background:
                    'linear-gradient(90deg, #0f172a 0%, #1e293b 20%, #fb923c 28%, #38bdf8 50%, #f97316 74%, #1e293b 82%, #0f172a 100%)',
                }}
              />
              <div className={`flex justify-between text-[10px] mt-1 tabular-nums ${mutedTextClass}`}>
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>24:00</span>
              </div>
            </div>

            {/* Quick Day / Sunset / Night Preset Buttons */}
            <div className="grid grid-cols-4 gap-1 mb-2.5">
              {TIME_PRESETS.map((preset) => {
                const Icon = preset.icon;
                const isClose = Math.abs(timeOfDay - preset.hour) < 1.2;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setAutoCycle(false);
                      setTimeOfDay(preset.hour);
                    }}
                    className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      isClose
                        ? 'bg-blue-600 text-white'
                        : isNightUi
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="whitespace-nowrap">{preset.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Auto-Cycle Toggle + North Compass Hint */}
            <div className={`flex items-center justify-between pt-2 border-t ${dividerClass}`}>
              <button
                type="button"
                onClick={() => setAutoCycle((a) => !a)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                  autoCycle
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : isNightUi
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {autoCycle ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span className="whitespace-nowrap">
                  {autoCycle ? 'หยุดเวลา' : 'หมุนเวลาอัตโนมัติ'}
                </span>
              </button>

              <div className={`flex items-center gap-1 text-[11px] ${mutedTextClass}`} title="ด้านหน้าติดถนนใหญ่คือทิศเหนือ">
                <Compass className="w-3.5 h-3.5 text-red-500" />
                <span>เหนือ = ถนนใหญ่</span>
              </div>
            </div>
          </section>
        ) : (
          <button
            type="button"
            onClick={() => setRightPanelOpen(true)}
            className={`pointer-events-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-display font-semibold transition-colors cursor-pointer ${surfaceClass}`}
            title="เปิดแถบปรับเวลากลางวัน-กลางคืน"
          >
            {isNightUi ? (
              <Moon className="w-4 h-4 text-amber-400" />
            ) : (
              <Sun className="w-4 h-4 text-amber-500" />
            )}
            <span className="tabular-nums">{clock}</span>
          </button>
        )}
      </aside>

      {/* Bottom Selected Building Card or Subtle Controls Hint */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-full max-w-xl px-3 flex justify-center">
        {selectedLandmark ? (
          <div
            className={`pointer-events-auto w-full rounded-xl border px-4 py-3 transition-colors duration-200 ${surfaceClass}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className={`flex items-center gap-1.5 text-[11px] font-medium mb-0.5 ${mutedTextClass}`}>
                  <span
                    className="inline-block w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: selectedLandmark.accentColor }}
                  />
                  <span>{selectedLandmark.zoneLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedLandmark.category}</span>
                </div>
                <h2 className="font-display text-sm sm:text-base font-bold truncate">
                  {selectedLandmark.name}
                </h2>
                <p className={`text-xs leading-relaxed mt-1 ${isNightUi ? 'text-slate-300' : 'text-slate-600'}`}>
                  {selectedLandmark.description}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStepLandmark(-1)}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isNightUi ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
                  }`}
                  title="อาคารก่อนหน้า"
                  aria-label="อาคารก่อนหน้า"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepLandmark(1)}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isNightUi ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
                  }`}
                  title="อาคารถัดไป"
                  aria-label="อาคารถัดไป"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    isNightUi ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                  }`}
                  title="ปิดรายละเอียด"
                  aria-label="ปิดรายละเอียด"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`pointer-events-auto px-3.5 py-1.5 rounded-xl border text-[11px] sm:text-xs text-center whitespace-nowrap overflow-hidden text-ellipsis max-w-full ${surfaceClass}`}
          >
            ลากเพื่อหมุน 360° · เลื่อนลูกกลิ้งเพื่อซูม · คลิกขวาเพื่อเลื่อนมุมมอง · คลิกที่ป้ายหรืออาคารเพื่อเข้าชม
          </div>
        )}
      </div>
    </main>
  );
}
