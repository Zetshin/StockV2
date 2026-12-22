import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { createPortal } from 'react-dom';
import './ImageCropModal.css';

interface ImageCropModalProps {
  isOpen: boolean;
  /** Source data URL (or image URL) to crop */
  imageSrc: string | null;
  /** 'circle' for profile avatars, 'square' for product thumbnails */
  shape?: 'circle' | 'square';
  title?: string;
  /** Square output dimension in px (e.g. 256 for avatar, 480 for product) */
  outputSize?: number;
  /** JPEG quality 0..1 */
  quality?: number;
  /** Optional callback to retake a photo when captured from the camera */
  onRetake?: () => void;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.02;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function RotateCwIcon() {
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

function ResetIcon() {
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
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

function CameraRetakeIcon() {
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
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

export default function ImageCropModal({
  isOpen,
  imageSrc,
  shape = 'square',
  title = 'ปรับแต่งและครอปรูปภาพ',
  outputSize = 480,
  quality = 0.85,
  onRetake,
  onCancel,
  onConfirm,
}: ImageCropModalProps) {
  const [workingSrc, setWorkingSrc] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [stageSize, setStageSize] = useState(280);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  // Sync working source whenever modal opens or imageSrc changes
  useEffect(() => {
    if (!isOpen || !imageSrc) {
      setWorkingSrc(null);
      setNaturalSize(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setError(null);
      return;
    }
    setWorkingSrc(imageSrc);
    setNaturalSize(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setError(null);
  }, [isOpen, imageSrc]);

  // Measure responsive stage size cleanly
  useEffect(() => {
    if (!isOpen) return;
    const measure = () => {
      if (stageRef.current && stageRef.current.clientWidth > 0) {
        setStageSize(stageRef.current.clientWidth);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isOpen]);

  // Escape closes only the crop modal
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isExporting) {
        event.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [isOpen, isExporting, onCancel]);

  const clampOffset = useCallback(
    (nextX: number, nextY: number, targetZoom: number) => {
      if (!naturalSize) return { x: 0, y: 0 };
      const baseScale = Math.max(stageSize / naturalSize.w, stageSize / naturalSize.h);
      const dispW = naturalSize.w * baseScale * targetZoom;
      const dispH = naturalSize.h * baseScale * targetZoom;
      const maxX = Math.max(0, (dispW - stageSize) / 2);
      const maxY = Math.max(0, (dispH - stageSize) / 2);
      return {
        x: clamp(nextX, -maxX, maxX),
        y: clamp(nextY, -maxY, maxY),
      };
    },
    [naturalSize, stageSize],
  );

  // Re-clamp offset when stageSize changes
  useEffect(() => {
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom));
  }, [clampOffset, zoom]);

  if (!isOpen || !workingSrc) return null;

  const baseScale = naturalSize
    ? Math.max(stageSize / naturalSize.w, stageSize / naturalSize.h)
    : 1;
  const totalScale = baseScale * zoom;
  const dispW = naturalSize ? naturalSize.w * totalScale : stageSize;
  const dispH = naturalSize ? naturalSize.h * totalScale : stageSize;

  const handleZoomChange = (nextZoomRaw: number) => {
    const nextZoom = clamp(Number(nextZoomRaw.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom));
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!naturalSize || isExporting) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    setOffset(clampOffset(drag.originX + dx, drag.originY + dy, zoom));
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (!naturalSize || isExporting) return;
    event.preventDefault();
    const delta = event.deltaY < 0 ? 0.12 : -0.12;
    handleZoomChange(zoom + delta);
  };

  const handleRotate90 = () => {
    const img = imgRef.current;
    if (!img || !naturalSize || isExporting) return;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = naturalSize.h;
      canvas.height = naturalSize.w;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -naturalSize.w / 2, -naturalSize.h / 2);
      const rotatedUrl = canvas.toDataURL('image/jpeg', 0.94);
      setWorkingSrc(rotatedUrl);
      setNaturalSize(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setError(null);
    } catch {
      setError('ไม่สามารถหมุนรูปภาพนี้ได้ กรุณาเลือกไฟล์รูปจากเครื่องใหม่');
    }
  };

  const handleReset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleConfirmCrop = () => {
    const img = imgRef.current;
    if (!img || !naturalSize || isExporting) return;
    setIsExporting(true);
    setError(null);
    try {
      const imgLeft = (stageSize - dispW) / 2 + offset.x;
      const imgTop = (stageSize - dispH) / 2 + offset.y;

      const rawSrcSize = stageSize / totalScale;
      const srcSize = Math.min(rawSrcSize, naturalSize.w, naturalSize.h);
      const srcX = clamp(-imgLeft / totalScale, 0, Math.max(0, naturalSize.w - srcSize));
      const srcY = clamp(-imgTop / totalScale, 0, Math.max(0, naturalSize.h - srcSize));

      const canvas = document.createElement('canvas');
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('เบราว์เซอร์ไม่รองรับการครอปรูปภาพ');
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outputSize, outputSize);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, srcX, srcY, srcSize, srcSize, 0, 0, outputSize, outputSize);

      const croppedDataUrl = canvas.toDataURL('image/jpeg', quality);
      onConfirm(croppedDataUrl);
    } catch {
      setError('ไม่สามารถครอปรูปภาพนี้ได้ กรุณาเลือกไฟล์รูปจากเครื่องใหม่');
    } finally {
      setIsExporting(false);
    }
  };

  return createPortal(
    <div
      className="crop-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isExporting) onCancel();
      }}
    >
      <div className="crop-modal">
        <header className="crop-modal__header">
          <div>
            <h2 id="crop-modal-title" className="crop-modal__title">
              {title}
            </h2>
            <p className="crop-modal__subtitle">ลากเพื่อเลื่อนตำแหน่ง และปรับซูมให้พอดีกรอบ</p>
          </div>
          <button
            type="button"
            className="crop-modal__close"
            onClick={onCancel}
            disabled={isExporting}
            aria-label="ปิดหน้าต่างครอปรูป"
          >
            ✕
          </button>
        </header>

        {/* Interactive Crop Stage */}
        <div className="crop-modal__stage-wrap">
          <div
            ref={stageRef}
            className={`crop-modal__stage ${
              isDragging ? 'crop-modal__stage--dragging' : ''
            }`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onWheel={handleWheel}
          >
            <img
              ref={imgRef}
              src={workingSrc}
              alt="ตัวอย่างรูปที่จะครอป"
              crossOrigin="anonymous"
              draggable={false}
              className="crop-modal__img"
              style={
                naturalSize
                  ? {
                      width: `${dispW}px`,
                      height: `${dispH}px`,
                      transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
                      opacity: 1,
                    }
                  : { opacity: 0 }
              }
              onLoad={(e) => {
                const target = e.currentTarget;
                setNaturalSize({
                  w: target.naturalWidth || 1,
                  h: target.naturalHeight || 1,
                });
                setOffset({ x: 0, y: 0 });
                setError(null);
              }}
              onError={() => {
                setError('ไม่สามารถโหลดรูปภาพได้ กรุณาเลือกไฟล์รูปใหม่');
              }}
            />

            {/* Visual Guide Overlay */}
            <div
              className={`crop-modal__mask crop-modal__mask--${shape} ${
                isDragging ? 'crop-modal__mask--active' : ''
              }`}
              aria-hidden="true"
            >
              {shape === 'square' && (
                <div className="crop-modal__grid">
                  <span className="crop-modal__grid-v1" />
                  <span className="crop-modal__grid-v2" />
                  <span className="crop-modal__grid-h1" />
                  <span className="crop-modal__grid-h2" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Zoom + Rotate Controls */}
        <div className="crop-modal__controls">
          <div className="crop-modal__zoom-row">
            <button
              type="button"
              className="crop-modal__zoom-step"
              onClick={() => handleZoomChange(zoom - 0.15)}
              disabled={zoom <= MIN_ZOOM || isExporting}
              aria-label="ซูมออก"
            >
              −
            </button>
            <input
              type="range"
              className="crop-modal__slider"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={ZOOM_STEP}
              value={zoom}
              onChange={(e) => handleZoomChange(Number(e.target.value))}
              aria-label="ระดับการซูมรูปภาพ"
              disabled={!naturalSize || isExporting}
            />
            <button
              type="button"
              className="crop-modal__zoom-step"
              onClick={() => handleZoomChange(zoom + 0.15)}
              disabled={zoom >= MAX_ZOOM || isExporting}
              aria-label="ซูมเข้า"
            >
              +
            </button>
            <span className="crop-modal__zoom-pct">{Math.round(zoom * 100)}%</span>
          </div>

          <div className="crop-modal__tools">
            {onRetake && (
              <button
                type="button"
                className="crop-modal__tool-btn"
                onClick={onRetake}
                disabled={isExporting}
              >
                <CameraRetakeIcon />
                <span>ถ่ายใหม่</span>
              </button>
            )}
            <button
              type="button"
              className="crop-modal__tool-btn"
              onClick={handleRotate90}
              disabled={!naturalSize || isExporting}
            >
              <RotateCwIcon />
              <span>หมุน 90°</span>
            </button>
            <button
              type="button"
              className="crop-modal__tool-btn"
              onClick={handleReset}
              disabled={
                !naturalSize ||
                isExporting ||
                (zoom === 1 && offset.x === 0 && offset.y === 0)
              }
            >
              <ResetIcon />
              <span>รีเซ็ตตำแหน่ง</span>
            </button>
          </div>
        </div>

        {error && (
          <p className="crop-modal__error" role="alert">
            {error}
          </p>
        )}

        <div className="crop-modal__actions">
          <button
            type="button"
            className="crop-modal__btn crop-modal__btn--cancel"
            onClick={onCancel}
            disabled={isExporting}
          >
            ยกเลิก
          </button>
          <button
            type="button"
            className="crop-modal__btn crop-modal__btn--confirm"
            onClick={handleConfirmCrop}
            disabled={!naturalSize || isExporting}
          >
            {isExporting ? 'กำลังครอปรูป...' : '✓ ใช้รูปนี้'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
