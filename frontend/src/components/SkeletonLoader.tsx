import './SkeletonLoader.css';

interface SkeletonCountProps {
  count?: number;
  label?: string;
}

interface ProductSkeletonProps extends SkeletonCountProps {
  compact?: boolean;
}

export function ProductCardSkeletonList({
  count = 4,
  label = 'กำลังโหลดรายการสินค้า...',
  compact = false,
}: ProductSkeletonProps) {
  return (
    <div role="status" aria-busy="true" style={{ display: 'contents' }}>
      <span className="sk-sr-only">{label}</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`sk-card sk-product-card ${compact ? 'sk-product-card--compact' : ''}`}
          aria-hidden="true"
        >
          <div className="sk-product-card__header">
            <span className="sk-block sk-product-card__thumb" />
            <div className="sk-product-card__main">
              <div className="sk-product-card__title-row">
                <span className="sk-block" style={{ width: '58%', height: compact ? 17 : 20 }} />
                <div className="sk-product-card__side">
                  <span className="sk-block sk-pill" style={{ width: compact ? 54 : 64, height: compact ? 20 : 22 }} />
                  {!compact && <span className="sk-block" style={{ width: 78, height: 14 }} />}
                </div>
              </div>
              <span className="sk-block" style={{ width: '74%', height: compact ? 24 : 30, borderRadius: compact ? 8 : 11 }} />
            </div>
          </div>
          <div className="sk-product-card__footer">
            <div className="sk-product-card__stepper">
              <span className="sk-block" style={{ width: compact ? 32 : 38, height: compact ? 32 : 40, borderRadius: compact ? 8 : 10 }} />
              <span className="sk-block" style={{ width: compact ? 46 : 56, height: compact ? 32 : 40, borderRadius: compact ? 8 : 10 }} />
              <span className="sk-block" style={{ width: compact ? 32 : 38, height: compact ? 32 : 40, borderRadius: compact ? 8 : 10 }} />
            </div>
            <span className="sk-block" style={{ width: compact ? 96 : 112, height: compact ? 32 : 36, borderRadius: compact ? 8 : 10 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div className="sk-overview-wrap" role="status" aria-busy="true">
      <span className="sk-sr-only">กำลังโหลดข้อมูลภาพรวมสินค้า...</span>

      <div className="sk-overview-kpi-grid" aria-hidden="true">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="sk-card sk-kpi-card">
            <span className="sk-block" style={{ width: 28, height: 28, borderRadius: 9 }} />
            <span className="sk-block" style={{ width: 48, height: 28 }} />
            <span className="sk-block" style={{ width: 68, height: 14 }} />
          </div>
        ))}
      </div>

      <div className="sk-overview-analytics" aria-hidden="true">
        <div className="sk-card sk-donut-card">
          <span className="sk-block" style={{ width: 110, height: 18 }} />
          <div className="sk-donut-body">
            <span className="sk-block sk-donut-ring" />
            <div className="sk-donut-legend">
              {[0, 1, 2].map((idx) => (
                <span key={idx} className="sk-block" style={{ width: '100%', height: 24 }} />
              ))}
            </div>
          </div>
          <span className="sk-block" style={{ width: '76%', height: 13 }} />
        </div>

        <div className="sk-card sk-cat-card">
          <span className="sk-block" style={{ width: 130, height: 18 }} />
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="sk-cat-row">
              <div className="sk-cat-row__top">
                <span className="sk-block" style={{ width: 88, height: 15 }} />
                <span className="sk-block" style={{ width: 96, height: 14 }} />
              </div>
              <span className="sk-block sk-pill" style={{ width: '100%', height: 8 }} />
            </div>
          ))}
        </div>
      </div>

      <div className="sk-overview-list" aria-hidden="true">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="sk-card sk-overview-item">
            <div className="sk-overview-item__top">
              <span className="sk-block" style={{ width: '56%', height: 18 }} />
              <span className="sk-block sk-pill" style={{ width: 64, height: 22 }} />
            </div>
            <span className="sk-block" style={{ width: '82%', height: 14 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RequestCardSkeletonList({
  count = 3,
  label = 'กำลังโหลดคำขอสินค้า...',
}: SkeletonCountProps) {
  return (
    <div role="status" aria-busy="true" style={{ display: 'contents' }}>
      <span className="sk-sr-only">{label}</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="sk-card sk-request-card" aria-hidden="true">
          <div className="sk-request-card__head">
            <span className="sk-block" style={{ width: '52%', height: 19 }} />
            <span className="sk-block sk-pill" style={{ width: 84, height: 24 }} />
          </div>
          <div className="sk-request-card__body">
            <span className="sk-block" style={{ width: '72%', height: 15 }} />
            <span className="sk-block" style={{ width: '48%', height: 14 }} />
            <span className="sk-block" style={{ width: '88%', height: 14 }} />
          </div>
          <div className="sk-request-card__actions">
            <span className="sk-block" style={{ width: '100%', height: 38, borderRadius: 10 }} />
            <span className="sk-block" style={{ width: '100%', height: 38, borderRadius: 10 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListRowSkeletonList({
  count = 4,
  label = 'กำลังโหลดรายการ...',
}: SkeletonCountProps) {
  return (
    <div className="sk-list-rows" role="status" aria-busy="true">
      <span className="sk-sr-only">{label}</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="sk-list-row" aria-hidden="true">
          <div className="sk-list-row__left">
            <div className="sk-list-row__title-line">
              <span className="sk-block" style={{ width: '44%', height: 17 }} />
              <span className="sk-block sk-pill" style={{ width: 66, height: 20 }} />
            </div>
            <span className="sk-block" style={{ width: '68%', height: 13 }} />
          </div>
          <div className="sk-list-row__right">
            <span className="sk-block" style={{ width: 52, height: 18 }} />
            <span className="sk-block" style={{ width: 76, height: 32, borderRadius: 10 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DayGroupSkeletonList({
  count = 2,
  label = 'กำลังโหลดประวัติ...',
}: SkeletonCountProps) {
  return (
    <div className="sk-day-group" role="status" aria-busy="true">
      <span className="sk-sr-only">{label}</span>
      {Array.from({ length: count }).map((_, groupIdx) => (
        <div key={groupIdx} className="sk-card sk-day-card" aria-hidden="true">
          <span className="sk-block" style={{ width: 180, height: 17 }} />
          {[0, 1].map((itemIdx) => (
            <div key={itemIdx} className="sk-day-item">
              <span className="sk-block" style={{ width: '48%', height: 16 }} />
              <span className="sk-block" style={{ width: '74%', height: 14 }} />
              <span className="sk-block" style={{ width: '36%', height: 12 }} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function UserCardSkeletonList({
  count = 4,
  label = 'กำลังโหลดรายชื่อผู้ใช้...',
}: SkeletonCountProps) {
  return (
    <div role="status" aria-busy="true" style={{ display: 'contents' }}>
      <span className="sk-sr-only">{label}</span>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="sk-card sk-user-card" aria-hidden="true">
          <div className="sk-user-card__top">
            <span className="sk-block sk-circle" style={{ width: 46, height: 46 }} />
            <div className="sk-user-card__info">
              <span className="sk-block" style={{ width: '56%', height: 17 }} />
              <span className="sk-block" style={{ width: '76%', height: 13 }} />
            </div>
            <span className="sk-block sk-pill" style={{ width: 72, height: 22 }} />
          </div>
          <div className="sk-user-card__actions">
            <span className="sk-block" style={{ width: '50%', height: 34, borderRadius: 10 }} />
            <span className="sk-block" style={{ width: '50%', height: 34, borderRadius: 10 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function UpdateStatusSkeleton() {
  return (
    <div className="sk-status-wrap" role="status" aria-busy="true">
      <span className="sk-sr-only">กำลังโหลดข้อมูลสินค้า...</span>
      <div className="sk-card sk-status-summary" aria-hidden="true">
        <span className="sk-block" style={{ width: 56, height: 56, borderRadius: 12 }} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="sk-block" style={{ width: '54%', height: 19 }} />
          <span className="sk-block" style={{ width: '76%', height: 14 }} />
        </div>
      </div>
      <div className="sk-status-choices" aria-hidden="true">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="sk-card sk-status-choice">
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7 }}>
              <span className="sk-block" style={{ width: 88, height: 17 }} />
              <span className="sk-block" style={{ width: '72%', height: 13 }} />
            </div>
            <span className="sk-block sk-circle" style={{ width: 22, height: 22 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RouteContentSkeleton() {
  return (
    <main className="sk-route-page" role="status" aria-busy="true">
      <span className="sk-sr-only">กำลังโหลดหน้าเว็บ...</span>
      <div className="sk-route-page__header" aria-hidden="true">
        <span className="sk-block" style={{ width: 160, height: 24 }} />
        <span className="sk-block" style={{ width: 250, height: 14 }} />
      </div>
      <div className="sk-route-page__toolbar" aria-hidden="true">
        <span className="sk-block sk-pill" style={{ width: 88, height: 38 }} />
        <span className="sk-block sk-pill" style={{ width: 88, height: 38 }} />
        <span className="sk-block sk-pill" style={{ width: 96, height: 38 }} />
      </div>
      <ProductCardSkeletonList count={3} label="กำลังโหลดหน้าเว็บ..." />
    </main>
  );
}
