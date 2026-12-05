const BTN = {
  primary: 'bg-gulabi text-white hover:bg-[#f2437a] active:bg-gulabi-deep',
  quiet: 'bg-white/8 text-bone hover:bg-white/14 border border-white/10',
  ghost: 'text-bone/80 hover:text-white hover:bg-white/10',
};

export function btnClass(variant = 'primary', size = 'md') {
  const sz = size === 'lg' ? 'h-12 px-6 text-base' : size === 'sm' ? 'h-8 px-3 text-sm' : 'h-10 px-4 text-sm';
  return `inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,translate,scale] duration-200 hover:-translate-y-px active:translate-y-0 active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none ${sz} ${BTN[variant]}`;
}

