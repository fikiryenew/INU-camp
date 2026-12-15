import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { getUnreadCount } from '../services/notificationApi';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const refreshUnread = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }
    setLoading(true);
    try {
      const count = await getUnreadCount();
      setUnreadCount(Number(count) || 0);
    } catch {
      // Keep the previous count when the network is unavailable.
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshUnread();
    if (!isAuthenticated) return undefined;
    const interval = window.setInterval(refreshUnread, 60000);
    const handleChanged = () => refreshUnread();
    window.addEventListener('inu:notifications-changed', handleChanged);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('inu:notifications-changed', handleChanged);
    };
  }, [isAuthenticated, refreshUnread]);

  const value = useMemo(
    () => ({
      unreadCount,
      loading,
      refreshUnread,
      setUnreadCount,
      notifyChanged: () => {
        window.dispatchEvent(new Event('inu:notifications-changed'));
      },
    }),
    [unreadCount, loading, refreshUnread]
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used inside <NotificationProvider>.');
  }
  return context;
}
