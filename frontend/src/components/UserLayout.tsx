import { useState, type ReactNode } from 'react';
import { useAuth } from '../context/AuthContext';
import type { Product } from '../types/product';
import BottomNav from './BottomNav';
import UserHeader from './UserHeader';
import UserSidebar from './UserSidebar';
import './UserLayout.css';

interface UserLayoutProps {
  children: ReactNode;
  urgentItems?: Product[];
  badgeCount?: number;
  onSelectNotification?: (product: Product) => void;
  hideMobileBottomNav?: boolean;
  shellClassName?: string;
}

export default function UserLayout({
  children,
  urgentItems = [],
  badgeCount = 0,
  onSelectNotification,
  hideMobileBottomNav = false,
  shellClassName = '',
}: UserLayoutProps) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div
      className={`user-shell user-shell--layout ${shellClassName} ${
        sidebarOpen ? 'user-shell--sidebar-open' : 'user-shell--sidebar-collapsed'
      }`}
    >
      <UserSidebar user={user} />

      <div className="user-layout__body">
        <UserHeader
          urgentItems={urgentItems}
          badgeCount={badgeCount}
          onSelectNotification={onSelectNotification}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        />

        {children}
      </div>

      {!hideMobileBottomNav && <BottomNav />}
    </div>
  );
}
