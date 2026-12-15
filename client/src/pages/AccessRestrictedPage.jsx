import { Link } from 'react-router-dom';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import BrandMark from '../components/layout/BrandMark';
import Button from '../components/ui/Button';
import { usePageTitle } from '../hooks';

export default function AccessRestrictedPage() {
  usePageTitle('Access restricted');

  return (
    <div className="flex min-h-[62vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl rounded-[26px] border border-slate-200/80 bg-white px-6 py-10 text-center shadow-panel sm:px-10">
        <div className="flex justify-center">
          <BrandMark size="lg" />
        </div>
        <span className="mx-auto mt-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-100">
          <LockKeyhole className="h-6 w-6" aria-hidden="true" />
        </span>
        <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-inu-700">
          Permission required
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
          Access Restricted
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">
          Your signed-in role does not have permission to view that workspace. Access is enforced by
          your assigned university role and the CampServe API.
        </p>
        <div className="mt-7 flex justify-center">
          <Link to="/dashboard">
            <Button icon={ArrowLeft}>Return to my workspace</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
