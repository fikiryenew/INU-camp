import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import AuthShell from '../../components/layout/AuthShell';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { Field, Input } from '../../components/ui/FormField';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { usePageTitle } from '../../hooks';
import { PORTALS, portalForRole, roleLabel } from '../../utils/constants';
import { getErrorMessage } from '../../utils/errors';

const PORTAL_ICONS = {
  student: GraduationCap,
  staff: BriefcaseBusiness,
  admin: ShieldCheck,
};

export default function LoginPage() {
  usePageTitle('Sign in');
  const { login, sessionExpired } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [portal, setPortal] = useState('student');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const from = location.state?.from;
  const selectedPortal = PORTALS.find((option) => option.id === portal) || PORTALS[0];
  const SelectedIcon = PORTAL_ICONS[selectedPortal.id] || ShieldCheck;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setFieldErrors({});

    if (!identifier.trim()) {
      setFieldErrors({ identifier: 'Enter your university ID or institutional email.' });
      return;
    }
    if (!password) {
      setFieldErrors({ password: 'Enter your password.' });
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(identifier.trim(), password);
      const actualPortal = portalForRole(user.roleName);
      if (actualPortal !== portal) {
        toast.info(
          `Signed in as ${roleLabel(user.roleName)}. Access follows your assigned university role, not the portal you selected.`,
          'Account role applied'
        );
      } else {
        toast.success(`Welcome back, ${user.fullName?.split(' ')[0] || 'there'}.`);
      }
      const destination =
        from && from.startsWith('/') && from !== '/login' ? from : '/dashboard';
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Unable to sign in. Check your credentials and try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <div className="mt-9">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-inu-700">Welcome to INU CampServe</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Sign in to continue
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500">
          Use your university account to manage campus service requests. Your role determines which
          workspace and actions are available.
        </p>
      </div>

      {sessionExpired ? (
        <Alert type="info" title="Your session ended" className="mt-5">
          Please sign in again to continue where you left off.
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-slate-700">Choose your portal</p>
          <div
            className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
            role="group"
            aria-label="Portal selection"
          >
            {PORTALS.map((option) => {
              const Icon = PORTAL_ICONS[option.id] || ShieldCheck;
              const active = portal === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPortal(option.id)}
                  aria-pressed={active}
                  title={option.description}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-[11px] font-bold transition sm:text-xs ${
                    active
                      ? 'bg-white text-inu-800 shadow-sm ring-1 ring-slate-200'
                      : 'text-slate-500 hover:bg-white/60 hover:text-slate-700'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {option.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-start gap-3 rounded-xl border border-inu-100 bg-inu-50/70 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-inu-700 shadow-sm">
              <SelectedIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900">{selectedPortal.label}</p>
              <p className="mt-0.5 text-xs leading-5 text-slate-600">{selectedPortal.description}</p>
            </div>
            <CheckCircle2 className="h-5 w-5 shrink-0 text-inu-600" aria-hidden="true" />
          </div>
          <p className="mt-2 text-[11px] leading-5 text-slate-400">
            Portal selection only personalises the sign-in experience. Your account role determines what
            you can access.
          </p>
        </div>

        {error ? (
          <Alert type="error" title="Sign-in failed" onDismiss={() => setError('')}>
            {error}
          </Alert>
        ) : null}

        <Field
          label="University ID or university email"
          htmlFor="identifier"
          required
          error={fieldErrors.identifier}
        >
          <div className="relative">
            <IdCard className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              id="identifier"
              name="identifier"
              autoComplete="username"
              autoFocus
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              placeholder="student@inu.edu.et"
              invalid={Boolean(fieldErrors.identifier)}
              className="pl-10"
            />
          </div>
        </Field>

        <Field label="Password" htmlFor="password" required error={fieldErrors.password}>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              invalid={Boolean(fieldErrors.password)}
              className="pl-10 pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          Sign in to CampServe
          {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
        </Button>
      </form>

      <div className="mt-7 border-t border-slate-100 pt-5">
        <p className="text-xs text-slate-500">
          Need an account?{' '}
          <Link to="/register" className="link">
            Register as a student or staff member
          </Link>
        </p>
        <p className="mt-2 text-[11px] leading-5 text-slate-400">
          Staff and administrator accounts are provisioned by the system administrator.
        </p>
      </div>

      <p className="mt-6 text-center text-[11px] text-slate-400">
        Authorised users only · Injibara University Campus Services
      </p>
    </AuthShell>
  );
}
