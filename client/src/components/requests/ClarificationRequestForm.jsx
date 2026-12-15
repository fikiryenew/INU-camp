import { useState } from 'react';
import { MessageSquarePlus } from 'lucide-react';
import { Field, Textarea } from '../ui/FormField';
import Button from '../ui/Button';

const ALLOWED = ['SUBMITTED', 'UNDER_REVIEW', 'ASSIGNED', 'IN_PROGRESS', 'ESCALATED', 'AWAITING_INFORMATION'];

export default function ClarificationRequestForm({ request, submitting = false, onSubmit }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!ALLOWED.includes(request?.status)) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-sm text-slate-500">
        Clarification can be requested while the request is submitted, under review, assigned, in
        progress, escalated or awaiting information.
      </p>
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!message.trim() || message.trim().length < 5) {
      setError('Enter a clarification message of at least 5 characters.');
      return;
    }
    setError('');
    const succeeded = await onSubmit({ message: message.trim() });
    if (succeeded) setMessage('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Field
        label="Clarification message"
        htmlFor="clarification-message"
        required
        error={error}
        hint="5–2000 characters. The request moves to Awaiting Information and the requester is notified."
      >
        <Textarea
          id="clarification-message"
          value={message}
          onChange={(event) => {
            setMessage(event.target.value);
            setError('');
          }}
          rows={3}
          maxLength={2000}
          invalid={Boolean(error)}
          placeholder="Describe the information the requester needs to provide…"
        />
      </Field>
      <Button
        type="submit"
        variant="secondary"
        loading={submitting}
        icon={submitting ? undefined : MessageSquarePlus}
        className="w-full"
      >
        Request clarification
      </Button>
    </form>
  );
}
