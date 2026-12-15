import { Link } from 'react-router-dom';
import { ChevronRight, LogOut, X } from 'lucide-react';
import BrandMark from './BrandMark';
import Avatar from '../ui/Avatar';
import { navigationForRole, isNavItemActive } from '../../config/navigation';
import { portalInfoForRole, roleLabel } from '../../utils/constants';
import { useAuth } from '../../context/AuthContext';

function SidebarContent({ pathname, onNavigate, onClose, isMobile = false }) {
  const { user, role, logout } = useAuth();
  const groups = navigationForRole(role);
  const portal = portalInfoForRole(role);
  const showGroupLabels = groups.length > 1;

  return (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="flex h-[76px] shrink-0 items-center gap-3 border-b border-slate-100 px-5">
        <BrandMark size="md" />
        <div className="min-w-0">
          <p className="truncate text-[10px] font-bold uppercase tracking-[0.16em] text-inu-700">
            Injibara University
          </p>
          <p className="truncate text-sm font-extrabold tracking-tight text-slate-900">INU CampServe</p>
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={onClose}
            className="ml-auto rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      <div className="shrink-0 px-5 pb-1 pt-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-inu-700">
          {portal.label}
        </p>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-3" aria-label="Main navigation">
        {groups.map((group) => (
          <div key={group.section}>
            {showGroupLabels ? (
              <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                {group.section}
              </p>
            ) : null}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active = isNavItemActive(pathname, item.to);
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition ${
                        active
                          ? 'bg-inu-700 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-inu-50 hover:text-inu-800'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-white' : 'text-slate-400 group-hover:text-inu-700'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                      {active ? <ChevronRight className="ml-auto h-4 w-4 text-white/70" aria-hidden="true" /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-slate-100 p-3">
        <Link
          to="/profile"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-slate-50"
        >
          <Avatar name={user?.fullName} size="sm" className="ring-inu-100" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">{user?.fullName || 'Account'}</p>
            <p className="truncate text-[11px] text-slate-500">{roleLabel(role)}</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={logout}
          className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );
}

export default function Sidebar({ pathname, open, onClose }) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] lg:block">
        <SidebarContent pathname={pathname} />
      </aside>

      <div
        className={`fixed inset-0 z-50 lg:hidden ${open ? '' : 'pointer-events-none'}`}
        aria-hidden={!open}
      >
        <div
          className={`absolute inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity ${
            open ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={onClose}
        />
        <aside
          className={`absolute inset-y-0 left-0 w-[288px] max-w-[85vw] shadow-lift transition-transform duration-300 ${
            open ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <SidebarContent pathname={pathname} onNavigate={onClose} onClose={onClose} isMobile />
        </aside>
      </div>
    </>
  );
}
