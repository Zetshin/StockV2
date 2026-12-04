import AdminLayout from '../../components/admin/AdminLayout';
import './AdminPlaceholderPage.css';

interface AdminPlaceholderPageProps {
  title?: string;
  description?: string;
}

export default function AdminPlaceholderPage({
  title = 'หน้าผู้ดูแลระบบ',
  description = 'หน้านี้อยู่ระหว่างเตรียมพัฒนาในขั้นตอนถัดไป',
}: AdminPlaceholderPageProps) {
  return (
    <AdminLayout>
      <main className="admin-placeholder">
        <section className="admin-placeholder__card">
          <span className="admin-placeholder__badge">Admin Panel</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </section>
      </main>
    </AdminLayout>
  );
}
