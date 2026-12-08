import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  Shirt,
  Sparkles,
  User,
  UserRound,
} from 'lucide-react';
import type { BodyType, FaceExpression, HairStyle, OutfitRecord } from '../types/rig';
import { GameButton } from './GameButton';

interface CharacterSelectPanelProps {
  bodyType: BodyType;
  onSelectBodyType: (next: BodyType) => void;
  outfits: OutfitRecord[];
  activeOutfitId: string;
  ownedOutfits: string[];
  isAdmin: boolean;
  onSelectOutfit: (outfit: OutfitRecord) => void;
  skinColor: string;
  onSkinColorChange: (hex: string) => void;
  hairStyle: HairStyle;
  onHairStyleChange: (style: HairStyle) => void;
  hairColor: string;
  onHairColorChange: (hex: string) => void;
  faceExpression: FaceExpression;
  onFaceExpressionChange: (expr: FaceExpression) => void;
  onOpenVault: () => void;
  onOpenRoyale: () => void;
  onConfirm: () => void;
}

const SKIN_SWATCHES = [
  { label: 'Porcelain', hex: '#f8e2d2' },
  { label: 'Fair Peach', hex: '#f5decb' },
  { label: 'Warm Cream', hex: '#f2c9a0' },
  { label: 'Honey Tan', hex: '#e0ac7e' },
  { label: 'Caramel', hex: '#b87d52' },
  { label: 'Deep Espresso', hex: '#6f4228' },
];

const GIRL_HAIRS: Array<{ id: HairStyle; label: string }> = [
  { id: 'longWavy', label: 'Long Wavy' },
  { id: 'highPonytail', label: 'Ponytail' },
  { id: 'twinTails', label: 'Twin Tails' },
  { id: 'sleekBob', label: 'Sleek Bob' },
  { id: 'spaceBuns', label: 'Space Buns' },
  { id: 'sideBraid', label: 'Side Braid' },
];

const BOY_HAIRS: Array<{ id: HairStyle; label: string }> = [
  { id: 'messyAnime', label: 'Messy Anime' },
  { id: 'spiky', label: 'Spiky' },
  { id: 'swept', label: 'Swept' },
  { id: 'fade', label: 'Fade' },
  { id: 'long', label: 'Long' },
  { id: 'none', label: 'None' },
];

const GIRL_FACES: Array<{ id: FaceExpression; label: string }> = [
  { id: 'girlSweet', label: 'Sweet' },
  { id: 'girlDoll', label: 'Doll' },
  { id: 'girlWink', label: 'Wink' },
  { id: 'girlSparkle', label: 'Sparkle' },
  { id: 'girlBaddie', label: 'Baddie' },
  { id: 'girlHappyLaugh', label: 'Happy' },
];

const BOY_FACES: Array<{ id: FaceExpression; label: string }> = [
  { id: 'cool', label: 'Cool' },
  { id: 'determined', label: 'Fierce' },
  { id: 'aesthetic', label: 'Aesthetic' },
  { id: 'smirk', label: 'Smirk' },
  { id: 'classic', label: 'Classic' },
  { id: 'cobaltReaper', label: 'Reaper' },
];

const HAIR_COLOR_SWATCHES = [
  '#1b1615',
  '#2e1e19',
  '#6b4423',
  '#e7c587',
  '#f1f4f8',
  '#f472b6',
  '#38bdf8',
  '#dc2626',
];

export function CharacterSelectPanel({
  bodyType,
  onSelectBodyType,
  outfits,
  activeOutfitId,
  ownedOutfits,
  isAdmin,
  onSelectOutfit,
  skinColor,
  onSkinColorChange,
  hairStyle,
  onHairStyleChange,
  hairColor,
  onHairColorChange,
  faceExpression,
  onFaceExpressionChange,
  onOpenVault,
  onOpenRoyale,
  onConfirm,
}: CharacterSelectPanelProps) {
  const [minimized, setMinimized] = useState(false);

  const filteredOutfits = isAdmin
    ? outfits.filter((o) => {
        if (o.category === 'Custom') return true;
        if (bodyType === 'girl') {
          return o.gender === 'girl' || o.gender === 'unisex';
        }
        return o.gender === 'boy' || o.gender === 'unisex' || !o.gender;
      })
    : outfits.filter((o) => o.id === 'squid-game-green' || ownedOutfits.includes(o.id));

  const hairOptions = bodyType === 'girl' ? GIRL_HAIRS : BOY_HAIRS;
  const faceOptions = bodyType === 'girl' ? GIRL_FACES : BOY_FACES;

  return (
    <aside
      className="fixed z-30 pointer-events-auto flex flex-col w-[min(368px,calc(100vw-20px))] max-h-[calc(100vh-76px)] rounded-2xl bg-[#0d111c]/90 border border-white/25 text-white shadow-[0_20px_50px_rgba(0,0,0,0.65)] overflow-hidden"
      style={{
        top: 'calc(62px + env(safe-area-inset-top, 0px))',
        left: 'calc(10px + env(safe-area-inset-left, 0px))',
      }}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/15 shrink-0">
        <div>
          <h2 className="font-display text-sm sm:text-base font-black tracking-wider uppercase text-white">
            Character Select
          </h2>
          <p className="text-[11px] text-white/65">
            Choose Boy or Girl body mesh · Drag 3D view to inspect
          </p>
        </div>

        <GameButton
          variant="glass"
          onClick={() => setMinimized((m) => !m)}
          className="h-8 px-2.5 rounded-full text-[11px] font-bold flex items-center gap-1 shrink-0"
        >
          {minimized ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{minimized ? 'Open' : 'Hide'}</span>
        </GameButton>
      </div>

      {!minimized && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          {/* 1. BOY / GIRL BODY MESH SELECTOR */}
          <section className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wider uppercase text-white/70">
              Select Body Mesh
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {/* GIRL CARD */}
              <GameButton
                variant={bodyType === 'girl' ? 'active' : 'glass'}
                onClick={() => onSelectBodyType('girl')}
                className={`relative flex flex-col items-start gap-1.5 p-3 rounded-2xl text-left border transition-all ${
                  bodyType === 'girl'
                    ? 'border-pink-300 shadow-[0_6px_22px_rgba(244,114,182,0.32)]'
                    : 'border-white/35 hover:border-pink-300/70'
                }`}
              >
                <div className="w-full flex items-center justify-between">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                      bodyType === 'girl'
                        ? 'bg-pink-500 text-white border-pink-400'
                        : 'bg-pink-500/25 text-pink-200 border-pink-300/40'
                    }`}
                  >
                    <UserRound className="w-5 h-5" />
                  </div>
                  {bodyType === 'girl' && (
                    <span className="w-5 h-5 rounded-full bg-[#191919] text-white flex items-center justify-center">
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                </div>

                <div className="font-display text-sm font-black uppercase tracking-wide leading-tight">
                  Girl
                </div>
                <div
                  className={`text-[10px] leading-snug ${
                    bodyType === 'girl' ? 'text-[#191919]/75' : 'text-white/70'
                  }`}
                >
                  Cinched waist · Slim C-hand arms · Plush blocky legs
                </div>
              </GameButton>

              {/* BOY CARD */}
              <GameButton
                variant={bodyType === 'boy' ? 'active' : 'glass'}
                onClick={() => onSelectBodyType('boy')}
                className={`relative flex flex-col items-start gap-1.5 p-3 rounded-2xl text-left border transition-all ${
                  bodyType === 'boy'
                    ? 'border-sky-300 shadow-[0_6px_22px_rgba(56,189,248,0.32)]'
                    : 'border-white/35 hover:border-sky-300/70'
                }`}
              >
                <div className="w-full flex items-center justify-between">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                      bodyType === 'boy'
                        ? 'bg-sky-500 text-white border-sky-400'
                        : 'bg-sky-500/25 text-sky-200 border-sky-300/40'
                    }`}
                  >
                    <User className="w-5 h-5" />
                  </div>
                  {bodyType === 'boy' && (
                    <span className="w-5 h-5 rounded-full bg-[#191919] text-white flex items-center justify-center">
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                </div>

                <div className="font-display text-sm font-black uppercase tracking-wide leading-tight">
                  Boy
                </div>
                <div
                  className={`text-[10px] leading-snug ${
                    bodyType === 'boy' ? 'text-[#191919]/75' : 'text-white/70'
                  }`}
                >
                  Classic R15 torso · Sturdy arms · Athletic build
                </div>
              </GameButton>
            </div>
          </section>

          {/* 2. MATCHING OUTFIT PRESETS */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider uppercase text-white/70">
                {isAdmin
                  ? bodyType === 'girl'
                    ? 'Girl Outfits'
                    : 'Boy Outfits'
                  : filteredOutfits.length > 1
                    ? 'Your Unlocked Outfits'
                    : 'Beta Default Outfit'}
              </span>
              <span className="text-[10px] text-white/55 font-mono">
                {isAdmin
                  ? `${filteredOutfits.length} styles`
                  : filteredOutfits.length > 1
                    ? `${filteredOutfits.length} unlocked`
                    : 'More Coming Soon'}
              </span>
            </div>

            <div className={filteredOutfits.length > 1 ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-1 gap-1.5'}>
              {filteredOutfits.map((outfit) => {
                const owned =
                  isAdmin ||
                  outfit.category === 'Custom' ||
                  ownedOutfits.includes(outfit.id);
                const selected = outfit.id === activeOutfitId;

                return (
                  <GameButton
                    key={outfit.id}
                    variant={selected ? 'active' : 'glass'}
                    onClick={() => {
                      if (owned) {
                        onSelectOutfit(outfit);
                      } else if (isAdmin) {
                        onOpenRoyale();
                      }
                    }}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-xl text-left min-w-0"
                  >
                    <span
                      className="w-5 h-5 rounded-full shrink-0 border border-white/40"
                      style={{
                        background: `linear-gradient(135deg, ${outfit.swatchPrimary} 50%, ${outfit.swatchSecondary} 50%)`,
                      }}
                    />
                    <span className="text-[11px] font-bold truncate flex-1">{outfit.name}</span>
                    {!owned && <Lock className="w-3 h-3 text-amber-300 shrink-0" />}
                  </GameButton>
                );
              })}
            </div>
          </section>

          {/* 3. QUICK SKIN TONE */}
          <section className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wider uppercase text-white/70">
              Skin Tone
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {SKIN_SWATCHES.map((s) => {
                const active = skinColor.toLowerCase() === s.hex.toLowerCase();
                return (
                  <button
                    key={s.hex}
                    type="button"
                    title={s.label}
                    aria-label={`Skin tone ${s.label}`}
                    onClick={() => onSkinColorChange(s.hex)}
                    className={`w-7 h-7 rounded-full border-2 transition-transform active:scale-90 cursor-pointer ${
                      active ? 'border-white scale-110 shadow-[0_0_0_2px_rgba(255,255,255,0.4)]' : 'border-white/35'
                    }`}
                    style={{ backgroundColor: s.hex }}
                  />
                );
              })}
            </div>
          </section>

          {/* 4. QUICK HAIR STYLE & COLOR */}
          <section className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wider uppercase text-white/70">
              Hair Style & Color
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {hairOptions.map((h) => (
                <GameButton
                  key={h.id}
                  variant={hairStyle === h.id ? 'active' : 'glass'}
                  onClick={() => onHairStyleChange(h.id)}
                  className="h-8 px-2 rounded-full text-[11px] font-bold truncate"
                >
                  {h.label}
                </GameButton>
              ))}
            </div>
            <div className="flex items-center gap-1.5 pt-1 flex-wrap">
              {HAIR_COLOR_SWATCHES.map((hex) => {
                const active = hairColor.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Hair color ${hex}`}
                    onClick={() => onHairColorChange(hex)}
                    className={`w-6 h-6 rounded-full border-2 transition-transform active:scale-90 cursor-pointer ${
                      active ? 'border-white scale-110' : 'border-white/35'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
          </section>

          {/* 5. QUICK FACE EXPRESSION */}
          <section className="space-y-2">
            <div className="text-[11px] font-semibold tracking-wider uppercase text-white/70">
              Face Expression
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {faceOptions.map((f) => (
                <GameButton
                  key={f.id}
                  variant={faceExpression === f.id ? 'active' : 'glass'}
                  onClick={() => onFaceExpressionChange(f.id)}
                  className="h-8 px-2 rounded-full text-[11px] font-bold truncate"
                >
                  {f.label}
                </GameButton>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Footer Actions */}
      {!minimized && (
        <div className="p-3 border-t border-white/15 bg-black/30 flex items-center gap-2 shrink-0">
          <GameButton
            variant="glass"
            onClick={onOpenVault}
            className="h-10 px-3 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
          >
            <Shirt className="w-3.5 h-3.5" />
            <span>Vault</span>
          </GameButton>

          <GameButton
            variant="active"
            onClick={onConfirm}
            className="flex-1 h-10 px-4 rounded-full font-display text-xs font-black tracking-wider uppercase flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Save & Lobby</span>
          </GameButton>
        </div>
      )}
    </aside>
  );
}
