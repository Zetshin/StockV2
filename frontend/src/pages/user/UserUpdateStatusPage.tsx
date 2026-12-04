import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import UserHeader from '../../components/UserHeader';
import {
  fetchProducts,
  updateProductQuantityApi,
  updateProductStatusApi,
} from '../../services/productService';
import { useRealtimeSync } from '../../services/realtimeService';
import {
  getDisplayCategoryLabel,
  getProductStatus,
  STATUS_DETAIL_LABELS,
  type Product,
  type StockStatus,
} from '../../types/product';
import './UserUpdateStatusPage.css';

interface StatusChoice {
  value: StockStatus;
  title: string;
  description: string;
}

const STATUS_CHOICES: StatusChoice[] = [
  {
    value: 'out',
    title: 'หมด',
    description: 'ไม่มีสินค้าคงเหลือ ต้องเติมสินค้า',
  },
  {
    value: 'low',
    title: 'ใกล้จะหมด',
    description: 'เหลือน้อยกว่าหรือเท่ากับขั้นต่ำที่กำหนด',
  },
  {
    value: 'in_stock',
    title: 'มีในสต๊อก',
    description: 'มีสินค้าคงเหลือเพียงพอ พร้อมใช้งาน',
  },
];

interface UserUpdateStatusPageProps {
  mode?: 'user' | 'admin';
}

function suggestQuantityForStatus(product: Product, nextStatus: StockStatus): number {
  const min = Math.max(0, product.minStock);
  if (nextStatus === 'out') return 0;
  if (nextStatus === 'low') {
    if (min <= 0) return 0;
    return product.quantity > 0 && product.quantity <= min ? product.quantity : min;
  }
  return product.quantity > min ? product.quantity : min + 1;
}

export default function UserUpdateStatusPage({
  mode = 'user',
}: UserUpdateStatusPageProps) {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const basePath = mode === 'admin' ? '/admin/products' : '/user/products';

  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refreshProducts = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true);
    try {
      const list = await fetchProducts();
      setProducts(list);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลสินค้าได้');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProducts(true);
  }, [refreshProducts]);

  useRealtimeSync(['products'], () => {
    void refreshProducts(false);
  });

  const product = useMemo(
    () => products.find((item) => item.id === productId),
    [products, productId],
  );

  const urgentStats = useMemo(() => {
    const urgentItems = products.filter((item) => {
      const st = getProductStatus(item);
      return st === 'out' || st === 'low';
    });
    const outCount = urgentItems.filter((item) => getProductStatus(item) === 'out').length;
    return { urgentItems, outCount };
  }, [products]);

  const initialStatus: StockStatus = product ? getProductStatus(product) : 'in_stock';
  const [selectedStatus, setSelectedStatus] = useState<StockStatus>(initialStatus);
  const [draftQuantity, setDraftQuantity] = useState<string>('0');

  useEffect(() => {
    setSelectedStatus(initialStatus);
    if (product) {
      setDraftQuantity(String(product.quantity));
    }
  }, [productId, initialStatus, product]);

  const handleSelectStatusChoice = (choice: StockStatus) => {
    setSelectedStatus(choice);
    if (product && product.trackingType === 'quantity') {
      setDraftQuantity(String(suggestQuantityForStatus(product, choice)));
    }
  };

  const handleQuantityChange = (raw: string) => {
    setDraftQuantity(raw);
    if (!product || product.trackingType !== 'quantity') return;
    const qty = Math.max(0, Number.parseInt(raw || '0', 10) || 0);
    if (qty <= 0) {
      setSelectedStatus('out');
    } else if (qty <= product.minStock) {
      setSelectedStatus('low');
    } else {
      setSelectedStatus('in_stock');
    }
  };

  const handleSaveStatus = async () => {
    if (!product || isSaving) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      if (product.trackingType === 'quantity') {
        const nextQty = Math.max(0, Number.parseInt(draftQuantity || '0', 10) || 0);
        const updated = await updateProductQuantityApi(product.id, nextQty);
        const finalStatus = getProductStatus(updated);
        navigate(basePath, {
          replace: true,
          state: {
            toastMessage: `บันทึกยอด "${updated.name}" เป็น ${updated.quantity} ${updated.unit} (${STATUS_DETAIL_LABELS[finalStatus]}) แล้ว`,
          },
        });
      } else {
        const updated = await updateProductStatusApi(product.id, selectedStatus);
        navigate(basePath, {
          replace: true,
          state: {
            toastMessage: `บันทึกสถานะ "${updated.name}" เป็น ${STATUS_DETAIL_LABELS[selectedStatus]} แล้ว`,
          },
        });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'ไม่สามารถบันทึกสถานะสินค้าได้');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    navigate(basePath);
  };

  const innerContent = (
    <div className="status-page__container">
      <main className="status-page__main">
        <Link to={basePath} className="status-page__back-link">
          กลับไปหน้าสินค้า
        </Link>

        <header className="status-page__heading">
          <h1>อัปเดตสถานะสินค้า</h1>
          <p>ระบุสถานะล่าสุดของสินค้าให้ตรงกับสต๊อก</p>
        </header>

        {isLoading ? (
          <section className="status-not-found">
            <p>กำลังโหลดข้อมูลสินค้า...</p>
          </section>
        ) : !product ? (
          <section className="status-not-found">
            <p>{errorMessage || 'ไม่พบข้อมูลสินค้าที่เลือก'}</p>
            <button
              type="button"
              className="status-footer__btn status-footer__btn--save"
              onClick={handleCancel}
            >
              กลับไปหน้าสินค้า
            </button>
          </section>
        ) : (
          <>
            {/* Selected Product Summary Card */}
            <section className="selected-product-card" aria-label="ข้อมูลสินค้าที่เลือก">
              <div className="selected-product-card__top">
                <span className="selected-product-card__label">สินค้าที่เลือก</span>
                <span className="selected-product-card__category">
                  {getDisplayCategoryLabel(product)}
                </span>
              </div>
              <h2 className="selected-product-card__name">{product.name}</h2>
              <p className="selected-product-card__meta">
                {product.trackingType === 'quantity'
                  ? `คงเหลือ ${product.quantity} ${product.unit} · ขั้นต่ำ ${product.minStock} ${product.unit}`
                  : `สถานะปัจจุบัน: ${STATUS_DETAIL_LABELS[getProductStatus(product)]}`}
              </p>
            </section>

            {/* Status Radio Selection */}
            <section className="status-picker" aria-labelledby="status-picker-heading">
              <div className="status-picker__header">
                <h2 id="status-picker-heading">เลือกสถานะสินค้า</h2>
                <p>
                  {product.trackingType === 'quantity'
                    ? 'เลือกสถานะหรือปรับจำนวนคงเหลือจริงในสต๊อก'
                    : 'เลือกได้ 1 สถานะ'}
                </p>
              </div>

              <div
                className="status-picker__list"
                role="radiogroup"
                aria-labelledby="status-picker-heading"
              >
                {STATUS_CHOICES.map((choice) => {
                  const isSelected = selectedStatus === choice.value;
                  return (
                    <button
                      key={choice.value}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      className={`status-choice-card status-choice-card--${choice.value} ${
                        isSelected ? 'status-choice-card--selected' : ''
                      }`}
                      onClick={() => handleSelectStatusChoice(choice.value)}
                      disabled={isSaving}
                    >
                      <div className="status-choice-card__content">
                        <span className="status-choice-card__title">{choice.title}</span>
                        <span className="status-choice-card__desc">
                          {choice.description}
                        </span>
                      </div>

                      <span
                        className={`status-radio ${isSelected ? 'status-radio--checked' : ''}`}
                        aria-hidden="true"
                      >
                        <span className="status-radio__dot" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {product.trackingType === 'quantity' && (
                <div
                  style={{
                    marginTop: '14px',
                    padding: '14px 16px',
                    borderRadius: '14px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <label
                      htmlFor="status-page-qty"
                      style={{
                        display: 'block',
                        fontWeight: 600,
                        color: '#1b2c4e',
                        fontSize: '0.92rem',
                      }}
                    >
                      จำนวนคงเหลือที่จะบันทึก ({product.unit})
                    </label>
                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      ขั้นต่ำ {product.minStock} {product.unit} (ระบบคำนวณสถานะจากจำนวนอัตโนมัติ)
                    </span>
                  </div>
                  <input
                    id="status-page-qty"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={draftQuantity}
                    onChange={(e) => handleQuantityChange(e.target.value)}
                    disabled={isSaving}
                    style={{
                      width: '110px',
                      height: '40px',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      padding: '0 12px',
                      fontSize: '1rem',
                      fontWeight: 700,
                      textAlign: 'center',
                      color: '#0f172a',
                      background: '#ffffff',
                    }}
                  />
                </div>
              )}

              {errorMessage && (
                <p
                  role="alert"
                  style={{
                    marginTop: '12px',
                    color: '#dc2626',
                    fontSize: '0.88rem',
                    fontWeight: 600,
                  }}
                >
                  {errorMessage}
                </p>
              )}
            </section>
          </>
        )}
      </main>

      {product && (
        <footer className="status-footer">
          <div className="status-footer__inner">
            <p className="status-footer__note">การเปลี่ยนแปลงจะมีผลเมื่อกดบันทึก</p>
            <div className="status-footer__actions">
              <button
                type="button"
                className="status-footer__btn status-footer__btn--cancel"
                onClick={handleCancel}
                disabled={isSaving}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="status-footer__btn status-footer__btn--save"
                onClick={() => void handleSaveStatus()}
                disabled={isSaving}
              >
                {isSaving ? 'กำลังบันทึก...' : 'บันทึกสถานะ'}
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );

  if (mode === 'admin') {
    return <AdminLayout hideMobileBottomNav>{innerContent}</AdminLayout>;
  }

  return (
    <div className="status-page">
      <UserHeader
        urgentItems={urgentStats.urgentItems}
        badgeCount={urgentStats.outCount}
        onSelectNotification={(item) => navigate(`/user/products/${item.id}/status`)}
      />
      {innerContent}
    </div>
  );
}
