import { useMemo, useState } from 'react';
import { Wrench } from 'lucide-react';
import { Field, Select, Textarea } from '../ui/FormField';
import Button from '../ui/Button';
import { PROGRESS_LABELS } from '../../utils/constants';

function optionsForStatus(status) {
  if (status === 'ASSIGNED') return ['IN_PROGRESS', 'ESCALATED', 'RESOLVED'];
  if (status === 'IN_PROGRESS') return ['IN_PROGRESS', 'ESCALATED', 'RESOLVED'];
  if (status === 'ESCALATED') return ['IN_PROGRESS', 'RESOLVED'];
  return [];
}

export default function WorkUpdateForm({ request, submitting = false, onSubmit }) {
  const options = useMemo(() => optionsForStatus(request?.status), [request?.status]);
  const [progressStatus, setProgressStatus] = useState(options[0] || 'IN_PROGRESS');
  const [workLog, setWorkLog] = useState('');
  const [resolutionDetails, setResolutionDetails] = useState('');
  const [errors, setErrors] = useState({});

  if (!options.length) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-sm text-slate-500">
        Work updates are available when the request is assigned, in progress or escalated.
      </p>
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!workLog.trim() || workLog.trim().length < 5) {
      nextErrors.workLog = 'Work details must contain at least 5 characters.';
    }
    if (progressStatus === 'RESOLVED' && (!resolutionDetails.trim() || resolutionDetails.trim().length < 10)) {
      nextErrors.resolutionDetails = 'Resolution details must contain at least 10 characters.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const succeeded = await onSubmit({
      progressStatus,
      workLog: workLog.trim(),
      resolutionDetails: progressStatus === 'RESOLVED' ? resolutionDetails.trim() : undefined,
    });
    if (succeeded) {
      setWorkLog('');
      setResolutionDetails('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Field label="Progress status" htmlFor="progress-status" required>
        <Select
          id="progress-status"
          value={progressStatus}
          onChange={(event) => setProgressStatus(event.target.value)}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {PROGRESS_LABELS[option] || option}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label={progressStatus === 'ESCALATED' ? 'Escalation reason' : 'Work details'}
        htmlFor="work-log"
        required
        error={errors.workLog}
        hint="5–2000 characters. Record what was done or what is blocking progress."
      >
        <Textarea
          id="work-log"
          value={workLog}
          onChange={(event) => {
            setWorkLog(event.target.value);
            setErrors((current) => ({ ...current, workLog: undefined }));
          }}
          rows={3}
          maxLength={2000}
          invalid={Boolean(errors.workLog)}
          placeholder="Describe the work completed, parts used, access issues or escalation reason…"
        />
      </Field>

      {progressStatus === 'RESOLVED' ? (
        <Field
          label="Resolution details"
          htmlFor="resolution-details"
          required
          error={errors.resolutionDetails}
          hint="Required when resolving. 10–3000 characters."
        >
          <Textarea
            id="resolution-details"
            value={resolutionDetails}
            onChange={(event) => {
              setResolutionDetails(event.target.value);
              setErrors((current) => ({ ...current, resolutionDetails: undefined }));
            }}
            rows={3}
            maxLength={3000}
            invalid={Boolean(errors.resolutionDetails)}
            placeholder="Explain how the issue was resolved and any follow-up required…"
          />
        </Field>
      ) : null}

      <Button type="submit" loading={submitting} icon={submitting ? undefined : Wrench} className="w-full">
        Record work update
      </Button>
    </form>
  );
}
