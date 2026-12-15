import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, RefreshCw, Save, Settings2, SlidersHorizontal } from 'lucide-react';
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
import { listSettings, updateSetting } from '../../services/adminApi';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime } from '../../utils/format';

function valueLooksLikeJson(value) {
  const text = String(value ?? '').trim();
  if (!text) return false;
  if (!['{', '['].includes(text[0])) return false;
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

export default function AdminSettingsPage() {
  usePageTitle('System settings');
  const toast = useToast();

  const [refreshTick, setRefreshTick] = useState(0);
  const [settingsState, setSettingsState] = useState({
    loadedTick: -1,
    settings: [],
    error: '',
  });

  const [editTarget, setEditTarget] = useState(null);
  const [value, setValue] = useState('');
  const [valueError, setValueError] = useState('');
  const [saving, setSaving] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newErrors, setNewErrors] = useState({});
  const [newError, setNewError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let active = true;

    listSettings()
      .then((rows) => {
        if (active) {
          setSettingsState({
            loadedTick: refreshTick,
            settings: rows || [],
            error: '',
          });
        }
      })
      .catch((requestError) => {
        if (active) {
          setSettingsState({
            loadedTick: refreshTick,
            settings: [],
            error: getErrorMessage(requestError, 'Unable to load system settings.'),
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

  const loading = settingsState.loadedTick !== refreshTick;
  const { settings, error } = settingsState;

  const jsonCount = useMemo(
    () => settings.filter((setting) => valueLooksLikeJson(setting.settingValue)).length,
    [settings]
  );

  const openEdit = (setting) => {
    setEditTarget(setting);
    setValue(setting.settingValue ?? '');
    setValueError('');
  };

  const closeEdit = () => {
    setEditTarget(null);
    setValue('');
    setValueError('');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (String(value).length > 2000) {
      setValueError('A setting value may contain at most 2000 characters.');
      return;
    }
    setSaving(true);
    setValueError('');
    try {
      await updateSetting(editTarget.settingKey, value);
      toast.success(`The setting “${editTarget.settingKey}” was saved.`);
      closeEdit();
      load();
    } catch (requestError) {
      setValueError(getErrorMessage(requestError, 'Unable to update the setting.'));
    } finally {
      setSaving(false);
    }
  };

  const openCreate = () => {
    setNewKey('');
    setNewValue('');
    setNewErrors({});
    setNewError('');
    setCreateOpen(true);
  };

  const closeCreate = () => {
    setCreateOpen(false);
    setNewKey('');
    setNewValue('');
    setNewErrors({});
    setNewError('');
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    const key = newKey.trim();
    if (!/^[a-z][a-z0-9_]{2,79}$/.test(key)) {
      nextErrors.newKey = 'Use lowercase letters, digits and underscores, starting with a letter.';
    }
    if (String(newValue).length > 2000) {
      nextErrors.newValue = 'A setting value may contain at most 2000 characters.';
    }
    setNewErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setCreating(true);
    setNewError('');
    try {
      await updateSetting(key, newValue);
      toast.success(`The setting “${key}” was created.`);
      closeCreate();
      load();
    } catch (requestError) {
      setNewError(getErrorMessage(requestError, 'Unable to create the setting.'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title="System settings"
        description="Adjust the configurable values used across the service workflow. Every change is recorded in the audit trail."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>
              Refresh
            </Button>
            <Button icon={Plus} onClick={openCreate}>
              New setting
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="slate" icon={Settings2}>
          {settings.length} settings
        </Badge>
        {jsonCount > 0 ? <Badge tone="sky">{jsonCount} JSON values</Badge> : null}
      </div>

      {error ? (
        <Alert type="error" title="Settings unavailable">
          {error}
        </Alert>
      ) : null}

      <Card>
        {loading ? (
          <LoadingState label="Loading system settings…" />
        ) : settings.length === 0 ? (
          <EmptyState
            icon={SlidersHorizontal}
            title="No system settings"
            description="Create the configuration values the workflow should use."
            action={
              <Button icon={Plus} onClick={openCreate}>
                Create a setting
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {settings.map((setting) => (
              <div key={setting.id} className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-start">
                <div className="min-w-0 lg:w-64">
                  <p className="break-all font-mono text-xs font-bold text-inu-800">{setting.settingKey}</p>
                  <p className="mt-1 text-[11px] leading-5 text-slate-500">
                    {setting.description || 'No description recorded.'}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="max-h-40 overflow-auto rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                    <pre className="whitespace-pre-wrap break-words text-xs leading-5 text-slate-700">
                      {String(setting.settingValue ?? '')}
                    </pre>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Updated {formatDateTime(setting.updatedAt)}
                    {setting.updatedBy ? ` · by user #${setting.updatedBy}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-start">
                  <Button size="sm" variant="secondary" icon={Pencil} onClick={() => openEdit(setting)}>
                    Edit value
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Alert type="warning" title="Change with care">
        Settings are consumed directly by backend behaviour. Only update a value when you understand how the
        workflow uses it, and confirm any operational impact before saving.
      </Alert>

      <Modal
        open={Boolean(editTarget)}
        onClose={closeEdit}
        title="Edit setting value"
        description={editTarget ? `Update the value for “${editTarget.settingKey}”.` : ''}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4" noValidate>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Setting key</p>
            <p className="mt-0.5 break-all font-mono text-xs font-bold text-inu-800">
              {editTarget?.settingKey}
            </p>
            {editTarget?.description ? (
              <p className="mt-1.5 text-[11px] leading-5 text-slate-500">{editTarget.description}</p>
            ) : null}
          </div>
          <Field
            label="Value"
            htmlFor="setting-value"
            required
            error={valueError}
            hint={`${String(value).length}/2000 characters`}
          >
            <Textarea
              id="setting-value"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setValueError('');
              }}
              rows={5}
              maxLength={2000}
              invalid={Boolean(valueError)}
            />
          </Field>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={closeEdit}>
              Cancel
            </Button>
            <Button type="submit" icon={Save} loading={saving}>
              Save value
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={createOpen}
        onClose={closeCreate}
        title="Create system setting"
        description="Add a new configuration value. Reusing an existing key updates that setting instead."
      >
        <form onSubmit={handleCreate} className="space-y-4" noValidate>
          <Field
            label="Setting key"
            htmlFor="new-setting-key"
            required
            error={newErrors.newKey}
            hint="Lowercase letters, digits and underscores, starting with a letter (3–80 characters)."
          >
            <Input
              id="new-setting-key"
              value={newKey}
              onChange={(event) => {
                setNewKey(event.target.value);
                setNewErrors((current) => ({ ...current, newKey: undefined }));
              }}
              maxLength={80}
              placeholder="e.g. request_default_priority"
              className="font-mono"
              invalid={Boolean(newErrors.newKey)}
            />
          </Field>
          <Field
            label="Value"
            htmlFor="new-setting-value"
            required
            error={newErrors.newValue}
            hint={`${String(newValue).length}/2000 characters`}
          >
            <Textarea
              id="new-setting-value"
              value={newValue}
              onChange={(event) => {
                setNewValue(event.target.value);
                setNewErrors((current) => ({ ...current, newValue: undefined }));
              }}
              rows={4}
              maxLength={2000}
              invalid={Boolean(newErrors.newValue)}
            />
          </Field>
          {newError ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
              {newError}
            </p>
          ) : null}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={closeCreate}>
              Cancel
            </Button>
            <Button type="submit" icon={Plus} loading={creating}>
              Create setting
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}