import './SkeletonLoader.css';

interface SkeletonCountProps {
  count?: number;
  label?: string;
}

interface ProductSkeletonProps extends SkeletonCountProps {
  compact?: boolean;
}

interface LoadingSpinnerProps {
  label?: string;
  variant?: 'default' | 'inline' | 'page';
}

export function LoadingSpinner({
  label = 'กำลังโหลดข้อมูล...',
  variant = 'default',
}: LoadingSpinnerProps) {
  const variantClass =
    variant === 'inline'
      ? 'loading-state--inline'
      : variant === 'page'
        ? 'loading-state--page'
        : '';

  return (
    <div
      className={`loading-state ${variantClass}`.trim()}
      role="status"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="loading-spinner" aria-hidden="true" />
      <p className="loading-state__label">{label}</p>
    </div>
  );
}

export function ProductCardSkeletonList({
  label = 'กำลังโหลดรายการสินค้า...',
  compact = false,
}: ProductSkeletonProps) {
  return (
    <LoadingSpinner label={label} variant={compact ? 'inline' : 'default'} />
  );
}

export function OverviewSkeleton() {
  return (
    <LoadingSpinner
      label="กำลังโหลดข้อมูลภาพรวมสินค้า..."
      variant="page"
    />
  );
}

export function RequestCardSkeletonList({
  label = 'กำลังโหลดคำขอสินค้า...',
}: SkeletonCountProps) {
  return <LoadingSpinner label={label} variant="default" />;
}

export function ListRowSkeletonList({
  label = 'กำลังโหลดรายการ...',
}: SkeletonCountProps) {
  return <LoadingSpinner label={label} variant="inline" />;
}

export function DayGroupSkeletonList({
  label = 'กำลังโหลดประวัติ...',
}: SkeletonCountProps) {
  return <LoadingSpinner label={label} variant="default" />;
}

export function UserCardSkeletonList({
  label = 'กำลังโหลดรายชื่อผู้ใช้...',
}: SkeletonCountProps) {
  return <LoadingSpinner label={label} variant="default" />;
}

export function UpdateStatusSkeleton() {
  return <LoadingSpinner label="กำลังโหลดข้อมูลสินค้า..." variant="page" />;
}

export function RouteContentSkeleton() {
  return (
    <main className="sk-route-page">
      <LoadingSpinner label="กำลังโหลดหน้าเว็บ..." variant="page" />
    </main>
  );
}
