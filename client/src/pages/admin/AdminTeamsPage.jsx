import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Tags,
  ToggleLeft,
  ToggleRight,
  UsersRound,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { Field, Input, Select, Textarea } from '../../components/ui/FormField';
import { useToast } from '../../context/ToastContext';
import { usePageTitle } from '../../hooks';
import {
  createTeam,
  listAllCategories,
  listAllTeams,
  setTeamStatus,
  updateTeam,
} from '../../services/adminApi';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';

const EMPTY_FORM = {
  categoryId: '',
  name: '',
  description: '',
  contactEmail: '',
  isActive: true,
};

export default function AdminTeamsPage() {
  usePageTitle('Service teams');
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [teamsState, setTeamsState] = useState({
    loadedKey: '',
    teams: [],
    error: '',
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState(null);

  useEffect(() => {
    let active = true;
    listAllCategories()
      .then((rows) => {
        if (active) setCategories(rows || []);
      })
      .catch(() => {
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const requestKey = `${categoryFilter}|${refreshTick}`;

  useEffect(() => {
    let active = true;
    listAllTeams(categoryFilter ? { categoryId: categoryFilter } : {})
      .then((rows) => {
        if (active) {
          setTeamsState({
            loadedKey: requestKey,
            teams: rows || [],
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setTeamsState({
            loadedKey: requestKey,
            teams: [],
            error: getErrorMessage(requestError, 'Unable to load service teams.'),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [categoryFilter, requestKey]);

  const loadTeams = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const loading = teamsState.loadedKey !== requestKey;
  const { teams, error } = teamsState;

  const activeCategories = useMemo(
    () => categories.filter((category) => category.isActive),
    [categories]
  );

  const visibleTeams = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return teams;
    return teams.filter((team) =>
      [team.name, team.categoryName, team.contactEmail, team.description]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle))
    );
  }, [teams, search]);

  const openCreate = () => {
    setEditTarget(null);
    setForm({
      ...EMPTY_FORM,
      categoryId: categoryFilter || activeCategories[0]?.id?.toString() || '',
    });
    setFormErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (team) => {
    setEditTarget(team);
    setForm({
      categoryId: team.categoryId ? String(team.categoryId) : '',
      name: team.name || '',
      description: team.description || '',
      contactEmail: team.contactEmail || '',
      isActive: Boolean(team.isActive),
    });
    setFormErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditTarget(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setFormError('');
  };

  const updateField = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setFormErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.categoryId) {
      nextErrors.categoryId = 'Select the service category this team handles.';
    }
    if (form.name.trim().length < 2 || form.name.trim().length > 120) {
      nextErrors.name = 'Team name must contain between 2 and 120 characters.';
    }
    if (form.description.length > 500) {
      nextErrors.description = 'Description must not exceed 500 characters.';
    }
    if (form.contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail.trim())) {
      nextErrors.contactEmail = 'Enter a valid contact email or leave it blank.';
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
      const payload = {
        categoryId: Number(form.categoryId),
        name: form.name.trim(),
        description: form.description.trim() || null,
        contactEmail: form.contactEmail.trim().toLowerCase() || null,
        isActive: Boolean(form.isActive),
      };
      if (editTarget) {
        await updateTeam(editTarget.id, payload);
        toast.success('The service team was updated.');
      } else {
        await createTeam(payload);
        toast.success('The service team was created.');
      }
      closeForm();
      loadTeams();
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, 'Unable to save the service team.'));
      setFormErrors(getFieldErrors(requestError));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (team) => {
    setStatusBusyId(team.id);
    try {
      await setTeamStatus(team.id, !team.isActive);
      toast.success(`The service team was ${team.isActive ? 'deactivated' : 'reactivated'}.`);
      loadTeams();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to change the team status.'));
    } finally {
      setStatusBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Service catalogue"
        title="Service teams"
        description="Group the maintenance teams by the category they deliver, and keep their contact details current."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={loadTeams} loading={loading}>
              Refresh
            </Button>
            <Button icon={Plus} onClick={openCreate} disabled={!categories.length}>
              New team
            </Button>
          </>
        }
      />

      {!loading && categories.length === 0 ? (
        <Alert type="warning" title="No service categories yet">
          Create at least one service category before adding a service team.
        </Alert>
      ) : null}

      <Card>
        <div className="grid gap-3 border-b border-slate-100 px-4 py-4 sm:grid-cols-2">
          <Field label="Search teams" htmlFor="team-search">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Input
                id="team-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Team, category or contact email"
                className="pl-10"
              />
            </div>
          </Field>
          <Field label="Service category" htmlFor="team-category-filter">
            <Select
              id="team-category-filter"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {category.isActive ? '' : ' (inactive)'}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {error ? (
          <div className="px-4 py-4">
            <Alert type="error" title="Teams unavailable">
              {error}
            </Alert>
          </div>
        ) : null}

        {loading ? (
          <LoadingState label="Loading service teams…" />
        ) : visibleTeams.length === 0 ? (
          <EmptyState
            icon={UsersRound}
            title={teams.length === 0 ? 'No service teams' : 'No matching teams'}
            description={
              teams.length === 0
                ? 'Create teams to receive assigned requests for each service category.'
                : 'Adjust the search term or category filter.'
            }
            action={
              categories.length ? (
                <Button icon={Plus} onClick={openCreate}>
                  Create a team
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="table-shell">
                <thead>
                  <tr>
                    <th scope="col">Team</th>
                    <th scope="col">Service category</th>
                    <th scope="col">Contact email</th>
                    <th scope="col">Status</th>
                    <th scope="col">Updated</th>
                    <th scope="col" className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTeams.map((team) => (
                    <tr key={team.id}>
                      <td>
                        <p className="font-semibold text-slate-800">{team.name}</p>
                        {team.description ? (
                          <p className="max-w-sm text-[11px] leading-5 text-slate-500">{team.description}</p>
                        ) : null}
                      </td>
                      <td>
                        <Badge tone="sky" icon={Tags}>
                          {team.categoryName}
                        </Badge>
                      </td>
                      <td className="text-xs text-slate-600">{team.contactEmail || '—'}</td>
                      <td>
                        <Badge tone={team.isActive ? 'emerald' : 'slate'} dot>
                          {team.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="text-xs text-slate-500">{formatDateTime(team.updatedAt)}</td>
                      <td>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(team)}>
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={team.isActive ? ToggleRight : ToggleLeft}
                            loading={statusBusyId === team.id}
                            onClick={() => handleToggleStatus(team)}
                          >
                            {team.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-slate-100 md:hidden">
              {visibleTeams.map((team) => (
                <li key={team.id} className="space-y-3 px-4 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800">{team.name}</p>
                      <p className="text-[11px] text-slate-500">{team.categoryName}</p>
                    </div>
                    <Badge tone={team.isActive ? 'emerald' : 'slate'} dot>
                      {team.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  {team.description ? (
                    <p className="text-xs leading-5 text-slate-500">{team.description}</p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      {team.contactEmail || 'No contact email'}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span>Updated {formatDateTime(team.updatedAt)}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(team)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={team.isActive ? ToggleRight : ToggleLeft}
                      loading={statusBusyId === team.id}
                      onClick={() => handleToggleStatus(team)}
                    >
                      {team.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Alert type="info" title="Assignment policy">
        Requests are assigned to a team and then to an active technician. A team must belong to a category, while
        a category can have several teams to spread workload.
      </Alert>

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editTarget ? 'Edit service team' : 'Create service team'}
        description={
          editTarget
            ? 'Update the team name, category, contact email or availability.'
            : 'Add a service team that can receive assigned requests.'
        }
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Field
            label="Service category"
            htmlFor="team-form-category"
            required
            error={formErrors.categoryId}
            hint="The category determines which request types this team can receive."
          >
            <Select
              id="team-form-category"
              value={form.categoryId}
              onChange={updateField('categoryId')}
              invalid={Boolean(formErrors.categoryId)}
            >
              <option value="">Select a category…</option>
              {activeCategories.length
                ? activeCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))
                : categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                      {category.isActive ? '' : ' (inactive)'}
                    </option>
                  ))}
            </Select>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Team name" htmlFor="team-form-name" required error={formErrors.name}>
              <Input
                id="team-form-name"
                value={form.name}
                onChange={updateField('name')}
                maxLength={120}
                placeholder="e.g. Electrical Maintenance Team"
                invalid={Boolean(formErrors.name)}
              />
            </Field>
            <Field
              label="Contact email"
              htmlFor="team-form-email"
              error={formErrors.contactEmail}
              hint="Optional. Shown to coordinators when assigning work."
            >
              <Input
                id="team-form-email"
                type="email"
                value={form.contactEmail}
                onChange={updateField('contactEmail')}
                placeholder="team@inu.edu.et"
                invalid={Boolean(formErrors.contactEmail)}
              />
            </Field>
          </div>

          <Field
            label="Description"
            htmlFor="team-form-description"
            error={formErrors.description}
            hint={`${form.description.length}/500 characters`}
          >
            <Textarea
              id="team-form-description"
              value={form.description}
              onChange={updateField('description')}
              rows={3}
              maxLength={500}
              placeholder="What this team is responsible for…"
              invalid={Boolean(formErrors.description)}
            />
          </Field>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={updateField('isActive')}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-inu-700 focus:ring-inu-500"
            />
            <span>
              <span className="block text-xs font-semibold text-slate-800">Team is available</span>
              <span className="block text-[11px] leading-5 text-slate-500">
                Inactive teams remain linked to existing requests but cannot receive new assignments.
              </span>
            </span>
          </label>

          {formError ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
              {formError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={closeForm}>
              Cancel
            </Button>
            <Button type="submit" icon={editTarget ? Pencil : Building2} loading={saving}>
              {editTarget ? 'Save team' : 'Create team'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}