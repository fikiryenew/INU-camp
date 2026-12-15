import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { Field, Input, Select } from '../../components/ui/FormField';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDebouncedValue, usePageTitle } from '../../hooks';
import {
  createUser,
  listRoles,
  listUsers,
  resetUserPassword,
  setUserRole,
  setUserStatus,
  updateUser,
} from '../../services/adminApi';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';
import { roleLabel } from '../../utils/constants';

const INITIAL_FILTERS = { search: '', role: '', status: '', page: 1, limit: 10 };

const EMPTY_NEW_USER = {
  universityId: '',
  fullName: '',
  email: '',
  phone: '',
  department: '',
  password: '',
  role: 'student',
  status: 'active',
};

export default function AdminUsersPage() {
  usePageTitle('User accounts');
  const toast = useToast();
  const { user: currentUser } = useAuth();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [roles, setRoles] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);
  const [listState, setListState] = useState({
    loadedKey: '',
    users: [],
    meta: null,
    error: '',
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_NEW_USER);
  const [formErrors, setFormErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [statusTarget, setStatusTarget] = useState(null);
  const [statusSaving, setStatusSaving] = useState(false);

  const [passwordTarget, setPasswordTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  const debouncedSearch = useDebouncedValue(filters.search, 400);

  useEffect(() => {
    listRoles()
      .then((rows) => setRoles(rows || []))
      .catch(() => setRoles([]));
  }, []);

  const queryParams = useMemo(() => {
    const params = { page: filters.page, limit: filters.limit, sortBy: 'createdAt', order: 'DESC' };
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (filters.role) params.role = filters.role;
    if (filters.status) params.status = filters.status;
    return params;
  }, [filters, debouncedSearch]);

  const requestKey = `${JSON.stringify(queryParams)}|${refreshTick}`;

  useEffect(() => {
    let active = true;

    listUsers(queryParams)
      .then((result) => {
        if (active) {
          setListState({
            loadedKey: requestKey,
            users: result.items,
            meta: result.meta,
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setListState({
            loadedKey: requestKey,
            users: [],
            meta: null,
            error: getErrorMessage(requestError, 'Unable to load user accounts.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [queryParams, requestKey]);

  const load = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const loading = listState.loadedKey !== requestKey;
  const { users, meta, error } = listState;

  const openCreate = () => {
    setEditTarget(null);
    setForm({ ...EMPTY_NEW_USER });
    setFormOpen(true);
    setFormErrors({});
    setFormError('');
  };

  const openEdit = (account) => {
    setEditTarget(account);
    setFormOpen(true);
    setForm({
      universityId: account.universityId || '',
      fullName: account.fullName || '',
      email: account.email || '',
      phone: account.phone || '',
      department: account.department || '',
      password: '',
      role: account.roleName,
      status: account.status,
    });
    setFormErrors({});
    setFormError('');
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditTarget(null);
    setForm(EMPTY_NEW_USER);
    setFormErrors({});
    setFormError('');
  };

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setFormErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.fullName.trim() || form.fullName.trim().length < 2) {
      nextErrors.fullName = 'Enter the full name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (form.phone.trim() && (form.phone.trim().length < 7 || form.phone.trim().length > 30)) {
      nextErrors.phone = 'Phone number must contain between 7 and 30 characters.';
    }
    if (!editTarget) {
      if (!/^[A-Za-z0-9/_-]{3,40}$/.test(form.universityId.trim())) {
        nextErrors.universityId = 'Use 3–40 letters, numbers, dashes, underscores or slashes.';
      }
      if (form.password.length < 8 || form.password.length > 72) {
        nextErrors.password = 'Use between 8 and 72 characters.';
      } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
        nextErrors.password = 'Include at least one letter and one number.';
      }
    }
    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setFormError('');
    try {
      if (editTarget) {
        await updateUser(editTarget.id, {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || null,
          department: form.department.trim() || null,
        });
        if (form.role !== editTarget.roleName) {
          await setUserRole(editTarget.id, form.role);
        }
        toast.success('The account was updated.');
      } else {
        await createUser({
          universityId: form.universityId.trim(),
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || null,
          department: form.department.trim() || null,
          password: form.password,
          role: form.role,
          status: form.status,
        });
        toast.success('The new account was created.');
      }
      closeForm();
      load();
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, 'Unable to save the account.'));
      setFormErrors(getFieldErrors(requestError));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'active' ? 'inactive' : 'active';
    setStatusSaving(true);
    try {
      await setUserStatus(statusTarget.id, nextStatus);
      toast.success(`The account was ${nextStatus === 'active' ? 'reactivated' : 'deactivated'}.`);
      setStatusTarget(null);
      load();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to change the account status.'));
    } finally {
      setStatusSaving(false);
    }
  };

  const openPassword = (account) => {
    setPasswordTarget(account);
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
  };

  const handlePasswordReset = async (event) => {
    event.preventDefault();
    if (newPassword.length < 8 || newPassword.length > 72) {
      setPasswordError('Use between 8 and 72 characters.');
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordError('Include at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The confirmation does not match the new password.');
      return;
    }
    setPasswordSaving(true);
    setPasswordError('');
    try {
      await resetUserPassword(passwordTarget.id, newPassword);
      toast.success('The password was reset and the account sessions were invalidated.');
      setPasswordTarget(null);
    } catch (requestError) {
      setPasswordError(getErrorMessage(requestError, 'Unable to reset the password.'));
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="User accounts"
        description="Create accounts, update profile details, assign staff roles and control account access."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>
              Refresh
            </Button>
            <Button icon={Plus} onClick={openCreate}>
              New account
            </Button>
          </>
        }
      />

      <Card>
        <div className="grid gap-3 border-b border-slate-100 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Search" htmlFor="user-search">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Input
                id="user-search"
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value, page: 1 }))}
                placeholder="Name, email or university ID"
                className="pl-10"
              />
            </div>
          </Field>
          <Field label="Role" htmlFor="user-role">
            <Select
              id="user-role"
              value={filters.role}
              onChange={(event) => setFilters((current) => ({ ...current, role: event.target.value, page: 1 }))}
            >
              <option value="">All roles</option>
              {roles.map((role) => (
                <option key={role.id} value={role.name}>
                  {role.displayName || roleLabel(role.name)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status" htmlFor="user-status">
            <Select
              id="user-status"
              value={filters.status}
              onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: 1 }))}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
          <div className="flex items-end">
            <Button variant="secondary" className="w-full" onClick={() => setFilters({ ...INITIAL_FILTERS })}>
              Reset filters
            </Button>
          </div>
        </div>

        {error ? (
          <div className="px-4 py-4">
            <Alert type="error" title="Accounts unavailable">
              {error}
            </Alert>
          </div>
        ) : null}

        {loading ? (
          <LoadingState label="Loading user accounts…" />
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No matching accounts"
            description="Adjust the search or filters, or create a new account."
            action={
              <Button icon={Plus} onClick={openCreate}>
                Create an account
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="table-shell">
                <thead>
                  <tr>
                    <th scope="col">Account</th>
                    <th scope="col">University ID</th>
                    <th scope="col">Role</th>
                    <th scope="col">Status</th>
                    <th scope="col">Last sign-in</th>
                    <th scope="col" className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((account) => (
                    <tr key={account.id}>
                      <td>
                        <p className="font-semibold text-slate-800">{account.fullName}</p>
                        <p className="text-[11px] text-slate-400">{account.email}</p>
                      </td>
                      <td className="font-mono text-xs text-slate-600">{account.universityId}</td>
                      <td>
                        <Badge tone="slate">{account.roleDisplayName || roleLabel(account.roleName)}</Badge>
                      </td>
                      <td>
                        <Badge tone={account.status === 'active' ? 'emerald' : 'amber'} dot>
                          {account.status === 'active' ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="text-xs text-slate-500">{formatDateTime(account.lastLoginAt)}</td>
                      <td>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(account)}>
                            Edit
                          </Button>
                          <Button size="sm" variant="secondary" icon={KeyRound} onClick={() => openPassword(account)}>
                            Password
                          </Button>
                          <Button
                            size="sm"
                            variant={account.status === 'active' ? 'secondary' : 'subtle'}
                            icon={account.status === 'active' ? UserX : UserCheck}
                            disabled={Number(account.id) === Number(currentUser?.id)}
                            onClick={() => setStatusTarget(account)}
                            className={
                              account.status === 'active'
                                ? 'text-rose-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700'
                                : ''
                            }
                          >
                            {account.status === 'active' ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-slate-100 md:hidden">
              {users.map((account) => (
                <li key={account.id} className="space-y-3 px-4 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800">{account.fullName}</p>
                      <p className="truncate text-[11px] text-slate-400">{account.email}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">{account.universityId}</p>
                    </div>
                    <Badge tone={account.status === 'active' ? 'emerald' : 'amber'} dot>
                      {account.status === 'active' ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="slate">{account.roleDisplayName || roleLabel(account.roleName)}</Badge>
                    <span className="text-[11px] text-slate-400">Last seen {formatDateTime(account.lastLoginAt)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(account)}>
                      Edit
                    </Button>
                    <Button size="sm" variant="secondary" icon={KeyRound} onClick={() => openPassword(account)}>
                      Password
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={account.status === 'active' ? UserX : UserCheck}
                      disabled={Number(account.id) === Number(currentUser?.id)}
                      onClick={() => setStatusTarget(account)}
                    >
                      {account.status === 'active' ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>

            <Pagination
              meta={meta}
              page={filters.page}
              onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
              itemLabel="accounts"
            />
          </>
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editTarget ? 'Edit account' : 'Create user account'}
        description={
          editTarget
            ? 'Update profile details and assign the account role.'
            : 'Provision a new university account with an initial password and role.'
        }
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="University ID" htmlFor="account-university-id" required error={formErrors.universityId}>
              <Input
                id="account-university-id"
                value={form.universityId}
                onChange={updateField('universityId')}
                disabled={Boolean(editTarget)}
                placeholder="e.g. 1234/14"
                invalid={Boolean(formErrors.universityId)}
              />
            </Field>
            <Field label="Full name" htmlFor="account-name" required error={formErrors.fullName}>
              <Input
                id="account-name"
                value={form.fullName}
                onChange={updateField('fullName')}
                placeholder="Full name"
                invalid={Boolean(formErrors.fullName)}
              />
            </Field>
            <Field label="Institutional email" htmlFor="account-email" required error={formErrors.email}>
              <Input
                id="account-email"
                type="email"
                value={form.email}
                onChange={updateField('email')}
                placeholder="name@inu.edu.et"
                invalid={Boolean(formErrors.email)}
              />
            </Field>
            <Field label="Role" htmlFor="account-role" required error={formErrors.role}>
              <Select id="account-role" value={form.role} onChange={updateField('role')}>
                {roles.map((role) => (
                  <option key={role.id} value={role.name}>
                    {role.displayName || roleLabel(role.name)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Phone number" htmlFor="account-phone" error={formErrors.phone}>
              <Input
                id="account-phone"
                value={form.phone}
                onChange={updateField('phone')}
                placeholder="Optional"
                invalid={Boolean(formErrors.phone)}
              />
            </Field>
            <Field label="Department / unit" htmlFor="account-department" error={formErrors.department}>
              <Input
                id="account-department"
                value={form.department}
                onChange={updateField('department')}
                placeholder="Optional"
                maxLength={120}
                invalid={Boolean(formErrors.department)}
              />
            </Field>
          </div>

          {!editTarget ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Initial password"
                htmlFor="account-password"
                required
                error={formErrors.password}
                hint="8–72 characters with at least one letter and one number."
              >
                <Input
                  id="account-password"
                  type="password"
                  value={form.password}
                  onChange={updateField('password')}
                  autoComplete="new-password"
                  invalid={Boolean(formErrors.password)}
                />
              </Field>
              <Field label="Initial status" htmlFor="account-status">
                <Select id="account-status" value={form.status} onChange={updateField('status')}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </Select>
              </Field>
            </div>
          ) : (
            <Alert type="info" title="Account access">
              Role changes apply immediately and sign the account out of existing sessions. Use the Password
              action to issue a temporary password.
            </Alert>
          )}

          {formError ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
              {formError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={closeForm}>
              Cancel
            </Button>
            <Button type="submit" icon={editTarget ? Pencil : Plus} loading={saving}>
              {editTarget ? 'Save account' : 'Create account'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        title={statusTarget?.status === 'active' ? 'Deactivate account?' : 'Reactivate account?'}
        description={
          statusTarget
            ? `${statusTarget.fullName} will be ${statusTarget.status === 'active' ? 'signed out and blocked from signing in' : 'able to sign in again'}.`
            : ''
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setStatusTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={statusTarget?.status === 'active' ? 'danger' : 'primary'}
              loading={statusSaving}
              onClick={handleStatusChange}
            >
              {statusTarget?.status === 'active' ? 'Deactivate account' : 'Reactivate account'}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-slate-600">
          The backend enforces account rules: you cannot deactivate your own administrator account, and at
          least one active system administrator must always remain.
        </p>
      </Modal>

      <Modal
        open={Boolean(passwordTarget)}
        onClose={() => setPasswordTarget(null)}
        title="Reset account password"
        description={passwordTarget ? `Issue a temporary password for ${passwordTarget.fullName}.` : ''}
      >
        <form onSubmit={handlePasswordReset} className="space-y-4" noValidate>
          <Field
            label="New password"
            htmlFor="reset-password"
            required
            error={passwordError}
            hint="8–72 characters with at least one letter and one number."
          >
            <Input
              id="reset-password"
              type="password"
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setPasswordError('');
              }}
              autoComplete="new-password"
              invalid={Boolean(passwordError)}
            />
          </Field>
          <Field label="Confirm password" htmlFor="reset-password-confirm" required>
            <Input
              id="reset-password-confirm"
              type="password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setPasswordError('');
              }}
              autoComplete="new-password"
            />
          </Field>
          <Alert type="warning" title="Share securely">
            The temporary password is not displayed again. Existing sessions for this account will be
            invalidated.
          </Alert>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => setPasswordTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" icon={ShieldCheck} loading={passwordSaving}>
              Reset password
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}