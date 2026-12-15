import { useState } from 'react';
import { Star } from 'lucide-react';
import Button from '../ui/Button';
import { Textarea } from '../ui/FormField';
import { formatDateTime } from '../../utils/format';

export default function FeedbackSection({ feedback, canSubmit = false, onSubmit, submitting = false }) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  if (feedback) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
        <div className="flex items-center gap-1" aria-label={`Rated ${feedback.rating} out of 5`}>
          {[1, 2, 3, 4, 5].map((value) => (
            <Star
              key={value}
              className={`h-4 w-4 ${
                value <= feedback.rating ? 'fill-gold-400 text-gold-500' : 'text-slate-300'
              }`}
              aria-hidden="true"
            />
          ))}
        </div>
        {feedback.comment ? (
          <p className="mt-2 text-sm leading-6 text-slate-700">{feedback.comment}</p>
        ) : (
          <p className="mt-2 text-sm text-slate-500">No comment supplied.</p>
        )}
        <p className="mt-2 text-[11px] text-slate-500">
          {feedback.requesterName} · {formatDateTime(feedback.createdAt)}
        </p>
      </div>
    );
  }

  if (!canSubmit) {
    return (
      <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-sm text-slate-500">
        Feedback becomes available to the requester after the request is resolved or closed.
      </p>
    );
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!rating) {
      setError('Select a rating from 1 to 5 stars.');
      return;
    }
    setError('');
    const succeeded = await onSubmit({ rating, comment: comment.trim() || undefined });
    if (succeeded) {
      setRating(0);
      setComment('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-inu-200 bg-inu-50/50 p-4">
      <p className="text-sm font-semibold text-slate-800">Rate the service you received</p>
      <p className="mt-0.5 text-[11px] leading-5 text-slate-500">
        Your feedback helps the university improve campus services.
      </p>
      <div className="mt-3 flex items-center gap-1.5" role="group" aria-label="Service rating">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setRating(value);
              setError('');
            }}
            onMouseEnter={() => setHoverRating(value)}
            onMouseLeave={() => setHoverRating(0)}
            className="rounded-lg p-1 transition hover:scale-110"
            aria-label={`${value} star${value > 1 ? 's' : ''}`}
            aria-pressed={rating === value}
          >
            <Star
              className={`h-6 w-6 ${
                value <= (hoverRating || rating)
                  ? 'fill-gold-400 text-gold-500'
                  : 'text-slate-300'
              }`}
              aria-hidden="true"
            />
          </button>
        ))}
        {rating ? <span className="ml-1 text-xs font-semibold text-slate-600">{rating} / 5</span> : null}
      </div>
      <Textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        placeholder="Add an optional comment about the service…"
        rows={3}
        maxLength={1000}
        className="mt-3"
      />
      {error ? <p className="mt-1 text-xs font-medium text-rose-600">{error}</p> : null}
      <div className="mt-2 flex justify-end">
        <Button type="submit" size="sm" loading={submitting}>
          Submit feedback
        </Button>
      </div>
    </form>
  );
}
