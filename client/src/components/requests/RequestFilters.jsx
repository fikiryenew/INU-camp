import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { Input, Select } from '../ui/FormField';
import Button from '../ui/Button';
import { PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, STATUS_ORDER } from '../../utils/constants';

export default function RequestFilters({
  filters,
  onChange,
  onReset,
  categories = [],
  teams = [],
  showPriority = false,
  showTeam = false,
  showDates = false,
  showUnassigned = false,
}) {
  const update = (field) => (event) => {
    const target = event.target;
    const value = target.type === 'checkbox' ? target.checked : target.value;
    onChange({ [field]: value, page: 1 });
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-panel">
      <div className="mb-3 flex items-center gap-2">
        <SlidersHorizontal className="h-4 w-4 text-inu-700" aria-hidden="true" />
        <p className="text-xs font-bold uppercase tracking-wide text-slate-600">Filter requests</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative sm:col-span-2 xl:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            value={filters.search}
            onChange={update('search')}
            placeholder="Search reference, title, location, requester…"
            className="pl-10"
            aria-label="Search requests"
          />
        </div>

        <Select value={filters.status} onChange={update('status')} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUS_ORDER.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </Select>

        <Select value={filters.categoryId} onChange={update('categoryId')} aria-label="Filter by category">
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </Select>

        {showPriority ? (
          <Select value={filters.priority} onChange={update('priority')} aria-label="Filter by priority">
            <option value="">All priorities</option>
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </Select>
        ) : null}

        {showTeam ? (
          <Select value={filters.teamId} onChange={update('teamId')} aria-label="Filter by team">
            <option value="">All service teams</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name} · {team.categoryName}
              </option>
            ))}
          </Select>
        ) : null}

        {showDates ? (
          <>
            <div>
              <label htmlFor="dateFrom" className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                From
              </label>
              <Input id="dateFrom" type="date" value={filters.dateFrom} onChange={update('dateFrom')} />
            </div>
            <div>
              <label htmlFor="dateTo" className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                To
              </label>
              <Input id="dateTo" type="date" value={filters.dateTo} onChange={update('dateTo')} />
            </div>
          </>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {showUnassigned ? (
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={Boolean(filters.unassigned)}
              onChange={update('unassigned')}
              className="h-4 w-4 rounded border-slate-300 text-inu-700 focus:ring-inu-500"
            />
            Show unassigned only
          </label>
        ) : null}
        <Button variant="ghost" size="sm" onClick={onReset} icon={RotateCcw} className="ml-auto">
          Reset filters
        </Button>
      </div>
    </div>
  );
}
