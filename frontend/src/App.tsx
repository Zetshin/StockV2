import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import AdminPlaceholderPage from './pages/admin/AdminPlaceholderPage';
import UserPlaceholderPage from './pages/user/UserPlaceholderPage';
import UserProductsPage from './pages/user/UserProductsPage';
import UserUpdateStatusPage from './pages/user/UserUpdateStatusPage';
import type { UserRole } from './types/auth';

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: ReactNode;
}) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <Navigate
        to={user.role === 'admin' ? '/admin' : '/user/products'}
        replace
      />
    );
  }

  return <>{children}</>;
}

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Navigate
      to={user.role === 'admin' ? '/admin' : '/user/products'}
      replace
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/user/products"
            element={
              <ProtectedRoute allowedRoles={['user', 'admin']}>
                <UserProductsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/user/products/:productId/status"
            element={
              <ProtectedRoute allowedRoles={['user', 'admin']}>
                <UserUpdateStatusPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/user/requests"
            element={
              <ProtectedRoute allowedRoles={['user', 'admin']}>
                <UserPlaceholderPage
                  title="คำขอสินค้า"
                  description="หน้าคำขอสินค้าพร้อมให้พัฒนาต่อในขั้นตอนถัดไป"
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/user/history"
            element={
              <ProtectedRoute allowedRoles={['user', 'admin']}>
                <UserPlaceholderPage
                  title="ประวัติการอัปเดตสต๊อก"
                  description="หน้าประวัติการใช้งานพร้อมให้พัฒนาต่อในขั้นตอนถัดไป"
                />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminPlaceholderPage />
              </ProtectedRoute>
            }
          />

          <Route path="/" element={<HomeRedirect />} />
          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
