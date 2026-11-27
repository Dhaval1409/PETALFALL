import React from 'react';

export type GameButtonVariant = 'glass' | 'active' | 'accent' | 'danger' | 'custom';

export interface GameButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: GameButtonVariant;
}

const VARIANT_CLASSES: Record<Exclude<GameButtonVariant, 'custom'>, string> = {
  glass:
    'bg-black/35 hover:bg-black/55 text-white border border-white/50 backdrop-blur-[3px] active:scale-95 transition-all select-none touch-none cursor-pointer shadow-[0_4px_16px_rgba(0,0,0,0.32)]',
  active:
    'bg-white/85 hover:bg-white text-[#191919] border border-white backdrop-blur-[3px] active:scale-95 transition-all select-none touch-none cursor-pointer shadow-[0_4px_18px_rgba(255,255,255,0.22)]',
  accent:
    'bg-amber-400/90 hover:bg-amber-300 text-[#191919] border border-white/80 backdrop-blur-[3px] active:scale-95 transition-all select-none touch-none cursor-pointer shadow-[0_6px_22px_rgba(245,183,0,0.35)]',
  danger:
    'bg-rose-500/45 hover:bg-rose-500/65 text-white border border-rose-300/70 backdrop-blur-[3px] active:scale-95 transition-all select-none touch-none cursor-pointer shadow-[0_4px_16px_rgba(244,63,94,0.3)]',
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
