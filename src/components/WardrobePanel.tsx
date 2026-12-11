import React, { useEffect, useRef } from 'react';
import {
  ACC_ITEMS,
  BOTTOM_ITEMS,
  HAIR_ITEMS,
  SCENE_DEFS,
  SHOE_ITEMS,
  TOP_ITEMS,
} from '../engine/catalog';
import { drawWardrobeItemIcon } from '../engine/textures';
import type { OutfitConfig } from '../types/studio';

interface ItemIconProps {
  id: string;
}

const ItemIcon: React.FC<ItemIconProps> = ({ id }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) drawWardrobeItemIcon(ref.current, id);
  }, [id]);
  return <canvas ref={ref} width={88} height={88} className="w-11 h-11" />;
};

interface WardrobePanelProps {
  outfit: OutfitConfig;
  onSelectHair: (id: string) => void;
  onSelectTop: (id: string) => void;
  onSelectBottom: (id: string) => void;
  onSelectShoes: (id: string) => void;
  onToggleAcc: (id: string) => void;
  onSelectScene: (sceneId: number) => void;
  onOpenAtelier: () => void;
}

export const WardrobePanel: React.FC<WardrobePanelProps> = ({
  outfit,
  onSelectHair,
  onSelectTop,
  onSelectBottom,
  onSelectShoes,
  onToggleAcc,
  onSelectScene,
  onOpenAtelier,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <h3 className="font-display text-base font-bold text-white">Guarda-Roupa 3D</h3>
          <p className="text-xs text-slate-400">29 peças e acessórios disponíveis para combinar</p>
        </div>
        <button
          type="button"
          onClick={onOpenAtelier}
          className="px-3 py-2 rounded-lg bg-sky-500/15 text-sky-300 hover:bg-sky-500/25 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Personalizar Cortes e Texturas
        </button>
      </div>

      {/* Cabelos */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-slate-200">Cabelos</span>
          <span>6 estilos</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {HAIR_ITEMS.map((item) => {
            const selected = outfit.hair === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectHair(item.id)}
                className={`relative flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-center transition-colors ${
                  selected
                    ? 'bg-sky-500/15 border-sky-400 text-white'
                    : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <ItemIcon id={item.id} />
                <span className="text-[11px] font-semibold leading-tight line-clamp-2">{item.name}</span>
                {item.isNew && (
                  <span className="text-[10px] font-semibold text-amber-300">Novo</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Parte de Cima */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-slate-200">Camisetas &amp; Jaquetas</span>
          <span>8 modelos</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {TOP_ITEMS.map((item) => {
            const selected = outfit.top === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTop(item.id)}
                className={`relative flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-center transition-colors ${
                  selected
                    ? 'bg-sky-500/15 border-sky-400 text-white'
                    : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <ItemIcon id={item.id} />
                <span className="text-[11px] font-semibold leading-tight line-clamp-2">{item.name}</span>
                {item.isNew && (
                  <span className="text-[10px] font-semibold text-amber-300">Novo</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Parte de Baixo */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-slate-200">Calças, Shorts &amp; Saias</span>
          <span>8 modelos</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {BOTTOM_ITEMS.map((item) => {
            const selected = outfit.bottom === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectBottom(item.id)}
                className={`relative flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-center transition-colors ${
                  selected
                    ? 'bg-sky-500/15 border-sky-400 text-white'
                    : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <ItemIcon id={item.id} />
                <span className="text-[11px] font-semibold leading-tight line-clamp-2">{item.name}</span>
                {item.isNew && (
                  <span className="text-[10px] font-semibold text-amber-300">Novo</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Sapatos */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-slate-200">Calçados</span>
          <span>7 modelos</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {SHOE_ITEMS.map((item) => {
            const selected = outfit.shoes === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectShoes(item.id)}
                className={`relative flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-center transition-colors ${
                  selected
                    ? 'bg-sky-500/15 border-sky-400 text-white'
                    : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <ItemIcon id={item.id} />
                <span className="text-[11px] font-semibold leading-tight line-clamp-2">{item.name}</span>
                {item.isNew && (
                  <span className="text-[10px] font-semibold text-amber-300">Novo</span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Acessórios */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-slate-200">Acessórios</span>
          <span>Toque para combinar</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {ACC_ITEMS.map((item) => {
            const active = outfit.acc.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleAcc(item.id)}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-cyan-500/15 border-cyan-400 text-white'
                    : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <span className="text-base shrink-0">{item.emoji}</span>
                <span className="truncate">{item.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Cenários */}
      <section className="space-y-2.5 pt-2 border-t border-white/10">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-semibold text-slate-200">Cenário 3D</span>
          <span>4 ambientes</span>
        </div>
        <div className="space-y-2">
          {SCENE_DEFS.map((sc) => {
            const active = outfit.scene === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSelectScene(sc.id)}
                className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                    : 'bg-[#0f1328] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <span className="text-xl shrink-0">{sc.emoji}</span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{sc.name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{sc.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
