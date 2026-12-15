import { useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { Field, Select, Textarea } from '../ui/FormField';
import Button from '../ui/Button';
import { PRIORITIES, PRIORITY_LABELS } from '../../utils/constants';

export default function PriorityForm({ currentPriority, submitting = false, onSubmit }) {
  const [priority, setPriority] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!priority) nextErrors.priority = 'Select the new priority.';
    else if (priority === currentPriority) nextErrors.priority = 'Select a different priority.';
    if (!reason.trim() || reason.trim().length < 5) {
      nextErrors.reason = 'Provide a reason of at least 5 characters.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const succeeded = await onSubmit({ priority, reason: reason.trim() });
    if (succeeded) {
      setPriority('');
      setReason('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Field label="New priority" htmlFor="priority-select" required error={errors.priority}>
        <Select
          id="priority-select"
          value={priority}
          onChange={(event) => {
            setPriority(event.target.value);
            setErrors((current) => ({ ...current, priority: undefined }));
          }}
          invalid={Boolean(errors.priority)}
        >
          <option value="">Select priority</option>
          {PRIORITIES.map((option) => (
            <option key={option} value={option} disabled={option === currentPriority}>
              {PRIORITY_LABELS[option]}
              {option === currentPriority ? ' (current)' : ''}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="Reason for change"
        htmlFor="priority-reason"
        required
        error={errors.reason}
        hint="5–500 characters. The requester is notified of priority changes."
      >
        <Textarea
          id="priority-reason"
          value={reason}
          onChange={(event) => {
            setReason(event.target.value);
            setErrors((current) => ({ ...current, reason: undefined }));
          }}
          rows={2}
          maxLength={500}
          invalid={Boolean(errors.reason)}
          placeholder="Explain why the priority is changing…"
        />
      </Field>
      <Button type="submit" variant="secondary" loading={submitting} icon={submitting ? undefined : ArrowUpDown} className="w-full">
        Update priority
      </Button>
    </form>
  );
}
