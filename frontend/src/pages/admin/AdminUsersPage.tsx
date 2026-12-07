import { useCallback, useEffect, useRef, useState } from 'react';
import AddUserModal from '../../components/admin/AddUserModal';
import AdminLayout from '../../components/admin/AdminLayout';
import ChangePasswordModal from '../../components/admin/ChangePasswordModal';
import EditUserModal from '../../components/admin/EditUserModal';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  createManagedUserApi,
  deleteManagedUserApi,
  fetchManagedUsers,
  updateManagedUserApi,
  updateManagedUserPasswordApi,
} from '../../services/userService';
import {
  USER_ROLE_LABELS,
  type ManagedUser,
  type NewUserInput,
  type UpdateUserInput,
} from '../../types/managedUser';
import './AdminUsersPage.css';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ManagedUser | null>(null);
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

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const refreshUsers = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const list = await fetchManagedUsers();
      setUsers(list);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อผู้ใช้ได้');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUsers(true);
  }, [refreshUsers]);

  useRealtimeSync(['users'], () => {
    void refreshUsers(false);
  });

  const handleAddUser = async (input: NewUserInput) => {
    const created = await createManagedUserApi(input);
    setUsers((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'th')),
    );
    setAddModalOpen(false);
    showToast(`เพิ่มผู้ใช้ "${created.name}" (@${created.username}) เรียบร้อยแล้ว`);
  };

  const handleEditUser = async (userId: string, input: UpdateUserInput) => {
    const updated = await updateManagedUserApi(userId, input);
    setUsers((prev) =>
      prev
        .map((item) => (item.id === userId ? updated : item))
        .sort((a, b) => a.name.localeCompare(b.name, 'th')),
    );
    setEditTarget(null);
    showToast(`อัปเดตข้อมูล "${updated.name}" เรียบร้อยแล้ว`);
  };

  const handleChangePassword = async (userId: string, newPassword: string) => {
    const target = users.find((u) => u.id === userId);
    await updateManagedUserPasswordApi(userId, newPassword);
    setPasswordTarget(null);
    if (target) {
      showToast(`เปลี่ยนรหัสผ่านของ "${target.name}" เรียบร้อยแล้ว`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    const targetName = deleteTarget.name;
    setIsDeleting(true);
    try {
      await deleteManagedUserApi(deleteTarget.id);
      setUsers((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      showToast(`ลบผู้ใช้ "${targetName}" เรียบร้อยแล้ว`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถลบผู้ใช้ได้');
    } finally {
      setIsDeleting(false);
    }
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

        {isLoading ? (
          <section className="admin-users-empty">
            <p>กำลังโหลดรายชื่อผู้ใช้...</p>
          </section>
        ) : loadError ? (
          <section className="admin-users-empty">
            <p>{loadError}</p>
          </section>
        ) : users.length === 0 ? (
          <section className="admin-users-empty">
            <p>ยังไม่มีข้อมูลผู้ใช้ในระบบ</p>
          </section>
        ) : (
          <section className="admin-users-grid" aria-label="รายชื่อผู้ใช้งาน">
            {users.map((item) => {
              const isSelf =
                currentUser?.id !== undefined &&
                String(currentUser.id) === String(item.id);

              return (
                <article key={item.id} className="user-account-card">
                  <div className="user-account-card__top">
                    <div>
                      <h2 className="user-account-card__name">{item.name}</h2>
                      <p
                        style={{
                          margin: '2px 0 0',
                          fontSize: '0.82rem',
                          color: '#64748b',
                        }}
                      >
                        @{item.username}
                        {isSelf ? ' · บัญชีปัจจุบัน' : ''}
                      </p>
                    </div>
                    <span
                      className={`user-role-badge user-role-badge--${item.role}`}
                    >
                      {USER_ROLE_LABELS[item.role]}
                    </span>
                  </div>

                  <div className="user-account-card__actions">
                    <div className="user-account-card__actions-left">
                      <button
                        type="button"
                        className="user-account-card__link user-account-card__link--blue"
                        onClick={() => setEditTarget(item)}
                      >
                        แก้ไขข้อมูล
                      </button>
                      <button
                        type="button"
                        className="user-account-card__link user-account-card__link--blue"
                        onClick={() => setPasswordTarget(item)}
                      >
                        เปลี่ยนรหัสผ่าน
                      </button>
                    </div>
                    {!isSelf && (
                      <button
                        type="button"
                        className="user-account-card__link user-account-card__link--red"
                        onClick={() => setDeleteTarget(item)}
                      >
                        ลบผู้ใช้
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      <AddUserModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSubmit={handleAddUser}
      />

      <EditUserModal
        targetUser={editTarget}
        isSelf={
          Boolean(editTarget) &&
          currentUser?.id !== undefined &&
          String(currentUser.id) === String(editTarget?.id)
        }
        onClose={() => setEditTarget(null)}
        onSubmit={handleEditUser}
      />

      <ChangePasswordModal
        targetUser={passwordTarget}
        onClose={() => setPasswordTarget(null)}
        onSubmit={handleChangePassword}
      />

      {deleteTarget && (
        <div
          className="user-delete-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeleting) setDeleteTarget(null);
          }}
        >
          <div className="user-delete-dialog">
            <h2 id="delete-user-title">ยืนยันการลบผู้ใช้?</h2>
            <p>
              ต้องการลบบัญชี <strong>{deleteTarget.name}</strong> (@
              {deleteTarget.username} · {USER_ROLE_LABELS[deleteTarget.role]})
              ออกจากระบบใช่หรือไม่
            </p>
            <div className="user-delete-dialog__actions">
              <button
                type="button"
                className="user-delete-dialog__btn user-delete-dialog__btn--cancel"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="user-delete-dialog__btn user-delete-dialog__btn--confirm"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
              >
                {isDeleting ? 'กำลังลบ...' : 'ยืนยันลบผู้ใช้'}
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
