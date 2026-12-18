import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminShellRoute } from './components/admin/AdminLayout';
import { UserShellRoute } from './components/UserLayout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NavigationMotionProvider } from './context/NavigationMotionContext';
import { ThemeProvider } from './context/ThemeContext';
import { TourProvider } from './context/TourContext';
import GameTourOverlay from './components/tour/GameTourOverlay';
import LoginPage from './pages/LoginPage';
import ManualPage from './pages/ManualPage';
import AdminOverviewPage from './pages/admin/AdminOverviewPage';
import AdminProductsPage from './pages/admin/AdminProductsPage';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import AdminRequestsPage from './pages/admin/AdminRequestsPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import StaffReceivePage from './pages/user/StaffReceivePage';
import UserHistoryPage from './pages/user/UserHistoryPage';
import UserProductsPage from './pages/user/UserProductsPage';
import UserRequestsPage from './pages/user/UserRequestsPage';
import UserUpdateStatusPage from './pages/user/UserUpdateStatusPage';
import type { UserRole } from './types/auth';

function AuthLoadingScreen() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: 'var(--bg-page-start)',
        color: 'var(--text-primary)',
        fontWeight: 600,
        fontSize: '0.95rem',
      }}
    >
      กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...
    </div>
  );
}

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: ReactNode;
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <Navigate
        to={user.role === 'admin' ? '/admin/overview' : '/user/products'}
        replace
      />
    );
  }

  return <>{children}</>;
}

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return <AuthLoadingScreen />;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Navigate
      to={user.role === 'admin' ? '/admin/overview' : '/user/products'}
      replace
    />
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <NavigationMotionProvider>
            <TourProvider>
              <Routes>
                <Route path="/login" element={<LoginPage />} />

                {/* User & Assigned Staff Persistent Shell */}
                <Route
                  element={
                    <ProtectedRoute allowedRoles={['user', 'staff', 'admin']}>
                      <UserShellRoute />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/user/products" element={<UserProductsPage />} />
                  <Route
                    path="/user/products/:productId/status"
                    element={
                      <ProtectedRoute allowedRoles={['staff', 'admin']}>
                        <UserUpdateStatusPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/user/receive"
                    element={
                      <ProtectedRoute allowedRoles={['staff', 'admin']}>
                        <StaffReceivePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/user/requests" element={<UserRequestsPage />} />
                  <Route path="/user/history" element={<UserHistoryPage />} />
                  <Route path="/user/manual" element={<ManualPage />} />
                </Route>

                {/* Admin Persistent Shell */}
                <Route
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminShellRoute />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/admin" element={<Navigate to="/admin/overview" replace />} />
                  <Route path="/admin/requests" element={<AdminRequestsPage />} />
                  <Route path="/admin/overview" element={<AdminOverviewPage />} />
                  <Route path="/admin/products" element={<AdminProductsPage />} />
                  <Route path="/admin/receive" element={<StaffReceivePage mode="admin" />} />
                  <Route
                    path="/admin/products/:productId/status"
                    element={<UserUpdateStatusPage mode="admin" />}
                  />
                  <Route path="/admin/users" element={<AdminUsersPage />} />
                  <Route path="/admin/reports" element={<AdminReportsPage />} />
                  <Route path="/admin/manual" element={<ManualPage mode="admin" />} />
                </Route>

                <Route path="/" element={<HomeRedirect />} />
                <Route path="*" element={<HomeRedirect />} />
              </Routes>
              <GameTourOverlay />
            </TourProvider>
          </NavigationMotionProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
