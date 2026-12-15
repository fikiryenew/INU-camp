import { useState } from 'react';
import { UsersRound } from 'lucide-react';
import { Field, Select, Textarea } from '../ui/FormField';
import Button from '../ui/Button';

export default function AssignmentForm({
  teams = [],
  technicians = [],
  currentTeamId,
  currentTechnicianId,
  submitting = false,
  onSubmit,
  isReassignment = false,
}) {
  const [teamId, setTeamId] = useState(currentTeamId ? String(currentTeamId) : '');
  const [technicianId, setTechnicianId] = useState(
    currentTechnicianId ? String(currentTechnicianId) : ''
  );
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!teamId) {
      setError('Select a service team.');
      return;
    }
    setError('');
    const succeeded = await onSubmit({
      teamId: Number(teamId),
      technicianId: technicianId ? Number(technicianId) : undefined,
      reason: reason.trim() || undefined,
    });
    if (succeeded) setReason('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Field label="Service team" htmlFor="assign-team" required error={error}>
        <Select
          id="assign-team"
          value={teamId}
          onChange={(event) => {
            setTeamId(event.target.value);
            setError('');
          }}
          invalid={Boolean(error)}
        >
          <option value="">Select a team</option>
          {teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name} · {team.categoryName}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="Service technician"
        htmlFor="assign-technician"
        hint="Optional. The coordinator or supervisor can also assign a technician later."
      >
        <Select
          id="assign-technician"
          value={technicianId}
          onChange={(event) => setTechnicianId(event.target.value)}
        >
          <option value="">Leave unassigned</option>
          {technicians.map((technician) => (
            <option key={technician.id} value={technician.id}>
              {technician.fullName}
              {technician.universityId ? ` · ${technician.universityId}` : ''}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label={isReassignment ? 'Reassignment reason' : 'Assignment note'}
        htmlFor="assign-reason"
        hint="Optional, up to 500 characters. Recommended for reassignments."
      >
        <Textarea
          id="assign-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={2}
          maxLength={500}
          placeholder="Explain why this team or technician was selected…"
        />
      </Field>
      <Button type="submit" loading={submitting} icon={submitting ? undefined : UsersRound} className="w-full">
        {isReassignment ? 'Reassign service work' : 'Assign service work'}
      </Button>
    </form>
  );
}
