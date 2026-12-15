import { Link } from 'react-router-dom';
import { ArrowLeft, LayoutDashboard, MapPinOff } from 'lucide-react';
import BrandMark from '../components/layout/BrandMark';
import { useAuth } from '../context/AuthContext';
import { usePageTitle } from '../hooks';

export default function NotFoundPage() {
  usePageTitle('Page not found');
  const { isAuthenticated } = useAuth();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-16 text-center">
      <BrandMark size="lg" />
      <span className="mt-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-inu-700 shadow-panel">
        <MapPinOff className="h-7 w-7" aria-hidden="true" />
      </span>
      <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-inu-600">Error 404</p>
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">This page could not be found</h1>
      <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
        The address may be incorrect, or the page may have moved. Use the link below to return to a
        section available to your account.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        {isAuthenticated ? (
          <Link
            to="/dashboard"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-inu-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-inu-800"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
            Back to dashboard
          </Link>
        ) : (
          <Link
            to="/login"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-inu-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-inu-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Go to sign in
          </Link>
        )}
      </div>
      <p className="mt-8 text-xs text-slate-400">Injibara University · INU CampServe</p>
    </div>
  );
}
