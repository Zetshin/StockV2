import { useCallback, useEffect, useRef, useState } from 'react';
import AddUserModal from '../../components/admin/AddUserModal';
import AdminLayout from '../../components/admin/AdminLayout';
import ChangePasswordModal from '../../components/admin/ChangePasswordModal';
import EditUserModal from '../../components/admin/EditUserModal';
import { UserCardSkeletonList } from '../../components/SkeletonLoader';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  createManagedUserApi,
  deleteManagedUserApi,
  fetchManagedUsers,
  setManagedUserActiveApi,
  setManagedUserStockAccessApi,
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

function EditPencilIcon() {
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
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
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

function UserOffIcon() {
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
      <circle cx="12" cy="12" r="9" />
      <path d="m5.6 5.6 12.8 12.8" />
    </svg>
  );
}

function UserCheckIcon() {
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
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <polyline points="16 11 18 13 22 9" />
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

function sortManagedUsers(list: ManagedUser[]): ManagedUser[] {
  return [...list].sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    return a.name.localeCompare(b.name, 'th');
  });
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState<ManagedUser | null>(null);
  const [editTarget, setEditTarget] = useState<ManagedUser | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<ManagedUser | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<ManagedUser | null>(null);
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
    if (!actionTarget && !deleteTarget && !deactivateTarget) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!isUpdatingStatus) setActionTarget(null);
        if (!isDeleting) setDeleteTarget(null);
        if (!isUpdatingStatus) setDeactivateTarget(null);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [actionTarget, deleteTarget, deactivateTarget, isDeleting, isUpdatingStatus]);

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
      setUsers(sortManagedUsers(list));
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
    setUsers((prev) => sortManagedUsers([...prev, created]));
    setAddModalOpen(false);
    showToast(`เพิ่มผู้ใช้ "${created.name}" (@${created.username}) เรียบร้อยแล้ว`);
  };

  const handleEditUser = async (userId: string, input: UpdateUserInput) => {
    const updated = await updateManagedUserApi(userId, input);
    setUsers((prev) =>
      sortManagedUsers(prev.map((item) => (item.id === userId ? updated : item))),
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

  const handleToggleStockAssignment = async (target: ManagedUser) => {
    if (isUpdatingStatus) return;
    const wasAssigned = target.role === 'staff';
    setIsUpdatingStatus(true);
    try {
      const updated = await setManagedUserStockAccessApi(target.id, !wasAssigned);
      setUsers((prev) =>
        sortManagedUsers(prev.map((item) => (item.id === updated.id ? updated : item))),
      );
      setActionTarget(null);
      if (!wasAssigned) {
        showToast(`มอบหมายหน้าที่อัปเดตสต๊อกให้ "${updated.name}" แล้ว`);
      } else {
        showToast(
          `ยกเลิกการมอบหมายของ "${updated.name}" แล้ว (กลับเป็น${USER_ROLE_LABELS[updated.role]})`,
        );
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสิทธิ์อัปเดตสต๊อกได้',
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget || isUpdatingStatus) return;
    const targetName = deactivateTarget.name;
    setIsUpdatingStatus(true);
    try {
      const updated = await setManagedUserActiveApi(deactivateTarget.id, false);
      setUsers((prev) =>
        sortManagedUsers(prev.map((item) => (item.id === updated.id ? updated : item))),
      );
      setDeactivateTarget(null);
      showToast(`ปิดการใช้งานบัญชี "${targetName}" เรียบร้อยแล้ว`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถปิดการใช้งานบัญชีได้');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleReactivate = async (target: ManagedUser) => {
    if (isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    try {
      const updated = await setManagedUserActiveApi(target.id, true);
      setUsers((prev) =>
        sortManagedUsers(prev.map((item) => (item.id === updated.id ? updated : item))),
      );
      setActionTarget(null);
      showToast(`เปิดใช้งานบัญชี "${target.name}" อีกครั้งเรียบร้อยแล้ว`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'ไม่สามารถเปิดใช้งานบัญชีได้');
    } finally {
      setIsUpdatingStatus(false);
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

  const inactiveCount = users.filter((u) => !u.isActive).length;
  const activeCount = users.length - inactiveCount;
  const isActionSelf =
    actionTarget !== null &&
    currentUser?.id !== undefined &&
    String(currentUser.id) === String(actionTarget.id);

  return (
    <AdminLayout>
      <main className="admin-users-page">
        <div className="admin-users-topbar" data-tour="users-topbar">
          <div className="admin-users-topbar__heading">
            <h1>จัดการพนักงาน</h1>
            <p>
              {inactiveCount > 0
                ? `ผู้ใช้ทั้งหมด ${users.length} บัญชี · เปิดใช้งาน ${activeCount} · ปิดใช้งาน ${inactiveCount}`
                : `ผู้ใช้ทั้งหมด ${users.length} บัญชี`}
            </p>
          </div>

          <button
            type="button"
            className="add-user-cta"
            data-tour="users-add-btn"
            onClick={() => setAddModalOpen(true)}
          >
            เพิ่มผู้ใช้
          </button>
        </div>

        {isLoading ? (
          <section className="admin-users-grid" aria-label="กำลังโหลดรายชื่อผู้ใช้">
            <UserCardSkeletonList count={4} />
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
          <section className="admin-users-grid" aria-label="รายชื่อผู้ใช้งาน" data-tour="users-grid">
            {users.map((item) => {
              const isSelf =
                currentUser?.id !== undefined &&
                String(currentUser.id) === String(item.id);
              const isAssigned = item.isActive && item.role === 'staff';

              return (
                <article
                  key={item.id}
                  className={`user-account-card ${
                    !item.isActive
                      ? 'user-account-card--inactive'
                      : isAssigned
                        ? 'user-account-card--assigned'
                        : ''
                  }`}
                >
                  <div className="user-account-card__top">
                    <div className="user-account-card__identity">
                      <h2 className="user-account-card__name">{item.name}</h2>
                      <p className="user-account-card__username">
                        @{item.username}
                        {isSelf ? ' · บัญชีปัจจุบัน' : ''}
                      </p>
                    </div>
                    <div className="user-account-card__right">
                      <div className="user-account-card__badges">
                        {!item.isActive && (
                          <span className="user-status-badge user-status-badge--inactive">
                            ปิดใช้งาน
                          </span>
                        )}
                        <span
                          className={`user-role-badge user-role-badge--${item.role}`}
                        >
                          {USER_ROLE_LABELS[item.role]}
                        </span>
                      </div>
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
            if (e.target === e.currentTarget && !isUpdatingStatus) setActionTarget(null);
          }}
        >
          <div className="user-modal-card user-action-modal">
            <div className="user-modal__handle" aria-hidden="true" />

            <div className="user-action-modal__head">
              <div>
                <h2 id="user-action-title" className="user-modal__title">
                  {actionTarget.name}
                </h2>
                <p className="user-account-card__username">@{actionTarget.username}</p>
              </div>
              <div className="user-account-card__badges">
                {!actionTarget.isActive && (
                  <span className="user-status-badge user-status-badge--inactive">
                    ปิดใช้งาน
                  </span>
                )}
                <span
                  className={`user-role-badge user-role-badge--${actionTarget.role}`}
                >
                  {USER_ROLE_LABELS[actionTarget.role]}
                </span>
              </div>
            </div>

            <div className="user-action-modal__list">
              {actionTarget.role !== 'admin' && actionTarget.isActive && (
                <button
                  type="button"
                  className={`user-action-item ${
                    actionTarget.role === 'staff'
                      ? 'user-action-item--assigned'
                      : 'user-action-item--primary'
                  }`}
                  disabled={isUpdatingStatus}
                  onClick={() => void handleToggleStockAssignment(actionTarget)}
                >
                  <span className="user-action-item__icon">
                    <AssignCheckIcon />
                  </span>
                  <span className="user-action-item__label">
                    {isUpdatingStatus
                      ? 'กำลังบันทึก...'
                      : actionTarget.role === 'staff'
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
                  setEditTarget(target);
                }}
              >
                <span className="user-action-item__icon">
                  <EditPencilIcon />
                </span>
                <span className="user-action-item__label">แก้ไขข้อมูล</span>
              </button>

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

              {!isActionSelf &&
                (actionTarget.isActive ? (
                  <button
                    type="button"
                    className="user-action-item user-action-item--warning"
                    onClick={() => {
                      const target = actionTarget;
                      setActionTarget(null);
                      setDeactivateTarget(target);
                    }}
                  >
                    <span className="user-action-item__icon">
                      <UserOffIcon />
                    </span>
                    <span className="user-action-item__label">ปิดการใช้งานบัญชี</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="user-action-item user-action-item--success"
                    disabled={isUpdatingStatus}
                    onClick={() => void handleReactivate(actionTarget)}
                  >
                    <span className="user-action-item__icon">
                      <UserCheckIcon />
                    </span>
                    <span className="user-action-item__label">
                      {isUpdatingStatus ? 'กำลังเปิดใช้งาน...' : 'เปิดใช้งานบัญชีอีกครั้ง'}
                    </span>
                  </button>
                ))}

              {!isActionSelf && (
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
              )}
            </div>

            <button
              type="button"
              className="user-action-modal__close"
              onClick={() => setActionTarget(null)}
              disabled={isUpdatingStatus}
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

      {deactivateTarget && (
        <div
          className="user-delete-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deactivate-user-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isUpdatingStatus) {
              setDeactivateTarget(null);
            }
          }}
        >
          <div className="user-delete-dialog">
            <h2 id="deactivate-user-title">ยืนยันปิดการใช้งานบัญชี?</h2>
            <p>
              บัญชี <strong>{deactivateTarget.name}</strong> (@
              {deactivateTarget.username}) จะไม่สามารถเข้าสู่ระบบได้และจะถูกออกจากระบบทันที
              โดยประวัติการนับสต๊อกและคำขอเดิมจะยังคงอยู่ครบ และสามารถเปิดใช้งานอีกครั้งได้ภายหลัง
            </p>
            <div className="user-delete-dialog__actions">
              <button
                type="button"
                className="user-delete-dialog__btn user-delete-dialog__btn--cancel"
                onClick={() => setDeactivateTarget(null)}
                disabled={isUpdatingStatus}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="user-delete-dialog__btn user-delete-dialog__btn--warning"
                onClick={() => void handleConfirmDeactivate()}
                disabled={isUpdatingStatus}
              >
                {isUpdatingStatus ? 'กำลังปิดใช้งาน...' : 'ยืนยันปิดใช้งาน'}
              </button>
            </div>
          </div>
        </div>
      )}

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
              ออกจากระบบถาวรใช่หรือไม่ (ประวัตินับสต๊อกเดิมจะยังคงอยู่
              แต่หากต้องการแค่ระงับการเข้าใช้งานแนะนำให้ใช้ &ldquo;ปิดการใช้งานบัญชี&rdquo;)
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
