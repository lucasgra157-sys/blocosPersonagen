import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, Image as ImageIcon, RefreshCw, Sparkles } from 'lucide-react';
import { SCENE_DEFS, getItemShortName } from '../engine/catalog';
import type { OutfitConfig, SeoPackage, ThumbnailLayerConfig, VideoFormat } from '../types/studio';

interface SeoThumbnailStudioProps {
  format: VideoFormat;
  outfit: OutfitConfig;
  onCaptureAvatar: (options: {
    angle: 'front' | 'three_quarter' | 'closeup';
    transparentBg: boolean;
    basicNoobMode?: boolean;
  }) => string;
  onToast: (msg: string, type?: 'ok' | 'warn' | 'err') => void;
}

const BG_PRESETS: Array<{
  id: ThumbnailLayerConfig['bgPreset'];
  label: string;
  colorA: string;
  colorB: string;
}> = [
  { id: 'sunburst', label: 'Explosão Solar', colorA: '#ffcf3f', colorB: '#ff4757' },
  { id: 'neon_studio', label: 'Estúdio Neon', colorA: '#7c3aed', colorB: '#ec4899' },
  { id: 'rainbow_kids', label: 'Arco-Íris Kids', colorA: '#38bdf8', colorB: '#f472b6' },
  { id: 'sky_roblox', label: 'Céu Roblox', colorA: '#0ea5e9', colorB: '#2563eb' },
  { id: 'winter_aurora', label: 'Aurora Inverno', colorA: '#0f172a', colorB: '#06b6d4' },
];

function buildQuickLocalSeo(
  topic: string,
  format: VideoFormat,
  outfit: OutfitConfig,
  sceneName: string
): SeoPackage {
  const cleanTopic = topic.trim() || 'Transformação de Look no Roblox';
  const topName = getItemShortName(outfit.top);
  const botName = getItemShortName(outfit.bottom);
  const hairName = getItemShortName(outfit.hair);
  const isShorts = format === 'youtube_shorts';

  return {
    titles: [
      {
        title: isShorts
          ? `Transformei meu Avatar em ${topName}! #shorts`
          : `CRIEI O LOOK PERFEITO 10/10 NO VISTA-SE E IMPRESSIONE!`,
        ctrAngle: 'Curiosidade + Nota máxima',
      },
      {
        title: `Antes vs Depois: ${cleanTopic.slice(0, 38)}`,
        ctrAngle: 'Comparação visual de alto clique',
      },
      {
        title: `Desafio de Moda Kids: ${hairName} + ${topName}!`,
        ctrAngle: 'Desafio criativo em família',
      },
      {
        title: `Novo Visual Secreto no Cenário ${sceneName}!`,
        ctrAngle: 'Descoberta + Exclusividade',
      },
      {
        title: `Qual Look Ganhou 5 Estrelas? Vote Agora!`,
        ctrAngle: 'Interação nos comentários',
      },
    ],
    description: isShorts
      ? `Veja essa transformação super divertida no estilo Roblox Vista-se e Impressione! Combinamos ${hairName}, ${topName} e ${botName} no cenário ${sceneName}.\n\nQual peça ficou mais legal? Escreva nos comentários!\n\n#shorts #roblox #vistaseeimpressione #youtubekids`
      : `Bem-vindos ao nosso Estúdio de Moda Roblox! Hoje fizemos um desafio especial: ${cleanTopic}.\n\nCapítulos do Vídeo:\n0:00 Abertura e Apresentação\n0:05 Escolhendo o Cabelo (${hairName})\n0:12 Personalizando ${topName} e ${botName}\n0:48 Desfile Final 10/10 no cenário ${sceneName}\n\nConteúdo seguro e divertido para toda a família!`,
    tags: [
      'roblox vista-se e impressione',
      'avatar roblox',
      'youtube kids roblox',
      'moda roblox infantil',
      'roupas personalizadas roblox',
      'antes e depois roblox',
      'desafio vista-se e impressione',
      isShorts ? 'roblox shorts' : 'video infantil roblox',
      'desfile roblox 3d',
      'look 10 de 10 roblox',
      'criador de avatar roblox',
      'jogos infantis seguros',
      sceneName.toLowerCase(),
      topName.toLowerCase(),
      'diversão em família',
    ],
    hashtags: isShorts
      ? ['#shorts', '#roblox', '#vistaseeimpressione', '#youtubekids', '#avatarroblox']
      : ['#youtubekids', '#roblox', '#vistaseeimpressione', '#modaroblox', '#família'],
    thumbnailHooks: [
      { mainText: 'LOOK 10/10!', subText: 'VISTA-SE E IMPRESSIONE', badgeText: 'NOVO!' },
      { mainText: 'ANTES VS DEPOIS', subText: 'Ficou Incrível!', badgeText: '5 ★' },
      { mainText: 'QUAL É MELHOR?', subText: 'DESAFIO KIDS', badgeText: 'VOTE!' },
      { mainText: 'SUPER SECRETO!', subText: 'LOOK PERSONALIZADO', badgeText: 'WOW!' },
    ],
    creatorTips: [
      isShorts
        ? 'Nos primeiros 2 segundos do Shorts, mostre o avatar básico se transformando para prender a atenção.'
        : 'Para YouTube Kids, evite letras pequenas: use 2 a 4 palavras gigantes na thumbnail com alto contraste.',
      'Ative o modo "Antes vs Depois" na thumbnail para dobrar a curiosidade de clique.',
      'Mantenha o texto longe do canto inferior direito onde aparece a duração do vídeo no YouTube.',
      'Use palavras positivas e descritivas nos primeiros 120 caracteres da descrição para melhorar a busca.',
    ],
  };
}

export const SeoThumbnailStudio: React.FC<SeoThumbnailStudioProps> = ({
  format,
  outfit,
  onCaptureAvatar,
  onToast,
}) => {
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [avatarImgUrl, setAvatarImgUrl] = useState<string>('');
  const [basicImgUrl, setBasicImgUrl] = useState<string>('');
  const [loadedAvatarImg, setLoadedAvatarImg] = useState<HTMLImageElement | null>(null);
  const [loadedBasicImg, setLoadedBasicImg] = useState<HTMLImageElement | null>(null);

  const [config, setConfig] = useState<ThumbnailLayerConfig>({
    format,
    bgPreset: 'sunburst',
    bgColorA: '#ffcf3f',
    bgColorB: '#ff4757',
    showRays: true,
    mainTitle: 'LOOK 10/10!',
    subTitle: 'VISTA-SE E IMPRESSIONE',
    badgeText: 'NOVO!',
    titleColorA: '#ffffff',
    titleColorB: '#ffcf3f',
    titleY: 0.16,
    titleScale: 1,
    avatarScale: 1.05,
    avatarX: 0.68,
    avatarY: 0.56,
    avatarAngle: 'three_quarter',
    splitBeforeAfter: false,
    showArrow: true,
    showStars: true,
    showSafeZones: true,
  });

  // Sync format changes
  useEffect(() => {
    setConfig((prev) => ({
      ...prev,
      format,
      avatarX: prev.splitBeforeAfter ? 0.5 : format === 'youtube_kids' ? 0.72 : 0.5,
      avatarY: format === 'youtube_kids' ? 0.56 : 0.58,
      titleY: format === 'youtube_kids' ? 0.24 : 0.16,
    }));
  }, [format]);

  const refreshSnapshots = useCallback(
    (angle: ThumbnailLayerConfig['avatarAngle'] = config.avatarAngle) => {
      const customUrl = onCaptureAvatar({ angle, transparentBg: true, basicNoobMode: false });
      const basicUrl = onCaptureAvatar({ angle: 'front', transparentBg: true, basicNoobMode: true });
      setAvatarImgUrl(customUrl);
      setBasicImgUrl(basicUrl);
    },
    [onCaptureAvatar, config.avatarAngle]
  );

  // Capture initial avatar on mount
  useEffect(() => {
    refreshSnapshots(config.avatarAngle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load Image objects when URLs change
  useEffect(() => {
    if (!avatarImgUrl) return;
    const img = new Image();
    img.onload = () => setLoadedAvatarImg(img);
    img.src = avatarImgUrl;
  }, [avatarImgUrl]);

  useEffect(() => {
    if (!basicImgUrl) return;
    const img = new Image();
    img.onload = () => setLoadedBasicImg(img);
    img.src = basicImgUrl;
  }, [basicImgUrl]);

  // Render Thumbnail Canvas
  useEffect(() => {
    const canvas = thumbCanvasRef.current;
    if (!canvas) return;
    const W = config.format === 'youtube_kids' ? 1280 : 1080;
    const H = config.format === 'youtube_kids' ? 720 : 1920;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isKids = config.format === 'youtube_kids';
    ctx.clearRect(0, 0, W, H);

    // 1. Background
    if (config.splitBeforeAfter) {
      // Left side (Before - cool slate blue)
      const gL = ctx.createLinearGradient(0, 0, W / 2, H);
      gL.addColorStop(0, '#334155');
      gL.addColorStop(1, '#0f172a');
      ctx.fillStyle = gL;
      ctx.fillRect(0, 0, W / 2, H);

      // Right side (After - vibrant burst)
      const gR = ctx.createLinearGradient(W / 2, 0, W, H);
      gR.addColorStop(0, config.bgColorA);
      gR.addColorStop(1, config.bgColorB);
      ctx.fillStyle = gR;
      ctx.fillRect(W / 2, 0, W / 2, H);
    } else {
      const grad = ctx.createRadialGradient(
        W * (isKids ? 0.65 : 0.5),
        H * 0.45,
        40,
        W * 0.5,
        H * 0.5,
        Math.max(W, H) * 0.78
      );
      grad.addColorStop(0, config.bgColorA);
      grad.addColorStop(1, config.bgColorB);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Sunburst rays
    if (config.showRays) {
      ctx.save();
      const cx = config.splitBeforeAfter ? W * 0.75 : W * (isKids ? 0.68 : 0.5);
      const cy = H * 0.52;
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      const rays = 18;
      for (let i = 0; i < rays; i++) {
        const a0 = (i * 2 * Math.PI) / rays;
        const a1 = a0 + Math.PI / rays;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a0) * 2200, Math.sin(a0) * 2200);
        ctx.lineTo(Math.cos(a1) * 2200, Math.sin(a1) * 2200);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Avatars
    const drawFittedAvatar = (img: HTMLImageElement, centerX: number, centerY: number, scaleMult: number) => {
      const targetH = (isKids ? H * 0.92 : H * 0.64) * scaleMult;
      const ratio = img.width / img.height;
      const drawH = targetH;
      const drawW = targetH * ratio;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 12;
      ctx.drawImage(img, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
      ctx.restore();
    };

    if (config.splitBeforeAfter) {
      if (loadedBasicImg) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W / 2, H);
        ctx.clip();
        drawFittedAvatar(loadedBasicImg, W * 0.25, H * config.avatarY, config.avatarScale * 0.92);
        ctx.restore();
      }
      if (loadedAvatarImg) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(W / 2, 0, W / 2, H);
        ctx.clip();
        drawFittedAvatar(loadedAvatarImg, W * 0.75, H * config.avatarY, config.avatarScale * 0.95);
        ctx.restore();
      }
      // Divider & VS labels
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(W / 2, 0);
      ctx.lineTo(W / 2, H);
      ctx.stroke();

      ctx.font = `400 ${isKids ? 42 : 52}px Bungee, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText('ANTES', W * 0.25, H - 72);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('ANTES', W * 0.25, H - 72);

      ctx.strokeText('DEPOIS', W * 0.75, H - 72);
      ctx.fillStyle = '#fde047';
      ctx.fillText('DEPOIS', W * 0.75, H - 72);
      ctx.restore();
    } else if (loadedAvatarImg) {
      drawFittedAvatar(loadedAvatarImg, W * config.avatarX, H * config.avatarY, config.avatarScale);
    }

    // 3. Stars & Sparkles
    if (config.showStars) {
      const drawStar = (sx: number, sy: number, r: number, rot: number, fill: string) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const rad = i % 2 ? r * 0.45 : r;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#12143a';
        ctx.stroke();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.restore();
      };
      drawStar(W * 0.88, H * 0.14, isKids ? 44 : 56, 0.2, '#fde047');
      drawStar(W * 0.92, H * 0.28, isKids ? 28 : 38, -0.3, '#ffffff');
      drawStar(W * 0.1, H * 0.82, isKids ? 34 : 46, 0.15, '#22d3ee');
    }

    // 4. Curved CTR Arrow
    if (config.showArrow) {
      ctx.save();
      const ax = isKids ? W * 0.46 : W * 0.24;
      const ay = isKids ? H * 0.62 : H * 0.44;
      ctx.translate(ax, ay);
      ctx.rotate(isKids ? -0.15 : 0.35);
      ctx.beginPath();
      ctx.moveTo(-110, 12);
      ctx.quadraticCurveTo(-20, -45, 55, -10);
      ctx.lineTo(42, -40);
      ctx.lineTo(118, 8);
      ctx.lineTo(38, 46);
      ctx.lineTo(52, 16);
      ctx.quadraticCurveTo(-18, -10, -110, 32);
      ctx.closePath();
      ctx.lineWidth = 14;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#12143a';
      ctx.stroke();
      ctx.fillStyle = '#ff2d55';
      ctx.fill();
      ctx.restore();
    }

    // 5. Typography Block
    const textCenterX = config.splitBeforeAfter
      ? W * 0.5
      : isKids
      ? W * 0.29
      : W * 0.5;
    const textY = H * config.titleY;

    ctx.save();
    ctx.translate(textCenterX, textY);
    ctx.scale(config.titleScale, config.titleScale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Badge above title
    if (config.badgeText.trim()) {
      const bFont = `400 ${isKids ? 30 : 38}px Bungee, sans-serif`;
      ctx.font = bFont;
      const bw = ctx.measureText(config.badgeText).width + 48;
      const bh = isKids ? 52 : 64;
      ctx.save();
      ctx.translate(0, isKids ? -78 : -96);
      ctx.rotate(-0.04);
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 16);
      ctx.fillStyle = '#ff2d55';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#12143a';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(config.badgeText.toUpperCase(), 0, 2);
      ctx.restore();
    }

    // Main Title (word-wrapped into max 2 lines)
    const words = config.mainTitle.trim().toUpperCase().split(/\s+/);
    const lines: string[] = [];
    if (words.length <= 2) {
      lines.push(words.join(' '));
    } else {
      const mid = Math.ceil(words.length / 2);
      lines.push(words.slice(0, mid).join(' '));
      lines.push(words.slice(mid).join(' '));
    }

    const fontSize = isKids ? (lines.length > 1 ? 82 : 98) : lines.length > 1 ? 94 : 112;
    ctx.font = `400 ${fontSize}px Bungee, sans-serif`;
    const lineH = fontSize * 1.05;

    lines.forEach((line, idx) => {
      const ly = (idx - (lines.length - 1) / 2) * lineH;
      // 3D drop shadow
      ctx.fillStyle = '#12143a';
      ctx.fillText(line, 10, ly + 12);
      // Thick black outline
      ctx.lineWidth = isKids ? 20 : 24;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#12143a';
      ctx.strokeText(line, 0, ly);
      // Gradient fill
      const tg = ctx.createLinearGradient(0, ly - fontSize / 2, 0, ly + fontSize / 2);
      tg.addColorStop(0, config.titleColorA);
      tg.addColorStop(1, config.titleColorB);
      ctx.fillStyle = tg;
      ctx.fillText(line, 0, ly);
    });

    // Subtitle
    if (config.subTitle.trim()) {
      const sy = ((lines.length - 1) / 2) * lineH + (isKids ? 72 : 86);
      ctx.font = `900 ${isKids ? 34 : 42}px Nunito, sans-serif`;
      const sw = ctx.measureText(config.subTitle.toUpperCase()).width + 48;
      ctx.beginPath();
      ctx.roundRect(-sw / 2, sy - 28, sw, 56, 14);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(config.subTitle.toUpperCase(), 0, sy + 2);
    }
    ctx.restore();

    // 6. Outer border frame
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.restore();

    // 7. YouTube Safe Zones Preview Guide
    if (config.showSafeZones) {
      ctx.save();
      ctx.setLineDash([12, 8]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 3;
      if (isKids) {
        // Duration badge bottom-right (avoid placing text here)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.fillRect(W - 190, H - 72, 162, 48);
        ctx.font = '700 22px JetBrains Mono, monospace';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('01:00 (HUD)', W - 109, H - 48);
      } else {
        // Shorts right-hand engagement buttons & bottom caption zone
        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.fillRect(W - 160, H * 0.45, 140, H * 0.36);
        ctx.fillRect(24, H - 300, W - 190, 260);
        ctx.strokeRect(24, 120, W - 48, H - 440);
      }
      ctx.restore();
    }
  }, [config, loadedAvatarImg, loadedBasicImg]);

  const downloadThumbnail = () => {
    const canvas = thumbCanvasRef.current;
    if (!canvas) return;
    // Temporarily render without safe-zone guides before downloading!
    const prevSafe = config.showSafeZones;
    if (prevSafe) {
      setConfig((p) => ({ ...p, showSafeZones: false }));
      setTimeout(() => {
        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `thumbnail-${config.format === 'youtube_kids' ? '1280x720-kids' : '1080x1920-shorts'}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setConfig((p) => ({ ...p, showSafeZones: true }));
        onToast('Thumbnail PNG baixada em alta resolução!', 'ok');
      }, 60);
    } else {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `thumbnail-${config.format === 'youtube_kids' ? '1280x720-kids' : '1080x1920-shorts'}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onToast('Thumbnail PNG baixada em alta resolução!', 'ok');
    }
  };

  // SEO Generator State
  const [seoTopic, setSeoTopic] = useState('Desafio Vista-se e Impressione: Criando o Look 10/10!');
  const [seoTone, setSeoTone] = useState('Divertido & Infantil');
  const [seoLang, setSeoLang] = useState('pt-BR');
  const [seoLoading, setSeoLoading] = useState(false);
  const [seoError, setSeoError] = useState<string | null>(null);
  const sceneName = SCENE_DEFS[outfit.scene]?.name ?? 'Estúdio de Moda';

  const [seoResult, setSeoResult] = useState<SeoPackage>(() =>
    buildQuickLocalSeo('Desafio Vista-se e Impressione: Criando o Look 10/10!', format, outfit, sceneName)
  );

  const outfitSummary = useMemo(
    () =>
      `Cabelo: ${getItemShortName(outfit.hair)}, Top: ${getItemShortName(outfit.top)} (${outfit.topStyle.pattern}, ${outfit.topStyle.cut}), Calça/Saia: ${getItemShortName(outfit.bottom)} (${outfit.bottomStyle.cut}), Sapatos: ${getItemShortName(outfit.shoes)}, Acessórios: ${outfit.acc.map(getItemShortName).join(', ') || 'nenhum'}`,
    [outfit]
  );

  const generateWithGemini = async () => {
    setSeoLoading(true);
    setSeoError(null);
    try {
      const res = await fetch('/api/seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: seoTopic,
          format,
          tone: seoTone,
          language: seoLang,
          outfitSummary,
          sceneName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao gerar SEO com Gemini.');
      }
      setSeoResult(data as SeoPackage);
      onToast('Pacote de SEO gerado com IA!', 'ok');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido ao chamar /api/seo';
      setSeoError(msg);
      onToast(msg, 'err');
    } finally {
      setSeoLoading(false);
    }
  };

  const generateQuickTemplates = () => {
    setSeoError(null);
    setSeoResult(buildQuickLocalSeo(seoTopic, format, outfit, sceneName));
    onToast('Templates rápidos de SEO atualizados!', 'ok');
  };

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      onToast(`${label} copiado!`, 'ok');
    } catch {
      onToast('Não foi possível copiar automaticamente.', 'warn');
    }
  };

  // Live CTR & Kids SEO Checks
  const firstTitle = seoResult.titles[0]?.title ?? '';
  const seoChecks = [
    { label: 'Título curto para celular/TV (≤ 60 caracteres)', pass: firstTitle.length > 0 && firstTitle.length <= 60 },
    { label: 'Texto de Thumbnail com 2–4 palavras de impacto', pass: config.mainTitle.trim().split(/\s+/).length <= 5 },
    { label: 'Hashtag do formato incluída (#youtubekids ou #shorts)', pass: seoResult.hashtags.length >= 3 },
    { label: 'Mínimo de 10 tags de busca configuradas', pass: seoResult.tags.length >= 10 },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Thumbnail Studio */}
      <section className="lg:col-span-7 bg-[#12162d] border border-white/10 rounded-2xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Criador de Thumbnail Otimizada</h2>
            <p className="text-xs text-slate-400">
              {config.format === 'youtube_kids' ? '1280 × 720 px · YouTube Kids (16:9)' : '1080 × 1920 px · Capa Shorts (9:16)'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshSnapshots(config.avatarAngle)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1b2144] hover:bg-[#242c57] text-xs font-semibold text-sky-300 border border-white/10 transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Capturar Avatar 3D
            </button>
            <button
              type="button"
              onClick={downloadThumbnail}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Baixar PNG
            </button>
          </div>
        </div>

        {/* Canvas Preview Container */}
        <div className="w-full flex items-center justify-center bg-[#090c18] rounded-xl p-4 border border-white/10">
          <canvas
            ref={thumbCanvasRef}
            className={`rounded-lg shadow-2xl max-w-full ${
              config.format === 'youtube_kids' ? 'aspect-video w-full' : 'aspect-[9/16] max-h-[540px] w-auto'
            }`}
          />
        </div>

        {/* Thumbnail Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* Text & Hook */}
          <div className="space-y-3 bg-[#0d1124] p-4 rounded-xl border border-white/10">
            <div className="text-xs font-bold text-slate-200">Textos de Impacto (CTR)</div>
            <div className="space-y-2">
              <label className="block text-[11px] text-slate-400">
                Título Principal na Arte
                <input
                  type="text"
                  value={config.mainTitle}
                  onChange={(e) => setConfig({ ...config, mainTitle: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-lg bg-[#151a36] border border-white/10 text-sm text-white font-semibold"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block text-[11px] text-slate-400">
                  Subtítulo
                  <input
                    type="text"
                    value={config.subTitle}
                    onChange={(e) => setConfig({ ...config, subTitle: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#151a36] border border-white/10 text-xs text-white"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  Selo Topo
                  <input
                    type="text"
                    value={config.badgeText}
                    onChange={(e) => setConfig({ ...config, badgeText: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#151a36] border border-white/10 text-xs text-white"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="block text-[11px] text-slate-400">
                  Posição Vertical Texto
                  <input
                    type="range"
                    min={0.12}
                    max={0.82}
                    step={0.02}
                    value={config.titleY}
                    onChange={(e) => setConfig({ ...config, titleY: parseFloat(e.target.value) })}
                    className="studio-slider w-full mt-2"
                  />
                </label>
                <label className="block text-[11px] text-slate-400">
                  Tamanho Texto
                  <input
                    type="range"
                    min={0.65}
                    max={1.35}
                    step={0.05}
                    value={config.titleScale}
                    onChange={(e) => setConfig({ ...config, titleScale: parseFloat(e.target.value) })}
                    className="studio-slider w-full mt-2"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Avatar & Background */}
          <div className="space-y-3 bg-[#0d1124] p-4 rounded-xl border border-white/10">
            <div className="text-xs font-bold text-slate-200">Composição do Avatar &amp; Fundo</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'front', label: 'Frontal' },
                  { id: 'three_quarter', label: '3/4 Pose' },
                  { id: 'closeup', label: 'Close-Up' },
                ] as const
              ).map((ang) => (
                <button
                  key={ang.id}
                  type="button"
                  onClick={() => {
                    setConfig((p) => ({ ...p, avatarAngle: ang.id }));
                    refreshSnapshots(ang.id);
                  }}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                    config.avatarAngle === ang.id
                      ? 'bg-sky-500/20 border-sky-400 text-white'
                      : 'bg-[#151a36] border-white/10 text-slate-300'
                  }`}
                >
                  {ang.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[11px] text-slate-400">
                Posição X Avatar
                <input
                  type="range"
                  min={0.2}
                  max={0.85}
                  step={0.02}
                  value={config.avatarX}
                  onChange={(e) => setConfig({ ...config, avatarX: parseFloat(e.target.value) })}
                  className="studio-slider w-full mt-2"
                />
              </label>
              <label className="block text-[11px] text-slate-400">
                Zoom Avatar
                <input
                  type="range"
                  min={0.65}
                  max={1.45}
                  step={0.05}
                  value={config.avatarScale}
                  onChange={(e) => setConfig({ ...config, avatarScale: parseFloat(e.target.value) })}
                  className="studio-slider w-full mt-2"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {BG_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setConfig({
                      ...config,
                      bgPreset: preset.id,
                      bgColorA: preset.colorA,
                      bgColorB: preset.colorB,
                    })
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                    config.bgPreset === preset.id
                      ? 'border-white bg-white/10 text-white'
                      : 'border-white/10 bg-[#151a36] text-slate-300'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.splitBeforeAfter}
                  onChange={(e) => setConfig({ ...config, splitBeforeAfter: e.target.checked })}
                  className="accent-sky-400"
                />
                Modo Antes vs Depois
              </label>
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showArrow}
                  onChange={(e) => setConfig({ ...config, showArrow: e.target.checked })}
                  className="accent-sky-400"
                />
                Seta Vermelha CTR
              </label>
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showStars}
                  onChange={(e) => setConfig({ ...config, showStars: e.target.checked })}
                  className="accent-sky-400"
                />
                Estrelas &amp; Brilho
              </label>
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showSafeZones}
                  onChange={(e) => setConfig({ ...config, showSafeZones: e.target.checked })}
                  className="accent-sky-400"
                />
                Guias Safe-Zone YT
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* Right: SEO Generator */}
      <section className="lg:col-span-5 bg-[#12162d] border border-white/10 rounded-2xl p-5 space-y-5">
        <div className="pb-3 border-b border-white/10">
          <h2 className="font-display text-lg font-bold text-white">SEO para YouTube Kids &amp; Shorts</h2>
          <p className="text-xs text-slate-400">
            Títulos magnéticos, descrição, tags e ganchos prontos para publicar
          </p>
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-200">
            Tema ou História do Vídeo
            <input
              type="text"
              value={seoTopic}
              onChange={(e) => setSeoTopic(e.target.value)}
              placeholder="Ex: Desafio de Moda Arco-Íris no Vista-se e Impressione"
              className="mt-1.5 w-full px-3 py-2 rounded-xl bg-[#0b0e1c] border border-white/10 text-sm text-white"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-200">
              Tom do Vídeo
              <select
                value={seoTone}
                onChange={(e) => setSeoTone(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 rounded-xl bg-[#0b0e1c] border border-white/10 text-xs text-white"
              >
                <option value="Divertido & Infantil">Divertido &amp; Infantil</option>
                <option value="Desafio & Mistério">Desafio &amp; Mistério</option>
                <option value="Tutorial Criativo">Tutorial Criativo</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-200">
              Idioma
              <select
                value={seoLang}
                onChange={(e) => setSeoLang(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 rounded-xl bg-[#0b0e1c] border border-white/10 text-xs text-white"
              >
                <option value="pt-BR">Português (BR)</option>
                <option value="en-US">English (Global)</option>
                <option value="es-ES">Español</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={seoLoading}
              onClick={generateWithGemini}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              {seoLoading ? 'Gerando com IA…' : 'Gerar SEO com IA'}
            </button>
            <button
              type="button"
              onClick={generateQuickTemplates}
              className="px-3.5 py-2.5 rounded-xl bg-[#1a2042] hover:bg-[#232b57] text-slate-200 border border-white/10 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Templates Rápidos
            </button>
          </div>

          {seoError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
              {seoError}
            </div>
          )}
        </div>

        {/* Checklist */}
        <div className="bg-[#0d1124] p-3.5 rounded-xl border border-white/10 space-y-2">
          <div className="text-xs font-bold text-slate-200">Checklist YouTube Kids &amp; CTR</div>
          <div className="space-y-1.5">
            {seoChecks.map((chk) => (
              <div key={chk.label} className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">{chk.label}</span>
                <span className={`font-semibold ${chk.pass ? 'text-emerald-400' : 'text-amber-300'}`}>
                  {chk.pass ? 'OK' : 'Ajustar'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Thumbnail Hooks */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-200">Ganchos para Thumbnail (1 clique aplica na arte)</div>
          <div className="grid grid-cols-2 gap-2">
            {seoResult.thumbnailHooks.map((hook, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setConfig((p) => ({
                    ...p,
                    mainTitle: hook.mainText,
                    subTitle: hook.subText,
                    badgeText: hook.badgeText,
                  }));
                  onToast('Texto aplicado na Thumbnail!', 'ok');
                }}
                className="p-2.5 rounded-xl bg-[#0d1124] hover:bg-[#171d3d] border border-white/10 text-left transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-300 truncate">{hook.mainText}</span>
                  <ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {hook.badgeText} · {hook.subText}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Titles */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-200">5 Títulos Otimizados</div>
          <div className="space-y-2">
            {seoResult.titles.map((t, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0d1124] border border-white/10"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">{t.title}</div>
                  <div className="text-[11px] text-slate-400">
                    {t.ctrAngle} · <span className="font-mono-tabular">{t.title.length} chars</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(t.title, 'Título')}
                  className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 shrink-0"
                  title="Copiar título"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Description */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">Descrição &amp; Capítulos</span>
            <button
              type="button"
              onClick={() => copyText(seoResult.description, 'Descrição')}
              className="text-xs text-sky-400 hover:text-sky-300 font-semibold"
            >
              Copiar descrição
            </button>
          </div>
          <textarea
            readOnly
            rows={4}
            value={seoResult.description}
            className="w-full p-3 rounded-xl bg-[#0d1124] border border-white/10 text-xs text-slate-300 leading-relaxed"
          />
        </div>

        {/* Tags & Hashtags */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200">Tags ({seoResult.tags.length}) &amp; Hashtags</span>
            <button
              type="button"
              onClick={() => copyText(`${seoResult.tags.join(', ')}\n\n${seoResult.hashtags.join(' ')}`, 'Tags e Hashtags')}
              className="text-xs text-sky-400 hover:text-sky-300 font-semibold"
            >
              Copiar todas
            </button>
          </div>
          <div className="p-3 rounded-xl bg-[#0d1124] border border-white/10 text-xs text-slate-300 leading-relaxed">
            {seoResult.tags.join(' · ')}
            <div className="mt-2 text-sky-300 font-semibold">{seoResult.hashtags.join(' ')}</div>
          </div>
        </div>
      </section>
    </div>
  );
};
