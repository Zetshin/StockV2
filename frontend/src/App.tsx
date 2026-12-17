import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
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
          <TourProvider>
            <Routes>
            <Route path="/login" element={<LoginPage />} />

            {/* User & Assigned Staff Routes */}
            <Route
              path="/user/products"
              element={
                <ProtectedRoute allowedRoles={['user', 'staff', 'admin']}>
                  <UserProductsPage />
                </ProtectedRoute>
              }
            />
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
            <Route
              path="/user/requests"
              element={
                <ProtectedRoute allowedRoles={['user', 'staff', 'admin']}>
                  <UserRequestsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/user/history"
              element={
                <ProtectedRoute allowedRoles={['user', 'staff', 'admin']}>
                  <UserHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/user/manual"
              element={
                <ProtectedRoute allowedRoles={['user', 'staff', 'admin']}>
                  <ManualPage />
                </ProtectedRoute>
              }
            />

          {/* Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Navigate to="/admin/overview" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/requests"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminRequestsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/overview"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminOverviewPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/products"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminProductsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/receive"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <StaffReceivePage mode="admin" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/products/:productId/status"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <UserUpdateStatusPage mode="admin" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminUsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/manual"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ManualPage mode="admin" />
              </ProtectedRoute>
            }
          />

            <Route path="/" element={<HomeRedirect />} />
            <Route path="*" element={<HomeRedirect />} />
            </Routes>
            <GameTourOverlay />
          </TourProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
