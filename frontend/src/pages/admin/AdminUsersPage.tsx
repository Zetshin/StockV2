import { useEffect, useRef, useState } from 'react';
import AddUserModal from '../../components/admin/AddUserModal';
import AdminLayout from '../../components/admin/AdminLayout';
import ChangePasswordModal from '../../components/admin/ChangePasswordModal';
import {
  createManagedUser,
  deleteManagedUser,
  loadManagedUsers,
  toggleManagedUserStockAssignment,
  updateManagedUserPassword,
} from '../../services/userService';
import {
  USER_ROLE_LABELS,
  type ManagedUser,
  type NewUserInput,
} from '../../types/managedUser';
import './AdminUsersPage.css';

function AssignCheckIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function ManageDotsIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </svg>
  );
}

function KeyIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4" />
      <path d="m21 2-9.6 9.6" />
      <circle cx="7.5" cy="15.5" r="5.5" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
    </svg>
  );
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>(() => loadManagedUsers());
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState<ManagedUser | null>(null);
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

  useEffect(() => {
    if (!actionTarget && !deleteTarget) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActionTarget(null);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [actionTarget, deleteTarget]);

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

  const handleToggleStockAssignment = (target: ManagedUser) => {
    const wasAssigned = target.role === 'staff';
    const updated = toggleManagedUserStockAssignment(users, target.id);
    setUsers(updated);
    setActionTarget(null);

    const updatedTarget = updated.find((u) => u.id === target.id);
    if (!wasAssigned) {
      showToast(
        `มอบหมายหน้าที่อัปเดตสต๊อกให้ "${target.name}" แล้ว (ล็อกอินชื่อนี้จะเข้าหน้า staff)`,
      );
    } else {
      const restoredLabel =
        USER_ROLE_LABELS[updatedTarget?.role ?? 'user'];
      showToast(
        `ยกเลิกการมอบหมายของ "${target.name}" แล้ว (กลับเป็น${restoredLabel})`,
      );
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
            {users.map((item) => {
              const isAssigned = item.role === 'staff';
              return (
                <article
                  key={item.id}
                  className={`user-account-card ${
                    isAssigned ? 'user-account-card--assigned' : ''
                  }`}
                >
                  <div className="user-account-card__top">
                    <h2 className="user-account-card__name">{item.name}</h2>
                    <div className="user-account-card__right">
                      <span
                        className={`user-role-badge user-role-badge--${item.role}`}
                      >
                        {USER_ROLE_LABELS[item.role]}
                      </span>
                      <button
                        type="button"
                        className={`user-manage-btn ${
                          isAssigned ? 'user-manage-btn--assigned' : ''
                        }`}
                        onClick={() => setActionTarget(item)}
                      >
                        <ManageDotsIcon />
                        <span>จัดการ</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Unified User Action Modal */}
      {actionTarget && (
        <div
          className="user-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-action-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActionTarget(null);
          }}
        >
          <div className="user-modal-card user-action-modal">
            <div className="user-modal__handle" aria-hidden="true" />

            <div className="user-action-modal__head">
              <h2 id="user-action-title" className="user-modal__title">
                {actionTarget.name}
              </h2>
              <span
                className={`user-role-badge user-role-badge--${actionTarget.role}`}
              >
                {USER_ROLE_LABELS[actionTarget.role]}
              </span>
            </div>

            <div className="user-action-modal__list">
              {actionTarget.role !== 'admin' && (
                <button
                  type="button"
                  className={`user-action-item ${
                    actionTarget.role === 'staff'
                      ? 'user-action-item--assigned'
                      : 'user-action-item--primary'
                  }`}
                  onClick={() => handleToggleStockAssignment(actionTarget)}
                >
                  <span className="user-action-item__icon">
                    <AssignCheckIcon />
                  </span>
                  <span className="user-action-item__label">
                    {actionTarget.role === 'staff'
                      ? 'ยกเลิกมอบหมายอัปเดตสต๊อก'
                      : 'มอบหมายอัปเดตสต๊อก'}
                  </span>
                </button>
              )}

              <button
                type="button"
                className="user-action-item"
                onClick={() => {
                  const target = actionTarget;
                  setActionTarget(null);
                  setPasswordTarget(target);
                }}
              >
                <span className="user-action-item__icon">
                  <KeyIcon />
                </span>
                <span className="user-action-item__label">เปลี่ยนรหัสผ่าน</span>
              </button>

              <button
                type="button"
                className="user-action-item user-action-item--danger"
                onClick={() => {
                  const target = actionTarget;
                  setActionTarget(null);
                  setDeleteTarget(target);
                }}
              >
                <span className="user-action-item__icon">
                  <TrashIcon />
                </span>
                <span className="user-action-item__label">ลบผู้ใช้</span>
              </button>
            </div>

            <button
              type="button"
              className="user-action-modal__close"
              onClick={() => setActionTarget(null)}
            >
              ปิด
            </button>
          </div>
        </div>
      )}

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
