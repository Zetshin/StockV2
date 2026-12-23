import { useState } from 'react';
import { CATEGORY_LABELS } from '../../types/product';
import {
  REQUEST_STATUS_BADGE_LABELS,
  type ProductRequest,
  type ProductRequestLineItem,
} from '../../types/request';
import './AdminRequestCard.css';

interface DraftEditLine {
  line: ProductRequestLineItem;
  kept: boolean;
}

interface AdminRequestCardProps {
  request: ProductRequest;
  onApproveClick?: (
    request: ProductRequest,
    selectedItemIds?: string[],
  ) => void;
  onRejectClick?: (request: ProductRequest) => void;
  onSaveItems?: (
    requestId: string,
    nextItems: ProductRequestLineItem[],
  ) => Promise<void> | void;
  onGoToPurchaseListClick?: (request: ProductRequest) => void;
}

export default function AdminRequestCard({
  request,
  onApproveClick,
  onRejectClick,
  onSaveItems,
  onGoToPurchaseListClick,
}: AdminRequestCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftLines, setDraftLines] = useState<DraftEditLine[]>([]);
  const [editError, setEditError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [unselectedIds, setUnselectedIds] = useState<string[]>([]);

  const isPending = request.status === 'pending';
  const isApproved = request.status === 'approved';
  const isRejected = request.status === 'rejected';
  const isPurchased = Boolean(request.isPurchased);
  const isPartiallyApproved = Boolean(request.isPartiallyApproved);
  const isMultiItem = request.items.length > 1;
  const canEditItems = isPending && Boolean(onSaveItems) && isMultiItem;
  const canSelectItems = isPending && isMultiItem && !isEditing;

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

  const handleStartEdit = () => {
    setDraftLines(
      request.items.map((line) => ({
        line,
        kept: true,
      })),
    );
    setEditError(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (isSaving) return;
    setIsEditing(false);
    setDraftLines([]);
    setEditError(null);
  };

  const handleToggleKeep = (lineId: string) => {
    if (isSaving) return;
    setDraftLines((prev) =>
      prev.map((entry) =>
        entry.line.id === lineId ? { ...entry, kept: !entry.kept } : entry,
      ),
    );
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!onSaveItems || isSaving) return;

    const nextItems = draftLines
      .filter((entry) => entry.kept)
      .map((entry) => entry.line);

    if (nextItems.length === 0) {
      setEditError(
        'ต้องเหลือสินค้าอย่างน้อย 1 รายการ (หากไม่ต้องการทั้งหมดให้กดปุ่ม "ปฏิเสธ")',
      );
      return;
    }

    if (nextItems.length === request.items.length) {
      setIsEditing(false);
      setDraftLines([]);
      setEditError(null);
      return;
    }

    setIsSaving(true);
    setEditError(null);
    try {
      await onSaveItems(request.id, nextItems);
      setIsEditing(false);
      setDraftLines([]);
      setUnselectedIds([]);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกการแก้ไขคำขอได้',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const keptCount = draftLines.filter((entry) => entry.kept).length;
  const removedCount = draftLines.length - keptCount;

  const badgeVariant = isPartiallyApproved ? 'partial' : request.status;
  const badgeLabel = isPartiallyApproved
    ? `อนุมัติบางส่วน (${request.approvedItemCount}/${request.items.length})`
    : REQUEST_STATUS_BADGE_LABELS[request.status];

  return (
    <article
      className={`admin-req-card ${isPending ? 'admin-req-card--pending' : ''} ${
        isEditing ? 'admin-req-card--editing' : ''
      }`}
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

          {canEditItems &&
            (isEditing ? (
              <span className="admin-req-editing-pill">โหมดลบรายการ</span>
            ) : (
              <button
                type="button"
                className="admin-req-edit-trigger"
                onClick={handleStartEdit}
                title="ลบรายการสินค้าออกจากคำขอ"
              >
                ✎ ลบรายการ
              </button>
            ))}
        </div>

        <p className="admin-req-card__time">· {request.createdAtLabel}</p>
      </div>

      <div className="admin-req-card__body">
        <div className="admin-req-card__field">
          <div className="admin-req-card__label-row">
            <span className="admin-req-card__label">
              {isEditing
                ? `รายการสินค้า (${keptCount}/${draftLines.length} รายการ)`
                : isMultiItem
                  ? `รายการสินค้า (${request.items.length} รายการ)`
                  : 'รายการสินค้า'}
            </span>

            {isEditing && removedCount > 0 && (
              <span className="admin-req-edit-removed-count">
                ลบออก {removedCount} รายการ
              </span>
            )}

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

            {!isEditing && !isMultiItem && (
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

          {isEditing ? (
            <ul className="admin-req-items-list admin-req-items-list--edit">
              {draftLines.map((entry, idx) => {
                const { line, kept } = entry;
                return (
                  <li
                    key={line.id}
                    className={`admin-req-items-row admin-req-edit-row ${
                      !kept ? 'admin-req-edit-row--removed' : ''
                    }`}
                  >
                    <div className="admin-req-items-left">
                      <span className="admin-req-items-num">{idx + 1}.</span>
                      <strong
                        className={
                          !kept ? 'admin-req-edit-name--removed' : undefined
                        }
                      >
                        {line.productName}
                      </strong>
                      {!kept && (
                        <span className="admin-req-edit-removed-tag">ลบออก</span>
                      )}
                      {kept && line.isExistingProduct && (
                        <span className="admin-req-card__source-pill">
                          สินค้าเดิม
                        </span>
                      )}
                      {kept &&
                        line.category &&
                        line.category !== 'uncategorized' && (
                          <span className="admin-req-card__category-pill">
                            {CATEGORY_LABELS[line.category]}
                          </span>
                        )}
                    </div>

                    <div className="admin-req-edit-controls">
                      <span
                        className={`admin-req-card__qty ${
                          !kept ? 'admin-req-edit-qty--removed' : ''
                        }`}
                      >
                        {line.quantity} {line.unit}
                      </span>

                      <button
                        type="button"
                        className={`admin-req-toggle-remove-btn ${
                          kept
                            ? 'admin-req-toggle-remove-btn--remove'
                            : 'admin-req-toggle-remove-btn--restore'
                        }`}
                        onClick={() => handleToggleKeep(line.id)}
                        disabled={isSaving}
                      >
                        {kept ? 'ลบ' : 'คืนกลับ'}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : canSelectItems ? (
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
            <p className="admin-req-edit-error" role="alert">
              ไม่ได้เลือกสินค้าที่จะอนุมัติ — กดปุ่ม “ปฏิเสธทั้งหมด” เพื่อไม่อนุมัติทุกรายการ
            </p>
          )}
          {isEditing && keptCount === 0 && !editError && (
            <p className="admin-req-edit-error" role="alert">
              ต้องเหลือสินค้าอย่างน้อย 1 รายการ (หากไม่ต้องการทั้งหมดให้กด “ปฏิเสธ”)
            </p>
          )}
          {isEditing && editError && (
            <p className="admin-req-edit-error" role="alert">
              {editError}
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
        isEditing ? (
          <div className="admin-req-card__actions">
            <button
              type="button"
              className="admin-req-btn admin-req-btn--cancel-edit"
              onClick={handleCancelEdit}
              disabled={isSaving}
            >
              ยกเลิก
            </button>
            <button
              type="button"
              className="admin-req-btn admin-req-btn--save-edit"
              onClick={() => void handleSaveEdit()}
              disabled={isSaving || keptCount === 0}
            >
              {isSaving
                ? 'กำลังบันทึก...'
                : removedCount > 0
                  ? `✓ บันทึก (เหลือ ${keptCount} รายการ)`
                  : '✓ บันทึกการแก้ไข'}
            </button>
          </div>
        ) : (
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
        )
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
