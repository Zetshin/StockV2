import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import AdminPlaceholderPage from './pages/admin/AdminPlaceholderPage';
import AdminProductsPage from './pages/admin/AdminProductsPage';
import AdminRequestsPage from './pages/admin/AdminRequestsPage';
import UserPlaceholderPage from './pages/user/UserPlaceholderPage';
import UserProductsPage from './pages/user/UserProductsPage';
import UserRequestsPage from './pages/user/UserRequestsPage';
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
        to={user.role === 'admin' ? '/admin/requests' : '/user/products'}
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
      to={user.role === 'admin' ? '/admin/requests' : '/user/products'}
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

          {/* User Routes */}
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
                <UserRequestsPage />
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

          {/* Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <Navigate to="/admin/requests" replace />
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
                <AdminPlaceholderPage
                  title="ภาพรวมคลังสินค้า"
                  description="หน้าสรุปภาพรวมสต๊อกสำหรับ Admin พร้อมให้พัฒนาต่อในขั้นตอนถัดไป"
                />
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
                <AdminPlaceholderPage
                  title="จัดการพนักงาน"
                  description="หน้าจัดการบัญชีผู้ใช้งานและสิทธิ์พร้อมให้พัฒนาต่อในขั้นตอนถัดไป"
                />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminPlaceholderPage
                  title="รายงานสรุป"
                  description="หน้ารายงานสรุปคลังสินค้าพร้อมให้พัฒนาต่อในขั้นตอนถัดไป"
                />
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
