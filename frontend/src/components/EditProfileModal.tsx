import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { AuthUser } from '../types/auth';
import CameraCaptureModal, {
  canUseLiveCamera,
  isAcceptedImageFile,
  isLikelyMobileDevice,
} from './CameraCaptureModal';
import ImageCropModal from './ImageCropModal';
import './EditProfileModal.css';

interface EditProfileModalProps {
  isOpen: boolean;
  user: AuthUser | null;
  onClose: () => void;
  onSave: (updates: {
    name: string;
    avatarUrl?: string;
    newPassword?: string;
    passwordChanged?: boolean;
  }) => Promise<void> | void;
}

function DefaultAvatarLarge() {
  return (
    <svg
      width="72"
      height="72"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="20" fill="#EDF2E8" />
      <path
        d="M9 37C10.5 31.2 14.8 28.5 20 28.5C25.2 28.5 29.5 31.2 31 37H9Z"
        fill="#23532F"
      />
      <path d="M16.5 28.8L20 33L23.5 28.8" fill="#183D22" />
      <rect x="17.5" y="24.5" width="5" height="4.5" rx="2" fill="#F2C6A0" />
      <circle cx="20" cy="19" r="6.8" fill="#F6D1AE" />
      <circle cx="17.8" cy="18.6" r="0.9" fill="#1F2937" />
      <circle cx="22.2" cy="18.6" r="0.9" fill="#1F2937" />
      <path
        d="M18 21.6C18.6 22.3 21.4 22.3 22 21.6"
        stroke="#8B5A3C"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M12.5 16.2C12.8 11.4 16 9 20 9C24 9 27.2 11.4 27.5 16.2H12.5Z"
        fill="#2B6137"
      />
      <path
        d="M12 15.8C15.5 14.5 24.5 14.5 28.2 16.2C26.2 17.1 14 17.1 12 15.8Z"
        fill="#1D4727"
      />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path d="m2 2 20 20" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

function GalleryIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="3" rx="3" ry="3" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  );
}

function CropSmallIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 2v14a2 2 0 0 0 2 2h14" />
      <path d="M18 22V8a2 2 0 0 0-2-2H2" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function ChevronDownIcon({ rotated }: { rotated: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`profile-modal__pw-chevron ${rotated ? 'profile-modal__pw-chevron--open' : ''}`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export default function EditProfileModal({
  isOpen,
  user,
  onClose,
  onSave,
}: EditProfileModalProps) {
  const [name, setName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [rawAvatarSource, setRawAvatarSource] = useState<string | null>(null);
  const [cropSource, setCropSource] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [captureOrigin, setCaptureOrigin] = useState<'live' | 'native' | null>(null);
  const [changePassword, setChangePassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen || !user) return;
    setName(user.name || user.username || '');
    setAvatarUrl(user.avatarUrl);
    setRawAvatarSource(null);
    setCropSource(null);
    setIsCameraOpen(false);
    setCaptureOrigin(null);
    setChangePassword(false);
    setNewPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setError(null);
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen || cropSource || isCameraOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, cropSource, isCameraOpen, onClose]);

  if (!isOpen || !user) return null;

  const roleLabel = user.role === 'admin' ? 'แอดมิน' : 'พนักงาน';
  const canChangePassword = user.role !== 'admin';

  const handleFileChange = async (
    event: ChangeEvent<HTMLInputElement>,
    origin: 'album' | 'native',
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!isAcceptedImageFile(file)) {
      setError('กรุณาเลือกไฟล์รูปภาพเท่านั้น');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('ขนาดไฟล์รูปต้องไม่เกิน 10 MB');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setCaptureOrigin(origin === 'native' ? 'native' : null);
      setRawAvatarSource(dataUrl);
      setCropSource(dataUrl);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์รูปภาพได้');
    }
  };

  const handleOpenCamera = () => {
    if (isSaving) return;
    setError(null);
    if (!canUseLiveCamera() && isLikelyMobileDevice()) {
      cameraInputRef.current?.click();
      return;
    }
    setIsCameraOpen(true);
  };

  const handleCameraCapture = (dataUrl: string) => {
    setIsCameraOpen(false);
    setCaptureOrigin('live');
    setRawAvatarSource(dataUrl);
    setCropSource(dataUrl);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;
    if (!name.trim()) {
      setError('กรุณากรอกชื่อที่แสดง');
      return;
    }

    if (canChangePassword && changePassword) {
      if (newPassword.length < 8) {
        setError('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน');
        return;
      }
    }

    setIsSaving(true);
    setError(null);
    try {
      const shouldChangePassword = canChangePassword && changePassword;
      await onSave({
        name: name.trim(),
        avatarUrl,
        newPassword: shouldChangePassword ? newPassword : undefined,
        passwordChanged: shouldChangePassword,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกโปรไฟล์ได้');
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div
      className="profile-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-profile-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="profile-modal">
        <div className="profile-modal__header">
          <h2 id="edit-profile-title">แก้ไขโปรไฟล์</h2>
          <button
            type="button"
            className="profile-modal__close"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
          >
            ✕
          </button>
        </div>

        <form className="profile-modal__form" onSubmit={handleSubmit} noValidate>
          {/* Avatar Editor */}
          <div className="profile-modal__avatar-section">
            <div className="profile-modal__avatar-preview">
              {avatarUrl ? (
                <img src={avatarUrl} alt={name || user.username} />
              ) : (
                <DefaultAvatarLarge />
              )}
            </div>

            <div className="profile-modal__avatar-actions">
              <div className="profile-modal__avatar-btn-row">
                <button
                  type="button"
                  className="profile-modal__camera-btn"
                  onClick={handleOpenCamera}
                  disabled={isSaving}
                >
                  <CameraIcon />
                  <span>ถ่ายรูป</span>
                </button>
                <button
                  type="button"
                  className="profile-modal__upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isSaving}
                >
                  <GalleryIcon />
                  <span>จากอัลบั้ม</span>
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    className="profile-modal__crop-btn"
                    onClick={() => {
                      setCaptureOrigin(null);
                      setCropSource(rawAvatarSource || avatarUrl);
                    }}
                    disabled={isSaving}
                  >
                    <CropSmallIcon />
                    <span>ครอปรูป</span>
                  </button>
                )}
              </div>
              {avatarUrl && (
                <button
                  type="button"
                  className="profile-modal__remove-photo"
                  onClick={() => {
                    setAvatarUrl(undefined);
                    setRawAvatarSource(null);
                    setCaptureOrigin(null);
                  }}
                  disabled={isSaving}
                >
                  ใช้รูปเริ่มต้น
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="profile-modal__file-input"
                onChange={(e) => void handleFileChange(e, 'album')}
                disabled={isSaving}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="user"
                className="profile-modal__file-input"
                onChange={(e) => void handleFileChange(e, 'native')}
                disabled={isSaving}
              />
            </div>
          </div>

          {/* Display Name */}
          <div className="profile-modal__field">
            <label htmlFor="profile-display-name">ชื่อที่แสดง</label>
            <input
              id="profile-display-name"
              type="text"
              className="profile-modal__input"
              placeholder="กรอกชื่อที่ต้องการแสดง"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              autoFocus
            />
          </div>

          {/* Read-only Account Info */}
          <div className="profile-modal__meta-row">
            <div className="profile-modal__meta-item">
              <span>ชื่อผู้ใช้งาน</span>
              <strong>{user.username}</strong>
            </div>
            <div className="profile-modal__meta-item">
              <span>สิทธิ์การใช้งาน</span>
              <span className={`profile-modal__role-pill profile-modal__role-pill--${user.role}`}>
                {roleLabel}
              </span>
            </div>
          </div>

          {/* Optional Change Password Toggle (hidden for admin; managed via AdminUsersPage) */}
          {canChangePassword && (
            <>
              <div className="profile-modal__pw-toggle-wrap">
                <button
                  type="button"
                  className={`profile-modal__pw-toggle ${
                    changePassword ? 'profile-modal__pw-toggle--open' : ''
                  }`}
                  onClick={() => {
                    setChangePassword((prev) => !prev);
                    setNewPassword('');
                    setConfirmPassword('');
                    if (error) setError(null);
                  }}
                  aria-expanded={changePassword}
                >
                  <LockIcon />
                  <span>
                    {changePassword ? 'ยกเลิกการเปลี่ยนรหัสผ่าน' : 'เปลี่ยนรหัสผ่าน'}
                  </span>
                  <ChevronDownIcon rotated={changePassword} />
                </button>
              </div>

              {changePassword && (
                <div className="profile-modal__pw-fields">
                  <div className="profile-modal__field">
                    <label htmlFor="profile-new-pw">รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)</label>
                    <input
                      id="profile-new-pw"
                      type={showPassword ? 'text' : 'password'}
                      className="profile-modal__input"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (error) setError(null);
                      }}
                    />
                  </div>

                  <div className="profile-modal__field">
                    <label htmlFor="profile-confirm-pw">ยืนยันรหัสผ่านใหม่</label>
                    <div className="profile-modal__pw-wrap">
                      <input
                        id="profile-confirm-pw"
                        type={showPassword ? 'text' : 'password'}
                        className="profile-modal__input profile-modal__input--with-icon"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (error) setError(null);
                        }}
                      />
                      <button
                        type="button"
                        className="profile-modal__eye-btn"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                        aria-pressed={showPassword}
                      >
                        {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {error && (
            <p className="profile-modal__error" role="alert">
              {error}
            </p>
          )}

          <div className="profile-modal__actions">
            <button
              type="button"
              className="profile-modal__btn profile-modal__btn--cancel"
              onClick={onClose}
              disabled={isSaving}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="profile-modal__btn profile-modal__btn--save"
              disabled={isSaving}
            >
              {isSaving ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        </form>
      </div>

      <CameraCaptureModal
        isOpen={isCameraOpen}
        shape="circle"
        title="ถ่ายรูปโปรไฟล์"
        defaultFacingMode="user"
        onCapture={handleCameraCapture}
        onFallbackNativeCamera={
          isLikelyMobileDevice()
            ? () => {
                setIsCameraOpen(false);
                cameraInputRef.current?.click();
              }
            : undefined
        }
        onFallbackAlbum={() => {
          setIsCameraOpen(false);
          fileInputRef.current?.click();
        }}
        onClose={() => setIsCameraOpen(false)}
      />

      <ImageCropModal
        isOpen={Boolean(cropSource)}
        imageSrc={cropSource}
        shape="circle"
        title="ปรับแต่งรูปโปรไฟล์"
        outputSize={256}
        quality={0.86}
        onRetake={
          captureOrigin
            ? () => {
                setCropSource(null);
                if (captureOrigin === 'live') {
                  setIsCameraOpen(true);
                } else {
                  cameraInputRef.current?.click();
                }
              }
            : undefined
        }
        onCancel={() => setCropSource(null)}
        onConfirm={(croppedDataUrl) => {
          setAvatarUrl(croppedDataUrl);
          setCropSource(null);
          setError(null);
        }}
      />
    </div>,
    document.body,
  );
}
