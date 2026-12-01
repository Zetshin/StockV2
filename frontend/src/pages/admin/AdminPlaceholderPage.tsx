import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './AdminPlaceholderPage.css';

export default function AdminPlaceholderPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <main className="admin-placeholder">
      <section className="admin-placeholder__card">
        <span className="admin-placeholder__badge">Admin Panel</span>
        <h1>สวัสดี {user?.name || 'Admin'}</h1>
        <p>
          เข้าสู่ระบบด้วยสิทธิ์ผู้ดูแลระบบ (Admin) เรียบร้อยแล้ว หน้าจัดการสำหรับ Admin
          พร้อมให้เพิ่มต่อในขั้นตอนถัดไป
        </p>
        <div className="admin-placeholder__actions">
          <button
            type="button"
            className="admin-placeholder__btn admin-placeholder__btn--primary"
            onClick={() => navigate('/user/products')}
          >
            ดูหน้าสินค้า (มุมมองพนักงาน)
          </button>
          <button
            type="button"
            className="admin-placeholder__btn admin-placeholder__btn--logout"
            onClick={handleLogout}
          >
            ออกจากระบบ
          </button>
        </div>
      </section>
    </main>
  );
}
