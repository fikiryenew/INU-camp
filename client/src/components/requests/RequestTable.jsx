import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, ClipboardList, MapPin } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../ui/StatusBadge';
import EmptyState from '../ui/EmptyState';
import { formatDate } from '../../utils/format';

export default function RequestTable({
  requests = [],
  showRequester = false,
  showAssignment = true,
  emptyTitle = 'No service requests found',
  emptyDescription = 'Try adjusting your filters or submit a new service request.',
  emptyAction,
}) {
  const navigate = useNavigate();

  if (!requests.length) {
    return (
      <EmptyState
        icon={ClipboardList}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="table-shell">
          <thead>
            <tr>
              <th scope="col">Reference</th>
              <th scope="col">Request</th>
              {showRequester ? <th scope="col">Requester</th> : null}
              <th scope="col">Status</th>
              <th scope="col">Priority</th>
              {showAssignment ? <th scope="col">Assignment</th> : null}
              <th scope="col">Created</th>
              <th scope="col" className="w-10" />
            </tr>
          </thead>
          <tbody>
            {requests.map((request) => (
              <tr
                key={request.id}
                className="cursor-pointer"
                onClick={() => navigate(`/requests/${request.id}`)}
              >
                <td>
                  <Link
                    to={`/requests/${request.id}`}
                    className="font-mono text-xs font-semibold text-inu-700 hover:underline"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {request.referenceNo}
                  </Link>
                </td>
                <td className="max-w-xs">
                  <Link
                    to={`/requests/${request.id}`}
                    className="line-clamp-2 text-sm font-semibold text-slate-800 hover:text-inu-700"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {request.title}
                  </Link>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span className="truncate">{request.categoryName}</span>
                    {request.locationText ? (
                      <>
                        <span className="text-slate-300">·</span>
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{request.locationText}</span>
                      </>
                    ) : null}
                  </p>
                </td>
                {showRequester ? (
                  <td>
                    <p className="text-xs font-semibold text-slate-700">{request.requesterName}</p>
                    <p className="text-[11px] text-slate-500">{request.requesterUniversityId}</p>
                  </td>
                ) : null}
                <td>
                  <StatusBadge status={request.status} />
                </td>
                <td>
                  <PriorityBadge priority={request.priority} />
                </td>
                {showAssignment ? (
                  <td>
                    {request.assignedTeamName || request.assignedTechnicianName ? (
                      <div className="text-xs">
                        <p className="font-medium text-slate-700">{request.assignedTeamName || 'Team pending'}</p>
                        <p className="text-[11px] text-slate-500">
                          {request.assignedTechnicianName || 'Technician unassigned'}
                        </p>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Unassigned</span>
                    )}
                  </td>
                ) : null}
                <td className="whitespace-nowrap text-xs text-slate-500">{formatDate(request.createdAt)}</td>
                <td>
                  <ChevronRight className="h-4 w-4 text-slate-300" aria-hidden="true" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-slate-100 md:hidden">
        {requests.map((request) => (
          <Link key={request.id} to={`/requests/${request.id}`} className="block px-4 py-4 transition hover:bg-inu-50/40">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold text-inu-700">{request.referenceNo}</p>
                <p className="mt-1 line-clamp-2 text-sm font-semibold text-slate-800">{request.title}</p>
              </div>
              <StatusBadge status={request.status} />
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <span className="truncate">{request.categoryName}</span>
              {request.locationText ? (
                <>
                  <span className="text-slate-300">·</span>
                  <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{request.locationText}</span>
                </>
              ) : null}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <PriorityBadge priority={request.priority} />
              {showRequester ? (
                <span className="text-[11px] text-slate-500">{request.requesterName}</span>
              ) : null}
              <span className="ml-auto text-[11px] text-slate-400">{formatDate(request.createdAt)}</span>
            </div>
            {showAssignment && (request.assignedTeamName || request.assignedTechnicianName) ? (
              <p className="mt-2 text-[11px] text-slate-500">
                {request.assignedTeamName || 'Team pending'} · {request.assignedTechnicianName || 'Technician unassigned'}
              </p>
            ) : null}
          </Link>
        ))}
      </div>
    </>
  );
}
