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
  qtyInput: string;
}

interface AdminRequestCardProps {
  request: ProductRequest;
  onApproveClick?: (request: ProductRequest) => void;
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

  const isPending = request.status === 'pending';
  const isApproved = request.status === 'approved';
  const isRejected = request.status === 'rejected';
  const isPurchased = Boolean(request.isPurchased);

  const handleStartEdit = () => {
    setDraftLines(
      request.items.map((line) => ({
        line,
        kept: true,
        qtyInput: String(line.quantity),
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

  const handleQtyChange = (lineId: string, nextValue: string) => {
    if (isSaving) return;
    setDraftLines((prev) =>
      prev.map((entry) =>
        entry.line.id === lineId ? { ...entry, qtyInput: nextValue } : entry,
      ),
    );
    setEditError(null);
  };

  const handleStepQty = (lineId: string, delta: number) => {
    if (isSaving) return;
    setDraftLines((prev) =>
      prev.map((entry) => {
        if (entry.line.id !== lineId) return entry;
        const current = Number.parseFloat(entry.qtyInput);
        const safeCurrent = Number.isFinite(current) ? current : entry.line.quantity;
        const nextQty = Math.max(1, Number((safeCurrent + delta).toFixed(2)));
        return { ...entry, qtyInput: String(nextQty) };
      }),
    );
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!onSaveItems || isSaving) return;

    const keptEntries = draftLines.filter((entry) => entry.kept);
    if (keptEntries.length === 0) {
      setEditError(
        'ต้องเหลือสินค้าอย่างน้อย 1 รายการ (หากไม่ต้องการทั้งหมดให้กดปุ่ม "ปฏิเสธ")',
      );
      return;
    }

    const nextItems: ProductRequestLineItem[] = [];
    for (const entry of keptEntries) {
      const parsedQty = Number.parseFloat(entry.qtyInput);
      if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
        setEditError(`กรุณาระบุจำนวนของ "${entry.line.productName}" มากกว่า 0`);
        return;
      }
      nextItems.push({
        ...entry.line,
        quantity: Number(parsedQty.toFixed(2)),
      });
    }

    const isUnchanged =
      nextItems.length === request.items.length &&
      nextItems.every(
        (item, idx) =>
          item.id === request.items[idx]?.id &&
          item.quantity === request.items[idx]?.quantity,
      );

    if (isUnchanged) {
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

            <span className={`admin-req-badge admin-req-badge--${request.status}`}>
              <span
                className={`admin-req-badge__dot admin-req-badge__dot--${request.status}`}
                aria-hidden="true"
              />
              <span>{REQUEST_STATUS_BADGE_LABELS[request.status]}</span>
            </span>
          </div>

          {isPending && onSaveItems && (
            isEditing ? (
              <span className="admin-req-editing-pill">กำลังแก้ไขรายการ</span>
            ) : (
              <button
                type="button"
                className="admin-req-edit-trigger"
                onClick={handleStartEdit}
              >
                ✎ แก้ไข
              </button>
            )
          )}
        </div>

        <p className="admin-req-card__time">· {request.createdAtLabel}</p>
      </div>

      <div className="admin-req-card__body">
        <div className="admin-req-card__field">
          <div className="admin-req-card__label-row">
            <span className="admin-req-card__label">
              {isEditing
                ? draftLines.length > 1
                  ? `เลือกสินค้าที่ต้องการเก็บไว้ (${keptCount}/${draftLines.length} รายการ)`
                  : 'แก้ไขจำนวนสินค้าที่ขอ'
                : request.items.length > 1
                  ? `รายการสินค้า (${request.items.length} รายการ)`
                  : 'รายการสินค้า'}
            </span>

            {isEditing && removedCount > 0 && (
              <span className="admin-req-edit-removed-count">
                เอาออก {removedCount} รายการ
              </span>
            )}

            {!isEditing && request.items.length <= 1 && (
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
                const { line, kept, qtyInput } = entry;
                const canRemove = draftLines.length > 1;
                return (
                  <li
                    key={line.id}
                    className={`admin-req-items-row admin-req-edit-row ${
                      !kept ? 'admin-req-edit-row--removed' : ''
                    }`}
                  >
                    <div className="admin-req-edit-left">
                      {canRemove && (
                        <button
                          type="button"
                          className={`admin-req-edit-check ${
                            kept ? 'admin-req-edit-check--checked' : ''
                          }`}
                          onClick={() => handleToggleKeep(line.id)}
                          disabled={isSaving}
                          aria-pressed={kept}
                          aria-label={
                            kept
                              ? `เอา ${line.productName} ออก`
                              : `คืน ${line.productName} กลับเข้ารายการ`
                          }
                        >
                          {kept ? '✓' : ''}
                        </button>
                      )}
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
                          <span className="admin-req-edit-removed-tag">เอาออก</span>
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
                    </div>

                    <div className="admin-req-edit-controls">
                      {kept && (
                        <div className="admin-req-qty-stepper">
                          <button
                            type="button"
                            className="admin-req-qty-step-btn"
                            onClick={() => handleStepQty(line.id, -1)}
                            disabled={isSaving || Number(qtyInput) <= 1}
                            aria-label={`ลดจำนวน ${line.productName}`}
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={1}
                            step="any"
                            inputMode="decimal"
                            className="admin-req-qty-input"
                            value={qtyInput}
                            onChange={(e) =>
                              handleQtyChange(line.id, e.target.value)
                            }
                            aria-label={`จำนวน ${line.productName}`}
                            disabled={isSaving}
                          />
                          <button
                            type="button"
                            className="admin-req-qty-step-btn"
                            onClick={() => handleStepQty(line.id, 1)}
                            disabled={isSaving}
                            aria-label={`เพิ่มจำนวน ${line.productName}`}
                          >
                            +
                          </button>
                          <span className="admin-req-qty-unit">{line.unit}</span>
                        </div>
                      )}

                      {canRemove && (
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
                          {kept ? 'เอาออก' : 'คืนกลับ'}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : request.items.length > 1 ? (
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
