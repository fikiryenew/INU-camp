import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AccessRestrictedPage from '../../pages/AccessRestrictedPage';
import { PageLoader } from '../ui/LoadingState';

export function RequireAuth() {
  const { isAuthenticated, bootstrapping } = useAuth();
  const location = useLocation();
  const from = `${location.pathname}${location.search || ''}`;

  if (bootstrapping) return <PageLoader />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return <Outlet />;
}

export function RequireRole({ roles, children }) {
  const { role, isAuthenticated, bootstrapping } = useAuth();

  if (bootstrapping) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!roles.includes(role)) {
    return <AccessRestrictedPage />;
  }
  return children || <Outlet />;
}

export function PublicOnly({ children }) {
  const { isAuthenticated, bootstrapping } = useAuth();
  if (bootstrapping) return <PageLoader label="Checking your session…" />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
}
