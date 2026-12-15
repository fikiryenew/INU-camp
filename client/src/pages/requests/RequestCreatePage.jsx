import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  FilePlus2,
  ImagePlus,
  MapPin,
  Paperclip,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import PageHeader from '../../components/ui/PageHeader';
import Card, { CardBody, CardHeader } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import LoadingState from '../../components/ui/LoadingState';
import { Field, Input, Select, Textarea } from '../../components/ui/FormField';
import { useToast } from '../../context/ToastContext';
import { usePageTitle } from '../../hooks';
import { createRequest } from '../../services/requestApi';
import { listCategories, listLocations } from '../../services/catalogApi';
import { getErrorMessage, getFieldErrors } from '../../utils/errors';
import { formatFileSize } from '../../utils/format';
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
  PRIORITIES,
  PRIORITY_LABELS,
} from '../../utils/constants';

const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'doc', 'docx'];

const EMPTY_FORM = {
  categoryId: '',
  title: '',
  description: '',
  locationId: '',
  locationText: '',
  priority: 'medium',
};

export default function RequestCreatePage() {
  usePageTitle('New service request');
  const toast = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [catalogState, setCatalogState] = useState({
    loading: true,
    categories: [],
    locations: [],
    error: '',
  });
  const [manualLocation, setManualLocation] = useState(false);
  const [attachment, setAttachment] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listCategories(), listLocations()])
      .then(([categoryRows, locationRows]) => {
        if (!active) return;
        setCatalogState({
          loading: false,
          categories: categoryRows || [],
          locations: locationRows || [],
          error: '',
        });
      })
      .catch((error) => {
        if (!active) return;
        setCatalogState({
          loading: false,
          categories: [],
          locations: [],
          error: getErrorMessage(error, 'Unable to load service categories and campus locations.'),
        });
      });
    return () => {
      active = false;
    };
  }, []);

  const { loading: catalogLoading, categories, locations, error: catalogError } = catalogState;

  const selectedCategory = useMemo(
    () => categories.find((category) => String(category.id) === String(form.categoryId)),
    [categories, form.categoryId]
  );

  const update = (field) => (event) => {
    const value = event.target.value;
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === 'locationId' && value) next.locationText = '';
      return next;
    });
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!ATTACHMENT_TYPES.includes(file.type) && !EXTENSIONS.includes(extension)) {
      toast.error('Attach a JPG, PNG, WebP, PDF, DOC or DOCX file.', 'Unsupported file type');
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      toast.error('The maximum attachment size is 5 MB.', 'File too large');
      return;
    }
    setAttachment(file);
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.categoryId) nextErrors.categoryId = 'Select a service category.';
    if (form.title.trim().length < 5 || form.title.trim().length > 150) {
      nextErrors.title = 'Title must contain between 5 and 150 characters.';
    }
    if (form.description.trim().length < 20 || form.description.trim().length > 5000) {
      nextErrors.description = 'Description must contain between 20 and 5000 characters.';
    }
    if (!form.locationId && !form.locationText.trim()) {
      nextErrors.locationText = 'Select a campus location or describe where the issue is.';
    }
    if (form.locationText.trim().length > 220) {
      nextErrors.locationText = 'Location detail must not exceed 220 characters.';
    }
    if (!PRIORITIES.includes(form.priority)) {
      nextErrors.priority = 'Select the priority you believe applies.';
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
      const created = await createRequest({
        categoryId: Number(form.categoryId),
        title: form.title.trim(),
        description: form.description.trim(),
        locationId: form.locationId ? Number(form.locationId) : undefined,
        locationText: form.locationId ? undefined : form.locationText.trim(),
        priority: form.priority,
        attachment: attachment || undefined,
      });
      toast.success(
        `Request ${created.referenceNo} was submitted. Keep this reference number for follow-up.`,
        'Service request created'
      );
      navigate(`/requests/${created.id}`, {
        replace: true,
        state: { created: true, referenceNo: created.referenceNo },
      });
    } catch (error) {
      setFormError(getErrorMessage(error, 'Unable to submit the service request.'));
      setErrors(getFieldErrors(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Requester workspace"
        title="Submit a service request"
        description="Describe the campus service issue clearly. Once submitted, a reference number is generated and the request enters the coordination workflow."
        actions={
          <Link to="/requests">
            <Button variant="secondary" icon={ArrowLeft}>
              Back to my requests
            </Button>
          </Link>
        }
      />

      {catalogError ? (
        <Alert type="error" title="Catalogue unavailable">
          {catalogError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-5 xl:grid-cols-[1.6fr_1fr]" noValidate>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Request details" description="Required information for the service team." icon={FilePlus2} />
            <CardBody className="space-y-4">
              {catalogLoading ? (
                <LoadingState label="Loading service categories…" />
              ) : (
                <>
                  <Field label="Service category" htmlFor="categoryId" required error={errors.categoryId}>
                    <Select id="categoryId" value={form.categoryId} onChange={update('categoryId')} invalid={Boolean(errors.categoryId)}>
                      <option value="">Select the type of service issue</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {selectedCategory?.description ? (
                    <p className="-mt-2 rounded-lg bg-inu-50 px-3 py-2 text-xs leading-5 text-inu-800">
                      {selectedCategory.description}
                      {selectedCategory.responsibleDepartment
                        ? ` Responsible unit: ${selectedCategory.responsibleDepartment}.`
                        : ''}
                    </p>
                  ) : null}
                </>
              )}

              <Field
                label="Title"
                htmlFor="title"
                required
                error={errors.title}
                hint={`${form.title.trim().length}/150 characters`}
              >
                <Input
                  id="title"
                  value={form.title}
                  onChange={update('title')}
                  placeholder="e.g. Broken water tap in Block B washroom"
                  maxLength={150}
                  invalid={Boolean(errors.title)}
                />
              </Field>

              <Field
                label="Description"
                htmlFor="description"
                required
                error={errors.description}
                hint={`${form.description.trim().length}/5000 characters. Include what is affected and any safety concern.`}
              >
                <Textarea
                  id="description"
                  value={form.description}
                  onChange={update('description')}
                  rows={6}
                  maxLength={5000}
                  placeholder="Describe the issue, when it started, what is affected and any access instructions…"
                  invalid={Boolean(errors.description)}
                />
              </Field>

              <Field label="Priority requested" htmlFor="priority" error={errors.priority} hint="The coordination team may review and adjust priority.">
                <Select id="priority" value={form.priority} onChange={update('priority')}>
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {PRIORITY_LABELS[priority]}
                    </option>
                  ))}
                </Select>
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Campus location" description="Choose a known campus location or describe it." icon={MapPin} />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setManualLocation(false);
                    setErrors((current) => ({ ...current, locationText: undefined }));
                  }}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    !manualLocation ? 'bg-inu-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Choose a listed location
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setManualLocation(true);
                    setForm((current) => ({ ...current, locationId: '' }));
                    setErrors((current) => ({ ...current, locationText: undefined }));
                  }}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    manualLocation ? 'bg-inu-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Describe another location
                </button>
              </div>

              {!manualLocation ? (
                <Field label="Campus location" htmlFor="locationId" error={errors.locationText}>
                  <Select id="locationId" value={form.locationId} onChange={update('locationId')}>
                    <option value="">Select a building or area</option>
                    {locations.map((location) => (
                      <option key={location.id} value={location.id}>
                        {[location.building, location.roomArea].filter(Boolean).join(' · ')}
                      </option>
                    ))}
                  </Select>
                  {!form.locationId ? (
                    <p className="mt-1 text-[11px] text-amber-700">
                      Select a location, or switch to “Describe another location”.
                    </p>
                  ) : null}
                </Field>
              ) : (
                <Field
                  label="Location description"
                  htmlFor="locationText"
                  required={manualLocation}
                  error={errors.locationText}
                  hint="Maximum 220 characters. Include building, floor and room where possible."
                >
                  <Input
                    id="locationText"
                    value={form.locationText}
                    onChange={update('locationText')}
                    placeholder="e.g. Behind the main library, near the east entrance"
                    maxLength={220}
                    invalid={Boolean(errors.locationText)}
                  />
                </Field>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Photo or document" description="Optional evidence to support the request." icon={Paperclip} />
            <CardBody className="space-y-3">
              <input
                ref={fileInputRef}
                id="request-attachment"
                type="file"
                accept={ATTACHMENT_ACCEPT}
                onChange={handleFile}
                className="sr-only"
              />
              {attachment ? (
                <div className="flex items-center gap-3 rounded-xl border border-inu-200 bg-inu-50/60 px-3.5 py-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-inu-700">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">{attachment.name}</p>
                    <p className="text-[11px] text-slate-500">{formatFileSize(attachment.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-rose-600"
                    aria-label="Remove attachment"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-7 text-center transition hover:border-inu-300 hover:bg-inu-50/50"
                >
                  <ImagePlus className="h-6 w-6 text-slate-400" aria-hidden="true" />
                  <span className="text-xs font-semibold text-slate-700">Attach a photo or document</span>
                  <span className="text-[11px] text-slate-400">JPG, PNG, WebP, PDF, DOC or DOCX · max 5 MB</span>
                </button>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Before you submit" icon={ShieldCheck} />
            <CardBody className="space-y-3 text-xs leading-6 text-slate-600">
              <p className="flex gap-2">
                <BadgeCheck className="mt-1 h-4 w-4 shrink-0 text-inu-600" aria-hidden="true" />
                A unique reference number is generated for tracking.
              </p>
              <p className="flex gap-2">
                <BadgeCheck className="mt-1 h-4 w-4 shrink-0 text-inu-600" aria-hidden="true" />
                You can respond to clarification requests and attach more evidence later.
              </p>
              <p className="flex gap-2">
                <BadgeCheck className="mt-1 h-4 w-4 shrink-0 text-inu-600" aria-hidden="true" />
                You will be notified when the status or priority changes.
              </p>
            </CardBody>
          </Card>

          {formError ? (
            <Alert type="error" title="Submission failed" onDismiss={() => setFormError('')}>
              {formError}
            </Alert>
          ) : null}

          <Button type="submit" size="lg" className="w-full" loading={submitting} icon={submitting ? undefined : Send}>
            Submit service request
          </Button>
          <p className="text-center text-[11px] leading-5 text-slate-400">
            Submitting confirms the information is accurate to the best of your knowledge.
          </p>
        </div>
      </form>
    </div>
  );
}