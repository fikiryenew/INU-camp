import { useState } from 'react';
import { Megaphone } from 'lucide-react';
import { Field, Input, Textarea } from '../ui/FormField';
import Button from '../ui/Button';

function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function defaultDates() {
  const today = new Date();
  const expiry = new Date(today);
  expiry.setDate(expiry.getDate() + 30);
  return { postedDate: isoDate(today), expiryDate: isoDate(expiry) };
}

export default function NoticeForm({ initial, submitting = false, onSubmit, onCancel }) {
  const defaults = defaultDates();
  const [form, setForm] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    postedDate: initial?.postedDate || defaults.postedDate,
    expiryDate: initial?.expiryDate || defaults.expiryDate,
    isPublished: initial ? Boolean(initial.isPublished) : true,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const update = (field) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (form.title.trim().length < 5 || form.title.trim().length > 160) {
      nextErrors.title = 'Title must contain between 5 and 160 characters.';
    }
    if (form.description.trim().length < 10 || form.description.trim().length > 5000) {
      nextErrors.description = 'Description must contain between 10 and 5000 characters.';
    }
    if (!form.postedDate) nextErrors.postedDate = 'Select a posting date.';
    if (!form.expiryDate) nextErrors.expiryDate = 'Select an expiry date.';
    if (form.postedDate && form.expiryDate && form.expiryDate < form.postedDate) {
      nextErrors.expiryDate = 'The expiry date must be on or after the posting date.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setFormError('');
    const succeeded = await onSubmit({
      title: form.title.trim(),
      description: form.description.trim(),
      postedDate: form.postedDate,
      expiryDate: form.expiryDate,
      isPublished: Boolean(form.isPublished),
    });
    if (succeeded === false) {
      setFormError('The notice could not be saved. Review the information and try again.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <Field label="Notice title" htmlFor="notice-title" required error={errors.title}>
        <Input
          id="notice-title"
          value={form.title}
          onChange={update('title')}
          maxLength={160}
          invalid={Boolean(errors.title)}
          placeholder="e.g. Scheduled water maintenance in Block C"
        />
      </Field>

      <Field
        label="Notice description"
        htmlFor="notice-description"
        required
        error={errors.description}
        hint={`${form.description.trim().length}/5000 characters`}
      >
        <Textarea
          id="notice-description"
          value={form.description}
          onChange={update('description')}
          rows={6}
          maxLength={5000}
          invalid={Boolean(errors.description)}
          placeholder="Explain what the campus community needs to know…"
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Posting date" htmlFor="notice-posted" required error={errors.postedDate}>
          <Input
            id="notice-posted"
            type="date"
            value={form.postedDate}
            onChange={update('postedDate')}
            invalid={Boolean(errors.postedDate)}
          />
        </Field>
        <Field label="Expiry date" htmlFor="notice-expiry" required error={errors.expiryDate}>
          <Input
            id="notice-expiry"
            type="date"
            value={form.expiryDate}
            onChange={update('expiryDate')}
            invalid={Boolean(errors.expiryDate)}
          />
        </Field>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
        <input
          type="checkbox"
          checked={form.isPublished}
          onChange={update('isPublished')}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-inu-700 focus:ring-inu-500"
        />
        <span>
          <span className="block text-xs font-semibold text-slate-800">Publish this notice</span>
          <span className="block text-[11px] leading-5 text-slate-500">
            Published notices are visible to signed-in campus users between the posting and expiry dates.
          </span>
        </span>
      </label>

      {formError ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700" role="alert">
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" loading={submitting} icon={submitting ? undefined : Megaphone}>
          {initial ? 'Save changes' : 'Publish notice'}
        </Button>
      </div>
    </form>
  );
}
