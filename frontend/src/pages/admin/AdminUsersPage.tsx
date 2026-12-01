import { useEffect, useRef, useState } from 'react';
import AddUserModal from '../../components/admin/AddUserModal';
import AdminLayout from '../../components/admin/AdminLayout';
import ChangePasswordModal from '../../components/admin/ChangePasswordModal';
import {
  createManagedUser,
  deleteManagedUser,
  loadManagedUsers,
  updateManagedUserPassword,
} from '../../services/userService';
import {
  USER_ROLE_LABELS,
  type ManagedUser,
  type NewUserInput,
} from '../../types/managedUser';
import './AdminUsersPage.css';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>(() => loadManagedUsers());
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [passwordTarget, setPasswordTarget] = useState<ManagedUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  };

  const handleAddUser = (input: NewUserInput) => {
    const updated = createManagedUser(users, input);
    setUsers(updated);
    setAddModalOpen(false);
    showToast(`เพิ่มผู้ใช้ "${input.name}" เรียบร้อยแล้ว`);
  };

  const handleChangePassword = (userId: string) => {
    const target = users.find((u) => u.id === userId);
    const updated = updateManagedUserPassword(users, userId);
    setUsers(updated);
    setPasswordTarget(null);
    if (target) {
      showToast(`เปลี่ยนรหัสผ่านของ "${target.name}" เรียบร้อยแล้ว`);
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const targetName = deleteTarget.name;
    const updated = deleteManagedUser(users, deleteTarget.id);
    setUsers(updated);
    setDeleteTarget(null);
    showToast(`ลบผู้ใช้ "${targetName}" เรียบร้อยแล้ว`);
  };

  return (
    <AdminLayout>
      <main className="admin-users-page">
        <div className="admin-users-topbar">
          <div className="admin-users-topbar__heading">
            <h1>จัดการพนักงาน</h1>
            <p>ผู้ใช้ทั้งหมด {users.length} บัญชี</p>
          </div>

          <button
            type="button"
            className="add-user-cta"
            onClick={() => setAddModalOpen(true)}
          >
            เพิ่มผู้ใช้
          </button>
        </div>

        {users.length === 0 ? (
          <section className="admin-users-empty">
            <p>ยังไม่มีข้อมูลผู้ใช้ในระบบ</p>
          </section>
        ) : (
          <section className="admin-users-grid" aria-label="รายชื่อผู้ใช้งาน">
            {users.map((item) => (
              <article key={item.id} className="user-account-card">
                <div className="user-account-card__top">
                  <h2 className="user-account-card__name">{item.name}</h2>
                  <span
                    className={`user-role-badge user-role-badge--${item.role}`}
                  >
                    {USER_ROLE_LABELS[item.role]}
                  </span>
                </div>

                <div className="user-account-card__actions">
                  <button
                    type="button"
                    className="user-account-card__link user-account-card__link--blue"
                    onClick={() => setPasswordTarget(item)}
                  >
                    เปลี่ยนรหัสผ่าน
                  </button>
                  <button
                    type="button"
                    className="user-account-card__link user-account-card__link--red"
                    onClick={() => setDeleteTarget(item)}
                  >
                    ลบผู้ใช้
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      <AddUserModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSubmit={handleAddUser}
      />

      <ChangePasswordModal
        targetUser={passwordTarget}
        onClose={() => setPasswordTarget(null)}
        onSubmit={(userId) => handleChangePassword(userId)}
      />

      {deleteTarget && (
        <div
          className="user-delete-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="user-delete-dialog">
            <h2 id="delete-user-title">ยืนยันการลบผู้ใช้?</h2>
            <p>
              ต้องการลบบัญชี <strong>{deleteTarget.name}</strong> (
              {USER_ROLE_LABELS[deleteTarget.role]}) ออกจากระบบใช่หรือไม่
            </p>
            <div className="user-delete-dialog__actions">
              <button
                type="button"
                className="user-delete-dialog__btn user-delete-dialog__btn--cancel"
                onClick={() => setDeleteTarget(null)}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="user-delete-dialog__btn user-delete-dialog__btn--confirm"
                onClick={handleConfirmDelete}
              >
                ยืนยันลบผู้ใช้
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div className="admin-users-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </AdminLayout>
  );
}
