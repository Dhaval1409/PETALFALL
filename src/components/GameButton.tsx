import React from 'react';

export type GameButtonVariant = 'glass' | 'active' | 'accent' | 'danger' | 'custom';

export interface GameButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GameButtonVariant;
}

const VARIANT_CLASSES: Record<Exclude<GameButtonVariant, 'custom'>, string> = {
  glass:
    'bg-black/48 hover:bg-black/68 text-white border border-white/35 active:scale-95 transition-transform select-none touch-none cursor-pointer shadow-[0_2px_10px_rgba(0,0,0,0.32)]',
  active:
    'bg-white/90 hover:bg-white text-[#191919] border border-white active:scale-95 transition-transform select-none touch-none cursor-pointer shadow-[0_2px_12px_rgba(255,255,255,0.2)]',
  accent:
    'bg-amber-400/92 hover:bg-amber-300 text-[#191919] border border-white/75 active:scale-95 transition-transform select-none touch-none cursor-pointer shadow-[0_4px_14px_rgba(245,183,0,0.3)]',
  danger:
    'bg-rose-600/65 hover:bg-rose-500/80 text-white border border-rose-300/65 active:scale-95 transition-transform select-none touch-none cursor-pointer shadow-[0_2px_12px_rgba(244,63,94,0.28)]',
};

export const GameButton = React.forwardRef<HTMLButtonElement, GameButtonProps>(
  ({ variant = 'glass', className = '', style, type = 'button', ...rest }, ref) => {
    const base = variant === 'custom' ? '' : VARIANT_CLASSES[variant];
    return (
      <button
        ref={ref}
        type={type}
        className={`${base} ${className}`.trim()}
        style={{
          WebkitTapHighlightColor: 'transparent',
          ...style,
        }}
        {...rest}
      />
    );
  },
);

GameButton.displayName = 'GameButton';
