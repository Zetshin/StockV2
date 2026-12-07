import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import UserHeader from '../../components/UserHeader';
import { useAuth } from '../../context/AuthContext';
import { recordStockHistory } from '../../services/historyService';
import {
  filterVisibleProducts,
  loadProducts,
  updateProductStatus,
} from '../../services/productService';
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

export default function UserUpdateStatusPage({
  mode = 'user',
}: UserUpdateStatusPageProps) {
  const { user } = useAuth();
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const basePath = mode === 'admin' ? '/admin/products' : '/user/products';

  const [products] = useState<Product[]>(() => loadProducts());

  const product = useMemo(
    () =>
      products.find(
        (item) => item.id === productId && (mode === 'admin' || !item.isHidden),
      ),
    [products, productId, mode],
  );

  const urgentStats = useMemo(() => {
    const urgentItems = filterVisibleProducts(products).filter((item) => {
      const st = getProductStatus(item);
      return st === 'out' || st === 'low';
    });
    const outCount = urgentItems.filter((item) => getProductStatus(item) === 'out').length;
    return { urgentItems, outCount };
  }, [products]);

  const initialStatus: StockStatus = product ? getProductStatus(product) : 'in_stock';
  const [selectedStatus, setSelectedStatus] = useState<StockStatus>(initialStatus);

  useEffect(() => {
    setSelectedStatus(initialStatus);
  }, [productId, initialStatus]);

  const handleSaveStatus = () => {
    if (!product) return;
    const prevStatus = getProductStatus(product);
    updateProductStatus(products, product.id, selectedStatus);
    recordStockHistory({
      actorName: user?.name || user?.username || 'Donut',
      productId: product.id,
      productName: product.name,
      actionType: 'update_status',
      actionLabel: 'อัปเดตสถานะ',
      previousStatus: prevStatus,
      newStatus: selectedStatus,
    });
    navigate(basePath, {
      replace: true,
      state: {
        toastMessage: `บันทึกสถานะ "${product.name}" เป็น ${STATUS_DETAIL_LABELS[selectedStatus]} แล้ว`,
      },
    });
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

          {!product ? (
            <section className="status-not-found">
              <p>ไม่พบข้อมูลสินค้าที่เลือก</p>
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
                  <p>เลือกได้ 1 สถานะ</p>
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
                        onClick={() => setSelectedStatus(choice.value)}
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
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="status-footer__btn status-footer__btn--save"
                onClick={handleSaveStatus}
              >
                บันทึกสถานะ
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
