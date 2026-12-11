import { CATEGORY_LABELS } from '../types/product';
import {
  REQUEST_STATUS_BADGE_LABELS,
  type ProductRequest,
} from '../types/request';
import './RequestCard.css';

interface RequestCardProps {
  request: ProductRequest;
  onCancelRequest: (request: ProductRequest) => void;
  onResubmitRequest: (request: ProductRequest) => void;
}

export default function RequestCard({
  request,
  onCancelRequest,
  onResubmitRequest,
}: RequestCardProps) {
  return (
    <article className="request-card">
      <div className="request-card__header">
        <div className="request-card__author-block">
          <div className="request-card__author-row">
            <h2 className="request-card__author">{request.requesterName}</h2>
            <span
              className={`req-badge ${
                request.isPurchased
                  ? 'req-badge--purchased'
                  : `req-badge--${request.status}`
              }`}
            >
              {request.status === 'approved' && request.approvedStatusText
                ? request.approvedStatusText
                : REQUEST_STATUS_BADGE_LABELS[request.status]}
            </span>
          </div>
          <p className="request-card__time">· {request.createdAtLabel}</p>
        </div>
      </div>

      <div className="request-card__body">
        <div className="request-card__section">
          <div className="request-card__label-row">
            <span className="request-card__label">
              {request.items.length > 1
                ? `รายการสินค้า (${request.items.length} รายการ)`
                : 'รายการสินค้า'}
            </span>
            {request.items.length <= 1 && (
              <div className="request-card__pills">
                {request.items[0]?.isExistingProduct && (
                  <span className="request-card__source-pill">สินค้าเดิม</span>
                )}
                {request.category && request.category !== 'uncategorized' && (
                  <span className="request-card__category-pill">
                    {CATEGORY_LABELS[request.category]}
                  </span>
                )}
              </div>
            )}
          </div>

          {request.items.length > 1 ? (
            <ul className="request-card__items-list">
              {request.items.map((line, idx) => (
                <li key={line.id} className="request-card__items-row">
                  <div className="request-card__items-left">
                    <span className="request-card__items-num">{idx + 1}.</span>
                    <strong className="request-card__item-name">
                      {line.productName}
                    </strong>
                    {line.isExistingProduct && (
                      <span className="request-card__source-pill">สินค้าเดิม</span>
                    )}
                    {line.category && line.category !== 'uncategorized' && (
                      <span className="request-card__category-pill">
                        {CATEGORY_LABELS[line.category]}
                      </span>
                    )}
                  </div>
                  <span className="request-card__item-qty">
                    {line.quantity} {line.unit}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="request-card__item">
              <strong className="request-card__item-name">{request.productName}</strong>{' '}
              <span className="request-card__item-qty">
                ({request.quantity} {request.unit})
              </span>
            </p>
          )}
        </div>

        {request.reason && (
          <div className="request-card__section">
            <span className="request-card__label">เหตุผลที่ขอสินค้า</span>
            <p className="request-card__reason">"{request.reason}"</p>
          </div>
        )}

        {request.status === 'pending' && request.extraNote && (
          <div className="request-card__note-box">
            <span>หมายเหตุเพิ่มเติม: {request.extraNote}</span>
          </div>
        )}

        {request.status === 'approved' && (
          <div className="request-card__status-box request-card__status-box--approved">
            <span className="request-card__status-box-title">สถานะคำขอสินค้า:</span>
            <strong className="request-card__status-box-value">
              {request.approvedStatusText || 'อนุมัติแล้ว · รอจัดซื้อ'}
            </strong>
          </div>
        )}

        {request.status === 'rejected' && request.rejectReason && (
          <div className="request-card__status-box request-card__status-box--rejected">
            <span className="request-card__status-box-title">เหตุผลที่ไม่อนุมัติ</span>
            <p className="request-card__status-box-desc">{request.rejectReason}</p>
          </div>
        )}
      </div>

      <div className="request-card__footer">
        {request.status === 'pending' && (
          <button
            type="button"
            className="request-card__action request-card__action--cancel"
            onClick={() => onCancelRequest(request)}
          >
            ✕ ยกเลิกคำขอ
          </button>
        )}

        {request.status === 'approved' && (
          <p className="request-card__updated">
            อัปเดตเมื่อ {request.updatedAtLabel || request.createdAtLabel}
          </p>
        )}

        {request.status === 'rejected' && (
          <button
            type="button"
            className="request-card__action request-card__action--resubmit"
            onClick={() => onResubmitRequest(request)}
          >
            แก้ไขและส่งคำขอสินค้าใหม่
          </button>
        )}
      </div>
    </article>
  );
}
