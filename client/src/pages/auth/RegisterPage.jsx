import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react';
import AuthShell from '../../components/layout/AuthShell';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import { Field, Input, Select } from '../../components/ui/FormField';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { usePageTitle } from '../../hooks';
import { REQUESTER_ROLES, roleLabel } from '../../utils/constants';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';

const EMPTY_FORM = {
  role: 'student',
  fullName: '',
  universityId: '',
  email: '',
  phone: '',
  department: '',
  password: '',
  confirmPassword: '',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ID_PATTERN = /^[A-Za-z0-9/_-]+$/;

export default function RegisterPage() {
  usePageTitle('Create account');
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      nextErrors.fullName = 'Enter your full name (at least 2 characters).';
    }
    if (!form.universityId.trim() || form.universityId.trim().length < 3) {
      nextErrors.universityId = 'Enter your university identifier (at least 3 characters).';
    } else if (!ID_PATTERN.test(form.universityId.trim())) {
      nextErrors.universityId = 'Use letters, numbers, dashes, underscores or slashes only.';
    }
    if (!EMAIL_PATTERN.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid institutional email address.';
    }
    if (form.phone.trim() && (form.phone.trim().length < 7 || form.phone.trim().length > 30)) {
      nextErrors.phone = 'Phone number must contain between 7 and 30 characters.';
    }
    if (form.password.length < 8 || form.password.length > 72) {
      nextErrors.password = 'Password must contain between 8 and 72 characters.';
    } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      nextErrors.password = 'Password must contain at least one letter and one number.';
    }
    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    if (!REQUESTER_ROLES.includes(form.role)) {
      nextErrors.role = 'Select a valid account type.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const user = await register({
        role: form.role,
        fullName: form.fullName.trim(),
        universityId: form.universityId.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        department: form.department.trim() || undefined,
        password: form.password,
      });
      toast.success(`Welcome to CampServe, ${user.fullName?.split(' ')[0] || 'there'}.`);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setFormError(getErrorMessage(error, 'Unable to create your account.'));
      setErrors(getFieldErrors(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell wide>
      <div className="mt-9 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-inu-700">Requester registration</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">Create your account</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
            Self-registration is available to students, instructors and administrative staff. Service
            staff and administrator accounts are created centrally.
          </p>
        </div>
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-inu-200 hover:bg-inu-50 hover:text-inu-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to sign in
        </Link>
      </div>

      {formError ? (
        <Alert type="error" title="Registration failed" className="mt-6" onDismiss={() => setFormError('')}>
          {formError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <Field label="Account type" htmlFor="role" required error={errors.role}>
          <Select id="role" value={form.role} onChange={update('role')} invalid={Boolean(errors.role)}>
            {REQUESTER_ROLES.map((role) => (
              <option key={role} value={role}>
                {roleLabel(role)}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="fullName" required error={errors.fullName}>
            <Input
              id="fullName"
              value={form.fullName}
              onChange={update('fullName')}
              placeholder="e.g. Abebe Bekele"
              autoComplete="name"
              invalid={Boolean(errors.fullName)}
            />
          </Field>
          <Field label="University ID" htmlFor="universityId" required error={errors.universityId}>
            <Input
              id="universityId"
              value={form.universityId}
              onChange={update('universityId')}
              placeholder="e.g. 1234/14"
              invalid={Boolean(errors.universityId)}
            />
          </Field>
        </div>

        <Field label="Institutional email" htmlFor="email" required error={errors.email}>
          <Input
            id="email"
            type="email"
            value={form.email}
            onChange={update('email')}
            placeholder="name@inu.edu.et"
            autoComplete="email"
            invalid={Boolean(errors.email)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone" htmlFor="phone" error={errors.phone} hint="Optional, 7–30 characters.">
            <Input
              id="phone"
              value={form.phone}
              onChange={update('phone')}
              placeholder="e.g. 0912 345 678"
              autoComplete="tel"
              invalid={Boolean(errors.phone)}
            />
          </Field>
          <Field label="Department / unit" htmlFor="department" error={errors.department} hint="Optional.">
            <Input
              id="department"
              value={form.department}
              onChange={update('department')}
              placeholder="e.g. Computer Science"
              invalid={Boolean(errors.department)}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Password"
            htmlFor="password"
            required
            error={errors.password}
            hint="8–72 characters with at least one letter and one number."
          >
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={update('password')}
                autoComplete="new-password"
                invalid={Boolean(errors.password)}
                className="pr-11"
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
          <Field label="Confirm password" htmlFor="confirmPassword" required error={errors.confirmPassword}>
            <Input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              value={form.confirmPassword}
              onChange={update('confirmPassword')}
              autoComplete="new-password"
              invalid={Boolean(errors.confirmPassword)}
            />
          </Field>
        </div>

        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          Create account
          {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
        </Button>
      </form>

      <p className="mt-6 border-t border-slate-100 pt-5 text-xs text-slate-500">
        Already registered?{' '}
        <Link to="/login" className="link">
          Sign in to your account
        </Link>
      </p>
    </AuthShell>
  );
}
