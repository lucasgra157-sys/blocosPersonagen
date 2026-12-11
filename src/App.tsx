import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Music,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AtelierCustomizer } from './components/AtelierCustomizer';
import { SeoThumbnailStudio } from './components/SeoThumbnailStudio';
import { WardrobePanel } from './components/WardrobePanel';
import {
  BOTTOM_ITEMS,
  HAIR_ITEMS,
  SCENE_SHOW_COLORS,
  SCENE_SHOW_NAMES,
  SHOE_ITEMS,
  TOP_ITEMS,
  getDefaultOutfit,
} from './engine/catalog';
import { StudioEngine } from './engine/StudioEngine';
import type { OutfitConfig, StudioPlaybackState, VideoFormat } from './types/studio';

type WorkspaceMode = 'studio' | 'atelier' | 'seo';
type InspectorTab = 'wardrobe' | 'atelier' | 'export';

interface ToastItem {
  id: number;
  msg: string;
  type?: 'ok' | 'warn' | 'err';
}

const fmtTime = (s: number) => {
  const sec = Math.max(0, Math.floor(s));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

export default function App() {
  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StudioEngine | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<WorkspaceMode>('studio');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('wardrobe');
  const [format, setFormat] = useState<VideoFormat>('youtube_kids');
  const [outfit, setOutfit] = useState<OutfitConfig>(() => getDefaultOutfit());
  const [muted, setMuted] = useState(false);
  const [musicVol, setMusicVol] = useState(70);
  const [customTrackName, setCustomTrackName] = useState<string | null>(null);

  const [exportDur, setExportDur] = useState(60);
  const [exportFps, setExportFps] = useState(60);
  const [exportAudio, setExportAudio] = useState(true);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(0);

  const [playback, setPlayback] = useState<StudioPlaybackState>({
    playing: true,
    autoLoop: true,
    localTime: 0,
    sceneIndex: 0,
    cycle: 0,
    recording: false,
    recElapsed: 0,
    recDuration: 60,
    exportPhase: '',
    exportMessage: '',
    exportProgress: 0,
    downloadUrl: null,
    downloadName: null,
  });

  const pushToast = useCallback((msg: string, type?: 'ok' | 'warn' | 'err') => {
    const id = ++toastCounter.current;
    setToasts((prev) => [...prev.slice(-3), { id, msg, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Initialize Three.js StudioEngine once
  useEffect(() => {
    const canvas = stageCanvasRef.current;
    if (!canvas) return;

    const engine = new StudioEngine(canvas, 'youtube_kids', {
      onStateUpdate: (st) => setPlayback(st),
      onOutfitUpdate: (next) => setOutfit(next),
      onToast: pushToast,
    });
    engineRef.current = engine;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      pushToast('Contexto WebGL pausado pelo navegador. Recarregando…', 'warn');
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    return () => {
      canvas.removeEventListener('webglcontextlost', onContextLost);
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushToast]);

  // Sync format switch
  const handleFormatChange = (nextFmt: VideoFormat) => {
    setFormat(nextFmt);
    engineRef.current?.setVideoFormat(nextFmt);
    pushToast(
      nextFmt === 'youtube_kids'
        ? 'Layout alterado para YouTube Kids 1920 × 1080 (16:9)'
        : 'Layout alterado para YouTube Shorts 1080 × 1920 (9:16)',
      'ok'
    );
  };

  // Sync Workspace Mode with Inspector Tab
  const switchWorkspaceMode = (nextMode: WorkspaceMode) => {
    setMode(nextMode);
    if (nextMode === 'atelier') setInspectorTab('atelier');
    else if (nextMode === 'studio' && inspectorTab === 'atelier') setInspectorTab('wardrobe');
  };

  // Wardrobe handlers
  const handleUpdateOutfit = (next: OutfitConfig) => {
    engineRef.current?.audio.unlock();
    setOutfit(next);
    engineRef.current?.applyOutfitUpdate(next, true);
  };

  const handleSelectHair = (id: string) => {
    const item = HAIR_ITEMS.find((h) => h.id === id);
    handleUpdateOutfit({
      ...outfit,
      hair: id,
      hairColor: item?.defaultColor ?? outfit.hairColor,
    });
  };

  const handleSelectTop = (id: string) => {
    const item = TOP_ITEMS.find((t) => t.id === id);
    handleUpdateOutfit({
      ...outfit,
      top: id,
      topStyle: item?.defaultStyle ? { ...item.defaultStyle } : outfit.topStyle,
    });
  };

  const handleSelectBottom = (id: string) => {
    const item = BOTTOM_ITEMS.find((b) => b.id === id);
    handleUpdateOutfit({
      ...outfit,
      bottom: id,
      bottomStyle: item?.defaultStyle ? { ...item.defaultStyle } : outfit.bottomStyle,
    });
  };

  const handleSelectShoes = (id: string) => {
    const item = SHOE_ITEMS.find((s) => s.id === id);
    handleUpdateOutfit({
      ...outfit,
      shoes: id,
      shoeColor: item?.defaultColor ?? outfit.shoeColor,
      shoeAccent: item?.defaultAccent ?? outfit.shoeAccent,
    });
  };

  const handleToggleAcc = (id: string) => {
    const exists = outfit.acc.includes(id);
    const nextAcc = exists ? outfit.acc.filter((a) => a !== id) : [...outfit.acc, id];
    handleUpdateOutfit({ ...outfit, acc: nextAcc });
  };

  const handleSelectScene = (sceneId: number) => {
    handleUpdateOutfit({ ...outfit, scene: sceneId });
  };

  const handleCaptureAvatar = useCallback(
    (opts: { angle: 'front' | 'three_quarter' | 'closeup'; transparentBg: boolean; basicNoobMode?: boolean }) => {
      if (!engineRef.current) return '';
      return engineRef.current.captureAvatarSnapshot(opts);
    },
    []
  );

  // Stage pointer orbit
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  const handleStagePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    engineRef.current?.audio.unlock();
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    engineRef.current?.orbitDelta(e.clientX - dragRef.current.x, e.clientY - dragRef.current.y);
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;
  };

  const handleStagePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    engineRef.current?.zoomDelta(e.deltaY);
  };

  // Audio controls
  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.setMuted(next);
  };

  const handleMusicUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !engineRef.current) return;
    try {
      await engineRef.current.audio.loadCustomFile(file);
      setCustomTrackName(file.name);
      pushToast(`Música "${file.name}" carregada para o vídeo!`, 'ok');
    } catch {
      pushToast('Não foi possível decodificar este áudio.', 'err');
    }
    e.target.value = '';
  };

  const estimatedMb = Math.round(((exportDur <= 60 ? 12000000 : 8000000) * exportDur) / 8 / 1000000);

  return (
    <div className="min-h-screen flex flex-col bg-[#0b0e1c] text-[#f3f5fc]">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-40 h-16 px-6 flex items-center justify-between gap-8 bg-[#0b0e1c]/95 border-b border-white/10">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            switchWorkspaceMode('studio');
          }}
          className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Vista-se e Impressione Studio
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          <button
            type="button"
            onClick={() => switchWorkspaceMode('studio')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              mode === 'studio'
                ? 'text-white border-sky-400'
                : 'text-slate-400 border-transparent hover:text-white'
            }`}
          >
            Estúdio 3D
          </button>
          <button
            type="button"
            onClick={() => switchWorkspaceMode('atelier')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              mode === 'atelier'
                ? 'text-white border-sky-400'
                : 'text-slate-400 border-transparent hover:text-white'
            }`}
          >
            Atelier de Roupas
          </button>
          <button
            type="button"
            onClick={() => switchWorkspaceMode('seo')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              mode === 'seo'
                ? 'text-white border-sky-400'
                : 'text-slate-400 border-transparent hover:text-white'
            }`}
          >
            SEO &amp; Thumbnail
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={playback.recording}
            onClick={() => {
              if (mode === 'seo') setMode('studio');
              setInspectorTab('export');
              engineRef.current?.startExport(exportDur, exportFps, exportAudio);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
          >
            <Film className="w-3.5 h-3.5" />
            {playback.recording ? 'Gravando…' : 'Exportar Vídeo'}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 md:px-6 py-5 space-y-5">
        {/* Workspace Toolbar: Format Switcher & Creator Shortcuts */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-slate-400">Formato do Vídeo</span>
            <div className="inline-flex items-center p-1 rounded-xl bg-[#12162d] border border-white/10">
              <button
                type="button"
                onClick={() => handleFormatChange('youtube_kids')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  format === 'youtube_kids'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                YouTube Kids · 1920×1080 (16:9)
              </button>
              <button
                type="button"
                onClick={() => handleFormatChange('youtube_shorts')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  format === 'youtube_shorts'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                YouTube Shorts · 1080×1920 (9:16)
              </button>
            </div>
          </div>

          {/* Mobile mode tabs */}
          <div className="flex md:hidden items-center gap-1 p-1 rounded-xl bg-[#12162d] border border-white/10">
            <button
              type="button"
              onClick={() => switchWorkspaceMode('studio')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'studio' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Estúdio
            </button>
            <button
              type="button"
              onClick={() => switchWorkspaceMode('atelier')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'atelier' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              Atelier
            </button>
            <button
              type="button"
              onClick={() => switchWorkspaceMode('seo')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                mode === 'seo' ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              SEO &amp; Thumb
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                engineRef.current?.audio.unlock();
                engineRef.current?.randomizeOutfit();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#12162d] hover:bg-[#1a2042] border border-white/10 text-xs font-semibold text-amber-300 transition-colors whitespace-nowrap"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Sortear Look
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#12162d] hover:bg-[#1a2042] border border-white/10 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
              {muted ? 'Mudo' : 'Som Ativo'}
            </button>
            {mode !== 'seo' && (
              <button
                type="button"
                onClick={() => switchWorkspaceMode('seo')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#12162d] hover:bg-[#1a2042] border border-white/10 text-xs font-semibold text-sky-300 transition-colors whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" />
                Ir para Thumbnail &amp; SEO
              </button>
            )}
          </div>
        </div>

        {/* 3D Studio + Inspector Split (kept mounted so WebGL state stays alive!) */}
        <div className={mode === 'seo' ? 'hidden' : 'grid grid-cols-1 xl:grid-cols-12 gap-6 items-start'}>
          {/* Left: Live 3D Stage & Playback Controls */}
          <section className="xl:col-span-8 space-y-4">
            <div className="bg-[#12162d] border border-white/10 rounded-2xl p-4 flex flex-col items-center justify-center">
              <div
                className={`relative overflow-hidden rounded-xl bg-black border border-white/10 ${
                  format === 'youtube_kids'
                    ? 'w-full aspect-video'
                    : 'w-full max-w-[410px] aspect-[9/16]'
                }`}
              >
                <canvas
                  ref={stageCanvasRef}
                  width={1920}
                  height={1080}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerCancel={handleStagePointerUp}
                  onWheel={handleStageWheel}
                  onDoubleClick={() => engineRef.current?.resetCamera()}
                  className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
                />
              </div>

              <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-slate-400">
                <span>Arraste no palco para girar o avatar · Scroll para zoom · Duplo clique centraliza</span>
                <span className="font-mono-tabular text-slate-300">
                  {format === 'youtube_kids' ? '1920 × 1080 · 16:9' : '1080 × 1920 · 9:16'}
                </span>
              </div>
            </div>

            {/* Playback & Scene Timeline */}
            <div className="bg-[#12162d] border border-white/10 rounded-2xl p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={playback.recording}
                    onClick={() => {
                      engineRef.current?.audio.unlock();
                      const i = playback.sceneIndex;
                      engineRef.current?.jumpToScene(i > 0 ? i - 1 : 0);
                    }}
                    className="p-2.5 rounded-lg bg-[#0b0e1c] border border-white/10 hover:border-white/25 disabled:opacity-40"
                    title="Cena anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={playback.recording}
                    onClick={() => {
                      engineRef.current?.audio.unlock();
                      engineRef.current?.setPlaying(!playback.playing);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs disabled:opacity-50"
                  >
                    {playback.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {playback.playing ? 'Pausar' : 'Reproduzir'}
                  </button>
                  <button
                    type="button"
                    disabled={playback.recording}
                    onClick={() => {
                      engineRef.current?.audio.unlock();
                      const i = playback.sceneIndex;
                      if (i < 6) engineRef.current?.jumpToScene(i + 1);
                    }}
                    className="p-2.5 rounded-lg bg-[#0b0e1c] border border-white/10 hover:border-white/25 disabled:opacity-40"
                    title="Próxima cena"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={playback.recording}
                    onClick={() => {
                      engineRef.current?.audio.unlock();
                      engineRef.current?.restartShow();
                    }}
                    className="p-2.5 rounded-lg bg-[#0b0e1c] border border-white/10 hover:border-white/25 disabled:opacity-40"
                    title="Reiniciar show"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={playback.autoLoop}
                    onChange={(e) => engineRef.current?.setAutoLoop(e.target.checked)}
                    className="accent-sky-400"
                  />
                  Loop automático com novos looks
                </label>

                <div className="text-xs font-mono-tabular text-slate-300">
                  Cena {playback.sceneIndex + 1}/7 · {fmtTime(playback.localTime)} / 1:00
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={59.9}
                step={0.05}
                value={playback.localTime}
                disabled={playback.recording}
                onChange={(e) => engineRef.current?.seekLocal(parseFloat(e.target.value))}
                className="studio-slider w-full"
                aria-label="Linha do tempo do desfile"
              />

              <div className="grid grid-cols-7 gap-1.5">
                {SCENE_SHOW_NAMES.map((scName, idx) => {
                  const active = playback.sceneIndex === idx;
                  return (
                    <button
                      key={scName}
                      type="button"
                      disabled={playback.recording}
                      onClick={() => {
                        engineRef.current?.audio.unlock();
                        engineRef.current?.jumpToScene(idx);
                      }}
                      style={{
                        borderColor: active ? SCENE_SHOW_COLORS[idx] : undefined,
                      }}
                      className={`py-1.5 px-1 rounded-lg border text-[11px] font-semibold truncate transition-colors ${
                        active ? 'bg-white/10 text-white' : 'bg-[#0b0e1c] border-white/10 text-slate-400 hover:text-white'
                      }`}
                      title={scName}
                    >
                      {idx + 1}. {scName}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Right: Modular Inspector (Wardrobe / Atelier / Export & Audio) */}
          <aside className="xl:col-span-4 bg-[#12162d] border border-white/10 rounded-2xl p-4 space-y-4">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0b0e1c] border border-white/10">
              <button
                type="button"
                onClick={() => setInspectorTab('wardrobe')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  inspectorTab === 'wardrobe' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Guarda-Roupa
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('atelier')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  inspectorTab === 'atelier' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Atelier Custom
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('export')}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  inspectorTab === 'export' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Vídeo &amp; Áudio
              </button>
            </div>

            <div className="max-h-[760px] overflow-y-auto pr-1">
              {inspectorTab === 'wardrobe' && (
                <WardrobePanel
                  outfit={outfit}
                  onSelectHair={handleSelectHair}
                  onSelectTop={handleSelectTop}
                  onSelectBottom={handleSelectBottom}
                  onSelectShoes={handleSelectShoes}
                  onToggleAcc={handleToggleAcc}
                  onSelectScene={handleSelectScene}
                  onOpenAtelier={() => setInspectorTab('atelier')}
                />
              )}

              {inspectorTab === 'atelier' && (
                <AtelierCustomizer
                  outfit={outfit}
                  onUpdateOutfit={handleUpdateOutfit}
                  onRandomize={() => {
                    engineRef.current?.audio.unlock();
                    engineRef.current?.randomizeOutfit();
                  }}
                />
              )}

              {inspectorTab === 'export' && (
                <div className="space-y-6">
                  <div className="pb-3 border-b border-white/10">
                    <h3 className="font-display text-base font-bold text-white">Gravação &amp; Exportação</h3>
                    <p className="text-xs text-slate-400">
                      Renderize em {format === 'youtube_kids' ? '1920 × 1080 (YouTube Kids)' : '1080 × 1920 (YouTube Shorts)'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-xs font-semibold text-slate-300">
                      Duração
                      <select
                        value={exportDur}
                        onChange={(e) => setExportDur(parseInt(e.target.value, 10))}
                        className="mt-1.5 w-full px-3 py-2 rounded-xl bg-[#0b0e1c] border border-white/10 text-xs text-white"
                      >
                        <option value={15}>15 segundos</option>
                        <option value={30}>30 segundos</option>
                        <option value={60}>60 segundos</option>
                        <option value={180}>3 minutos</option>
                        <option value={300}>5 minutos</option>
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-slate-300">
                      Taxa de Quadros (FPS)
                      <select
                        value={exportFps}
                        onChange={(e) => setExportFps(parseInt(e.target.value, 10))}
                        className="mt-1.5 w-full px-3 py-2 rounded-xl bg-[#0b0e1c] border border-white/10 text-xs text-white"
                      >
                        <option value={30}>30 fps</option>
                        <option value={60}>60 fps</option>
                      </select>
                    </label>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exportAudio}
                      onChange={(e) => setExportAudio(e.target.checked)}
                      className="accent-sky-400"
                    />
                    Incluir música e efeitos sonoros no vídeo
                  </label>

                  <div className="text-xs text-slate-400 font-mono-tabular">
                    {format === 'youtube_kids' ? '1920 × 1080 · 16:9' : '1080 × 1920 · 9:16'} · {exportFps} fps · ~{estimatedMb} MB
                  </div>

                  <button
                    type="button"
                    disabled={playback.recording}
                    onClick={() => engineRef.current?.startExport(exportDur, exportFps, exportAudio)}
                    className="w-full py-3.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-bold text-sm transition-colors"
                  >
                    {playback.recording ? 'Gravando Vídeo…' : 'Iniciar Gravação do Vídeo'}
                  </button>

                  {/* Audio Controls */}
                  <div className="pt-4 border-t border-white/10 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5 text-sky-400" />
                        Trilha Sonora &amp; Efeitos
                      </span>
                      <span className="text-xs font-mono-tabular text-slate-400">{musicVol}%</span>
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={musicVol}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        setMusicVol(v);
                        engineRef.current?.audio.setVolume(v / 100);
                      }}
                      className="studio-slider w-full"
                      aria-label="Volume da música"
                    />

                    <input
                      ref={musicInputRef}
                      type="file"
                      accept=".mp3,.wav,audio/*"
                      onChange={handleMusicUpload}
                      hidden
                    />

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => musicInputRef.current?.click()}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#0b0e1c] hover:bg-[#161b38] border border-white/10 text-xs font-semibold text-slate-200"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Importar MP3 / WAV
                      </button>
                      {customTrackName && (
                        <button
                          type="button"
                          onClick={() => {
                            engineRef.current?.audio.clearCustomFile();
                            setCustomTrackName(null);
                            pushToast('Música importada removida.', 'ok');
                          }}
                          className="px-3 py-2.5 rounded-xl bg-rose-500/15 text-rose-300 text-xs font-semibold"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                    {customTrackName && (
                      <div className="text-xs text-sky-300 truncate">Tocando: {customTrackName}</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>

        {/* SEO & Thumbnail Studio */}
        {mode === 'seo' && (
          <SeoThumbnailStudio
            format={format}
            outfit={outfit}
            onCaptureAvatar={handleCaptureAvatar}
            onToast={pushToast}
          />
        )}
      </main>

      {/* Recording / Export Status Dock */}
      {playback.exportPhase && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 w-[min(540px,92vw)] z-50 bg-[#12162d] border border-white/15 rounded-2xl p-4 shadow-2xl space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-sm font-bold text-white">{playback.exportPhase}</span>
            <span className="text-xs font-mono-tabular text-slate-300">
              {fmtTime(playback.recElapsed)} / {fmtTime(playback.recDuration)}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-[#0b0e1c] overflow-hidden border border-white/10">
            <div
              className="h-full bg-sky-400 transition-all duration-150"
              style={{
                width: `${
                  playback.exportPhase === 'PRONTO'
                    ? 100
                    : Math.min(100, (playback.recElapsed / Math.max(1, playback.recDuration)) * 100)
                }%`,
              }}
            />
          </div>
          <div className="text-xs text-slate-300">{playback.exportMessage}</div>
          <div className="flex items-center gap-2">
            {playback.recording ? (
              <button
                type="button"
                onClick={() => engineRef.current?.cancelExport()}
                className="px-3 py-1.5 rounded-lg bg-[#1c2345] text-xs font-semibold text-slate-200 hover:bg-[#262f59]"
              >
                Cancelar Gravação
              </button>
            ) : (
              <>
                {playback.downloadUrl && playback.downloadName && (
                  <a
                    href={playback.downloadUrl}
                    download={playback.downloadName}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-400 text-slate-950 text-xs font-bold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar Novamente
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => engineRef.current?.clearExportBanner()}
                  className="ml-auto px-3 py-1.5 rounded-lg bg-[#1c2345] text-xs font-semibold text-slate-200"
                >
                  Fechar
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Toasts (clean borderless subtle cards, no thick border-l-4) */}
      <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-xl ${
              t.type === 'err'
                ? 'bg-rose-950/95 border-rose-500/40 text-rose-100'
                : t.type === 'warn'
                ? 'bg-amber-950/95 border-amber-500/40 text-amber-100'
                : 'bg-[#151a36] border-white/15 text-white'
            }`}
          >
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
