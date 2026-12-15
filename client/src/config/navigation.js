import {
  Activity,
  BarChart3,
  Bell,
  ClipboardList,
  FilePlus2,
  LayoutDashboard,
  MapPin,
  Megaphone,
  ScrollText,
  Settings,
  Tags,
  UserRound,
  Users,
  UsersRound,
  Wrench,
} from 'lucide-react';
import {
  REPORT_ROLES,
  REQUEST_VIEW_ROLES,
  ROLES,
  REQUESTER_ROLES,
  canManageNotices,
} from '../utils/constants';

const dashboard = { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard };
const notices = { label: 'Service Notices', to: '/notices', icon: Megaphone, managerAware: true };
const notifications = { label: 'Notifications', to: '/notifications', icon: Bell };
const profile = { label: 'My profile', to: '/profile', icon: UserRound };
const reports = { label: 'Reports & analytics', to: '/reports', icon: BarChart3 };

export function navigationForRole(role) {
  if (REQUESTER_ROLES.includes(role)) {
    return [
      {
        section: 'Requester Portal',
        items: [
          dashboard,
          { label: 'Submit Request', to: '/requests/new', icon: FilePlus2 },
          { label: 'My Requests', to: '/requests', icon: ClipboardList },
          notices,
          profile,
        ],
      },
    ];
  }

  if (role === ROLES.REQUEST_COORDINATOR) {
    return [
      {
        section: 'Coordination',
        items: [
          dashboard,
          { label: 'Request Queue', to: '/requests', icon: ClipboardList },
          reports,
        ],
      },
      {
        section: 'Campus',
        items: [notices, notifications, profile],
      },
    ];
  }

  if (role === ROLES.SERVICE_TECHNICIAN) {
    return [
      {
        section: 'Field work',
        items: [
          dashboard,
          { label: 'Assigned Work', to: '/requests', icon: Wrench },
        ],
      },
      {
        section: 'Campus',
        items: [notices, notifications, profile],
      },
    ];
  }

  if (role === ROLES.SERVICE_SUPERVISOR) {
    return [
      {
        section: 'Service oversight',
        items: [
          dashboard,
          { label: 'Service Requests', to: '/requests', icon: ClipboardList },
          reports,
        ],
      },
      {
        section: 'Campus',
        items: [notices, notifications, profile],
      },
    ];
  }

  if (role === ROLES.SYSTEM_ADMINISTRATOR) {
    return [
      {
        section: 'System overview',
        items: [
          dashboard,
          { label: 'System health', to: '/admin/system-health', icon: Activity },
          { label: 'Service Requests', to: '/requests', icon: ClipboardList },
          reports,
        ],
      },
      {
        section: 'Administration',
        items: [
          { label: 'User accounts', to: '/admin/users', icon: Users },
          { label: 'Service categories', to: '/admin/categories', icon: Tags },
          { label: 'Service teams', to: '/admin/teams', icon: UsersRound },
          { label: 'Campus locations', to: '/admin/locations', icon: MapPin },
          { label: 'Audit logs', to: '/admin/audit-logs', icon: ScrollText },
          { label: 'System settings', to: '/admin/settings', icon: Settings },
        ],
      },
      {
        section: 'Campus',
        items: [notices, notifications, profile],
      },
    ];
  }

  if (role === ROLES.UNIVERSITY_MANAGEMENT) {
    return [
      {
        section: 'Institutional insight',
        items: [dashboard, reports],
      },
      {
        section: 'Campus',
        items: [notices, notifications, profile],
      },
    ];
  }

  return [
    {
      section: 'Workspace',
      items: [dashboard, reports, notifications, profile],
    },
  ];
}

export function isNavItemActive(pathname, to) {
  if (to === '/requests/new') return pathname === '/requests/new';
  if (to === '/requests') {
    return pathname === '/requests' || /^\/requests\/\d+/.test(pathname);
  }
  if (to === '/dashboard') return pathname === '/dashboard';
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function resolvePageTitle(pathname, role) {
  if (pathname === '/dashboard') return 'Dashboard';
  if (pathname === '/requests/new') return 'Submit Request';
  if (pathname === '/requests') {
    if (REQUESTER_ROLES.includes(role)) return 'My Requests';
    if (role === ROLES.SERVICE_TECHNICIAN) return 'Assigned Work';
    if (role === ROLES.REQUEST_COORDINATOR) return 'Request Queue';
    return 'Service Requests';
  }
  if (/^\/requests\/\d+$/.test(pathname)) return 'Request details';
  if (pathname === '/notices') return 'Service Notices';
  if (pathname === '/notifications') return 'Notifications';
  if (pathname === '/profile') return 'My profile';
  if (pathname === '/reports') return 'Reports & analytics';
  if (pathname === '/admin/users') return 'User accounts';
  if (pathname === '/admin/categories') return 'Service categories';
  if (pathname === '/admin/teams') return 'Service teams';
  if (pathname === '/admin/locations') return 'Campus locations';
  if (pathname === '/admin/audit-logs') return 'Audit logs';
  if (pathname === '/admin/settings') return 'System settings';
  if (pathname === '/admin/system-health') return 'System health';
  return 'INU CampServe';
}

export const canAccessReports = (role) => REPORT_ROLES.includes(role);
export const canAccessRequests = (role) => REQUEST_VIEW_ROLES.includes(role);
export const canManageNoticesFor = (role) => canManageNotices(role);
