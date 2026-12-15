import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import { PublicOnly, RequireAuth, RequireRole } from './components/layout/ProtectedRoute';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import RequestListPage from './pages/requests/RequestListPage';
import RequestCreatePage from './pages/requests/RequestCreatePage';
import RequestDetailPage from './pages/requests/RequestDetailPage';
import NoticesListPage from './pages/notices/NoticesListPage';
import NoticeDetailPage from './pages/notices/NoticeDetailPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import ReportsPage from './pages/ReportsPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminCategoriesPage from './pages/admin/AdminCategoriesPage';
import AdminTeamsPage from './pages/admin/AdminTeamsPage';
import AdminLocationsPage from './pages/admin/AdminLocationsPage';
import AdminAuditLogsPage from './pages/admin/AdminAuditLogsPage';
import AdminSettingsPage from './pages/admin/AdminSettingsPage';
import AdminSystemHealthPage from './pages/admin/AdminSystemHealthPage';
import NotFoundPage from './pages/NotFoundPage';
import {
  REPORT_ROLES,
  REQUEST_VIEW_ROLES,
  REQUESTER_ROLES,
  ROLES,
} from './utils/constants';

const ADMIN_ONLY = [ROLES.SYSTEM_ADMINISTRATOR];

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnly>
            <LoginPage />
          </PublicOnly>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnly>
            <RegisterPage />
          </PublicOnly>
        }
      />

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />

          <Route
            path="requests"
            element={
              <RequireRole roles={REQUEST_VIEW_ROLES}>
                <RequestListPage />
              </RequireRole>
            }
          />
          <Route
            path="requests/new"
            element={
              <RequireRole roles={REQUESTER_ROLES}>
                <RequestCreatePage />
              </RequireRole>
            }
          />
          <Route
            path="requests/:id"
            element={
              <RequireRole roles={REQUEST_VIEW_ROLES}>
                <RequestDetailPage />
              </RequireRole>
            }
          />

          <Route path="notices" element={<NoticesListPage />} />
          <Route path="notices/:id" element={<NoticeDetailPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />

          <Route
            path="reports"
            element={
              <RequireRole roles={REPORT_ROLES}>
                <ReportsPage />
              </RequireRole>
            }
          />

          <Route
            path="admin/users"
            element={
              <RequireRole roles={ADMIN_ONLY}>
                <AdminUsersPage />
              </RequireRole>
            }
          />
          <Route
            path="admin/categories"
            element={
              <RequireRole roles={ADMIN_ONLY}>
                <AdminCategoriesPage />
              </RequireRole>
            }
          />
          <Route
            path="admin/teams"
            element={
              <RequireRole roles={ADMIN_ONLY}>
                <AdminTeamsPage />
              </RequireRole>
            }
          />
          <Route
            path="admin/locations"
            element={
              <RequireRole roles={ADMIN_ONLY}>
                <AdminLocationsPage />
              </RequireRole>
            }
          />
          <Route
            path="admin/audit-logs"
            element={
              <RequireRole roles={ADMIN_ONLY}>
                <AdminAuditLogsPage />
              </RequireRole>
            }
          />
          <Route
            path="admin/settings"
            element={
              <RequireRole roles={ADMIN_ONLY}>
                <AdminSettingsPage />
              </RequireRole>
            }
          />
          <Route
            path="admin/system-health"
            element={
              <RequireRole roles={ADMIN_ONLY}>
                <AdminSystemHealthPage />
              </RequireRole>
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
