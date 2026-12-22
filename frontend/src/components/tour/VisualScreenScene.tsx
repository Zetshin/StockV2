import { useId } from 'react';
import type { TourHotspot, TourSceneKey, TourStep } from '../../data/tourMissions';
import './VisualScreenScene.css';

interface VisualScreenSceneProps {
  sceneKey: TourSceneKey;
  mode?: 'thumbnail' | 'interactive';
  activeHotspot?: TourHotspot;
  calloutLabel?: string;
  steps?: TourStep[];
  activeStepIndex?: number;
  onSelectStep?: (index: number) => void;
}

const W = 640;
const H = 380;

interface NavItemDef {
  label: string;
  active?: boolean;
  badge?: { text: string; color: string; bg: string };
}

function getSidebarItems(sceneKey: TourSceneKey): {
  roleLabel: string;
  items: NavItemDef[];
} {
  const isAdminScene =
    sceneKey.startsWith('admin-') || sceneKey === 'common-basics';

  if (isAdminScene) {
    return {
      roleLabel: 'Admin',
      items: [
        {
          label: 'ภาพรวม',
          active: sceneKey === 'admin-overview' || sceneKey === 'common-basics',
          badge: { text: '4', color: '#dc2626', bg: '#fee2e2' },
        },
        { label: 'สินค้า', active: sceneKey === 'admin-products' },
        {
          label: 'คำขอสินค้า',
          active: sceneKey === 'admin-requests',
          badge: { text: '2', color: '#ffffff', bg: '#122b58' },
        },
        {
          label: 'รับเข้าคลัง',
          active: sceneKey === 'admin-receive',
          badge: { text: '5', color: '#15803d', bg: '#dcfce7' },
        },
        { label: 'จัดการพนักงาน', active: sceneKey === 'admin-users' },
        {
          label: 'รายงานสรุป',
          active:
            sceneKey === 'admin-reports' || sceneKey === 'admin-reports-products',
        },
        { label: 'คู่มือการใช้งาน' },
      ],
    };
  }

  const isStaff = sceneKey === 'staff-products' || sceneKey === 'staff-receive';
  return {
    roleLabel: isStaff ? 'Staff' : 'User',
    items: [
      {
        label: 'สินค้า',
        active: sceneKey === 'user-products' || sceneKey === 'staff-products',
      },
      ...(isStaff
        ? [
            {
              label: 'รับเข้าคลัง',
              active: sceneKey === 'staff-receive',
              badge: { text: '3', color: '#15803d', bg: '#dcfce7' },
            },
          ]
        : []),
      {
        label: 'คำขอสินค้า',
        active: sceneKey === 'user-requests' || sceneKey === 'user-requests-mine',
      },
      { label: 'ประวัติ', active: sceneKey === 'user-history' },
      { label: 'คู่มือการใช้งาน' },
    ],
  };
}

function AppShellIllustration({ sceneKey }: { sceneKey: TourSceneKey }) {
  const { roleLabel, items } = getSidebarItems(sceneKey);

  return (
    <g>
      {/* Page Background */}
      <rect x="0" y="0" width={W} height={H} fill="#edf3fc" />

      {/* Left Sidebar */}
      <rect x="0" y="0" width="146" height={H} fill="#ffffff" />
      <line x1="146" y1="0" x2="146" y2={H} stroke="#dce6f4" strokeWidth="1" />

      {/* Sidebar Brand */}
      <rect x="12" y="13" width="26" height="16" rx="4" fill="#122b58" />
      <text x="25" y="24" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="800">
        SIT
      </text>
      <text x="44" y="21" fill="#0b224b" fontSize="9.5" fontWeight="800">
        SiamIT Stock
      </text>
      <rect x="108" y="13" width="30" height="12" rx="6" fill="#dbeafe" />
      <text x="123" y="21.5" textAnchor="middle" fill="#1d4ed8" fontSize="6.8" fontWeight="700">
        {roleLabel}
      </text>
      <line x1="12" y1="39" x2="134" y2="39" stroke="#eef2f7" strokeWidth="1" />

      {/* Sidebar Menu Items */}
      {items.map((item, idx) => {
        const y = 52 + idx * 32;
        return (
          <g key={item.label}>
            {item.active && (
              <>
                <rect x="8" y={y} width="130" height="26" rx="8" fill="#eff6ff" />
                <rect x="8" y={y + 5} width="3" height="16" rx="1.5" fill="#2563eb" />
              </>
            )}
            <circle
              cx="23"
              cy={y + 13}
              r="4.5"
              fill={item.active ? '#2563eb' : '#cbd5e1'}
            />
            <text
              x="34"
              y={y + 16.5}
              fill={item.active ? '#1d4ed8' : '#475569'}
              fontSize="9.2"
              fontWeight={item.active ? '700' : '600'}
            >
              {item.label}
            </text>
            {item.badge && (
              <>
                <rect
                  x="114"
                  y={y + 6}
                  width="18"
                  height="14"
                  rx="7"
                  fill={item.badge.bg}
                />
                <text
                  x="123"
                  y={y + 15.5}
                  textAnchor="middle"
                  fill={item.badge.color}
                  fontSize="7.5"
                  fontWeight="800"
                >
                  {item.badge.text}
                </text>
              </>
            )}
          </g>
        );
      })}

      {/* Top Header Bar */}
      <rect x="146" y="0" width={W - 146} height="44" fill="#ffffff" />
      <line x1="146" y1="44" x2={W} y2="44" stroke="#dce6f4" strokeWidth="1" />

      {/* Hamburger toggle */}
      <rect x="160" y="11" width="24" height="22" rx="6" fill="#f8fafc" stroke="#dbe5f2" />
      <line x1="166" y1="18" x2="178" y2="18" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="166" y1="22" x2="178" y2="22" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="166" y1="26" x2="178" y2="26" stroke="#475569" strokeWidth="1.6" strokeLinecap="round" />

      {/* Profile Pill */}
      <rect x="424" y="8" width="100" height="28" rx="14" fill="#f8fafd" stroke="#e2e8f0" />
      <circle cx="439" cy="22" r="9" fill="#dbeafe" />
      <circle cx="439" cy="19.5" r="3" fill="#1d4ed8" />
      <path d="M433 27.5C434.5 24.5 443.5 24.5 445 27.5" fill="#1d4ed8" />
      <text x="454" y="25" fill="#0f172a" fontSize="8.8" fontWeight="700">
        ผู้ใช้งาน ▾
      </text>

      {/* Theme Toggle Icon */}
      <rect x="534" y="9" width="28" height="26" rx="8" fill="#f1f5f9" stroke="#dbe5f2" />
      <path
        d="M551 17.5A5.5 5.5 0 1 1 545.5 26a4.4 4.4 0 0 0 5.5-8.5Z"
        fill="#f59e0b"
      />

      {/* Notification Bell + Red Badge */}
      <rect x="572" y="9" width="32" height="26" rx="8" fill="#eff6ff" stroke="#bfdbfe" />
      <path
        d="M588 15a4.5 4.5 0 0 0-4.5 4.5c0 3.2-1.5 4.5-1.5 4.5h12s-1.5-1.3-1.5-4.5A4.5 4.5 0 0 0 588 15Z"
        fill="#1d4ed8"
      />
      <circle cx="588" cy="26.5" r="1.5" fill="#1d4ed8" />
      <circle cx="598" cy="13" r="6" fill="#dc2626" />
      <text x="598" y="15.8" textAnchor="middle" fill="#ffffff" fontSize="7.2" fontWeight="800">
        3
      </text>
    </g>
  );
}

function SceneBody({ sceneKey }: { sceneKey: TourSceneKey }) {
  switch (sceneKey) {
    case 'admin-overview':
    case 'common-basics':
      return (
        <g>
          {/* Top 3 KPI Cards */}
          {[
            { x: 166, title: 'สินค้าทั้งหมด', val: '28', color: '#1d4ed8', bg: '#eff6ff', active: true },
            { x: 316, title: 'ปกติ', val: '22', color: '#15803d', bg: '#dcfce7', active: false },
            { x: 466, title: 'ต้องเติม', val: '6', color: '#dc2626', bg: '#fee2e2', active: false },
          ].map((kpi) => (
            <g key={kpi.title}>
              <rect
                x={kpi.x}
                y="60"
                width="140"
                height="68"
                rx="12"
                fill="#ffffff"
                stroke={kpi.active ? '#2563eb' : '#dbe6f4'}
                strokeWidth={kpi.active ? '1.8' : '1'}
              />
              <rect x={kpi.x + 12} y="70" width="22" height="22" rx="7" fill={kpi.bg} />
              <circle cx={kpi.x + 23} cy="81" r="4.5" fill={kpi.color} />
              <text x={kpi.x + 42} y="88" fill={kpi.color} fontSize="19" fontWeight="800">
                {kpi.val}
              </text>
              <text x={kpi.x + 12} y="114" fill="#475569" fontSize="9.2" fontWeight="700">
                {kpi.title}
              </text>
            </g>
          ))}

          {/* Left Card: Donut Chart */}
          <rect x="166" y="142" width="214" height="118" rx="13" fill="#ffffff" stroke="#dbe6f4" />
          <text x="180" y="162" fill="#0b224b" fontSize="10" fontWeight="800">
            สถานะสต๊อก
          </text>
          <circle cx="222" cy="208" r="31" fill="none" stroke="#e2e8f0" strokeWidth="10" />
          <circle
            cx="222"
            cy="208"
            r="31"
            fill="none"
            stroke="#16a34a"
            strokeWidth="10"
            strokeDasharray="138 58"
            transform="rotate(-90 222 208)"
          />
          <circle
            cx="222"
            cy="208"
            r="31"
            fill="none"
            stroke="#eab308"
            strokeWidth="10"
            strokeDasharray="34 162"
            strokeDashoffset="-138"
            transform="rotate(-90 222 208)"
          />
          <circle
            cx="222"
            cy="208"
            r="31"
            fill="none"
            stroke="#dc2626"
            strokeWidth="10"
            strokeDasharray="23 173"
            strokeDashoffset="-172"
            transform="rotate(-90 222 208)"
          />
          <text x="222" y="207" textAnchor="middle" fill="#0b224b" fontSize="13" fontWeight="800">
            79%
          </text>
          <text x="222" y="218" textAnchor="middle" fill="#64748b" fontSize="7.5" fontWeight="600">
            ปกติ
          </text>

          {/* Donut Legend */}
          {[
            { y: 184, color: '#16a34a', label: 'ปกติ', count: '22' },
            { y: 206, color: '#eab308', label: 'ใกล้หมด', count: '4' },
            { y: 228, color: '#dc2626', label: 'หมด', count: '2' },
          ].map((row) => (
            <g key={row.label}>
              <rect x="272" y={row.y - 10} width="94" height="17" rx="5" fill="#f8fafd" />
              <circle cx="282" cy={row.y - 1.5} r="3.5" fill={row.color} />
              <text x="291" y={row.y + 1.5} fill="#334155" fontSize="8.5" fontWeight="600">
                {row.label}
              </text>
              <text x="358" y={row.y + 1.5} textAnchor="end" fill="#0f172a" fontSize="8.8" fontWeight="800">
                {row.count}
              </text>
            </g>
          ))}

          {/* Right Card: Category Summary */}
          <rect x="394" y="142" width="212" height="118" rx="13" fill="#ffffff" stroke="#dbe6f4" />
          <text x="408" y="162" fill="#0b224b" fontSize="10" fontWeight="800">
            สรุปตามหมวดหมู่
          </text>
          {[
            { y: 176, name: 'เครื่องดื่ม', pct: 65, alert: true, stat: 'ต้องเติม 3' },
            { y: 203, name: 'ของใช้สำนักงาน', pct: 84, alert: true, stat: 'ต้องเติม 2' },
            { y: 230, name: 'ขนมและอาหาร', pct: 100, alert: false, stat: 'ครบ 100%' },
          ].map((cat) => (
            <g key={cat.name}>
              <text x="408" y={cat.y + 6} fill="#334155" fontSize="8.3" fontWeight="700">
                {cat.name}
              </text>
              <text
                x="592"
                y={cat.y + 6}
                textAnchor="end"
                fill={cat.alert ? '#dc2626' : '#15803d'}
                fontSize="7.6"
                fontWeight="700"
              >
                {cat.stat}
              </text>
              <rect x="408" y={cat.y + 11} width="184" height="6" rx="3" fill="#e2e8f0" />
              <rect
                x="408"
                y={cat.y + 11}
                width={(184 * cat.pct) / 100}
                height="6"
                rx="3"
                fill={cat.alert ? '#f59e0b' : '#16a34a'}
              />
            </g>
          ))}

          {/* Bottom Urgent Products */}
          {[
            { y: 274, name: 'น้ำดื่ม 600 มล.', meta: 'เหลือ 0 แพ็ค · ขั้นต่ำ 5 แพ็ค', pill: 'หมด', pBg: '#fee2e2', pCol: '#dc2626', border: '#fecaca' },
            { y: 318, name: 'กระดาษทิชชู่กล่อง', meta: 'เหลือ 2 กล่อง · ขั้นต่ำ 5 กล่อง', pill: 'ใกล้หมด', pBg: '#fef3c7', pCol: '#b45309', border: '#fde68a' },
          ].map((prod) => (
            <g key={prod.name}>
              <rect x="166" y={prod.y} width="440" height="38" rx="10" fill="#ffffff" stroke={prod.border} />
              <text x="180" y={prod.y + 16} fill="#0f172a" fontSize="9.5" fontWeight="800">
                {prod.name}
              </text>
              <text x="180" y={prod.y + 30} fill="#64748b" fontSize="7.8">
                {prod.meta}
              </text>
              <rect x="546" y={prod.y + 9} width="48" height="20" rx="10" fill={prod.pBg} />
              <text x="570" y={prod.y + 22} textAnchor="middle" fill={prod.pCol} fontSize="8" fontWeight="800">
                {prod.pill}
              </text>
            </g>
          ))}
        </g>
      );

    case 'admin-products':
    case 'staff-products':
    case 'user-products': {
      const canManage = sceneKey !== 'user-products';
      return (
        <g>
          {/* Restock Summary Card */}
          <rect
            x="166"
            y="58"
            width={canManage ? 270 : 440}
            height="50"
            rx="12"
            fill="#ffffff"
            stroke="#dbe6f4"
          />
          <text x="184" y="92" fill="#dc2626" fontSize="22" fontWeight="800">
            6
          </text>
          <text x="212" y="79" fill="#0b224b" fontSize="9.8" fontWeight="800">
            รายการที่ต้องเติม
          </text>
          <text x="212" y="95" fill="#64748b" fontSize="7.8">
            หมด 2 · ใกล้หมด 4 · ทั้งหมด 28 รายการ
          </text>

          {/* Add New Product CTA (Admin/Staff only) */}
          {canManage && (
            <>
              <rect x="448" y="60" width="158" height="46" rx="12" fill="#122b58" />
              <text x="527" y="87" textAnchor="middle" fill="#ffffff" fontSize="10.2" fontWeight="800">
                + เพิ่มสินค้าใหม่
              </text>
            </>
          )}

          {/* Search + Category + Status + Hide Toolbar */}
          <rect x="166" y="120" width="170" height="30" rx="9" fill="#ffffff" stroke="#d7e2f1" />
          <text x="178" y="138" fill="#94a3b8" fontSize="8.6">
            ค้นหาสินค้า...
          </text>
          <rect x="344" y="120" width="76" height="30" rx="9" fill="#ffffff" stroke="#d7e2f1" />
          <text x="382" y="138" textAnchor="middle" fill="#334155" fontSize="8.2" fontWeight="700">
            ทุกหมวด ▾
          </text>
          <rect x="426" y="120" width="74" height="30" rx="9" fill="#ffffff" stroke="#d7e2f1" />
          <text x="463" y="138" textAnchor="middle" fill="#334155" fontSize="8.2" fontWeight="700">
            สถานะ ▾
          </text>
          {canManage && (
            <g>
              <rect x="508" y="120" width="98" height="30" rx="9" fill="#f1f5f9" stroke="#cbd5e1" />
              <text x="557" y="138" textAnchor="middle" fill="#334155" fontSize="8.2" fontWeight="700">
                ไม่ใช้งาน
              </text>
            </g>
          )}

          {/* Product Cards Grid */}
          {[
            {
              x: 166,
              name: 'กาแฟซอง 3in1',
              qty: '2',
              unit: 'แพ็ค',
              pill: 'ใกล้หมด',
              pBg: '#fef3c7',
              pCol: '#b45309',
              delta: '+5',
              isQty: true,
            },
            {
              x: 392,
              name: 'กระดาษทิชชู่',
              qty: 'หมด',
              unit: '',
              pill: 'หมด',
              pBg: '#fee2e2',
              pCol: '#dc2626',
              delta: '',
              isQty: false,
            },
          ].map((card) => (
            <g key={card.name}>
              <rect x={card.x} y="166" width="214" height="176" rx="14" fill="#ffffff" stroke="#dbe6f4" />
              {/* Product Photo Thumbnail */}
              <rect x={card.x + 12} y="176" width="24" height="24" rx="6" fill="#eff6ff" stroke="#bfdbfe" />
              <circle cx={card.x + 20} cy="184" r="2.2" fill="#3b82f6" />
              <path d={`M ${card.x + 15} 196 L ${card.x + 22} 189 L ${card.x + 27} 193 L ${card.x + 33} 187 L ${card.x + 33} 196 Z`} fill="#93c5fd" />
              <text x={card.x + 42} y="191" fill="#0f172a" fontSize="10.2" fontWeight="800">
                {card.name}
              </text>
              <rect x={card.x + 150} y="175" width="50" height="20" rx="10" fill={card.pBg} />
              <text x={card.x + 175} y="188" textAnchor="middle" fill={card.pCol} fontSize="8" fontWeight="800">
                {card.pill}
              </text>

              {/* Stock pill */}
              <rect x={card.x + 14} y="202" width="186" height="28" rx="8" fill="#f8fafd" stroke="#e2e8f0" />
              <text x={card.x + 24} y="220" fill="#334155" fontSize="8.6" fontWeight="700">
                {card.isQty ? `คงเหลือ ${card.qty} → 7 ${card.unit}` : 'สถานะ: หมด · ของใช้'}
              </text>

              {canManage ? (
                <>
                  <text x={card.x + 168} y="247" textAnchor="end" fill="#2563eb" fontSize="8" fontWeight="700">
                    สถานะ · แก้ไข
                  </text>
                  {card.isQty ? (
                    <g>
                      <rect x={card.x + 14} y="264" width="32" height="32" rx="8" fill="#f1f5f9" />
                      <text x={card.x + 30} y="285" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="800">
                        −
                      </text>
                      <rect x={card.x + 52} y="264" width="46" height="32" rx="8" fill="#f0fdf4" stroke="#86efac" />
                      <text x={card.x + 75} y="284" textAnchor="middle" fill="#15803d" fontSize="11" fontWeight="800">
                        {card.delta}
                      </text>
                      <rect x={card.x + 104} y="264" width="32" height="32" rx="8" fill="#f1f5f9" />
                      <text x={card.x + 120} y="285" textAnchor="middle" fill="#0f172a" fontSize="14" fontWeight="800">
                        +
                      </text>
                      <rect x={card.x + 142} y="264" width="58" height="32" rx="8" fill="#122b58" />
                      <text x={card.x + 171} y="283" textAnchor="middle" fill="#ffffff" fontSize="8.2" fontWeight="800">
                        บันทึกยอด
                      </text>
                    </g>
                  ) : (
                    <g>
                      {[
                        { dx: 14, label: 'มีพอ', bg: '#f1f5f9', col: '#475569' },
                        { dx: 78, label: 'ใกล้หมด', bg: '#f1f5f9', col: '#475569' },
                        { dx: 142, label: 'หมด', bg: '#dc2626', col: '#ffffff' },
                      ].map((opt) => (
                        <g key={opt.label}>
                          <rect x={card.x + opt.dx} y="266" width="58" height="28" rx="8" fill={opt.bg} />
                          <text
                            x={card.x + opt.dx + 29}
                            y="283"
                            textAnchor="middle"
                            fill={opt.col}
                            fontSize="8.2"
                            fontWeight="800"
                          >
                            {opt.label}
                          </text>
                        </g>
                      ))}
                    </g>
                  )}
                </>
              ) : (
                <g>
                  <rect x={card.x + 14} y="258" width="186" height="36" rx="9" fill="#f8fafd" />
                  <text x={card.x + 26} y="280" fill="#475569" fontSize="8.8" fontWeight="700">
                    {card.isQty ? 'คงเหลือล่าสุด: 2 แพ็ค' : 'สถานะคลัง: หมดสต๊อก'}
                  </text>
                </g>
              )}
            </g>
          ))}
        </g>
      );
    }

    case 'admin-requests':
      return (
        <g>
          {/* Top Search & Tabs */}
          <rect x="166" y="60" width="210" height="34" rx="10" fill="#ffffff" stroke="#d7e2f1" />
          <text x="180" y="81" fill="#94a3b8" fontSize="8.6">
            ค้นหาชื่อพนักงาน หรือสินค้า...
          </text>
          <rect x="388" y="60" width="106" height="34" rx="10" fill="#122b58" />
          <text x="441" y="81" textAnchor="middle" fill="#ffffff" fontSize="8.8" fontWeight="800">
            คำขอสินค้า (2)
          </text>
          <rect x="500" y="60" width="106" height="34" rx="10" fill="#ffffff" stroke="#d7e2f1" />
          <text x="553" y="81" textAnchor="middle" fill="#475569" fontSize="8.6" fontWeight="700">
            ประวัติคำขอ (12)
          </text>

          {/* Pending Request Cards */}
          {[
            { y: 112, user: 'สมชาย ใจดี', title: 'ชาเขียวขวด 500 มล. + 2 รายการ', note: 'สำหรับห้องประชุมชั้น 3' },
            { y: 234, user: 'วิภาดา สุขใจ', title: 'ปากกาไวท์บอร์ด (สีน้ำเงิน)', note: 'สินค้าใหม่ · 1 กล่อง' },
          ].map((req) => (
            <g key={req.user}>
              <rect x="166" y={req.y} width="440" height="108" rx="14" fill="#ffffff" stroke="#dbe6f4" />
              <rect x="182" y={req.y + 14} width="64" height="18" rx="9" fill="#fef3c7" />
              <text x="214" y={req.y + 26} textAnchor="middle" fill="#b45309" fontSize="7.8" fontWeight="800">
                รอตรวจสอบ
              </text>
              <text x="256" y={req.y + 26} fill="#64748b" fontSize="8.4" fontWeight="600">
                ผู้ขอ: {req.user}
              </text>
              <text x="182" y={req.y + 50} fill="#0f172a" fontSize="10.8" fontWeight="800">
                {req.title}
              </text>
              <text x="182" y={req.y + 66} fill="#64748b" fontSize="8.4">
                หมายเหตุ: {req.note}
              </text>

              {/* Reject & Approve Buttons */}
              <rect x="406" y={req.y + 70} width="84" height="28" rx="9" fill="#fef2f2" stroke="#fecaca" />
              <text x="448" y={req.y + 88} textAnchor="middle" fill="#dc2626" fontSize="8.6" fontWeight="800">
                ✕ ปฏิเสธ
              </text>
              <rect x="498" y={req.y + 70} width="94" height="28" rx="9" fill="#16a34a" />
              <text x="545" y={req.y + 88} textAnchor="middle" fill="#ffffff" fontSize="8.6" fontWeight="800">
                ✓ อนุมัติคำขอ
              </text>
            </g>
          ))}
        </g>
      );

    case 'admin-receive':
    case 'staff-receive':
      return (
        <g>
          {/* Summary Banner with Multi-Receive Buttons */}
          <rect x="166" y="60" width="440" height="68" rx="14" fill="#ffffff" stroke="#dbe6f4" />
          <rect x="180" y="75" width="36" height="36" rx="10" fill="#dcfce7" />
          <text x="198" y="99" textAnchor="middle" fill="#15803d" fontSize="15" fontWeight="800">
            5
          </text>
          <text x="226" y="89" fill="#0b224b" fontSize="10" fontWeight="800">
            รายการรอรับเข้าคลัง
          </text>
          <text x="226" y="104" fill="#64748b" fontSize="7.8">
            กดรับเข้าคลังเมื่อของมาส่งจริง
          </text>
          <rect x="412" y="79" width="88" height="28" rx="8" fill="#fef2f2" stroke="#fecaca" />
          <text x="456" y="96" textAnchor="middle" fill="#dc2626" fontSize="7.8" fontWeight="800">
            ยกเลิกหลายรายการ
          </text>
          <rect x="506" y="79" width="88" height="28" rx="8" fill="#16a34a" />
          <text x="550" y="96" textAnchor="middle" fill="#ffffff" fontSize="7.8" fontWeight="800">
            รับเข้าหลายรายการ
          </text>

          {/* Search & Source Filter Chips */}
          <rect x="166" y="142" width="180" height="30" rx="9" fill="#ffffff" stroke="#d7e2f1" />
          <text x="178" y="160" fill="#94a3b8" fontSize="8.4">
            ค้นหาชื่อสินค้า...
          </text>
          {[
            { x: 356, w: 68, text: 'ทั้งหมด (5)', active: true },
            { x: 430, w: 80, text: 'เติมสต๊อก (3)', active: false },
            { x: 516, w: 90, text: 'คำขอพนักงาน (2)', active: false },
          ].map((chip) => (
            <g key={chip.text}>
              <rect
                x={chip.x}
                y="142"
                width={chip.w}
                height="30"
                rx="15"
                fill={chip.active ? '#122b58' : '#ffffff'}
                stroke={chip.active ? '#122b58' : '#d7e2f1'}
              />
              <text
                x={chip.x + chip.w / 2}
                y="160"
                textAnchor="middle"
                fill={chip.active ? '#ffffff' : '#475569'}
                fontSize="7.8"
                fontWeight="700"
              >
                {chip.text}
              </text>
            </g>
          ))}

          {/* Receive Table Card */}
          <rect x="166" y="186" width="440" height="168" rx="14" fill="#ffffff" stroke="#dbe6f4" />
          <rect x="166" y="186" width="440" height="28" rx="10" fill="#f8fafd" />
          <text x="182" y="204" fill="#64748b" fontSize="8.2" fontWeight="700">
            รายการสินค้า
          </text>
          <text x="590" y="204" textAnchor="end" fill="#64748b" fontSize="8.2" fontWeight="700">
            จำนวน / รับเข้าคลัง
          </text>

          {[
            { y: 222, name: 'น้ำดื่ม 600 มล.', pill: 'เติมสต๊อก', pBg: '#dbeafe', pCol: '#1d4ed8', qty: '5 แพ็ค' },
            { y: 266, name: 'ชาเขียวขวด 500 มล.', pill: 'คำขอพนักงาน', pBg: '#fef3c7', pCol: '#b45309', qty: '2 ลัง' },
            { y: 310, name: 'กระดาษทิชชู่กล่อง', pill: 'เติมสต๊อก', pBg: '#dbeafe', pCol: '#1d4ed8', qty: '6 กล่อง' },
          ].map((row) => (
            <g key={row.name}>
              <line x1="176" y1={row.y - 4} x2="596" y2={row.y - 4} stroke="#f1f5f9" />
              <text x="182" y={row.y + 13} fill="#0f172a" fontSize="9.4" fontWeight="800">
                {row.name}
              </text>
              <rect x="182" y={row.y + 19} width="58" height="14" rx="7" fill={row.pBg} />
              <text x="211" y={row.y + 29} textAnchor="middle" fill={row.pCol} fontSize="7" fontWeight="700">
                {row.pill}
              </text>
              <text x="454" y={row.y + 21} textAnchor="end" fill="#0b224b" fontSize="9" fontWeight="800">
                {row.qty}
              </text>
              <rect x="466" y={row.y + 6} width="46" height="24" rx="7" fill="#fef2f2" stroke="#fecaca" />
              <text x="489" y={row.y + 21} textAnchor="middle" fill="#dc2626" fontSize="7.6" fontWeight="700">
                ยกเลิก
              </text>
              <rect x="518" y={row.y + 6} width="74" height="24" rx="7" fill="#16a34a" />
              <text x="555" y={row.y + 21} textAnchor="middle" fill="#ffffff" fontSize="7.8" fontWeight="800">
                รับเข้าคลัง
              </text>
            </g>
          ))}
        </g>
      );

    case 'admin-users':
      return (
        <g>
          {/* Header & Add User CTA */}
          <text x="168" y="80" fill="#0b224b" fontSize="13" fontWeight="800">
            จัดการพนักงาน
          </text>
          <text x="168" y="96" fill="#64748b" fontSize="8.4">
            ผู้ใช้ทั้งหมด 8 บัญชี · เปิดใช้งาน 7 · ปิดใช้งาน 1
          </text>
          <rect x="492" y="62" width="114" height="36" rx="10" fill="#122b58" />
          <text x="549" y="84" textAnchor="middle" fill="#ffffff" fontSize="9.6" fontWeight="800">
            + เพิ่มผู้ใช้
          </text>

          {/* User Account Cards */}
          {[
            { y: 120, name: 'ธนพล วัฒนา', user: '@thanapol', role: 'พนักงานรับมอบหมาย', rBg: '#dbeafe', rCol: '#1d4ed8' },
            { y: 194, name: 'สุกัญญา มีสุข', user: '@sukanya', role: 'พนักงานทั่วไป', rBg: '#dcfce7', rCol: '#15803d' },
            { y: 268, name: 'ผู้ดูแลหลัก', user: '@admin · บัญชีปัจจุบัน', role: 'แอดมิน', rBg: '#fef3c7', rCol: '#b45309' },
          ].map((u) => (
            <g key={u.user}>
              <rect x="166" y={u.y} width="440" height="62" rx="13" fill="#ffffff" stroke="#dbe6f4" />
              <circle cx="196" cy={u.y + 31} r="16" fill="#eff6ff" />
              <text x="196" y={u.y + 35} textAnchor="middle" fill="#1d4ed8" fontSize="11" fontWeight="800">
                {u.name.charAt(0)}
              </text>
              <text x="222" y={u.y + 26} fill="#0f172a" fontSize="10.2" fontWeight="800">
                {u.name}
              </text>
              <text x="222" y={u.y + 42} fill="#64748b" fontSize="8.2">
                {u.user}
              </text>
              <rect x="416" y={u.y + 19} width="94" height="22" rx="11" fill={u.rBg} />
              <text x="463" y={u.y + 33} textAnchor="middle" fill={u.rCol} fontSize="7.8" fontWeight="800">
                {u.role}
              </text>
              <rect x="520" y={u.y + 16} width="72" height="28" rx="9" fill="#f1f5f9" stroke="#cbd5e1" />
              <text x="556" y={u.y + 33} textAnchor="middle" fill="#1e293b" fontSize="8.4" fontWeight="800">
                ⋯ จัดการ
              </text>
            </g>
          ))}
        </g>
      );

    case 'admin-reports':
      return (
        <g>
          {/* Main 3-Tab Switcher */}
          <rect x="166" y="60" width="132" height="36" rx="11" fill="#122b58" />
          <text x="232" y="82" textAnchor="middle" fill="#ffffff" fontSize="9.1" fontWeight="800">
            รายการซื้อ (5)
          </text>
          <rect x="306" y="60" width="136" height="36" rx="11" fill="#ffffff" stroke="#dbe6f4" />
          <text x="374" y="82" textAnchor="middle" fill="#475569" fontSize="9.1" fontWeight="700">
            สินค้าทั้งหมด
          </text>
          <rect x="450" y="60" width="156" height="36" rx="11" fill="#ffffff" stroke="#dbe6f4" />
          <text x="528" y="82" textAnchor="middle" fill="#475569" fontSize="9.1" fontWeight="700">
            ประวัติการเปลี่ยนแปลง
          </text>

          {/* Search + Export Dropdown */}
          <rect x="166" y="110" width="318" height="34" rx="10" fill="#ffffff" stroke="#d7e2f1" />
          <text x="180" y="131" fill="#94a3b8" fontSize="8.6">
            ค้นหาชื่อสินค้า หรือชื่อผู้ขอ...
          </text>
          <rect x="494" y="110" width="112" height="34" rx="10" fill="#122b58" />
          <text x="550" y="131" textAnchor="middle" fill="#ffffff" fontSize="9.2" fontWeight="800">
            ส่งออก ▾
          </text>

          {/* Filter Strip (Date + Staff + Clear Logs) */}
          <rect x="166" y="158" width="152" height="36" rx="10" fill="#ffffff" stroke="#dbe6f4" />
          <text x="180" y="180" fill="#334155" fontSize="8.4" fontWeight="700">
            ช่วงวันที่ (พ.ศ.) ▾
          </text>
          <rect x="328" y="158" width="156" height="36" rx="10" fill="#ffffff" stroke="#dbe6f4" />
          <text x="342" y="180" fill="#334155" fontSize="8.4" fontWeight="700">
            พนักงานทั้งหมด ▾
          </text>
          <rect x="494" y="158" width="112" height="36" rx="10" fill="#fef2f2" stroke="#fecaca" />
          <text x="550" y="180" textAnchor="middle" fill="#dc2626" fontSize="8.4" fontWeight="800">
            ล้างประวัติ
          </text>

          {/* Report Table / Log Card */}
          <rect x="166" y="208" width="440" height="148" rx="14" fill="#ffffff" stroke="#dbe6f4" />
          <rect x="166" y="208" width="440" height="30" rx="10" fill="#f8fafd" />
          <text x="182" y="227" fill="#0b224b" fontSize="8.8" fontWeight="800">
            สรุปรายการ (พร้อมส่งออก Text / Excel / PDF)
          </text>

          {[
            { y: 248, title: 'น้ำดื่ม 600 มล.', badge: 'เติมสต๊อก', detail: '5 → 10 แพ็ค (+5)', actor: 'โดย แอดมิน' },
            { y: 288, title: 'ชาเขียวขวด 500 มล.', badge: 'คำขอพนักงาน', detail: 'รับเข้าคลัง 2 ลัง', actor: 'โดย ธนพล' },
            { y: 328, title: 'กาแฟซอง 3in1', badge: 'นับสต๊อก', detail: '8 → 2 แพ็ค (−6)', actor: 'โดย ธนพล' },
          ].map((item) => (
            <g key={item.title}>
              <line x1="178" y1={item.y - 4} x2="594" y2={item.y - 4} stroke="#f1f5f9" />
              <text x="182" y={item.y + 12} fill="#0f172a" fontSize="9.2" fontWeight="800">
                {item.title}
              </text>
              <rect x="312" y={item.y + 1} width="70" height="16" rx="8" fill="#eff6ff" />
              <text x="347" y={item.y + 12} textAnchor="middle" fill="#1d4ed8" fontSize="7.4" fontWeight="700">
                {item.badge}
              </text>
              <text x="488" y={item.y + 12} textAnchor="end" fill="#15803d" fontSize="8.4" fontWeight="700">
                {item.detail}
              </text>
              <text x="592" y={item.y + 12} textAnchor="end" fill="#64748b" fontSize="7.8">
                {item.actor}
              </text>
            </g>
          ))}
        </g>
      );

    case 'admin-reports-products':
      return (
        <g>
          {/* Main 3-Tab Switcher (Active = สินค้าทั้งหมด) */}
          <rect x="166" y="60" width="132" height="36" rx="11" fill="#ffffff" stroke="#dbe6f4" />
          <text x="232" y="82" textAnchor="middle" fill="#475569" fontSize="9.1" fontWeight="700">
            รายการซื้อ (5)
          </text>
          <rect x="306" y="60" width="136" height="36" rx="11" fill="#122b58" />
          <text x="374" y="82" textAnchor="middle" fill="#ffffff" fontSize="9.1" fontWeight="800">
            สินค้าทั้งหมด (28)
          </text>
          <rect x="450" y="60" width="156" height="36" rx="11" fill="#ffffff" stroke="#dbe6f4" />
          <text x="528" y="82" textAnchor="middle" fill="#475569" fontSize="9.1" fontWeight="700">
            ประวัติการเปลี่ยนแปลง
          </text>

          {/* Search + Export Dropdown */}
          <rect x="166" y="108" width="318" height="32" rx="10" fill="#ffffff" stroke="#d7e2f1" />
          <text x="180" y="128" fill="#94a3b8" fontSize="8.4">
            ค้นหาชื่อสินค้า หมวดหมู่ หรือหน่วยนับ...
          </text>
          <rect x="494" y="108" width="112" height="32" rx="10" fill="#122b58" />
          <text x="550" y="128" textAnchor="middle" fill="#ffffff" fontSize="9.2" fontWeight="800">
            ส่งออก ▾
          </text>

          {/* Category + Sort Dropdowns */}
          <rect x="166" y="152" width="214" height="34" rx="10" fill="#ffffff" stroke="#dbe6f4" />
          <text x="180" y="173" fill="#334155" fontSize="8.3" fontWeight="700">
            หมวดหมู่ทั้งหมด (28) ▾
          </text>
          <rect x="390" y="152" width="216" height="34" rx="10" fill="#ffffff" stroke="#dbe6f4" />
          <text x="404" y="173" fill="#334155" fontSize="8.3" fontWeight="700">
            สถานะ (ต้องเติมก่อน) ▾
          </text>

          {/* Status Chips + Include Inactive Toggle */}
          {[
            { x: 166, w: 72, label: 'ทั้งหมด (28)', active: true },
            { x: 244, w: 66, label: 'มีพอ (22)', active: false },
            { x: 316, w: 74, label: 'ใกล้หมด (4)', active: false },
            { x: 396, w: 58, label: 'หมด (2)', active: false },
          ].map((chip) => (
            <g key={chip.label}>
              <rect
                x={chip.x}
                y="196"
                width={chip.w}
                height="26"
                rx="13"
                fill={chip.active ? '#122b58' : '#ffffff'}
                stroke={chip.active ? '#122b58' : '#d7e2f1'}
              />
              <text
                x={chip.x + chip.w / 2}
                y="212"
                textAnchor="middle"
                fill={chip.active ? '#ffffff' : '#475569'}
                fontSize="7.5"
                fontWeight="700"
              >
                {chip.label}
              </text>
            </g>
          ))}
          <rect x="498" y="196" width="108" height="26" rx="13" fill="#f1f5f9" stroke="#cbd5e1" />
          <text x="552" y="212" textAnchor="middle" fill="#334155" fontSize="7.5" fontWeight="700">
            รวมไม่ใช้งาน (2)
          </text>

          {/* All Products Summary Table */}
          <rect x="166" y="232" width="440" height="124" rx="14" fill="#ffffff" stroke="#dbe6f4" />
          {[
            { y: 246, name: 'น้ำดื่ม 600 มล.', cat: 'เครื่องดื่ม', qty: '0 แพ็ค', pill: 'หมด', pBg: '#fee2e2', pCol: '#dc2626' },
            { y: 282, name: 'กาแฟซอง 3in1', cat: 'เครื่องดื่ม', qty: '2 แพ็ค', pill: 'ใกล้หมด', pBg: '#fef3c7', pCol: '#b45309' },
            { y: 318, name: 'กระดาษ A4', cat: 'ของใช้', qty: '15 รีม', pill: 'มีพอ', pBg: '#dcfce7', pCol: '#15803d' },
          ].map((row) => (
            <g key={row.name}>
              <line x1="178" y1={row.y - 4} x2="594" y2={row.y - 4} stroke="#f1f5f9" />
              <text x="182" y={row.y + 14} fill="#0f172a" fontSize="9.2" fontWeight="800">
                {row.name}
              </text>
              <rect x="292" y={row.y + 3} width="58" height="16" rx="8" fill="#f1f5f9" />
              <text x="321" y={row.y + 14} textAnchor="middle" fill="#475569" fontSize="7.4" fontWeight="700">
                {row.cat}
              </text>
              <text x="524" y={row.y + 14} textAnchor="end" fill="#0b224b" fontSize="8.8" fontWeight="800">
                {row.qty}
              </text>
              <rect x="534" y={row.y + 2} width="56" height="18" rx="9" fill={row.pBg} />
              <text x="562" y={row.y + 14} textAnchor="middle" fill={row.pCol} fontSize="7.6" fontWeight="800">
                {row.pill}
              </text>
            </g>
          ))}
        </g>
      );

    case 'user-requests':
      return (
        <g>
          {/* Segmented Tab Switcher */}
          <rect x="224" y="56" width="328" height="36" rx="18" fill="#e2e8f0" />
          <rect x="228" y="60" width="158" height="28" rx="14" fill="#122b58" />
          <text x="307" y="78" textAnchor="middle" fill="#ffffff" fontSize="9.2" fontWeight="800">
            ขอสินค้า
          </text>
          <text x="468" y="78" textAnchor="middle" fill="#475569" fontSize="9.2" fontWeight="700">
            คำขอของฉัน
          </text>

          {/* Request Builder Card */}
          <rect x="186" y="106" width="404" height="248" rx="16" fill="#ffffff" stroke="#dbe6f4" />

          {/* New vs Existing Mode Switcher */}
          <rect x="204" y="120" width="178" height="32" rx="10" fill="#eff6ff" stroke="#3b82f6" />
          <text x="293" y="140" textAnchor="middle" fill="#1d4ed8" fontSize="9" fontWeight="800">
            + สินค้าใหม่
          </text>
          <rect x="392" y="120" width="180" height="32" rx="10" fill="#f8fafd" stroke="#d7e2f1" />
          <text x="482" y="140" textAnchor="middle" fill="#475569" fontSize="9" fontWeight="700">
            เลือกจากคลังเดิม
          </text>

          {/* Form Fields */}
          <text x="206" y="170" fill="#334155" fontSize="8.2" fontWeight="700">
            ชื่อสินค้า *
          </text>
          <rect x="204" y="176" width="368" height="28" rx="8" fill="#f8fafd" stroke="#d7e2f1" />
          <text x="216" y="194" fill="#0f172a" fontSize="8.8">
            น้ำดื่ม 600 มล.
          </text>

          <rect x="204" y="214" width="178" height="28" rx="8" fill="#f8fafd" stroke="#d7e2f1" />
          <text x="216" y="232" fill="#334155" fontSize="8.6">
            หมวด: เครื่องดื่ม ▾
          </text>
          <rect x="392" y="214" width="84" height="28" rx="8" fill="#f8fafd" stroke="#d7e2f1" />
          <text x="404" y="232" fill="#0f172a" fontSize="8.6">
            จำนวน: 10
          </text>
          <rect x="486" y="214" width="86" height="28" rx="8" fill="#f8fafd" stroke="#d7e2f1" />
          <text x="498" y="232" fill="#334155" fontSize="8.6">
            แพ็ค ▾
          </text>

          {/* Multi-item Add + Submit Button */}
          <rect x="204" y="254" width="368" height="30" rx="9" fill="#eff6ff" stroke="#93c5fd" strokeDasharray="4 3" />
          <text x="388" y="273" textAnchor="middle" fill="#1d4ed8" fontSize="8.8" fontWeight="800">
            + เพิ่มลงรายการคำขอ (เพิ่มหลายรายการในครั้งเดียว)
          </text>

          <rect x="204" y="296" width="368" height="38" rx="11" fill="#122b58" />
          <text x="388" y="319" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">
            ส่งคำขอสินค้า (2 รายการ)
          </text>
        </g>
      );

    case 'user-requests-mine':
      return (
        <g>
          {/* Segmented Tab Switcher (Active = คำขอของฉัน) */}
          <rect x="224" y="56" width="328" height="36" rx="18" fill="#e2e8f0" />
          <text x="307" y="78" textAnchor="middle" fill="#475569" fontSize="9.2" fontWeight="700">
            ขอสินค้า
          </text>
          <rect x="390" y="60" width="158" height="28" rx="14" fill="#122b58" />
          <text x="469" y="78" textAnchor="middle" fill="#ffffff" fontSize="9.2" fontWeight="800">
            คำขอของฉัน
          </text>

          {/* Search + Status Filter Toolbar */}
          <rect x="166" y="104" width="254" height="32" rx="10" fill="#ffffff" stroke="#d7e2f1" />
          <text x="180" y="124" fill="#94a3b8" fontSize="8.5">
            ค้นหาชื่อสินค้า หรือหมายเหตุแอดมิน...
          </text>
          <rect x="430" y="104" width="176" height="32" rx="10" fill="#ffffff" stroke="#d7e2f1" />
          <text x="444" y="124" fill="#334155" fontSize="8.5" fontWeight="700">
            สถานะ: ทั้งหมด (4) ▾
          </text>

          {/* My Request Status Cards */}
          {[
            {
              y: 148,
              title: 'ชาเขียวขวด 500 มล. · 2 ลัง',
              status: 'รอตรวจสอบ',
              sBg: '#fef3c7',
              sCol: '#b45309',
              note: 'ส่งคำขอเมื่อวันนี้ 10:15',
              btn: 'ยกเลิกคำขอ',
              bBg: '#fef2f2',
              bCol: '#dc2626',
            },
            {
              y: 254,
              title: 'ปากกาไวท์บอร์ด · 1 กล่อง',
              status: 'ไม่อนุมัติ',
              sBg: '#fee2e2',
              sCol: '#dc2626',
              note: 'เหตุผล: มีของในห้องเก็บของชั้น 2 แล้ว',
              btn: 'ส่งคำขอใหม่',
              bBg: '#eff6ff',
              bCol: '#1d4ed8',
            },
          ].map((req) => (
            <g key={req.title}>
              <rect x="166" y={req.y} width="440" height="94" rx="14" fill="#ffffff" stroke="#dbe6f4" />
              <rect x="182" y={req.y + 14} width="64" height="18" rx="9" fill={req.sBg} />
              <text x="214" y={req.y + 26} textAnchor="middle" fill={req.sCol} fontSize="7.8" fontWeight="800">
                {req.status}
              </text>
              <text x="182" y={req.y + 49} fill="#0f172a" fontSize="10.4" fontWeight="800">
                {req.title}
              </text>
              <text x="182" y={req.y + 66} fill="#64748b" fontSize="8.2">
                {req.note}
              </text>
              <rect x="498" y={req.y + 56} width="94" height="26" rx="8" fill={req.bBg} />
              <text x="545" y={req.y + 72} textAnchor="middle" fill={req.bCol} fontSize="8.2" fontWeight="800">
                {req.btn}
              </text>
            </g>
          ))}
        </g>
      );

    case 'user-history':
    default:
      return (
        <g>
          {/* Summary Card */}
          <rect x="166" y="58" width="440" height="54" rx="13" fill="#ffffff" stroke="#dbe6f4" />
          <text x="186" y="94" fill="#1d4ed8" fontSize="24" fontWeight="800">
            14
          </text>
          <text x="224" y="88" fill="#0b224b" fontSize="10" fontWeight="800">
            รายการที่คุณทำย้อนหลัง
          </text>

          {/* Date Range + Search Bar */}
          <rect x="166" y="126" width="214" height="36" rx="10" fill="#ffffff" stroke="#d7e2f1" />
          <text x="182" y="148" fill="#0b224b" fontSize="8.8" fontWeight="700">
            ช่วงวันที่: 7 วันล่าสุด ▾
          </text>
          <rect x="392" y="126" width="214" height="36" rx="10" fill="#ffffff" stroke="#d7e2f1" />
          <text x="408" y="148" fill="#94a3b8" fontSize="8.8">
            ค้นหาชื่อสินค้า...
          </text>

          {/* Date-Grouped Log Card */}
          <rect x="166" y="178" width="440" height="178" rx="14" fill="#ffffff" stroke="#dbe6f4" />
          <rect x="166" y="178" width="440" height="32" rx="10" fill="#f8fafd" />
          <text x="182" y="198" fill="#0b224b" fontSize="9.2" fontWeight="800">
            วันนี้ · 3 รายการ
          </text>

          {[
            { y: 222, name: 'น้ำดื่ม 600 มล.', change: '4 → 10 แพ็ค', delta: '+6', dBg: '#dcfce7', dCol: '#15803d', time: '14:25 · รับเข้าคลัง' },
            { y: 266, name: 'กาแฟซอง 3in1', change: '5 → 2 แพ็ค', delta: '−3', dBg: '#fee2e2', dCol: '#dc2626', time: '11:10 · นับสต๊อก' },
            { y: 310, name: 'กระดาษทิชชู่กล่อง', change: 'มีพอ → ใกล้หมด', delta: 'สถานะ', dBg: '#fef3c7', dCol: '#b45309', time: '09:30 · ปรับสถานะ' },
          ].map((entry) => (
            <g key={entry.name}>
              <line x1="178" y1={entry.y - 4} x2="594" y2={entry.y - 4} stroke="#f1f5f9" />
              <text x="182" y={entry.y + 12} fill="#0f172a" fontSize="9.4" fontWeight="800">
                {entry.name}
              </text>
              <text x="182" y={entry.y + 27} fill="#64748b" fontSize="7.8">
                {entry.time}
              </text>
              <text x="518" y={entry.y + 18} textAnchor="end" fill="#334155" fontSize="8.8" fontWeight="700">
                {entry.change}
              </text>
              <rect x="530" y={entry.y + 5} width="58" height="20" rx="10" fill={entry.dBg} />
              <text x="559" y={entry.y + 18} textAnchor="middle" fill={entry.dCol} fontSize="8" fontWeight="800">
                {entry.delta}
              </text>
            </g>
          ))}
        </g>
      );
  }
}

interface ArrowGeometry {
  pathD: string;
  tipX: number;
  tipY: number;
  angleDeg: number;
  labelLeftPct: number;
  labelTopPct: number;
}

function computeArrowGeometry(hotspot: TourHotspot): ArrowGeometry {
  const hx = (hotspot.x / 100) * W;
  const hy = (hotspot.y / 100) * H;
  const hw = (hotspot.w / 100) * W;
  const hh = (hotspot.h / 100) * H;

  const cx = hx + hw / 2;
  const cy = hy + hh / 2;

  let tipX = cx;
  let tipY = hy;
  let startX = cx;
  let startY = hy - 58;
  let ctrlX = cx;
  let ctrlY = hy - 30;

  if (hotspot.arrowFrom === 'bottom') {
    tipX = cx;
    tipY = hy + hh + 5;
    startX = Math.min(W - 95, Math.max(95, cx + (cx > W * 0.55 ? -44 : 44)));
    startY = Math.min(H - 26, hy + hh + 62);
    ctrlX = (startX + tipX) / 2 + (startX > tipX ? 18 : -18);
    ctrlY = (startY + tipY) / 2 + 12;
  } else if (hotspot.arrowFrom === 'top') {
    tipX = cx;
    tipY = hy - 5;
    startX = Math.min(W - 95, Math.max(95, cx + (cx > W * 0.55 ? -44 : 44)));
    startY = Math.max(26, hy - 62);
    ctrlX = (startX + tipX) / 2 + (startX > tipX ? 18 : -18);
    ctrlY = (startY + tipY) / 2 - 12;
  } else if (hotspot.arrowFrom === 'right') {
    tipX = hx + hw + 5;
    tipY = cy;
    startX = Math.min(W - 86, hx + hw + 78);
    startY = Math.min(H - 30, Math.max(30, cy - 26));
    ctrlX = (startX + tipX) / 2 + 10;
    ctrlY = startY - 12;
  } else {
    tipX = hx - 5;
    tipY = cy;
    startX = Math.max(86, hx - 78);
    startY = Math.min(H - 30, Math.max(30, cy - 26));
    ctrlX = (startX + tipX) / 2 - 10;
    ctrlY = startY - 12;
  }

  const angleRad = Math.atan2(tipY - ctrlY, tipX - ctrlX);
  const angleDeg = (angleRad * 180) / Math.PI;

  return {
    pathD: `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${tipX.toFixed(1)} ${tipY.toFixed(1)}`,
    tipX,
    tipY,
    angleDeg,
    labelLeftPct: Math.min(82, Math.max(18, (startX / W) * 100)),
    labelTopPct: Math.min(89, Math.max(11, (startY / H) * 100)),
  };
}

export default function VisualScreenScene({
  sceneKey,
  mode = 'thumbnail',
  activeHotspot,
  calloutLabel,
  steps,
  activeStepIndex = 0,
  onSelectStep,
}: VisualScreenSceneProps) {
  const uid = useId().replace(/:/g, '');
  const maskId = `vscene-mask-${uid}`;
  const arrowGradId = `vscene-arrow-${uid}`;
  const glowFilterId = `vscene-glow-${uid}`;

  const hotspot = activeHotspot ?? steps?.[activeStepIndex]?.hotspot;
  const hx = hotspot ? (hotspot.x / 100) * W : 0;
  const hy = hotspot ? (hotspot.y / 100) * H : 0;
  const hw = hotspot ? (hotspot.w / 100) * W : 0;
  const hh = hotspot ? (hotspot.h / 100) * H : 0;

  const arrow = hotspot ? computeArrowGeometry(hotspot) : null;

  return (
    <div
      className={`vscene vscene--${mode}`}
      role="img"
      aria-label={calloutLabel ? `ภาพจำลองหน้าจอ: ${calloutLabel}` : 'ภาพจำลองหน้าจอ'}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="vscene__svg"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={arrowGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1e40af" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
          <filter id={glowFilterId} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#0b1e40" floodOpacity="0.32" />
          </filter>
          {hotspot && (
            <mask id={maskId}>
              <rect x="0" y="0" width={W} height={H} fill="#ffffff" />
              <rect
                x={Math.max(2, hx - 4)}
                y={Math.max(2, hy - 4)}
                width={Math.min(W - 4, hw + 8)}
                height={Math.min(H - 4, hh + 8)}
                rx="12"
                fill="#000000"
              />
            </mask>
          )}
        </defs>

        {/* Base App Illustration */}
        <AppShellIllustration sceneKey={sceneKey} />
        <SceneBody sceneKey={sceneKey} />

        {/* Interactive Fallback Mode: Refined Spotlight Cutout + Crisp Pointing Arrow */}
        {mode === 'interactive' && hotspot && arrow && (
          <g>
            {/* Subtle dimmed backdrop with clear cutout */}
            <rect
              x="0"
              y="0"
              width={W}
              height={H}
              fill="rgba(11, 24, 48, 0.52)"
              mask={`url(#${maskId})`}
              className="vscene__scrim"
            />

            {/* Crisp Double-Line Executive Focus Frame */}
            <rect
              x={hx - 4}
              y={hy - 4}
              width={hw + 8}
              height={hh + 8}
              rx="12"
              fill="none"
              stroke="#ffffff"
              strokeWidth="4"
              strokeOpacity="0.92"
            />
            <rect
              x={hx - 4}
              y={hy - 4}
              width={hw + 8}
              height={hh + 8}
              rx="12"
              fill="none"
              stroke="#1d4ed8"
              strokeWidth="2.2"
              className="vscene__reticle"
            />

            {/* Refined Architectural Pointing Arrow */}
            <g className="vscene__arrow-group" filter={`url(#${glowFilterId})`}>
              <path
                d={arrow.pathD}
                fill="none"
                stroke="#ffffff"
                strokeWidth="6.2"
                strokeLinecap="round"
                strokeOpacity="0.92"
              />
              <path
                d={arrow.pathD}
                fill="none"
                stroke={`url(#${arrowGradId})`}
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <g transform={`translate(${arrow.tipX}, ${arrow.tipY}) rotate(${arrow.angleDeg})`}>
                <path
                  d="M -12 -7 L 3 0 L -12 7 L -8.5 0 Z"
                  fill="#1d4ed8"
                  stroke="#ffffff"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          </g>
        )}

        {/* Thumbnail Mode: Subtle Sapphire Highlight Box + Clean Mini Arrow */}
        {mode === 'thumbnail' && hotspot && arrow && (
          <g>
            <rect
              x={hx - 3}
              y={hy - 3}
              width={hw + 6}
              height={hh + 6}
              rx="10"
              fill="rgba(29, 78, 216, 0.08)"
              stroke="#1d4ed8"
              strokeWidth="2"
            />
            <g className="vscene__thumb-arrow" filter={`url(#${glowFilterId})`}>
              <path
                d={arrow.pathD}
                fill="none"
                stroke="#ffffff"
                strokeWidth="5.2"
                strokeLinecap="round"
                strokeOpacity="0.9"
              />
              <path
                d={arrow.pathD}
                fill="none"
                stroke="#122b58"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <g transform={`translate(${arrow.tipX}, ${arrow.tipY}) rotate(${arrow.angleDeg})`}>
                <path
                  d="M -10 -6 L 3 0 L -10 6 L -7 0 Z"
                  fill="#122b58"
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
              </g>
            </g>
          </g>
        )}
      </svg>

      {/* Interactive Mode: Floating Callout Badge + Clickable Numbered Hotspot Pins */}
      {mode === 'interactive' && hotspot && arrow && (
        <>
          {calloutLabel && (
            <div
              className="vscene__callout"
              style={{
                left: `${arrow.labelLeftPct}%`,
                top: `${arrow.labelTopPct}%`,
              }}
            >
              <span className="vscene__callout-dot" aria-hidden="true" />
              <span>{calloutLabel}</span>
            </div>
          )}

          {steps && steps.length > 1 && onSelectStep && (
            <div className="vscene__pins" aria-label="จุดแนะนำบนหน้าจอ">
              {steps.map((st, idx) => {
                const isActive = idx === activeStepIndex;
                const pinLeft = Math.min(95, Math.max(5, st.hotspot.x + st.hotspot.w - 1.5));
                const pinTop = Math.min(93, Math.max(7, st.hotspot.y + 1.5));
                return (
                  <button
                    key={st.id}
                    type="button"
                    className={`vscene__pin ${isActive ? 'vscene__pin--active' : ''}`}
                    style={{ left: `${pinLeft}%`, top: `${pinTop}%` }}
                    onClick={() => onSelectStep(idx)}
                    aria-label={`จุดที่ ${idx + 1}: ${st.title}`}
                    aria-pressed={isActive}
                    title={`${idx + 1}. ${st.title}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
