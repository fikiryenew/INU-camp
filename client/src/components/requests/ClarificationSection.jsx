import { useState } from 'react';
import { MessageSquareText, Send } from 'lucide-react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import { Textarea } from '../ui/FormField';
import { MESSAGE_TYPE_LABELS, roleLabel } from '../../utils/constants';
import { formatDateTime } from '../../utils/format';

export default function ClarificationSection({
  messages = [],
  request,
  canRespond = false,
  responding = false,
  onRespond,
}) {
  const [response, setResponse] = useState('');
  const [error, setError] = useState('');

  const requestMessages = messages.filter((message) => message.messageType === 'CLARIFICATION_REQUEST');
  const respondedIds = new Set(
    messages
      .filter((message) => message.messageType === 'CLARIFICATION_RESPONSE' && message.relatedMessageId)
      .map((message) => Number(message.relatedMessageId))
  );
  const latestUnanswered = [...requestMessages]
    .reverse()
    .find((message) => !respondedIds.has(Number(message.id)));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!latestUnanswered) return;
    if (response.trim().length < 2) {
      setError('Enter at least 2 characters.');
      return;
    }
    setError('');
    const succeeded = await onRespond(latestUnanswered.id, response.trim());
    if (succeeded) setResponse('');
  };

  return (
    <div className="space-y-3">
      {messages.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-sm text-slate-500">
          <MessageSquareText className="h-4 w-4 text-slate-400" aria-hidden="true" />
          No clarification messages have been exchanged.
        </div>
      ) : (
        <ul className="space-y-3">
          {messages.map((message) => {
            const isRequest = message.messageType === 'CLARIFICATION_REQUEST';
            const isResponse = message.messageType === 'CLARIFICATION_RESPONSE';
            const toneClasses = isRequest
              ? 'border-amber-200 bg-amber-50/70'
              : isResponse
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-slate-200 bg-slate-50';
            return (
              <li key={message.id} className={`rounded-xl border px-3.5 py-3 ${toneClasses}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={isRequest ? 'amber' : isResponse ? 'emerald' : 'slate'}>
                      {MESSAGE_TYPE_LABELS[message.messageType] || message.messageType}
                    </Badge>
                    <span className="text-[11px] font-medium text-slate-600">
                      {message.senderName} · {roleLabel(message.senderRole)}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">{formatDateTime(message.createdAt)}</span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">{message.message}</p>
              </li>
            );
          })}
        </ul>
      )}

      {canRespond && latestUnanswered && request?.status === 'AWAITING_INFORMATION' ? (
        <form onSubmit={handleSubmit} className="rounded-xl border border-inu-200 bg-inu-50/60 p-3.5">
          <p className="text-xs font-semibold text-inu-900">Respond to the clarification request</p>
          <p className="mt-0.5 text-[11px] leading-5 text-inu-700/80">
            Your response will return the request to review and notify the coordination team.
          </p>
          <Textarea
            value={response}
            onChange={(event) => {
              setResponse(event.target.value);
              setError('');
            }}
            placeholder="Provide the requested information…"
            rows={3}
            className="mt-2.5"
            invalid={Boolean(error)}
          />
          {error ? <p className="mt-1 text-xs font-medium text-rose-600">{error}</p> : null}
          <div className="mt-2 flex justify-end">
            <Button type="submit" size="sm" loading={responding} icon={responding ? undefined : Send}>
              Send response
            </Button>
          </div>
        </form>
      ) : null}

      {canRespond && request?.status === 'AWAITING_INFORMATION' && !latestUnanswered ? (
        <p className="text-[11px] text-slate-500">No open clarification request is awaiting your response.</p>
      ) : null}
    </div>
  );
}
