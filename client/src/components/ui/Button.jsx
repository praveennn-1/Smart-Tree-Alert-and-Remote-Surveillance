import React from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-[#162A1B] hover:bg-[#213E28] text-white border border-[#162A1B] shadow-[0_1px_2px_rgba(17,30,21,0.12)]',
  accent:
    'bg-[#4A5D23] hover:bg-[#3C4C1C] text-white border border-[#4A5D23] shadow-[0_1px_2px_rgba(17,30,21,0.12)] font-bold',
  secondary:
    'bg-white hover:bg-[#EFF2ED] text-[#111E15] border border-[#DCE3DD] hover:border-[#B8C7BE] shadow-[0_1px_2px_rgba(17,30,21,0.05)]',
  subtle:
    'bg-[#EFF2ED] hover:bg-[#E2E8E2] text-[#162A1B] border border-[#DCE3DD]',
  timber:
    'bg-[#7E4528] hover:bg-[#673820] text-white border border-[#7E4528] shadow-[0_1px_2px_rgba(17,30,21,0.12)]',
  ghost:
    'bg-transparent hover:bg-[#EFF2ED] text-[#4F6258] hover:text-[#111E15] border border-transparent',
  danger:
    'bg-[#A91101] hover:bg-[#8C0E01] text-white border border-[#A91101] shadow-[0_1px_2px_rgba(17,30,21,0.12)]',
  dangerSoft:
    'bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#A91101] border border-[#FECACA]',
  darkOutline:
    'bg-white/8 hover:bg-white/15 text-white border border-white/30',
  lightSolid:
    'bg-white hover:bg-[#F7F8F5] text-[#162A1B] border border-white shadow-[0_1px_3px_rgba(0,0,0,0.12)] font-bold',
};

const SIZE_CLASSES = {
  xs: 'h-7 px-2.5 text-[11px] gap-1.5',
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-[13px] gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  pill = false,
  className = '',
  type = 'button',
  disabled = false,
  ...props
}) {
  const variantCls = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const radiusCls = pill ? 'rounded-full' : 'rounded-[10px]';

  return (
    <button
      type={type}
      disabled={disabled}
      className={`group btn-tactile inline-flex items-center justify-center font-semibold whitespace-nowrap select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162A1B]/40 focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none ${variantCls} ${sizeCls} ${radiusCls} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
