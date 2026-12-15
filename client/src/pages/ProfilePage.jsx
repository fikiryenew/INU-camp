import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  IdCard,
  KeyRound,
  LockKeyhole,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '../components/ui/Card';
import Avatar from '../components/ui/Avatar';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { Field, Input } from '../components/ui/FormField';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePageTitle } from '../hooks';
import { changePassword, updateProfile } from '../services/authApi';
import { getErrorMessage, getFieldErrors } from '../utils/errors';
import { formatDateTime } from '../utils/format';
import { roleLabel } from '../utils/constants';

function PasswordRequirement({ met, children }) {
  return (
    <span className={`flex items-center gap-1.5 text-[11px] ${met ? 'text-emerald-700' : 'text-slate-500'}`}>
      <CheckCircle2 className={`h-3.5 w-3.5 ${met ? 'text-emerald-600' : 'text-slate-300'}`} aria-hidden="true" />
      {children}
    </span>
  );
}

export default function ProfilePage() {
  usePageTitle('My profile');
  const { user, role, updateUser, applyTokenSession } = useAuth();
  const toast = useToast();

  const [profile, setProfile] = useState({
    email: user?.email || '',
    phone: user?.phone || '',
    department: user?.department || '',
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const updateField = (field) => (event) => {
    setProfile((current) => ({ ...current, [field]: event.target.value }));
    setProfileErrors((current) => ({ ...current, [field]: undefined }));
  };

  const updatePasswordField = (field) => (event) => {
    setPasswords((current) => ({ ...current, [field]: event.target.value }));
    setPasswordErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!profile.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (profile.phone.trim() && (profile.phone.trim().length < 7 || profile.phone.trim().length > 30)) {
      nextErrors.phone = 'Phone number must contain between 7 and 30 characters.';
    }
    if (profile.department.trim().length > 120) {
      nextErrors.department = 'Department must not exceed 120 characters.';
    }
    setProfileErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSavingProfile(true);
    setProfileError('');
    try {
      const updated = await updateProfile({
        email: profile.email.trim(),
        phone: profile.phone.trim() || null,
        department: profile.department.trim() || null,
      });
      updateUser(updated);
      setProfile({
        email: updated.email || '',
        phone: updated.phone || '',
        department: updated.department || '',
      });
      toast.success('Your contact details were updated.');
    } catch (requestError) {
      setProfileError(getErrorMessage(requestError, 'Unable to update your profile.'));
      setProfileErrors(getFieldErrors(requestError));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!passwords.currentPassword) nextErrors.currentPassword = 'Enter your current password.';
    if (passwords.newPassword.length < 8 || passwords.newPassword.length > 72) {
      nextErrors.newPassword = 'Use between 8 and 72 characters.';
    } else if (!/[A-Za-z]/.test(passwords.newPassword) || !/\d/.test(passwords.newPassword)) {
      nextErrors.newPassword = 'Include at least one letter and one number.';
    } else if (passwords.newPassword === passwords.currentPassword) {
      nextErrors.newPassword = 'The new password must be different from the current password.';
    }
    if (passwords.confirmPassword !== passwords.newPassword) {
      nextErrors.confirmPassword = 'The confirmation does not match the new password.';
    }
    setPasswordErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSavingPassword(true);
    setPasswordError('');
    try {
      const session = await changePassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      applyTokenSession(session);
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Your password was changed. Your other sessions have been signed out.');
    } catch (requestError) {
      setPasswordError(getErrorMessage(requestError, 'Unable to change your password.'));
      setPasswordErrors(getFieldErrors(requestError));
    } finally {
      setSavingPassword(false);
    }
  };

  const passwordReady =
    passwords.newPassword.length >= 8 &&
    /[A-Za-z]/.test(passwords.newPassword) &&
    /\d/.test(passwords.newPassword);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Account"
        title="My profile"
        description="Review your university identity, keep your contact details current and manage your password."
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <div className="space-y-5">
          <Card>
            <CardBody className="flex flex-col items-center gap-3 py-6 text-center">
              <Avatar name={user?.fullName} size="lg" />
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900">{user?.fullName}</h2>
                <p className="mt-0.5 text-sm text-slate-500">{roleLabel(role)}</p>
              </div>
              <Badge tone={user?.status === 'active' ? 'emerald' : 'amber'} dot>
                {user?.status === 'active' ? 'Active account' : humanStatus(user?.status)}
              </Badge>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Account details" icon={ShieldCheck} />
            <CardBody>
              <dl className="space-y-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <IdCard className="h-3.5 w-3.5" aria-hidden="true" />
                    University ID
                  </dt>
                  <dd className="text-right font-semibold text-slate-800">{user?.universityId || '—'}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                    Role
                  </dt>
                  <dd className="text-right font-semibold text-slate-800">{roleLabel(role)}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                    Last sign-in
                  </dt>
                  <dd className="text-right text-slate-700">{formatDateTime(user?.lastLoginAt)}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-xs font-medium text-slate-500">Account created</dt>
                  <dd className="text-right text-slate-700">{formatDateTime(user?.createdAt)}</dd>
                </div>
              </dl>
              <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-3 text-[11px] leading-5 text-slate-500">
                Your name, university identifier and role are managed by the system administrator. Contact the
                administrator if any identity detail is incorrect.
              </p>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader
              title="Contact details"
              description="These details help the service team reach you about a request."
              icon={Mail}
            />
            <CardBody>
              <form onSubmit={handleProfileSubmit} className="space-y-4" noValidate>
                <Field label="Institutional email" htmlFor="profile-email" required error={profileErrors.email}>
                  <Input
                    id="profile-email"
                    type="email"
                    value={profile.email}
                    onChange={updateField('email')}
                    autoComplete="email"
                    invalid={Boolean(profileErrors.email)}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Phone number" htmlFor="profile-phone" error={profileErrors.phone} hint="Optional, 7–30 characters.">
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                      <Input
                        id="profile-phone"
                        value={profile.phone}
                        onChange={updateField('phone')}
                        autoComplete="tel"
                        className="pl-10"
                        invalid={Boolean(profileErrors.phone)}
                        placeholder="+251 …"
                      />
                    </div>
                  </Field>
                  <Field
                    label="Department / unit"
                    htmlFor="profile-department"
                    error={profileErrors.department}
                    hint="Optional, up to 120 characters."
                  >
                    <Input
                      id="profile-department"
                      value={profile.department}
                      onChange={updateField('department')}
                      maxLength={120}
                      invalid={Boolean(profileErrors.department)}
                      placeholder="e.g. College of Engineering"
                    />
                  </Field>
                </div>

                {profileError ? (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                    {profileError}
                  </p>
                ) : null}

                <div className="flex justify-end">
                  <Button type="submit" icon={Save} loading={savingProfile}>
                    Save contact details
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Change password"
              description="Changing your password signs out your other active sessions."
              icon={KeyRound}
            />
            <CardBody>
              <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
                <Field label="Current password" htmlFor="current-password" required error={passwordErrors.currentPassword}>
                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                    <Input
                      id="current-password"
                      type="password"
                      value={passwords.currentPassword}
                      onChange={updatePasswordField('currentPassword')}
                      autoComplete="current-password"
                      className="pl-10"
                      invalid={Boolean(passwordErrors.currentPassword)}
                    />
                  </div>
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="New password" htmlFor="new-password" required error={passwordErrors.newPassword}>
                    <Input
                      id="new-password"
                      type="password"
                      value={passwords.newPassword}
                      onChange={updatePasswordField('newPassword')}
                      autoComplete="new-password"
                      invalid={Boolean(passwordErrors.newPassword)}
                    />
                  </Field>
                  <Field label="Confirm new password" htmlFor="confirm-password" required error={passwordErrors.confirmPassword}>
                    <Input
                      id="confirm-password"
                      type="password"
                      value={passwords.confirmPassword}
                      onChange={updatePasswordField('confirmPassword')}
                      autoComplete="new-password"
                      invalid={Boolean(passwordErrors.confirmPassword)}
                    />
                  </Field>
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-1.5 rounded-xl bg-slate-50 px-3.5 py-3">
                  <PasswordRequirement met={passwords.newPassword.length >= 8}>
                    At least 8 characters
                  </PasswordRequirement>
                  <PasswordRequirement met={/[A-Za-z]/.test(passwords.newPassword)}>
                    Contains a letter
                  </PasswordRequirement>
                  <PasswordRequirement met={/\d/.test(passwords.newPassword)}>
                    Contains a number
                  </PasswordRequirement>
                </div>

                {passwordError ? (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
                    {passwordError}
                  </p>
                ) : null}

                <div className="flex justify-end">
                  <Button type="submit" icon={KeyRound} loading={savingPassword} disabled={!passwordReady}>
                    Update password
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}

function humanStatus(status) {
  if (!status) return 'Unknown';
  return status.charAt(0).toUpperCase() + status.slice(1);
}
