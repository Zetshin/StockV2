import { useState } from 'react';
import { CATEGORY_LABELS } from '../../types/product';
import {
  REQUEST_STATUS_BADGE_LABELS,
  type ProductRequest,
} from '../../types/request';
import './AdminRequestCard.css';

interface AdminRequestCardProps {
  request: ProductRequest;
  onApproveClick?: (
    request: ProductRequest,
    selectedItemIds?: string[],
  ) => void;
  onRejectClick?: (request: ProductRequest) => void;
  onGoToPurchaseListClick?: (request: ProductRequest) => void;
}

export default function AdminRequestCard({
  request,
  onApproveClick,
  onRejectClick,
  onGoToPurchaseListClick,
}: AdminRequestCardProps) {
  const [unselectedIds, setUnselectedIds] = useState<string[]>([]);

  const isPending = request.status === 'pending';
  const isApproved = request.status === 'approved';
  const isRejected = request.status === 'rejected';
  const isPurchased = Boolean(request.isPurchased);
  const isPartiallyApproved = Boolean(request.isPartiallyApproved);
  const isMultiItem = request.items.length > 1;
  const canSelectItems = isPending && isMultiItem;

  const unselectedSet = new Set(unselectedIds);
  const selectedIds = request.items
    .filter((line) => !unselectedSet.has(line.id))
    .map((line) => line.id);
  const selectedCount = selectedIds.length;
  const rejectedSelectionCount = request.items.length - selectedCount;

  const handleToggleItemApproval = (lineId: string) => {
    setUnselectedIds((prev) =>
      prev.includes(lineId)
        ? prev.filter((id) => id !== lineId)
        : [...prev, lineId],
    );
  };

  const badgeVariant = isPartiallyApproved ? 'partial' : request.status;
  const badgeLabel = isPartiallyApproved
    ? `อนุมัติบางส่วน (${request.approvedItemCount}/${request.items.length})`
    : REQUEST_STATUS_BADGE_LABELS[request.status];

  return (
    <article
      className={`admin-req-card ${isPending ? 'admin-req-card--pending' : ''}`}
    >
      <div className="admin-req-card__header">
        <div className="admin-req-card__top-row">
          <div className="admin-req-card__title-group">
            <h2 className="admin-req-card__author">{request.requesterName}</h2>

            {!isPending && request.department && (
              <span className="admin-req-card__dept">{request.department}</span>
            )}

            <span className={`admin-req-badge admin-req-badge--${badgeVariant}`}>
              <span
                className={`admin-req-badge__dot admin-req-badge__dot--${badgeVariant}`}
                aria-hidden="true"
              />
              <span>{badgeLabel}</span>
            </span>
          </div>
        </div>

        <p className="admin-req-card__time">· {request.createdAtLabel}</p>
      </div>

      <div className="admin-req-card__body">
        <div className="admin-req-card__field">
          <div className="admin-req-card__label-row">
            <span className="admin-req-card__label">
              {isMultiItem
                ? `รายการสินค้า (${request.items.length} รายการ)`
                : 'รายการสินค้า'}
            </span>

            {canSelectItems &&
              (rejectedSelectionCount > 0 ? (
                <span className="admin-req-select-summary">
                  อนุมัติ {selectedCount} · ไม่อนุมัติ {rejectedSelectionCount}
                </span>
              ) : (
                <span className="admin-req-select-hint">
                  เลือกอนุมัติรายสินค้าได้
                </span>
              ))}

            {!isMultiItem && (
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

          {canSelectItems ? (
            <ul className="admin-req-items-list admin-req-items-list--selectable">
              {request.items.map((line, idx) => {
                const isSelected = !unselectedSet.has(line.id);
                return (
                  <li
                    key={line.id}
                    className={`admin-req-items-row admin-req-select-row ${
                      isSelected
                        ? 'admin-req-select-row--approve'
                        : 'admin-req-select-row--reject'
                    }`}
                  >
                    <div className="admin-req-items-left">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        aria-label={`${
                          isSelected ? 'เลือกอนุมัติ' : 'ไม่อนุมัติ'
                        } ${line.productName}`}
                        className={`admin-req-item-check ${
                          isSelected
                            ? 'admin-req-item-check--checked'
                            : 'admin-req-item-check--unchecked'
                        }`}
                        onClick={() => handleToggleItemApproval(line.id)}
                      >
                        {isSelected ? '✓' : '✕'}
                      </button>
                      <span className="admin-req-items-num">{idx + 1}.</span>
                      <strong
                        className={
                          !isSelected ? 'admin-req-item-name--rejected' : undefined
                        }
                      >
                        {line.productName}
                      </strong>
                      {line.isExistingProduct && (
                        <span className="admin-req-card__source-pill">
                          สินค้าเดิม
                        </span>
                      )}
                      {line.category && line.category !== 'uncategorized' && (
                        <span className="admin-req-card__category-pill">
                          {CATEGORY_LABELS[line.category]}
                        </span>
                      )}
                    </div>

                    <div className="admin-req-select-controls">
                      <span
                        className={`admin-req-card__qty ${
                          !isSelected ? 'admin-req-item-qty--rejected' : ''
                        }`}
                      >
                        {line.quantity} {line.unit}
                      </span>
                      <button
                        type="button"
                        className={`admin-req-decision-toggle ${
                          isSelected
                            ? 'admin-req-decision-toggle--approve'
                            : 'admin-req-decision-toggle--reject'
                        }`}
                        onClick={() => handleToggleItemApproval(line.id)}
                      >
                        {isSelected ? '✓ อนุมัติ' : '✕ ไม่อนุมัติ'}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : isMultiItem ? (
            <ul className="admin-req-items-list">
              {request.items.map((line, idx) => {
                const lineApproved = line.status === 'approved';
                const lineRejected = line.status === 'rejected';
                return (
                  <li
                    key={line.id}
                    className={`admin-req-items-row ${
                      lineApproved
                        ? 'admin-req-items-row--approved'
                        : lineRejected
                          ? 'admin-req-items-row--rejected'
                          : ''
                    }`}
                  >
                    <div className="admin-req-items-row-main">
                      <div className="admin-req-items-left">
                        <span className="admin-req-items-num">{idx + 1}.</span>
                        <strong
                          className={
                            lineRejected ? 'admin-req-item-name--rejected' : undefined
                          }
                        >
                          {line.productName}
                        </strong>
                        {line.isExistingProduct && (
                          <span className="admin-req-card__source-pill">
                            สินค้าเดิม
                          </span>
                        )}
                        {line.category && line.category !== 'uncategorized' && (
                          <span className="admin-req-card__category-pill">
                            {CATEGORY_LABELS[line.category]}
                          </span>
                        )}
                      </div>

                      <div className="admin-req-items-right">
                        <span
                          className={`admin-req-card__qty ${
                            lineRejected ? 'admin-req-item-qty--rejected' : ''
                          }`}
                        >
                          {line.quantity} {line.unit}
                        </span>
                        {!isPending && (lineApproved || lineRejected) && (
                          <span
                            className={`admin-req-item-status admin-req-item-status--${
                              lineApproved ? 'approved' : 'rejected'
                            }`}
                          >
                            {lineApproved ? '✓ อนุมัติ' : '✕ ไม่อนุมัติ'}
                          </span>
                        )}
                      </div>
                    </div>

                    {lineRejected && line.reviewNote && (
                      <p className="admin-req-item-reason">
                        เหตุผลที่ไม่อนุมัติ: {line.reviewNote}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="admin-req-card__item">
              <strong>{request.productName}</strong>{' '}
              <span className="admin-req-card__qty">
                ({request.quantity} {request.unit})
              </span>
            </p>
          )}

          {canSelectItems && selectedCount === 0 && (
            <p className="admin-req-select-error" role="alert">
              ไม่ได้เลือกสินค้าที่จะอนุมัติ — กดปุ่ม “ปฏิเสธทั้งหมด” เพื่อไม่อนุมัติทุกรายการ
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
            {isMultiItem && rejectedSelectionCount > 0
              ? '✕ ปฏิเสธทั้งหมด'
              : '✕ ปฏิเสธ'}
          </button>
          <button
            type="button"
            className="admin-req-btn admin-req-btn--approve"
            disabled={isMultiItem && selectedCount === 0}
            onClick={() =>
              onApproveClick?.(
                request,
                isMultiItem ? selectedIds : undefined,
              )
            }
          >
            {isMultiItem && rejectedSelectionCount > 0
              ? `✓ อนุมัติที่เลือก (${selectedCount}/${request.items.length})`
              : '✓ อนุมัติคำขอ'}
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
