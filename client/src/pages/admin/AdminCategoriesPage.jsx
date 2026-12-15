import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Tags, ToggleLeft, ToggleRight } from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { Field, Input, Textarea } from '../../components/ui/FormField';
import { useToast } from '../../context/ToastContext';
import { usePageTitle } from '../../hooks';
import {
  createCategory,
  listAllCategories,
  setCategoryStatus,
  updateCategory,
} from '../../services/adminApi';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';

const EMPTY_FORM = {
  code: '',
  name: '',
  description: '',
  responsibleDepartment: '',
  isActive: true,
};

export default function AdminCategoriesPage() {
  usePageTitle('Service categories');
  const toast = useToast();

  const [refreshTick, setRefreshTick] = useState(0);
  const [categoriesState, setCategoriesState] = useState({
    loadedTick: -1,
    categories: [],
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
        if (active) {
          setCategoriesState({
            loadedTick: refreshTick,
            categories: rows || [],
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setCategoriesState({
            loadedTick: refreshTick,
            categories: [],
            error: getErrorMessage(requestError, 'Unable to load service categories.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [refreshTick]);

  const load = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const loading = categoriesState.loadedTick !== refreshTick;
  const { categories, error } = categoriesState;

  const openCreate = () => {
    setEditTarget(null);
    setForm({ ...EMPTY_FORM });
    setFormErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (category) => {
    setEditTarget(category);
    setForm({
      code: category.code || '',
      name: category.name || '',
      description: category.description || '',
      responsibleDepartment: category.responsibleDepartment || '',
      isActive: Boolean(category.isActive),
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
    if (!editTarget && !/^[A-Za-z0-9_]{2,40}$/.test(form.code.trim())) {
      nextErrors.code = 'Use 2–40 letters, numbers or underscores.';
    }
    if (form.name.trim().length < 2 || form.name.trim().length > 120) {
      nextErrors.name = 'Name must contain between 2 and 120 characters.';
    }
    if (form.description.length > 500) {
      nextErrors.description = 'Description must not exceed 500 characters.';
    }
    if (form.responsibleDepartment.length > 150) {
      nextErrors.responsibleDepartment = 'Department must not exceed 150 characters.';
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
        name: form.name.trim(),
        description: form.description.trim() || null,
        responsibleDepartment: form.responsibleDepartment.trim() || null,
        isActive: Boolean(form.isActive),
      };
      if (editTarget) {
        await updateCategory(editTarget.id, payload);
        toast.success('The service category was updated.');
      } else {
        await createCategory({ ...payload, code: form.code.trim().toUpperCase() });
        toast.success('The service category was created.');
      }
      closeForm();
      load();
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, 'Unable to save the service category.'));
      setFormErrors(getFieldErrors(requestError));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (category) => {
    setStatusBusyId(category.id);
    try {
      await setCategoryStatus(category.id, !category.isActive);
      toast.success(`The category was ${category.isActive ? 'deactivated' : 'reactivated'}.`);
      load();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to change the category status.'));
    } finally {
      setStatusBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Service catalogue"
        title="Service categories"
        description="Maintain the approved service categories used by requesters when submitting campus issues."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>
              Refresh
            </Button>
            <Button icon={Plus} onClick={openCreate}>
              New category
            </Button>
          </>
        }
      />

      {error ? (
        <Alert type="error" title="Categories unavailable">
          {error}
        </Alert>
      ) : null}

      <Card>
        {loading ? (
          <LoadingState label="Loading service categories…" />
        ) : categories.length === 0 ? (
          <EmptyState
            icon={Tags}
            title="No service categories"
            description="Create the approved categories that requesters can choose from."
            action={
              <Button icon={Plus} onClick={openCreate}>
                Create a category
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="table-shell">
                <thead>
                  <tr>
                    <th scope="col">Code</th>
                    <th scope="col">Category</th>
                    <th scope="col">Responsible department</th>
                    <th scope="col">Active teams</th>
                    <th scope="col">Status</th>
                    <th scope="col">Updated</th>
                    <th scope="col" className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((category) => (
                    <tr key={category.id}>
                      <td className="font-mono text-xs font-semibold text-inu-700">{category.code}</td>
                      <td>
                        <p className="font-semibold text-slate-800">{category.name}</p>
                        {category.description ? (
                          <p className="max-w-md text-[11px] leading-5 text-slate-500">{category.description}</p>
                        ) : null}
                      </td>
                      <td className="text-slate-600">{category.responsibleDepartment || '—'}</td>
                      <td>
                        <Badge tone={category.activeTeamCount > 0 ? 'sky' : 'amber'}>
                          {category.activeTeamCount} active
                        </Badge>
                      </td>
                      <td>
                        <Badge tone={category.isActive ? 'emerald' : 'slate'} dot>
                          {category.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="text-xs text-slate-500">{formatDateTime(category.updatedAt)}</td>
                      <td>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(category)}>
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={category.isActive ? ToggleRight : ToggleLeft}
                            loading={statusBusyId === category.id}
                            onClick={() => handleToggleStatus(category)}
                          >
                            {category.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-slate-100 md:hidden">
              {categories.map((category) => (
                <li key={category.id} className="space-y-3 px-4 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800">{category.name}</p>
                      <p className="font-mono text-[11px] text-inu-700">{category.code}</p>
                    </div>
                    <Badge tone={category.isActive ? 'emerald' : 'slate'} dot>
                      {category.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  {category.description ? (
                    <p className="text-xs leading-5 text-slate-500">{category.description}</p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <Badge tone="sky">{category.activeTeamCount} active teams</Badge>
                    <span>{category.responsibleDepartment || 'No department recorded'}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(category)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={category.isActive ? ToggleRight : ToggleLeft}
                      loading={statusBusyId === category.id}
                      onClick={() => handleToggleStatus(category)}
                    >
                      {category.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Alert type="info" title="Category policy">
        Deactivating a category hides it from new request submissions. Existing requests keep their recorded
        category and continue through the workflow.
      </Alert>

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editTarget ? 'Edit service category' : 'Create service category'}
        description={
          editTarget
            ? 'Update the category name, responsible unit or availability.'
            : 'Add a new approved service category to the request catalogue.'
        }
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-[0.8fr_1.4fr]">
            <Field
              label="Category code"
              htmlFor="category-code"
              required={!editTarget}
              error={formErrors.code}
              hint={editTarget ? 'The code is permanent.' : '2–40 letters, numbers or underscores.'}
            >
              <Input
                id="category-code"
                value={form.code}
                onChange={updateField('code')}
                disabled={Boolean(editTarget)}
                maxLength={40}
                placeholder="e.g. ELECTRICAL"
                invalid={Boolean(formErrors.code)}
              />
            </Field>
            <Field label="Category name" htmlFor="category-name" required error={formErrors.name}>
              <Input
                id="category-name"
                value={form.name}
                onChange={updateField('name')}
                maxLength={120}
                placeholder="e.g. Electrical and lighting"
                invalid={Boolean(formErrors.name)}
              />
            </Field>
          </div>

          <Field
            label="Description"
            htmlFor="category-description"
            error={formErrors.description}
            hint={`${form.description.length}/500 characters`}
          >
            <Textarea
              id="category-description"
              value={form.description}
              onChange={updateField('description')}
              rows={3}
              maxLength={500}
              placeholder="Explain the type of issues covered by this category…"
              invalid={Boolean(formErrors.description)}
            />
          </Field>

          <Field
            label="Responsible department / unit"
            htmlFor="category-department"
            error={formErrors.responsibleDepartment}
          >
            <Input
              id="category-department"
              value={form.responsibleDepartment}
              onChange={updateField('responsibleDepartment')}
              maxLength={150}
              placeholder="e.g. Directorate of Physical Plant"
              invalid={Boolean(formErrors.responsibleDepartment)}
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
              <span className="block text-xs font-semibold text-slate-800">Category is available</span>
              <span className="block text-[11px] leading-5 text-slate-500">
                Active categories appear in the request submission form.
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
            <Button type="submit" icon={editTarget ? Pencil : Plus} loading={saving}>
              {editTarget ? 'Save category' : 'Create category'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}