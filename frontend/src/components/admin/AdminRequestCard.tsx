import { CATEGORY_LABELS } from '../../types/product';
import type { ProductRequest } from '../../types/request';
import './AdminRequestCard.css';

interface AdminRequestCardProps {
  request: ProductRequest;
  onApproveClick?: (request: ProductRequest) => void;
  onRejectClick?: (request: ProductRequest) => void;
  onGoToPurchaseListClick?: (request: ProductRequest) => void;
}

function CheckCircleIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function XCircleIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m15 9-6 6" />
      <path d="m9 9 6 6" />
    </svg>
  );
}

export default function AdminRequestCard({
  request,
  onApproveClick,
  onRejectClick,
  onGoToPurchaseListClick,
}: AdminRequestCardProps) {
  const isPending = request.status === 'pending';
  const isApproved = request.status === 'approved';
  const isRejected = request.status === 'rejected';
  const isPurchased = Boolean(request.isPurchased);

  return (
    <article
      className={`admin-req-card ${isPending ? 'admin-req-card--pending' : ''}`}
    >
      <div className="admin-req-card__header">
        <div className="admin-req-card__top-row">
          <h2 className="admin-req-card__author">{request.requesterName}</h2>

          {!isPending && request.department && (
            <span className="admin-req-card__dept">{request.department}</span>
          )}

          {isPending && (
            <span className="admin-req-badge admin-req-badge--pending">
              รอตรวจสอบ
            </span>
          )}

          {isApproved && (
            <span
              className={`admin-req-badge ${
                isPurchased ? 'admin-req-badge--purchased' : 'admin-req-badge--approved'
              }`}
            >
              <CheckCircleIcon />
              <span>{request.approvedStatusText || 'อนุมัติแล้ว · รอจัดซื้อ'}</span>
            </span>
          )}

          {isRejected && (
            <span className="admin-req-badge admin-req-badge--rejected">
              <XCircleIcon />
              <span>ไม่อนุมัติ</span>
            </span>
          )}
        </div>

        <p className="admin-req-card__time">· {request.createdAtLabel}</p>
      </div>

      <div className="admin-req-card__body">
        <div className="admin-req-card__field">
          <div className="admin-req-card__label-row">
            <span className="admin-req-card__label">
              {request.items.length > 1
                ? `รายการสินค้า (${request.items.length} รายการ)`
                : 'รายการสินค้า'}
            </span>
            {request.items.length <= 1 && (
              <div className="admin-req-card__pills">
                {request.items[0]?.isExistingProduct && (
                  <span className="admin-req-card__source-pill">สินค้าเดิม</span>
                )}
                {request.category && request.category !== 'uncategorized' && (
                  <span className="admin-req-card__category-pill">
                    {CATEGORY_LABELS[request.category]}
                  </span>
                )}
              </div>
            )}
          </div>

          {request.items.length > 1 ? (
            <ul className="admin-req-items-list">
              {request.items.map((line, idx) => (
                <li key={line.id} className="admin-req-items-row">
                  <div className="admin-req-items-left">
                    <span className="admin-req-items-num">{idx + 1}.</span>
                    <strong>{line.productName}</strong>
                    {line.isExistingProduct && (
                      <span className="admin-req-card__source-pill">สินค้าเดิม</span>
                    )}
                    {line.category && line.category !== 'uncategorized' && (
                      <span className="admin-req-card__category-pill">
                        {CATEGORY_LABELS[line.category]}
                      </span>
                    )}
                  </div>
                  <span className="admin-req-card__qty">
                    {line.quantity} {line.unit}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="admin-req-card__item">
              <strong>{request.productName}</strong>{' '}
              <span className="admin-req-card__qty">
                ({request.quantity} {request.unit})
              </span>
            </p>
          )}
        </div>

        {request.reason && (
          <div className="admin-req-card__field">
            <span className="admin-req-card__label">เหตุผลที่ขอสินค้า</span>
            <p className="admin-req-card__reason">"{request.reason}"</p>
          </div>
        )}

        {isPending && request.extraNote && (
          <p className="admin-req-card__note">หมายเหตุเพิ่มเติม: {request.extraNote}</p>
        )}

        {isApproved && (
          <div className="admin-req-box admin-req-box--approved">
            <span className="admin-req-box__title">
              ความเห็นแอดมิน ({request.reviewedBy || 'Admin'})
            </span>
            <p className="admin-req-box__text">
              {request.adminComment || 'อนุมัติคำขอสินค้าแล้ว · รอจัดซื้อ'}
            </p>
          </div>
        )}

        {isRejected && (
          <div className="admin-req-box admin-req-box--rejected">
            <span className="admin-req-box__title">
              เหตุผลที่ไม่อนุมัติ ({request.reviewedBy || 'Admin'})
            </span>
            <p className="admin-req-box__text">
              "{request.rejectReason || 'ไม่อนุมัติคำขอ'}"
            </p>
          </div>
        )}
      </div>

      {isPending ? (
        <div className="admin-req-card__actions">
          <button
            type="button"
            className="admin-req-btn admin-req-btn--reject"
            onClick={() => onRejectClick?.(request)}
          >
            ✕ ปฏิเสธ
          </button>
          <button
            type="button"
            className="admin-req-btn admin-req-btn--approve"
            onClick={() => onApproveClick?.(request)}
          >
            ✓ อนุมัติคำขอ
          </button>
        </div>
      ) : (
        <div className="admin-req-card__footer">
          <p className="admin-req-card__footer-time">
            <span>{isApproved ? 'อัปเดตเมื่อ' : 'ปฏิเสธเมื่อ'}</span>{' '}
            <strong>{request.updatedAtLabel || request.createdAtLabel}</strong>
          </p>
          {isApproved && !isPurchased && onGoToPurchaseListClick && (
            <button
              type="button"
              className="admin-req-btn admin-req-btn--purchased"
              onClick={() => onGoToPurchaseListClick(request)}
            >
              ไปรับเข้าคลัง →
            </button>
          )}
        </div>
      )}
    </article>
  );
}
