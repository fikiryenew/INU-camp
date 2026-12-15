import { Link, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, UserRound } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { portalInfoForRole, roleLabel } from '../../utils/constants';

export default function Header({ onMenuClick }) {
  const { user, role, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const portal = portalInfoForRole(role);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex min-h-[76px] items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
              {portal.label}
            </h1>
            <span className="hidden rounded-full border border-inu-100 bg-inu-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-inu-700 sm:inline-flex">
              {roleLabel(role)}
            </span>
          </div>
          <p className="mt-0.5 hidden truncate text-xs text-slate-500 sm:block">{portal.subtitle}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <Link
            to="/notifications"
            className="relative rounded-full p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-inu-700"
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {unreadCount > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            ) : null}
          </Link>

          <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block" aria-hidden="true" />

          <Link
            to="/profile"
            className="inline-flex items-center gap-2 rounded-xl px-1.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-inu-800 sm:px-2"
          >
            <Avatar name={user?.fullName} size="sm" className="ring-inu-100" />
            <span className="hidden sm:inline">Profile</span>
            <UserRound className="h-4 w-4 sm:hidden" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl px-1.5 py-2 text-xs font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 sm:px-2.5"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Sign out</span>
            <span className="sr-only sm:hidden">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
