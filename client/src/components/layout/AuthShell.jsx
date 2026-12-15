import BrandMark from './BrandMark';
import { cn } from '../../utils/cn';

export default function AuthShell({ children, className, wide = false }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-inu-950">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-inu-700/60 blur-3xl" />
        <div className="absolute -bottom-56 right-0 h-[36rem] w-[36rem] rounded-full bg-inu-600/25 blur-3xl" />
        <div className="absolute right-1/4 top-0 h-72 w-72 rounded-full bg-gold-300/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
      </div>

      <div className="relative flex min-h-screen items-start justify-center px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-10">
        <div className="w-full max-w-[980px] overflow-hidden rounded-[26px] bg-white shadow-[0_40px_100px_-40px_rgba(0,0,0,0.55)]">
          <div className="h-1.5 bg-gradient-to-r from-gold-400 via-gold-300 to-inu-500" />
          <div className={cn('mx-auto w-full px-5 py-8 sm:px-9 sm:py-10', wide ? 'max-w-3xl' : 'max-w-2xl', className)}>
            <div className="flex items-center gap-3.5">
              <BrandMark size="lg" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-inu-700">
                  Injibara University
                </p>
                <p className="mt-0.5 text-lg font-extrabold tracking-tight text-slate-900">
                  Campus Services Portal
                </p>
              </div>
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
