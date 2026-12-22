import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './CameraCaptureModal.css';

export type CameraFacingMode = 'user' | 'environment';

interface CameraCaptureModalProps {
  isOpen: boolean;
  /** 'circle' for profile avatars, 'square' for product thumbnails */
  shape?: 'circle' | 'square';
  title?: string;
  /** Default camera: 'user' (front) for profile, 'environment' (rear) for product */
  defaultFacingMode?: CameraFacingMode;
  /** Called with a JPEG data URL once the user captures a photo */
  onCapture: (dataUrl: string) => void;
  /** Optional fallback to open the OS native camera input on mobile */
  onFallbackNativeCamera?: () => void;
  /** Optional fallback to open the album/file picker instead */
  onFallbackAlbum?: () => void;
  onClose: () => void;
}

const MAX_CAPTURE_DIMENSION = 1440;

export function canUseLiveCamera(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export function isLikelyMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return coarsePointer || mobileUa;
}

export function isAcceptedImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) {
    return true;
  }
  // Some mobile cameras return an empty MIME type for freshly captured photos
  return (
    file.type === '' &&
    /\.(jpe?g|png|webp|gif|heic|heif|bmp)$/i.test(file.name)
  );
}

function SwitchCameraIcon() {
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
      <path d="M11 19H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5" />
      <path d="M13 5h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5" />
      <circle cx="12" cy="12" r="3" />
      <path d="m18 22-3-3 3-3" />
      <path d="m6 2 3 3-3 3" />
    </svg>
  );
}

function AlbumSmallIcon() {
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

function CameraDeviceIcon() {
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

function RefreshIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  );
}

function formatCameraError(err: unknown): string {
  const errorName =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name)
      : '';

  if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
    return 'ไม่ได้รับอนุญาตให้เข้าถึงกล้อง กรุณาอนุญาตการใช้กล้องในการตั้งค่าเบราว์เซอร์แล้วลองใหม่';
  }
  if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
    return 'ไม่พบกล้องบนอุปกรณ์นี้ กรุณาตรวจสอบการเชื่อมต่อกล้อง หรือเลือกรูปจากอัลบั้มแทน';
  }
  if (errorName === 'NotReadableError' || errorName === 'TrackStartError') {
    return 'กล้องกำลังถูกใช้งานโดยแอปอื่นอยู่ กรุณาปิดแอปอื่นที่ใช้กล้องแล้วลองใหม่';
  }
  if (errorName === 'OverconstrainedError' || errorName === 'ConstraintNotSatisfiedError') {
    return 'กล้องของอุปกรณ์ไม่รองรับโหมดที่เลือก กรุณาลองใหม่อีกครั้ง';
  }
  if (errorName === 'SecurityError') {
    return 'เบราว์เซอร์ต้องเชื่อมต่อผ่าน HTTPS เพื่อเปิดกล้องถ่ายรูปโดยตรง';
  }
  return 'ไม่สามารถเปิดกล้องได้ในขณะนี้ กรุณาลองใหม่หรือเลือกรูปจากอัลบั้มแทน';
}

export default function CameraCaptureModal({
  isOpen,
  shape = 'square',
  title = 'ถ่ายรูปจากกล้อง',
  defaultFacingMode = 'environment',
  onCapture,
  onFallbackNativeCamera,
  onFallbackAlbum,
  onClose,
}: CameraCaptureModalProps) {
  const [facingMode, setFacingMode] = useState<CameraFacingMode>(defaultFacingMode);
  const [requestedDeviceId, setRequestedDeviceId] = useState<string | null>(null);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [actualFacingMode, setActualFacingMode] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const preferExactFacingRef = useRef(false);

  const stopStream = useCallback(() => {
    const current = streamRef.current;
    if (current) {
      current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Sync defaults while closed so opening starts with the right camera on first render
  useEffect(() => {
    if (!isOpen) {
      stopStream();
      setFacingMode(defaultFacingMode);
      setStatus('loading');
      setErrorMessage(null);
      setIsCapturing(false);
      setRequestedDeviceId(null);
      setActiveDeviceId(null);
      setActualFacingMode(undefined);
      preferExactFacingRef.current = false;
    }
  }, [isOpen, defaultFacingMode, stopStream]);

  // Start / switch camera stream when open
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    stopStream();
    setStatus('loading');
    setErrorMessage(null);

    const startCamera = async () => {
      if (!canUseLiveCamera()) {
        if (!cancelled) {
          setStatus('error');
          setErrorMessage(
            typeof window !== 'undefined' && !window.isSecureContext
              ? 'การเปิดกล้องในเบราว์เซอร์ต้องเชื่อมต่อผ่าน HTTPS (หรือ localhost) สามารถใช้กล้องอุปกรณ์หรือเลือกจากอัลบั้มแทนได้'
              : 'เบราว์เซอร์นี้ไม่รองรับการเปิดกล้องโดยตรง สามารถเลือกจากอัลบั้มแทนได้',
          );
        }
        return;
      }

      const candidateConstraints: MediaStreamConstraints[] = [];

      if (requestedDeviceId) {
        candidateConstraints.push(
          {
            video: {
              deviceId: { exact: requestedDeviceId },
              width: { ideal: 1280 },
              height: { ideal: 1280 },
            },
            audio: false,
          },
          {
            video: { deviceId: { exact: requestedDeviceId } },
            audio: false,
          },
        );
      } else {
        if (preferExactFacingRef.current) {
          candidateConstraints.push({
            video: {
              facingMode: { exact: facingMode },
              width: { ideal: 1280 },
              height: { ideal: 1280 },
            },
            audio: false,
          });
        }
        candidateConstraints.push({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 1280 },
          },
          audio: false,
        });
      }

      candidateConstraints.push({ video: true, audio: false });

      let acquiredStream: MediaStream | null = null;
      let lastError: unknown = null;

      for (const constraints of candidateConstraints) {
        if (cancelled) return;
        try {
          acquiredStream = await navigator.mediaDevices.getUserMedia(constraints);
          break;
        } catch (err) {
          lastError = err;
          const errorName =
            err && typeof err === 'object' && 'name' in err
              ? String((err as { name?: unknown }).name)
              : '';
          // Permission denied or hardware busy won't succeed with relaxed constraints
          if (
            errorName === 'NotAllowedError' ||
            errorName === 'PermissionDeniedError' ||
            errorName === 'NotReadableError' ||
            errorName === 'TrackStartError' ||
            errorName === 'SecurityError'
          ) {
            break;
          }
        }
      }

      if (cancelled) {
        acquiredStream?.getTracks().forEach((track) => track.stop());
        return;
      }

      if (!acquiredStream) {
        setStatus('error');
        setErrorMessage(formatCameraError(lastError));
        return;
      }

      streamRef.current = acquiredStream;

      const videoTrack = acquiredStream.getVideoTracks()[0];
      const settings = videoTrack?.getSettings?.();
      setActualFacingMode(settings?.facingMode);
      setActiveDeviceId(settings?.deviceId ?? null);

      // Enumerate available cameras (labels/IDs become visible after permission)
      if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
        try {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          if (!cancelled) {
            setVideoDevices(allDevices.filter((d) => d.kind === 'videoinput'));
          }
        } catch {
          // Ignore enumeration failure; live stream still works
        }
      }

      const videoEl = videoRef.current;
      if (!videoEl || cancelled) return;

      videoEl.srcObject = acquiredStream;
      try {
        await videoEl.play();
      } catch {
        // Metadata handler below still marks ready if playback starts once ready
      }

      if (!cancelled && videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
        setStatus('ready');
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [isOpen, facingMode, requestedDeviceId, retryTick, stopStream]);

  // Escape closes only the camera modal
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isCapturing) {
        event.stopPropagation();
        stopStream();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [isOpen, isCapturing, stopStream, onClose]);

  if (!isOpen) return null;

  const isMirrored =
    actualFacingMode === 'user' ||
    (actualFacingMode === undefined && facingMode === 'user');

  const isMobile = isLikelyMobileDevice();
  const canSwitchCamera = videoDevices.length > 1 || (isMobile && status === 'ready');

  const handleClose = () => {
    if (isCapturing) return;
    stopStream();
    onClose();
  };

  const handleSwitchCamera = () => {
    if (status === 'loading' || isCapturing) return;

    // On desktop with multiple webcams (no front/rear facingMode), cycle deviceId
    if (!isMobile && videoDevices.length > 1) {
      const currentIdx = videoDevices.findIndex((d) => d.deviceId === activeDeviceId);
      const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % videoDevices.length : 0;
      const nextDevice = videoDevices[nextIdx];
      if (nextDevice && nextDevice.deviceId !== activeDeviceId) {
        preferExactFacingRef.current = false;
        setRequestedDeviceId(nextDevice.deviceId);
        return;
      }
    }

    // On mobile (or fallback), toggle front <-> rear facingMode
    preferExactFacingRef.current = true;
    setRequestedDeviceId(null);
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleCapture = () => {
    const videoEl = videoRef.current;
    if (!videoEl || status !== 'ready' || isCapturing) return;
    const vw = videoEl.videoWidth;
    const vh = videoEl.videoHeight;
    if (vw <= 0 || vh <= 0) return;

    setIsCapturing(true);
    try {
      const scale = Math.min(1, MAX_CAPTURE_DIMENSION / Math.max(vw, vh));
      const targetW = Math.max(1, Math.round(vw * scale));
      const targetH = Math.max(1, Math.round(vh * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('เบราว์เซอร์ไม่รองรับการบันทึกรูปภาพจากกล้อง');
      }

      if (isMirrored) {
        ctx.translate(targetW, 0);
        ctx.scale(-1, 1);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(videoEl, 0, 0, targetW, targetH);

      const capturedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
      stopStream();
      onCapture(capturedDataUrl);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถถ่ายรูปได้ กรุณาลองใหม่อีกครั้ง',
      );
      setIsCapturing(false);
    }
  };

  return createPortal(
    <div
      className="camera-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div className="camera-modal">
        <header className="camera-modal__header">
          <div>
            <h2 id="camera-modal-title" className="camera-modal__title">
              {title}
            </h2>
            <p className="camera-modal__subtitle">
              จัดวางให้อยู่ในกรอบ แล้วกดปุ่มถ่ายรูป (สามารถครอปต่อได้)
            </p>
          </div>
          <button
            type="button"
            className="camera-modal__close"
            onClick={handleClose}
            disabled={isCapturing}
            aria-label="ปิดหน้าต่างกล้อง"
          >
            ✕
          </button>
        </header>

        {/* Live Viewfinder Stage */}
        <div className="camera-modal__stage-wrap">
          <div className="camera-modal__stage">
            <video
              ref={videoRef}
              className={`camera-modal__video ${
                isMirrored ? 'camera-modal__video--mirrored' : ''
              } ${status === 'ready' ? 'camera-modal__video--ready' : ''}`}
              playsInline
              muted
              autoPlay
              onLoadedMetadata={(e) => {
                const target = e.currentTarget;
                if (target.videoWidth > 0 && target.videoHeight > 0) {
                  setStatus('ready');
                }
              }}
              onCanPlay={(e) => {
                const target = e.currentTarget;
                if (target.videoWidth > 0 && target.videoHeight > 0) {
                  setStatus('ready');
                }
              }}
            />

            {status === 'ready' && (
              <div
                className={`camera-modal__mask camera-modal__mask--${shape}`}
                aria-hidden="true"
              >
                {shape === 'square' && (
                  <div className="camera-modal__grid">
                    <span className="camera-modal__grid-v1" />
                    <span className="camera-modal__grid-v2" />
                    <span className="camera-modal__grid-h1" />
                    <span className="camera-modal__grid-h2" />
                  </div>
                )}
              </div>
            )}

            {status === 'loading' && (
              <div className="camera-modal__overlay" role="status">
                <span className="camera-modal__spinner" aria-hidden="true" />
                <span>กำลังเปิดกล้อง...</span>
              </div>
            )}

            {status === 'error' && (
              <div className="camera-modal__overlay camera-modal__overlay--error" role="alert">
                <span className="camera-modal__error-icon" aria-hidden="true">
                  <CameraDeviceIcon />
                </span>
                <p className="camera-modal__error-text">{errorMessage}</p>
                <div className="camera-modal__error-actions">
                  {canUseLiveCamera() && (
                    <button
                      type="button"
                      className="camera-modal__fallback-btn camera-modal__fallback-btn--primary"
                      onClick={() => setRetryTick((prev) => prev + 1)}
                    >
                      <RefreshIcon />
                      <span>ลองเปิดกล้องอีกครั้ง</span>
                    </button>
                  )}
                  {onFallbackNativeCamera && (
                    <button
                      type="button"
                      className="camera-modal__fallback-btn camera-modal__fallback-btn--primary"
                      onClick={() => {
                        stopStream();
                        onFallbackNativeCamera();
                      }}
                    >
                      <CameraDeviceIcon />
                      <span>เปิดกล้องอุปกรณ์</span>
                    </button>
                  )}
                  {onFallbackAlbum && (
                    <button
                      type="button"
                      className="camera-modal__fallback-btn"
                      onClick={() => {
                        stopStream();
                        onFallbackAlbum();
                      }}
                    >
                      <AlbumSmallIcon />
                      <span>เลือกจากอัลบั้ม</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Camera Controls Bar */}
        <div className="camera-modal__controls">
          <div className="camera-modal__side-slot">
            {onFallbackAlbum ? (
              <button
                type="button"
                className="camera-modal__aux-btn"
                onClick={() => {
                  stopStream();
                  onFallbackAlbum();
                }}
                disabled={isCapturing}
                title="เลือกรูปจากอัลบั้มแทน"
              >
                <AlbumSmallIcon />
                <span>อัลบั้ม</span>
              </button>
            ) : (
              <span aria-hidden="true" />
            )}
          </div>

          <button
            type="button"
            className="camera-modal__shutter"
            onClick={handleCapture}
            disabled={status !== 'ready' || isCapturing}
            aria-label="กดถ่ายรูป"
            title="กดถ่ายรูป"
          >
            <span className="camera-modal__shutter-inner" />
          </button>

          <div className="camera-modal__side-slot camera-modal__side-slot--end">
            {canSwitchCamera ? (
              <button
                type="button"
                className="camera-modal__aux-btn"
                onClick={handleSwitchCamera}
                disabled={status === 'loading' || isCapturing}
                title="สลับกล้องหน้า/หลัง"
              >
                <SwitchCameraIcon />
                <span>สลับกล้อง</span>
              </button>
            ) : onFallbackNativeCamera ? (
              <button
                type="button"
                className="camera-modal__aux-btn"
                onClick={() => {
                  stopStream();
                  onFallbackNativeCamera();
                }}
                disabled={isCapturing}
                title="เปิดแอปกล้องของอุปกรณ์"
              >
                <CameraDeviceIcon />
                <span>กล้องเครื่อง</span>
              </button>
            ) : (
              <span aria-hidden="true" />
            )}
          </div>
        </div>

        {onFallbackNativeCamera && canSwitchCamera && status === 'ready' && (
          <div className="camera-modal__native-row">
            <button
              type="button"
              className="camera-modal__native-link"
              onClick={() => {
                stopStream();
                onFallbackNativeCamera();
              }}
              disabled={isCapturing}
            >
              <CameraDeviceIcon />
              <span>หรือเปิดแอปกล้องของอุปกรณ์</span>
            </button>
          </div>
        )}

        <div className="camera-modal__footer">
          <button
            type="button"
            className="camera-modal__cancel-btn"
            onClick={handleClose}
            disabled={isCapturing}
          >
            ยกเลิก
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
