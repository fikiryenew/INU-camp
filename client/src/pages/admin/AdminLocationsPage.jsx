import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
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
import { useDebouncedValue, usePageTitle } from '../../hooks';
import {
  createLocation,
  listAllLocations,
  setLocationStatus,
  updateLocation,
} from '../../services/adminApi';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';

const EMPTY_FORM = {
  building: '',
  roomArea: '',
  description: '',
  isActive: true,
};

export default function AdminLocationsPage() {
  usePageTitle('Campus locations');
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [locationsState, setLocationsState] = useState({
    loadedKey: '',
    locations: [],
    error: '',
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState(null);

  const debouncedSearch = useDebouncedValue(search, 400);
  const trimmedSearch = debouncedSearch.trim();
  const requestKey = `${trimmedSearch}|${refreshTick}`;

  useEffect(() => {
    let active = true;

    listAllLocations(trimmedSearch ? { search: trimmedSearch } : {})
      .then((rows) => {
        if (active) {
          setLocationsState({
            loadedKey: requestKey,
            locations: rows || [],
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setLocationsState({
            loadedKey: requestKey,
            locations: [],
            error: getErrorMessage(requestError, 'Unable to load campus locations.'),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [trimmedSearch, requestKey]);

  const load = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  const loading = locationsState.loadedKey !== requestKey;
  const { locations, error } = locationsState;

  const stats = useMemo(
    () => ({
      total: locations.length,
      active: locations.filter((location) => location.isActive).length,
    }),
    [locations]
  );

  const openCreate = () => {
    setEditTarget(null);
    setForm({ ...EMPTY_FORM });
    setFormErrors({});
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (location) => {
    setEditTarget(location);
    setForm({
      building: location.building || '',
      roomArea: location.roomArea || '',
      description: location.description || '',
      isActive: Boolean(location.isActive),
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
    if (form.building.trim().length < 2 || form.building.trim().length > 120) {
      nextErrors.building = 'Building name must contain between 2 and 120 characters.';
    }
    if (form.roomArea.trim().length > 120) {
      nextErrors.roomArea = 'Room or area must not exceed 120 characters.';
    }
    if (form.description.trim().length > 255) {
      nextErrors.description = 'Description must not exceed 255 characters.';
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
        building: form.building.trim(),
        roomArea: form.roomArea.trim() || null,
        description: form.description.trim() || null,
        isActive: Boolean(form.isActive),
      };
      if (editTarget) {
        await updateLocation(editTarget.id, payload);
        toast.success('The campus location was updated.');
      } else {
        await createLocation(payload);
        toast.success('The campus location was created.');
      }
      closeForm();
      load();
    } catch (requestError) {
      setFormError(getErrorMessage(requestError, 'Unable to save the campus location.'));
      setFormErrors(getFieldErrors(requestError));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (location) => {
    setStatusBusyId(location.id);
    try {
      await setLocationStatus(location.id, !location.isActive);
      toast.success(`The location was ${location.isActive ? 'deactivated' : 'reactivated'}.`);
      load();
    } catch (requestError) {
      toast.error(getErrorMessage(requestError, 'Unable to change the location status.'));
    } finally {
      setStatusBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Service catalogue"
        title="Campus locations"
        description="Maintain the buildings and room areas that requesters can select when reporting a campus issue."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>
              Refresh
            </Button>
            <Button icon={Plus} onClick={openCreate}>
              New location
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="slate" icon={MapPin}>
          {stats.total} matching locations
        </Badge>
        <Badge tone="emerald" dot>
          {stats.active} active
        </Badge>
        {stats.total - stats.active > 0 ? (
          <Badge tone="slate" dot>
            {stats.total - stats.active} inactive
          </Badge>
        ) : null}
      </div>

      <Card>
        <div className="border-b border-slate-100 px-4 py-4">
          <Field label="Search locations" htmlFor="location-search">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Input
                id="location-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Building or room area"
                className="pl-10"
              />
            </div>
          </Field>
        </div>

        {error ? (
          <div className="px-4 py-4">
            <Alert type="error" title="Locations unavailable">
              {error}
            </Alert>
          </div>
        ) : null}

        {loading ? (
          <LoadingState label="Loading campus locations…" />
        ) : locations.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title={search.trim() ? 'No matching locations' : 'No campus locations'}
            description={
              search.trim()
                ? 'Try a different building name or room area.'
                : 'Add the campus buildings and areas requesters can choose from.'
            }
            action={
              search.trim() ? (
                <Button variant="secondary" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              ) : (
                <Button icon={Plus} onClick={openCreate}>
                  Create a location
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="table-shell">
                <thead>
                  <tr>
                    <th scope="col">Building</th>
                    <th scope="col">Room / area</th>
                    <th scope="col">Description</th>
                    <th scope="col">Status</th>
                    <th scope="col">Updated</th>
                    <th scope="col" className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {locations.map((location) => (
                    <tr key={location.id}>
                      <td className="font-semibold text-slate-800">{location.building}</td>
                      <td className="text-slate-600">{location.roomArea || '—'}</td>
                      <td className="max-w-sm text-[11px] leading-5 text-slate-500">
                        {location.description || '—'}
                      </td>
                      <td>
                        <Badge tone={location.isActive ? 'emerald' : 'slate'} dot>
                          {location.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="text-xs text-slate-500">{formatDateTime(location.updatedAt)}</td>
                      <td>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(location)}>
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={location.isActive ? ToggleRight : ToggleLeft}
                            loading={statusBusyId === location.id}
                            onClick={() => handleToggleStatus(location)}
                          >
                            {location.isActive ? 'Deactivate' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-slate-100 md:hidden">
              {locations.map((location) => (
                <li key={location.id} className="space-y-2.5 px-4 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800">{location.building}</p>
                      <p className="text-[11px] text-slate-500">{location.roomArea || 'No room / area recorded'}</p>
                    </div>
                    <Badge tone={location.isActive ? 'emerald' : 'slate'} dot>
                      {location.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  {location.description ? (
                    <p className="text-xs leading-5 text-slate-500">{location.description}</p>
                  ) : null}
                  <p className="text-[11px] text-slate-400">Updated {formatDateTime(location.updatedAt)}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(location)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={location.isActive ? ToggleRight : ToggleLeft}
                      loading={statusBusyId === location.id}
                      onClick={() => handleToggleStatus(location)}
                    >
                      {location.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Alert type="info" title="Location policy">
        Inactive locations are hidden from the request form. Existing requests keep their recorded location so the
        audit trail remains complete.
      </Alert>

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editTarget ? 'Edit campus location' : 'Create campus location'}
        description={
          editTarget
            ? 'Update the building, room or area details.'
            : 'Add a new building or area to the request location catalogue.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Field label="Building" htmlFor="location-building" required error={formErrors.building}>
            <Input
              id="location-building"
              value={form.building}
              onChange={updateField('building')}
              maxLength={120}
              placeholder="e.g. Main Library"
              invalid={Boolean(formErrors.building)}
            />
          </Field>

          <Field
            label="Room / area"
            htmlFor="location-room"
            error={formErrors.roomArea}
            hint="Optional. For example a floor, block or room number."
          >
            <Input
              id="location-room"
              value={form.roomArea}
              onChange={updateField('roomArea')}
              maxLength={120}
              placeholder="e.g. Block B, 2nd floor"
              invalid={Boolean(formErrors.roomArea)}
            />
          </Field>

          <Field
            label="Description"
            htmlFor="location-description"
            error={formErrors.description}
            hint={`${form.description.length}/255 characters`}
          >
            <Textarea
              id="location-description"
              value={form.description}
              onChange={updateField('description')}
              rows={2}
              maxLength={255}
              placeholder="Optional guidance for requesters…"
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
              <span className="block text-xs font-semibold text-slate-800">Location is selectable</span>
              <span className="block text-[11px] leading-5 text-slate-500">
                Active locations appear in the request submission form.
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
            <Button type="submit" icon={editTarget ? Pencil : MapPin} loading={saving}>
              {editTarget ? 'Save location' : 'Create location'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}