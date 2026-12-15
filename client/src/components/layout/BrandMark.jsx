import { cn } from '../../utils/cn';

const SIZES = {
  sm: 'h-9 w-9 text-[10px]',
  md: 'h-11 w-11 text-[11px]',
  lg: 'h-14 w-14 text-sm',
  xl: 'h-16 w-16 text-base',
};

export default function BrandMark({ size = 'md', className }) {
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full bg-inu-700 font-extrabold tracking-tight text-white shadow-sm ring-4 ring-gold-300/25',
        SIZES[size] || SIZES.md,
        className
      )}
      aria-hidden="true"
    >
      <span className="absolute inset-[3px] rounded-full border border-gold-300/40" />
      <span className="relative">INU</span>
    </span>
  );
}
