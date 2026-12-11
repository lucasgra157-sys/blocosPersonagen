import React, { useEffect, useRef, useState } from 'react';
import {
  BOTTOM_CUTS,
  COLOR_SWATCHES,
  DECAL_TYPES,
  HAIR_COLOR_SWATCHES,
  MATERIAL_FINISHES,
  SKIN_SWATCHES,
  TEXTURE_PATTERNS,
  TOP_CUTS,
} from '../engine/catalog';
import { paintPattern } from '../engine/textures';
import type {
  DecalType,
  FaceExpression,
  GarmentStyleConfig,
  MaterialFinish,
  OutfitConfig,
  TexturePattern,
} from '../types/studio';

interface PatternSwatchProps {
  pattern: TexturePattern;
  primary: string;
  secondary: string;
}

const PatternSwatch: React.FC<PatternSwatchProps> = ({ pattern, primary, secondary }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const ctx = ref.current.getContext('2d');
    if (!ctx) return;
    paintPattern(ctx, pattern, primary, secondary, 64, 64);
  }, [pattern, primary, secondary]);

  return <canvas ref={ref} width={64} height={64} className="w-8 h-8 rounded-lg border border-white/15 shrink-0" />;
};

interface AtelierCustomizerProps {
  outfit: OutfitConfig;
  onUpdateOutfit: (next: OutfitConfig) => void;
  onRandomize: () => void;
}

export const AtelierCustomizer: React.FC<AtelierCustomizerProps> = ({
  outfit,
  onUpdateOutfit,
  onRandomize,
}) => {
  const [target, setTarget] = useState<'top' | 'bottom' | 'avatar'>('top');

  const activeStyle: GarmentStyleConfig = target === 'top' ? outfit.topStyle : outfit.bottomStyle;

  const updateGarmentStyle = (patch: Partial<GarmentStyleConfig>) => {
    if (target === 'top') {
      onUpdateOutfit({
        ...outfit,
        topStyle: { ...outfit.topStyle, ...patch },
      });
    } else if (target === 'bottom') {
      onUpdateOutfit({
        ...outfit,
        bottomStyle: { ...outfit.bottomStyle, ...patch },
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h3 className="font-display text-base font-bold text-white">Atelier de Moda</h3>
          <p className="text-xs text-slate-400">Personalize cortes, texturas, acabamentos e cores em tempo real</p>
        </div>
        <button
          type="button"
          onClick={onRandomize}
          className="px-3 py-2 rounded-lg bg-amber-400 text-slate-950 hover:bg-amber-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
        >
          Sortear Tudo
        </button>
      </div>

      {/* Target Segmented Switch */}
      <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0b0e1c] rounded-xl border border-white/10">
        <button
          type="button"
          onClick={() => setTarget('top')}
          className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            target === 'top' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Parte de Cima
        </button>
        <button
          type="button"
          onClick={() => setTarget('bottom')}
          className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            target === 'bottom' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Parte de Baixo
        </button>
        <button
          type="button"
          onClick={() => setTarget('avatar')}
          className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            target === 'avatar' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Cabelo &amp; Rosto
        </button>
      </div>

      {target !== 'avatar' ? (
        <div className="space-y-5">
          {/* Cut / Modelagem */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-200">
              Corte &amp; Modelagem ({target === 'top' ? 'Camiseta / Jaqueta' : 'Calça / Saia'})
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(target === 'top' ? TOP_CUTS : BOTTOM_CUTS).map((cut) => {
                const selected = activeStyle.cut === cut.id;
                return (
                  <button
                    key={cut.id}
                    type="button"
                    onClick={() => updateGarmentStyle({ cut: cut.id })}
                    className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-left transition-colors ${
                      selected
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {cut.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Texture Pattern */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-200">Textura &amp; Estampa do Tecido</label>
            <div className="grid grid-cols-2 gap-2">
              {TEXTURE_PATTERNS.map((pat) => {
                const selected = activeStyle.pattern === pat.id;
                return (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() => updateGarmentStyle({ pattern: pat.id })}
                    className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <PatternSwatch
                      pattern={pat.id}
                      primary={activeStyle.primaryColor}
                      secondary={activeStyle.secondaryColor}
                    />
                    <span className="text-xs font-semibold truncate">{pat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Colors */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">Cor Principal</span>
                <input
                  type="color"
                  aria-label="Cor principal"
                  value={activeStyle.primaryColor}
                  onChange={(e) => updateGarmentStyle({ primaryColor: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {COLOR_SWATCHES.slice(0, 8).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Cor principal ${c}`}
                    onClick={() => updateGarmentStyle({ primaryColor: c })}
                    style={{ backgroundColor: c }}
                    className={`h-7 rounded-lg border ${
                      activeStyle.primaryColor.toLowerCase() === c.toLowerCase()
                        ? 'border-white ring-2 ring-sky-400'
                        : 'border-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">Cor Detalhe</span>
                <input
                  type="color"
                  aria-label="Cor detalhe"
                  value={activeStyle.secondaryColor}
                  onChange={(e) => updateGarmentStyle({ secondaryColor: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {COLOR_SWATCHES.slice(4, 12).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Cor detalhe ${c}`}
                    onClick={() => updateGarmentStyle({ secondaryColor: c })}
                    style={{ backgroundColor: c }}
                    className={`h-7 rounded-lg border ${
                      activeStyle.secondaryColor.toLowerCase() === c.toLowerCase()
                        ? 'border-white ring-2 ring-sky-400'
                        : 'border-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Material Finish */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-200">Acabamento do Material (PBR)</label>
            <div className="grid grid-cols-2 gap-2">
              {MATERIAL_FINISHES.map((fin) => {
                const selected = activeStyle.finish === fin.id;
                return (
                  <button
                    key={fin.id}
                    type="button"
                    onClick={() => updateGarmentStyle({ finish: fin.id as MaterialFinish })}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors ${
                      selected
                        ? 'bg-sky-500/15 border-sky-400 text-white'
                        : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {fin.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Front Decal (for Top) */}
          {target === 'top' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-200">Estampa Central</label>
              <div className="grid grid-cols-2 gap-2">
                {DECAL_TYPES.map((dec) => {
                  const selected = activeStyle.decal === dec.id;
                  return (
                    <button
                      key={dec.id}
                      type="button"
                      onClick={() => updateGarmentStyle({ decal: dec.id as DecalType })}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors ${
                        selected
                          ? 'bg-sky-500/15 border-sky-400 text-white'
                          : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {dec.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Hair Color */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">Cor do Cabelo</span>
              <input
                type="color"
                aria-label="Cor do cabelo"
                value={outfit.hairColor}
                onChange={(e) => onUpdateOutfit({ ...outfit, hairColor: e.target.value })}
                className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
              />
            </div>
            <div className="grid grid-cols-5 gap-2">
              {HAIR_COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onUpdateOutfit({ ...outfit, hairColor: c })}
                  style={{ backgroundColor: c }}
                  className={`h-8 rounded-lg border ${
                    outfit.hairColor.toLowerCase() === c.toLowerCase()
                      ? 'border-white ring-2 ring-sky-400'
                      : 'border-white/15'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Shoe Colors */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">Cor do Calçado</span>
                <input
                  type="color"
                  aria-label="Cor do calçado"
                  value={outfit.shoeColor}
                  onChange={(e) => onUpdateOutfit({ ...outfit, shoeColor: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">Sola / Rodas</span>
                <input
                  type="color"
                  aria-label="Cor do detalhe do calçado"
                  value={outfit.shoeAccent}
                  onChange={(e) => onUpdateOutfit({ ...outfit, shoeAccent: e.target.value })}
                  className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                />
              </div>
            </div>
          </div>

          {/* Skin Tone */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">Tom de Pele do Avatar</span>
              <input
                type="color"
                aria-label="Cor da pele"
                value={outfit.skinColor}
                onChange={(e) => onUpdateOutfit({ ...outfit, skinColor: e.target.value })}
                className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
              />
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {SKIN_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onUpdateOutfit({ ...outfit, skinColor: c })}
                  style={{ backgroundColor: c }}
                  className={`h-8 rounded-lg border ${
                    outfit.skinColor.toLowerCase() === c.toLowerCase()
                      ? 'border-white ring-2 ring-sky-400'
                      : 'border-white/15'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Facial Expression */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-200">Expressão Facial</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'auto', label: 'Automática (Piscar + Feliz)' },
                  { id: 'smile', label: 'Sorriso Clássico' },
                  { id: 'happy', label: 'Super Feliz' },
                  { id: 'wink', label: 'Piscadinha' },
                  { id: 'stars', label: 'Olhos de Estrela' },
                ] as Array<{ id: FaceExpression; label: string }>
              ).map((expr) => (
                <button
                  key={expr.id}
                  type="button"
                  onClick={() => onUpdateOutfit({ ...outfit, faceExpr: expr.id })}
                  className={`px-3 py-2.5 rounded-xl border text-xs font-semibold text-left transition-colors ${
                    outfit.faceExpr === expr.id
                      ? 'bg-sky-500/15 border-sky-400 text-white'
                      : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {expr.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
