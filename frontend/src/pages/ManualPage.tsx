import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminLayout from '../components/admin/AdminLayout';
import TextReportModal, {
  type TextReportPayload,
} from '../components/admin/TextReportModal';
import ExportDropdown from '../components/ExportDropdown';
import UserLayout from '../components/UserLayout';
import { useAuth } from '../context/AuthContext';
import {
  AUDIENCE_GUIDES,
  MANUAL_FAQ_ITEMS,
  ROLE_PERMISSION_MATRIX,
  type ManualAudience,
  type ManualIconKey,
  type ManualSection,
} from '../data/manualContent';
import { fetchProducts, filterVisibleProducts } from '../services/productService';
import { useRealtimeSync } from '../services/realtimeService';
import {
  copyTextToClipboard,
  exportManualToPdf,
  exportReportToExcel,
  exportReportToTxt,
} from '../services/reportExportService';
import { getProductStatus, type Product } from '../types/product';
import './user/UserProductsPage.css';
import './ManualPage.css';

interface ManualPageProps {
  mode?: 'user' | 'admin';
}

const ROLE_ORDER: ManualAudience[] = ['admin', 'staff', 'user'];

const ROLE_DISPLAY_LABELS: Record<ManualAudience, string> = {
  admin: 'ผู้ดูแลระบบ (Admin)',
  staff: 'พนักงานรับมอบหมาย',
  user: 'พนักงานทั่วไป',
};

function SectionIcon({ icon }: { icon: ManualIconKey }) {
  const common = {
    width: 19,
    height: 19,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  switch (icon) {
    case 'overview':
      return (
        <svg {...common}>
          <path d="M3 3v18h18" />
          <path d="M18 17V9" />
          <path d="M13 17V5" />
          <path d="M8 17v-3" />
        </svg>
      );
    case 'products':
      return (
        <svg {...common}>
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5" />
          <path d="M12 22V12" />
        </svg>
      );
    case 'receive':
      return (
        <svg {...common}>
          <path d="M12 3v12" />
          <path d="m8 11 4 4 4-4" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
      );
    case 'requests':
      return (
        <svg {...common}>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'history':
      return (
        <svg {...common}>
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l4 2" />
        </svg>
      );
    case 'users':
      return (
        <svg {...common}>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case 'reports':
      return (
        <svg {...common}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
        </svg>
      );
    case 'status':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        </svg>
      );
    case 'profile':
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M20 21a8 8 0 0 0-16 0" />
        </svg>
      );
  }
}

function BookBadgeIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="20" y1="20" x2="16.65" y2="16.65" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`manual-chevron ${open ? 'manual-chevron--open' : ''}`}
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function LightbulbIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </svg>
  );
}

function canUserVisitRoute(
  userRole: ManualAudience,
  routePath?: string,
): boolean {
  if (!routePath) return false;
  if (userRole === 'admin') return true;
  if (routePath.startsWith('/admin')) return false;
  if (routePath === '/user/receive' && userRole !== 'staff') return false;
  return true;
}

function matchesSectionQuery(section: ManualSection, query: string): boolean {
  if (!query) return true;
  const haystacks = [
    section.title,
    section.subtitle,
    section.badge ?? '',
    ...section.steps.flatMap((step) => [step.title, step.detail]),
    ...(section.tips ?? []),
  ]
    .join(' ')
    .toLowerCase();
  return haystacks.includes(query);
}

export default function ManualPage({ mode = 'user' }: ManualPageProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdminLayout = mode === 'admin';
  const currentUserRole: ManualAudience = user?.role ?? (isAdminLayout ? 'admin' : 'user');
  const canSwitchRoles = currentUserRole === 'admin';

  const [selectedAudience, setSelectedAudience] =
    useState<ManualAudience>(currentUserRole);
  const [searchQuery, setSearchQuery] = useState('');
  const [openSectionIds, setOpenSectionIds] = useState<string[]>(() =>
    AUDIENCE_GUIDES[currentUserRole].sections.slice(0, 2).map((s) => s.id),
  );
  const [openFaqIds, setOpenFaqIds] = useState<string[]>(['faq-new-user-manual']);
  const [products, setProducts] = useState<Product[]>([]);
  const [textModal, setTextModal] = useState<TextReportPayload | null>(null);
  const [copiedInModal, setCopiedInModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!textModal) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTextModal(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [textModal]);

  // Sync active guide if the logged-in user's role changes (e.g., delegation toggled)
  useEffect(() => {
    setSelectedAudience(currentUserRole);
    setOpenSectionIds(
      AUDIENCE_GUIDES[currentUserRole].sections.slice(0, 2).map((s) => s.id),
    );
  }, [currentUserRole]);

  // Keep notification bell synced in UserLayout mode
  const refreshProducts = useCallback(async () => {
    if (isAdminLayout) return;
    try {
      const list = await fetchProducts();
      setProducts(list);
    } catch {
      // Ignore transient bell badge errors
    }
  }, [isAdminLayout]);

  useEffect(() => {
    void refreshProducts();
  }, [refreshProducts]);

  useRealtimeSync(['products'], () => {
    void refreshProducts();
  });

  const headerNotif = useMemo(() => {
    if (isAdminLayout) return { urgentItems: [] as Product[], outCount: 0 };
    const urgentItems = filterVisibleProducts(products).filter((item) => {
      const st = getProductStatus(item);
      return st === 'out' || st === 'low';
    });
    const outCount = urgentItems.filter(
      (item) => getProductStatus(item) === 'out',
    ).length;
    return { urgentItems, outCount };
  }, [products, isAdminLayout]);

  const activeGuide = AUDIENCE_GUIDES[selectedAudience];
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredSections = useMemo(
    () =>
      activeGuide.sections.filter((section) =>
        matchesSectionQuery(section, normalizedQuery),
      ),
    [activeGuide, normalizedQuery],
  );

  const filteredFaqs = useMemo(
    () =>
      MANUAL_FAQ_ITEMS.filter((faq) => {
        if (!faq.roles.includes(selectedAudience)) return false;
        if (!normalizedQuery) return true;
        return `${faq.question} ${faq.answer}`
          .toLowerCase()
          .includes(normalizedQuery);
      }),
    [selectedAudience, normalizedQuery],
  );

  const handleSwitchAudience = (nextRole: ManualAudience) => {
    setSelectedAudience(nextRole);
    setOpenSectionIds(
      AUDIENCE_GUIDES[nextRole].sections.slice(0, 2).map((s) => s.id),
    );
  };

  const handleToggleSection = (sectionId: string) => {
    setOpenSectionIds((prev) =>
      prev.includes(sectionId)
        ? prev.filter((id) => id !== sectionId)
        : [...prev, sectionId],
    );
  };

  const handleJumpToSection = (sectionId: string) => {
    setOpenSectionIds((prev) =>
      prev.includes(sectionId) ? prev : [...prev, sectionId],
    );
    window.requestAnimationFrame(() => {
      const el = document.getElementById(`manual-section-${sectionId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const allExpanded =
    filteredSections.length > 0 &&
    filteredSections.every((sec) => openSectionIds.includes(sec.id));

  const handleToggleExpandAll = () => {
    if (allExpanded) {
      setOpenSectionIds([]);
    } else {
      setOpenSectionIds(filteredSections.map((sec) => sec.id));
    }
  };

  const handleToggleFaq = (faqId: string) => {
    setOpenFaqIds((prev) =>
      prev.includes(faqId)
        ? prev.filter((id) => id !== faqId)
        : [...prev, faqId],
    );
  };

  const buildPlainTextManual = (): TextReportPayload => {
    const lines: string[] = [
      `คู่มือการใช้งาน SiamIT Stock — ${activeGuide.roleTitle}`,
      activeGuide.roleSubtitle,
    ];

    if (normalizedQuery) {
      lines.push(
        `คำค้นหา: "${searchQuery.trim()}" (พบ ${filteredSections.length} หัวข้อ, ${filteredFaqs.length} คำถามที่พบบ่อย)`,
      );
    }
    lines.push('------------------------------');

    if (!normalizedQuery) {
      lines.push('');
      lines.push('[สิ่งที่ทำได้ในสิทธิ์นี้]');
      activeGuide.summaryPoints.forEach((point) => {
        lines.push(`- ${point}`);
      });

      lines.push('');
      lines.push(`[เริ่มต้นใช้งานใน ${activeGuide.quickStart.length} ขั้นตอน]`);
      activeGuide.quickStart.forEach((step) => {
        lines.push(`${step.number}. ${step.title} — ${step.description}`);
      });
    }

    lines.push('');
    lines.push('[คู่มือการใช้งานแต่ละเมนู]');
    if (filteredSections.length === 0) {
      lines.push('ไม่พบหัวข้อที่ตรงกับคำค้นหา');
    } else {
      filteredSections.forEach((section) => {
        lines.push('');
        lines.push(
          section.badge ? `${section.title} [${section.badge}]` : section.title,
        );
        lines.push(section.subtitle);
        section.steps.forEach((step, idx) => {
          lines.push(`  ${idx + 1}. ${step.title}: ${step.detail}`);
        });
        if (section.tips && section.tips.length > 0) {
          lines.push('  เคล็ดลับการใช้งาน:');
          section.tips.forEach((tip) => {
            lines.push(`  - ${tip}`);
          });
        }
      });
    }

    if (!normalizedQuery) {
      lines.push('');
      lines.push('[ตารางเปรียบเทียบสิทธิ์การใช้งานทั้ง 3 ระดับ]');
      ROLE_PERMISSION_MATRIX.forEach((row) => {
        lines.push(
          `- ${row.feature} | พนักงานทั่วไป: ${row.user} | พนักงานรับมอบหมาย: ${row.staff} | ผู้ดูแลระบบ: ${row.admin}`,
        );
      });
    }

    if (filteredFaqs.length > 0) {
      lines.push('');
      lines.push('[คำถามที่พบบ่อย (FAQ)]');
      filteredFaqs.forEach((faq, idx) => {
        lines.push(`Q${idx + 1}: ${faq.question}`);
        lines.push(`A: ${faq.answer}`);
      });
    }

    return {
      title: `ส่งออกข้อความ: ${activeGuide.roleTitle}`,
      content: lines.join('\n'),
      filename: `siamit-manual-${selectedAudience}.txt`,
    };
  };

  const handleOpenTextExport = async () => {
    const payload = buildPlainTextManual();
    setTextModal(payload);
    const copied = await copyTextToClipboard(payload.content);
    setCopiedInModal(copied);
    showToast(
      copied
        ? 'คัดลอกข้อความคู่มือเรียบร้อยแล้ว'
        : 'สร้างข้อความคู่มือพร้อมคัดลอกแล้ว',
    );
  };

  const handleCopyFromModal = async () => {
    if (!textModal) return;
    const copied = await copyTextToClipboard(textModal.content);
    setCopiedInModal(copied);
    showToast(
      copied
        ? 'คัดลอกข้อความเรียบร้อยแล้ว'
        : 'ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกเอง',
    );
  };

  const handleDownloadTxtFromModal = () => {
    if (!textModal) return;
    exportReportToTxt(textModal.content, textModal.filename);
    showToast(`ดาวน์โหลดไฟล์ ${textModal.filename} เรียบร้อยแล้ว`);
  };

  const handleExport = (format: 'xls' | 'pdf') => {
    const title = `คู่มือการใช้งาน SiamIT Stock — ${activeGuide.roleTitle}`;

    if (format === 'xls') {
      const subtitle = normalizedQuery
        ? `ผลการค้นหา "${searchQuery.trim()}" (${filteredSections.length} หัวข้อ · ${filteredFaqs.length} คำถามที่พบบ่อย)`
        : `${activeGuide.roleSubtitle} (${filteredSections.length} หัวข้อ · ${filteredFaqs.length} คำถามที่พบบ่อย)`;
      const headers = ['หมวด', 'หัวข้อ', 'ขั้นตอน / ประเด็น', 'รายละเอียด'];
      const rows: string[][] = [];

      if (!normalizedQuery) {
        activeGuide.summaryPoints.forEach((point, idx) => {
          rows.push([
            'สิ่งที่ทำได้ในสิทธิ์นี้',
            activeGuide.roleTitle,
            `ข้อที่ ${idx + 1}`,
            point,
          ]);
        });
        activeGuide.quickStart.forEach((step) => {
          rows.push([
            'เริ่มต้นใช้งาน 4 ขั้นตอน',
            `ขั้นตอนที่ ${step.number}`,
            step.title,
            step.description,
          ]);
        });
      }

      filteredSections.forEach((section) => {
        section.steps.forEach((step, idx) => {
          rows.push([
            'คู่มือการใช้งานแต่ละเมนู',
            section.title,
            `${idx + 1}. ${step.title}`,
            step.detail,
          ]);
        });
        section.tips?.forEach((tip) => {
          rows.push([
            'เคล็ดลับการใช้งาน',
            section.title,
            'เคล็ดลับ',
            tip,
          ]);
        });
      });

      if (!normalizedQuery) {
        ROLE_PERMISSION_MATRIX.forEach((row) => {
          rows.push([
            'ตารางเปรียบเทียบสิทธิ์',
            row.feature,
            'สิทธิ์การใช้งาน',
            `พนักงานทั่วไป: ${row.user} | พนักงานรับมอบหมาย: ${row.staff} | ผู้ดูแลระบบ: ${row.admin}`,
          ]);
        });
      }

      filteredFaqs.forEach((faq, idx) => {
        rows.push([
          'คำถามที่พบบ่อย (FAQ)',
          `Q${idx + 1}: ${faq.question}`,
          'คำตอบ',
          faq.answer,
        ]);
      });

      exportReportToExcel(
        title,
        subtitle,
        headers,
        rows,
        `siamit-manual-${selectedAudience}.xls`,
      );
      showToast('ดาวน์โหลดไฟล์คู่มือการใช้งาน (.xls) เรียบร้อยแล้ว');
      return;
    }

    const totalSteps = filteredSections.reduce(
      (sum, section) => sum + section.steps.length,
      0,
    );
    const filterSummary: string[] = [];
    if (normalizedQuery) {
      filterSummary.push(`คำค้นหา: "${searchQuery.trim()}"`);
    }
    if (selectedAudience !== currentUserRole) {
      filterSummary.push(`มุมมองสิทธิ์: ${ROLE_DISPLAY_LABELS[selectedAudience]}`);
    }

    const opened = exportManualToPdf({
      documentTag: 'คู่มือการใช้งาน',
      title: activeGuide.roleTitle,
      subtitle: activeGuide.roleSubtitle,
      roleLabel: ROLE_DISPLAY_LABELS[selectedAudience],
      printedBy: user?.name || user?.username,
      filterSummary,
      summaryItems: [
        {
          label: 'หัวข้อคู่มือ',
          value: `${filteredSections.length} หัวข้อ`,
          tone: 'blue',
        },
        {
          label: 'ขั้นตอนปฏิบัติทั้งหมด',
          value: `${totalSteps} ขั้นตอน`,
          tone: 'slate',
        },
        {
          label: 'คำถามที่พบบ่อย (FAQ)',
          value: `${filteredFaqs.length} ข้อ`,
          tone: 'green',
        },
      ],
      summaryTitle: `${activeGuide.roleTitle} — สิ่งที่ทำได้ในสิทธิ์นี้`,
      summaryPoints: normalizedQuery ? undefined : activeGuide.summaryPoints,
      quickStart: normalizedQuery ? undefined : activeGuide.quickStart,
      sections: filteredSections,
      permissionMatrix: normalizedQuery ? undefined : ROLE_PERMISSION_MATRIX,
      faqs: filteredFaqs,
      emptyMessage: 'ไม่พบหัวข้อคู่มือที่ตรงกับคำค้นหา',
      footerNote: `เอกสารคู่มือการใช้งานระบบ SiamIT Stock (${ROLE_DISPLAY_LABELS[selectedAudience]})`,
    });

    showToast(
      opened
        ? 'เปิดหน้าต่างสำหรับพิมพ์ / บันทึกเป็น PDF แล้ว'
        : 'กรุณาอนุญาตป๊อปอัปเพื่อส่งออกเป็น PDF',
    );
  };

  const manualMain = (
    <main className="manual-page">
      {/* Hero Banner */}
      <section className="manual-hero" aria-labelledby="manual-hero-title">
        <div className="manual-hero__top">
          <div className="manual-hero__intro">
            <div className="manual-hero__icon-badge" aria-hidden="true">
              <BookBadgeIcon />
            </div>
            <div className="manual-hero__heading">
              <div className="manual-hero__badge-row">
                <span
                  className={`manual-role-pill manual-role-pill--${currentUserRole}`}
                >
                  สิทธิ์ของคุณ: {ROLE_DISPLAY_LABELS[currentUserRole]}
                </span>
                <span className="manual-auto-pill">
                  พร้อมใช้งานทุกบัญชีและผู้ใช้ใหม่
                </span>
              </div>
              <h1 id="manual-hero-title" className="manual-hero__title">
                คู่มือการใช้งาน SiamIT Stock
              </h1>
              <p className="manual-hero__subtitle">{activeGuide.roleSubtitle}</p>
            </div>
          </div>

          <div className="manual-hero__actions">
            <ExportDropdown
              onExportText={handleOpenTextExport}
              onExportExcel={() => handleExport('xls')}
              onExportPdf={() => handleExport('pdf')}
              closeSignal={selectedAudience}
            />
          </div>
        </div>

        {/* Search Input */}
        <div className="manual-search">
          <span className="manual-search__icon" aria-hidden="true">
            <SearchIcon />
          </span>
          <input
            type="search"
            className="manual-search__input"
            placeholder="ค้นหาวิธีใช้งาน เช่น รับเข้าคลัง, ขอสินค้า, ซ่อนสินค้า, ส่งออก PDF, เปลี่ยนรหัสผ่าน..."
            aria-label="ค้นหาหัวข้อในคู่มือการใช้งาน"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="manual-search__clear"
              onClick={() => setSearchQuery('')}
              aria-label="ล้างคำค้นหา"
            >
              ✕
            </button>
          )}
        </div>

        {/* Admin Role Switcher (allows Admin to view guides for all roles) */}
        {canSwitchRoles && (
          <div
            className="manual-role-tabs"
            role="tablist"
            aria-label="เลือกดูคู่มือตามสิทธิ์ผู้ใช้งาน"
          >
            {ROLE_ORDER.map((roleKey) => {
              const guide = AUDIENCE_GUIDES[roleKey];
              const isSelected = selectedAudience === roleKey;
              return (
                <button
                  key={roleKey}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`manual-role-tab ${
                    isSelected ? 'manual-role-tab--active' : ''
                  }`}
                  onClick={() => handleSwitchAudience(roleKey)}
                >
                  <span>{guide.tabLabel}</span>
                  {roleKey === currentUserRole && (
                    <span className="manual-role-tab__mine">คุณ</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Role Summary & Quick-Start Workflow (hidden while actively searching) */}
      {!normalizedQuery && (
        <>
          <section
            className="manual-summary-card"
            aria-labelledby="manual-summary-title"
          >
            <h2 id="manual-summary-title" className="manual-card-heading">
              {activeGuide.roleTitle} — สิ่งที่ทำได้ในสิทธิ์นี้
            </h2>
            <ul className="manual-summary-list">
              {activeGuide.summaryPoints.map((point) => (
                <li key={point} className="manual-summary-list__item">
                  <span className="manual-summary-list__dot" aria-hidden="true">
                    ✓
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>

          <section
            className="manual-quickstart"
            aria-labelledby="manual-quickstart-title"
          >
            <div className="manual-section-header">
              <h2 id="manual-quickstart-title" className="manual-section-title">
                เริ่มต้นใช้งานใน 4 ขั้นตอน
              </h2>
              <span className="manual-section-hint">
                ลำดับการทำงานประจำวันสำหรับ{activeGuide.tabLabel}
              </span>
            </div>

            <div className="manual-quickstart-grid">
              {activeGuide.quickStart.map((step) => {
                const clickable = canUserVisitRoute(
                  currentUserRole,
                  step.routePath,
                );
                return (
                  <article
                    key={step.number}
                    className={`manual-qs-card ${
                      clickable ? 'manual-qs-card--clickable' : ''
                    }`}
                    onClick={
                      clickable && step.routePath
                        ? () => navigate(step.routePath!)
                        : undefined
                    }
                  >
                    <span className="manual-qs-card__num">{step.number}</span>
                    <h3 className="manual-qs-card__title">{step.title}</h3>
                    <p className="manual-qs-card__desc">{step.description}</p>
                    {clickable && step.routePath && (
                      <span className="manual-qs-card__go">
                        ไปยังหน้านี้ <ArrowRightIcon />
                      </span>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* Detailed Feature Guides */}
      <section className="manual-guides" aria-labelledby="manual-guides-title">
        <div className="manual-guides__bar">
          <div>
            <h2 id="manual-guides-title" className="manual-section-title">
              คู่มือการใช้งานแต่ละเมนู
            </h2>
            <p className="manual-section-hint">
              {normalizedQuery
                ? `พบ ${filteredSections.length} หัวข้อ และ ${filteredFaqs.length} คำถามที่ตรงกับ "${searchQuery.trim()}"`
                : 'แตะที่หัวข้อเพื่อดูขั้นตอนการใช้งานโดยละเอียด'}
            </p>
          </div>

          {filteredSections.length > 0 && (
            <button
              type="button"
              className="manual-expand-btn"
              onClick={handleToggleExpandAll}
            >
              {allExpanded ? 'ย่อทั้งหมด' : 'ขยายทั้งหมด'}
            </button>
          )}
        </div>

        {/* Quick-Jump Chips */}
        {!normalizedQuery && filteredSections.length > 1 && (
          <div className="manual-toc" role="navigation" aria-label="สารบัญทางลัด">
            {filteredSections.map((section) => (
              <button
                key={section.id}
                type="button"
                className="manual-toc__chip"
                onClick={() => handleJumpToSection(section.id)}
              >
                {section.title}
              </button>
            ))}
          </div>
        )}

        {filteredSections.length === 0 ? (
          <div className="manual-empty">
            <p className="manual-empty__title">ไม่พบหัวข้อที่ตรงกับคำค้นหา</p>
            <p className="manual-empty__desc">
              ลองค้นหาด้วยคำสั้นลง เช่น &ldquo;สินค้า&rdquo;, &ldquo;คำขอ&rdquo;,
              &ldquo;รับเข้าคลัง&rdquo;, &ldquo;รหัสผ่าน&rdquo; หรือ &ldquo;รายงาน&rdquo;
            </p>
            <button
              type="button"
              className="manual-empty__btn"
              onClick={() => setSearchQuery('')}
            >
              แสดงหัวข้อทั้งหมด
            </button>
          </div>
        ) : (
          <div className="manual-accordion-list">
            {filteredSections.map((section) => {
              const isOpen =
                Boolean(normalizedQuery) || openSectionIds.includes(section.id);
              const showRouteLink = canUserVisitRoute(
                currentUserRole,
                section.routePath,
              );

              return (
                <article
                  key={section.id}
                  id={`manual-section-${section.id}`}
                  className={`manual-acc-card ${
                    isOpen ? 'manual-acc-card--open' : ''
                  }`}
                >
                  <button
                    type="button"
                    className="manual-acc-card__trigger"
                    onClick={() => handleToggleSection(section.id)}
                    aria-expanded={isOpen}
                  >
                    <span
                      className={`manual-acc-card__icon manual-acc-card__icon--${section.icon}`}
                      aria-hidden="true"
                    >
                      <SectionIcon icon={section.icon} />
                    </span>

                    <span className="manual-acc-card__titles">
                      <span className="manual-acc-card__title-row">
                        <strong className="manual-acc-card__title">
                          {section.title}
                        </strong>
                        {section.badge && (
                          <span className="manual-acc-card__badge">
                            {section.badge}
                          </span>
                        )}
                      </span>
                      <span className="manual-acc-card__subtitle">
                        {section.subtitle}
                      </span>
                    </span>

                    <ChevronIcon open={isOpen} />
                  </button>

                  {isOpen && (
                    <div className="manual-acc-card__body">
                      {/* Visual status badge legend inside stock-status-guide */}
                      {section.id === 'stock-status-guide' && (
                        <div
                          className="manual-status-legend"
                          aria-label="ตัวอย่างป้ายสถานะสินค้า"
                        >
                          <div className="manual-status-item manual-status-item--in_stock">
                            <span className="manual-status-pill manual-status-pill--in_stock">
                              มีพอ / ปกติ
                            </span>
                            <span>จำนวนคงเหลือมากกว่าขั้นต่ำ พร้อมใช้งาน</span>
                          </div>
                          <div className="manual-status-item manual-status-item--low">
                            <span className="manual-status-pill manual-status-pill--low">
                              ใกล้หมด
                            </span>
                            <span>คงเหลือน้อยกว่าหรือเท่ากับขั้นต่ำ ควรเตรียมสั่งซื้อ</span>
                          </div>
                          <div className="manual-status-item manual-status-item--out">
                            <span className="manual-status-pill manual-status-pill--out">
                              หมด
                            </span>
                            <span>คงเหลือ 0 ต้องเติมสินค้าโดยด่วน</span>
                          </div>
                        </div>
                      )}

                      <ol className="manual-step-list">
                        {section.steps.map((step, index) => (
                          <li key={step.title} className="manual-step-item">
                            <span className="manual-step-item__num">
                              {index + 1}
                            </span>
                            <div className="manual-step-item__content">
                              <h3 className="manual-step-item__title">
                                {step.title}
                              </h3>
                              <p className="manual-step-item__detail">
                                {step.detail}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ol>

                      {section.tips && section.tips.length > 0 && (
                        <div className="manual-tips-box">
                          <div className="manual-tips-box__head">
                            <LightbulbIcon />
                            <span>เคล็ดลับการใช้งาน</span>
                          </div>
                          <ul>
                            {section.tips.map((tip) => (
                              <li key={tip}>{tip}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {showRouteLink && section.routePath && (
                        <div className="manual-acc-card__footer">
                          <button
                            type="button"
                            className="manual-goto-btn"
                            onClick={() => navigate(section.routePath!)}
                          >
                            <span>{section.routeLabel || 'เปิดหน้านี้'}</span>
                            <ArrowRightIcon />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Role Permissions Comparison Table */}
      {!normalizedQuery && (
        <section
          className="manual-matrix-card"
          aria-labelledby="manual-matrix-title"
        >
          <div className="manual-section-header">
            <h2 id="manual-matrix-title" className="manual-card-heading">
              ตารางเปรียบเทียบสิทธิ์การใช้งานทั้ง 3 ระดับ
            </h2>
            <span className="manual-section-hint">
              เปรียบเทียบหน้าที่ระหว่างพนักงานทั่วไป พนักงานรับมอบหมาย และผู้ดูแลระบบ
            </span>
          </div>

          <div className="manual-matrix-scroll">
            <table className="manual-matrix-table">
              <thead>
                <tr>
                  <th>ความสามารถในระบบ</th>
                  <th
                    className={
                      currentUserRole === 'user' ? 'manual-matrix-col--mine' : ''
                    }
                  >
                    พนักงานทั่วไป
                    {currentUserRole === 'user' && (
                      <span className="manual-matrix-mine-tag">คุณ</span>
                    )}
                  </th>
                  <th
                    className={
                      currentUserRole === 'staff' ? 'manual-matrix-col--mine' : ''
                    }
                  >
                    พนักงานรับมอบหมาย
                    {currentUserRole === 'staff' && (
                      <span className="manual-matrix-mine-tag">คุณ</span>
                    )}
                  </th>
                  <th
                    className={
                      currentUserRole === 'admin' ? 'manual-matrix-col--mine' : ''
                    }
                  >
                    ผู้ดูแลระบบ
                    {currentUserRole === 'admin' && (
                      <span className="manual-matrix-mine-tag">คุณ</span>
                    )}
                  </th>
                </tr>
              </thead>
              <tbody>
                {ROLE_PERMISSION_MATRIX.map((row) => (
                  <tr key={row.feature}>
                    <td>{row.feature}</td>
                    <td
                      className={`manual-matrix-cell ${
                        row.user === '—'
                          ? 'manual-matrix-cell--no'
                          : 'manual-matrix-cell--yes'
                      } ${currentUserRole === 'user' ? 'manual-matrix-col--mine' : ''}`}
                    >
                      {row.user}
                    </td>
                    <td
                      className={`manual-matrix-cell ${
                        row.staff === '—'
                          ? 'manual-matrix-cell--no'
                          : 'manual-matrix-cell--yes'
                      } ${currentUserRole === 'staff' ? 'manual-matrix-col--mine' : ''}`}
                    >
                      {row.staff}
                    </td>
                    <td
                      className={`manual-matrix-cell ${
                        row.admin === '—'
                          ? 'manual-matrix-cell--no'
                          : 'manual-matrix-cell--yes'
                      } ${currentUserRole === 'admin' ? 'manual-matrix-col--mine' : ''}`}
                    >
                      {row.admin}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* FAQ Section */}
      {filteredFaqs.length > 0 && (
        <section className="manual-faq" aria-labelledby="manual-faq-title">
          <div className="manual-section-header">
            <h2 id="manual-faq-title" className="manual-section-title">
              คำถามที่พบบ่อย (FAQ)
            </h2>
            <span className="manual-section-hint">
              คำตอบด่วนสำหรับการใช้งานและการแก้ปัญหาเบื้องต้น
            </span>
          </div>

          <div className="manual-faq-list">
            {filteredFaqs.map((faq) => {
              const isOpen =
                Boolean(normalizedQuery) || openFaqIds.includes(faq.id);
              return (
                <article
                  key={faq.id}
                  className={`manual-faq-item ${
                    isOpen ? 'manual-faq-item--open' : ''
                  }`}
                >
                  <button
                    type="button"
                    className="manual-faq-item__trigger"
                    onClick={() => handleToggleFaq(faq.id)}
                    aria-expanded={isOpen}
                  >
                    <span className="manual-faq-item__q">{faq.question}</span>
                    <ChevronIcon open={isOpen} />
                  </button>
                  {isOpen && (
                    <div className="manual-faq-item__body">
                      <p>{faq.answer}</p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );

  const exportOverlays = (
    <>
      <TextReportModal
        report={textModal}
        copied={copiedInModal}
        onClose={() => setTextModal(null)}
        onDownload={handleDownloadTxtFromModal}
        onCopy={() => void handleCopyFromModal()}
      />

      {toastMessage && (
        <div className="admin-reports-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </>
  );

  if (isAdminLayout) {
    return (
      <>
        <AdminLayout>{manualMain}</AdminLayout>
        {exportOverlays}
      </>
    );
  }

  return (
    <>
      <UserLayout
        urgentItems={headerNotif.urgentItems}
        badgeCount={headerNotif.outCount}
        onSelectNotification={(item) =>
          navigate(
            user?.role === 'user'
              ? '/user/products'
              : `/user/products/${item.id}/status`,
          )
        }
      >
        <div className="user-shell__container">{manualMain}</div>
      </UserLayout>
      {exportOverlays}
    </>
  );
}
