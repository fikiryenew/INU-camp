import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';

export default function AppLayout() {
  const location = useLocation();
  const [sidebarState, setSidebarState] = useState({
    open: false,
    pathname: location.pathname,
  });

  const isSidebarOpen = sidebarState.open && sidebarState.pathname === location.pathname;

  const openSidebar = () => {
    setSidebarState({ open: true, pathname: location.pathname });
  };

  const closeSidebar = () => {
    setSidebarState({ open: false, pathname: location.pathname });
  };

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar pathname={location.pathname} open={isSidebarOpen} onClose={closeSidebar} />
      <div className="flex min-h-screen flex-col lg:pl-[272px]">
        <Header onMenuClick={openSidebar} />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
        <footer className="border-t border-slate-200 bg-white px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-1 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Injibara University · INU CampServe</p>
            <p>Campus services request management system</p>
          </div>
        </footer>
      </div>
    </div>
  );
}