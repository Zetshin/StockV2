import type { ManualAudience } from './manualContent';

export type TourSceneKey =
  | 'admin-overview'
  | 'admin-products'
  | 'admin-requests'
  | 'admin-receive'
  | 'admin-users'
  | 'admin-reports'
  | 'admin-reports-products'
  | 'staff-products'
  | 'staff-receive'
  | 'user-products'
  | 'user-requests'
  | 'user-requests-mine'
  | 'user-history'
  | 'common-basics';

export interface TourHotspot {
  /** Normalized percentages (0–100) relative to the 640×380 screen preview */
  x: number;
  y: number;
  w: number;
  h: number;
  arrowFrom: 'top' | 'bottom' | 'left' | 'right';
}

export interface TourStep {
  id: string;
  routePath: string;
  /** Ordered CSS selectors tried on the live page; first visible element wins */
  targetSelectors: string[];
  /** Optional selector to click automatically before spotlighting (e.g. switch tab) */
  beforeStepClickSelector?: string;
  pointerSide?: 'auto' | 'top' | 'bottom' | 'left' | 'right';
  calloutLabel: string;
  title: string;
  description: string;
  tip?: string;
  sceneKey: TourSceneKey;
  hotspot: TourHotspot;
}

export interface TourSectionGuide {
  id: string;
  /** Matching ManualSection id (for linking from accordion cards) */
  sectionId: string;
  orderNumber: number;
  shortTitle: string;
  title: string;
  subtitle: string;
  routePath: string;
  sceneKey: TourSceneKey;
  steps: TourStep[];
}

const ADMIN_COMMON_STEPS: TourStep[] = [
  {
    id: 'admin-basics-nav',
    routePath: '/admin/overview',
    targetSelectors: [
      '[data-tour="nav-sidebar"]',
      '[data-tour="nav-bottom"]',
      '[data-tour="header-hamburger"]',
    ],
    pointerSide: 'right',
    calloutLabel: 'แถบเมนูนำทางหลัก',
    title: 'สลับหน้าการทำงานผ่านแถบเมนูหลัก (รองรับทั้ง PC และมือถือ)',
    description:
      'ใช้แถบเมนูนี้สลับไปยังทุกส่วนงานของระบบ บนคอมพิวเตอร์ย่อ-ขยายได้จากปุ่มมุมซ้ายบน บนมือถือมีแถบด้านล่าง 4 ช่อง (กดปุ่ม ☰ เพื่อเปิดเมนูรับเข้าคลัง จัดการพนักงาน รายงาน และคู่มือ) ซึ่งจะซ่อนอัตโนมัติขณะเลื่อนหน้าจอ',
    tip: 'ตัวเลขสีแดงคือสินค้าต้องเติม สีน้ำเงินคือคำขอรอตรวจสอบ และสีเขียวคือรายการรอรับเข้าคลัง',
    sceneKey: 'common-basics',
    hotspot: { x: 2, y: 12, w: 22, h: 84, arrowFrom: 'right' },
  },
  {
    id: 'admin-basics-bell',
    routePath: '/admin/overview',
    targetSelectors: ['[data-tour="header-bell"]'],
    pointerSide: 'bottom',
    calloutLabel: 'ศูนย์การแจ้งเตือน',
    title: 'ตรวจสอบการแจ้งเตือนสถานะสำคัญ',
    description:
      'เมื่อมีสินค้าหมด ใกล้หมด หรือมีคำขอสินค้าใหม่จากพนักงาน ระบบจะแสดงตัวเลขแจ้งเตือนที่ไอคอนกระดิ่ง สามารถกดเพื่อเปิดดูรายละเอียดและไปยังหน้าที่เกี่ยวข้องได้ทันที',
    tip: 'กดปุ่ม "อ่านทั้งหมด" ภายในรายการแจ้งเตือนเพื่อล้างตัวเลขค้างอ่าน',
    sceneKey: 'common-basics',
    hotspot: { x: 89, y: 2, w: 8, h: 12, arrowFrom: 'bottom' },
  },
  {
    id: 'admin-basics-profile',
    routePath: '/admin/overview',
    targetSelectors: ['[data-tour="header-profile-theme"]'],
    pointerSide: 'bottom',
    calloutLabel: 'โปรไฟล์ กล้อง/ครอปรูป และธีมสี',
    title: 'แก้ไขโปรไฟล์ ถ่ายรูป/ครอปรูป และสลับโหมดการแสดงผล',
    description:
      'กดที่ชื่อบัญชีผู้ใช้เพื่อแก้ไขชื่อที่แสดง เปลี่ยนรูปโปรไฟล์ (ถ่ายรูปจากกล้องหรือเลือกจากอัลบั้มพร้อมครอป ซูม และหมุนรูปได้) หรือออกจากระบบ และสามารถสลับโหมดสว่าง/มืดได้จากปุ่มไอคอนด้านข้าง',
    tip: 'สำหรับผู้ดูแลระบบ การเปลี่ยนรหัสผ่านของตนเองทำได้ที่เมนู "จัดการพนักงาน › จัดการ › เปลี่ยนรหัสผ่าน"',
    sceneKey: 'common-basics',
    hotspot: { x: 64, y: 2, w: 24, h: 12, arrowFrom: 'bottom' },
  },
];

const USER_COMMON_STEPS = (routePath: string): TourStep[] => [
  {
    id: 'user-basics-nav',
    routePath,
    targetSelectors: [
      '[data-tour="nav-sidebar"]',
      '[data-tour="nav-bottom"]',
      '[data-tour="header-hamburger"]',
    ],
    pointerSide: 'right',
    calloutLabel: 'แถบเมนูนำทางหลัก',
    title: 'เลือกหน้าการทำงานตามสิทธิ์ของคุณ',
    description:
      'ใช้แถบเมนูหลักนี้สลับหน้าการทำงานทั้งหมดที่บัญชีของคุณได้รับสิทธิ์ บนคอมพิวเตอร์แสดงด้านซ้าย (ย่อ-ขยายได้) ส่วนบนมือถือแสดงเป็นแถบด้านล่างและซ่อนอัตโนมัติขณะเลื่อนหน้าจอเพื่อให้มีพื้นที่อ่านมากขึ้น',
    tip: 'สามารถกลับมาเปิดคู่มือการใช้งานและระบบนำชมซ้ำได้ทุกเมื่อ',
    sceneKey: 'common-basics',
    hotspot: { x: 2, y: 12, w: 22, h: 84, arrowFrom: 'right' },
  },
  {
    id: 'user-basics-bell',
    routePath,
    targetSelectors: ['[data-tour="header-bell"]'],
    pointerSide: 'bottom',
    calloutLabel: 'ศูนย์การแจ้งเตือน',
    title: 'รับแจ้งเตือนผลการอนุมัติและสถานะสินค้า',
    description:
      'เมื่อผู้ดูแลระบบอนุมัติหรือไม่อนุมัติคำขอสินค้า หรือมีสินค้าใกล้หมด/หมดในคลัง จะมีจุดแจ้งเตือนแสดงที่ไอคอนกระดิ่ง กดเพื่อตรวจสอบและเข้าสู่รายการได้ทันที',
    tip: 'ข้อมูลอัปเดตแบบเรียลไทม์โดยไม่จำเป็นต้องรีเฟรชหน้าเว็บ',
    sceneKey: 'common-basics',
    hotspot: { x: 89, y: 2, w: 8, h: 12, arrowFrom: 'bottom' },
  },
  {
    id: 'user-basics-profile',
    routePath,
    targetSelectors: ['[data-tour="header-profile-theme"]'],
    pointerSide: 'bottom',
    calloutLabel: 'โปรไฟล์ กล้อง/ครอป และธีมสี',
    title: 'แก้ไขโปรไฟล์ ถ่ายรูป/ครอปรูป เปลี่ยนรหัสผ่าน และธีมสี',
    description:
      'กดที่ชื่อบัญชีของคุณ → "แก้ไขโปรไฟล์" เพื่อแก้ไขชื่อที่แสดง ถ่ายรูปจากกล้องหรือเลือกจากอัลบั้มพร้อมครอป/ซูม/หมุนรูป หรือกดปุ่ม "เปลี่ยนรหัสผ่าน" ของตนเอง รวมถึงสลับโหมดสว่าง/มืดได้จากปุ่มไอคอนด้านข้าง',
    tip: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร',
    sceneKey: 'common-basics',
    hotspot: { x: 64, y: 2, w: 24, h: 12, arrowFrom: 'bottom' },
  },
];

export const ROLE_TOUR_SECTIONS: Record<ManualAudience, TourSectionGuide[]> = {
  admin: [
    {
      id: 'tour-admin-overview',
      sectionId: 'admin-overview',
      orderNumber: 1,
      shortTitle: 'ภาพรวมคลังสินค้า',
      title: 'ส่วนที่ 1: ภาพรวมคลังสินค้า (Overview)',
      subtitle: 'ติดตามตัวชี้วัด KPI กราฟสัดส่วนสต๊อก และสรุปรายหมวดหมู่แบบเรียลไทม์',
      routePath: '/admin/overview',
      sceneKey: 'admin-overview',
      steps: [
        {
          id: 'admin-ov-kpi',
          routePath: '/admin/overview',
          targetSelectors: ['[data-tour="overview-kpi"]'],
          pointerSide: 'bottom',
          calloutLabel: 'การ์ดสรุปตัวเลข KPI',
          title: 'กรองข้อมูลอย่างรวดเร็วจากการ์ดสรุปสถานะ',
          description:
            'การ์ดทั้ง 3 ใบด้านบนแสดงจำนวนสินค้าทั้งหมด สินค้าปกติ และสินค้าต้องเติม สามารถกดที่แต่ละการ์ดเพื่อกรองรายการสินค้าด้านล่างตามสถานะนั้นได้ทันที',
          tip: 'กดซ้ำที่การ์ดเดิมเพื่อยกเลิกตัวกรองและแสดงสินค้าทั้งหมด',
          sceneKey: 'admin-overview',
          hotspot: { x: 26, y: 16, w: 70, h: 19, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-ov-donut',
          routePath: '/admin/overview',
          targetSelectors: ['[data-tour="overview-donut"]'],
          pointerSide: 'right',
          calloutLabel: 'กราฟสัดส่วนสต๊อก',
          title: 'วิเคราะห์สัดส่วนสต๊อกด้วยกราฟโดนัท',
          description:
            'แสดงร้อยละของสินค้าที่อยู่ในเกณฑ์ปกติ ใกล้หมด และหมดสต๊อก สามารถกดเลือกบนส่วนของกราฟหรือรายการด้านข้างเพื่อคัดกรองรายการสินค้าเฉพาะสถานะได้',
          tip: 'สีเขียวหมายถึงปกติ สีเหลืองหมายถึงใกล้หมด และสีแดงหมายถึงหมดสต๊อก',
          sceneKey: 'admin-overview',
          hotspot: { x: 26, y: 38, w: 34, h: 31, arrowFrom: 'right' },
        },
        {
          id: 'admin-ov-cats',
          routePath: '/admin/overview',
          targetSelectors: ['[data-tour="overview-categories"]'],
          pointerSide: 'left',
          calloutLabel: 'สรุปตามหมวดหมู่',
          title: 'ตรวจสอบความพร้อมของสต๊อกแยกตามหมวดหมู่',
          description:
            'แสดงสัดส่วนสินค้าพร้อมใช้งานในแต่ละหมวดหมู่ พร้อมระบุจำนวนรายการที่ต้องเติม กดที่ชื่อหมวดหมู่เพื่อเจาะดูรายการเฉพาะหมวดนั้นได้ทันที (ใช้ร่วมกับตัวกรองสถานะได้)',
          sceneKey: 'admin-overview',
          hotspot: { x: 62, y: 38, w: 34, h: 31, arrowFrom: 'left' },
        },
        {
          id: 'admin-ov-list',
          routePath: '/admin/overview',
          targetSelectors: [
            '[data-tour="overview-products"] .overview-product-card',
            '[data-tour="overview-products"]',
          ],
          pointerSide: 'top',
          calloutLabel: 'รายการสินค้าเร่งด่วน',
          title: 'เข้าสู่อัปเดตสถานะสินค้าได้โดยตรงจากการ์ดรายการ',
          description:
            'ระบบจัดเรียงสินค้าที่หมดและใกล้หมดไว้ด้านบนสุดโดยอัตโนมัติ เมื่อกดที่รายการใดๆ ระบบจะนำไปยังหน้าอัปเดตสถานะของสินค้านั้นทันที',
          sceneKey: 'admin-overview',
          hotspot: { x: 26, y: 73, w: 70, h: 22, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-admin-products',
      sectionId: 'admin-products',
      orderNumber: 2,
      shortTitle: 'จัดการสินค้าและรูปถ่าย',
      title: 'ส่วนที่ 2: จัดการสินค้า รูปภาพ และสต๊อก (Products)',
      subtitle: 'เพิ่มสินค้าหลายรายการ ถ่ายรูป/ครอปรูป ปรับยอดคงเหลือ และจัดการรายการไม่ใช้งาน',
      routePath: '/admin/products',
      sceneKey: 'admin-products',
      steps: [
        {
          id: 'admin-prod-add',
          routePath: '/admin/products',
          targetSelectors: [
            '[data-tour="products-add-btn"]',
            '[data-tour="products-top"]',
          ],
          pointerSide: 'bottom',
          calloutLabel: 'เพิ่มสินค้า + ถ่ายรูป/ครอป',
          title: 'เพิ่มสินค้าเข้าคลัง พร้อมถ่ายรูปจากกล้องหรือครอปจากอัลบั้ม',
          description:
            'กด "+ เพิ่มสินค้า" เพื่อกำหนดชื่อ หมวดหมู่ วิธีนับ และหน่วยนับ (พิมพ์เพิ่มหน่วยใหม่ได้) พร้อมถ่ายรูปสินค้าจากกล้องสดหรือเลือกจากอัลบั้มแล้วครอป/ซูม/หมุน 90° และสะสมเพิ่มหลายรายการในครั้งเดียวได้สูงสุด 100 รายการ',
          tip: 'กล่องสรุปด้านซ้ายแสดงยอดสินค้าที่หมดและใกล้หมดแบบเรียลไทม์',
          sceneKey: 'admin-products',
          hotspot: { x: 69, y: 16, w: 27, h: 13, arrowFrom: 'left' },
        },
        {
          id: 'admin-prod-toolbar',
          routePath: '/admin/products',
          targetSelectors: ['[data-tour="products-toolbar"]'],
          pointerSide: 'bottom',
          calloutLabel: 'แถบค้นหา ตัวกรอง และเรียงลำดับ',
          title: 'ค้นหา คัดกรองตามหมวดหมู่/สถานะ และเรียงลำดับสินค้า',
          description:
            'ใช้ช่องค้นหาร่วมกับตัวกรองหมวดหมู่ สถานะ (หมด / ใกล้หมด / มีพอ) และปุ่ม "เรียง" (สถานะหมดก่อน, คงเหลือน้อย→มาก, คงเหลือมาก→น้อย, อัปเดตล่าสุด) เพื่อเข้าถึงรายการสินค้าที่ต้องการได้อย่างแม่นยำ',
          sceneKey: 'admin-products',
          hotspot: { x: 26, y: 31, w: 46, h: 14, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-prod-hide',
          routePath: '/admin/products',
          targetSelectors: [
            '[data-tour="products-hide-controls"]',
            '[data-tour="products-toolbar"]',
          ],
          pointerSide: 'bottom',
          calloutLabel: 'จัดการรายการไม่ใช้งาน',
          title: 'ตั้งสินค้าเป็นไม่ใช้งานชั่วคราวโดยไม่สูญเสียประวัติ',
          description:
            'สำหรับสินค้าที่พักการใช้งานชั่วคราว สามารถกดปุ่ม "ไม่ใช้งาน" เพื่อนำออกจากรายการหลักหลายรายการพร้อมกัน ดูและนำกลับมาใช้งานได้ทุกเมื่อผ่านปุ่ม "รายการที่ไม่ใช้งาน"',
          sceneKey: 'admin-products',
          hotspot: { x: 74, y: 31, w: 22, h: 14, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-prod-card',
          routePath: '/admin/products',
          targetSelectors: [
            '[data-tour="products-grid"] .product-card',
            '[data-tour="products-grid"]',
          ],
          pointerSide: 'top',
          calloutLabel: 'การ์ดสินค้าและรูปขยาย',
          title: 'ปรับยอดคงเหลือ ดูรูปขยาย และแก้ไขข้อมูลบนการ์ด',
          description:
            'กด − / + หรือพิมพ์ตัวเลขเพิ่ม-ลดแล้วกด "บันทึกยอด" (มีหน้าต่างยืนยันยอดก่อนบันทึก) ส่วนสินค้าแบบเลือกสถานะกดเปลี่ยนได้ทันที แตะที่รูปย่อสินค้าเพื่อขยายดูขนาดใหญ่ และใช้ปุ่ม "สถานะ" / "แก้ไข" มุมขวาบนได้ตลอด',
          tip: 'ทุกการปรับยอดจะถูกบันทึกชื่อผู้ดำเนินการและเวลาลงในประวัติโดยอัตโนมัติ',
          sceneKey: 'admin-products',
          hotspot: { x: 26, y: 49, w: 34, h: 44, arrowFrom: 'right' },
        },
      ],
    },
    {
      id: 'tour-admin-requests',
      sectionId: 'admin-requests',
      orderNumber: 3,
      shortTitle: 'อนุมัติคำขอสินค้า',
      title: 'ส่วนที่ 3: ตรวจสอบและอนุมัติคำขอสินค้า (Requests)',
      subtitle: 'พิจารณาอนุมัติหรือปฏิเสธคำขอจากพนักงาน พร้อมตรวจสอบประวัติย้อนหลัง',
      routePath: '/admin/requests',
      sceneKey: 'admin-requests',
      steps: [
        {
          id: 'admin-req-tabs',
          routePath: '/admin/requests',
          beforeStepClickSelector: '[data-tour="admin-req-tab-pending"]',
          targetSelectors: ['[data-tour="admin-req-controls"]'],
          pointerSide: 'bottom',
          calloutLabel: 'แถบค้นหาและสลับแท็บ',
          title: 'สลับดูคำขอรอตรวจสอบและประวัติคำขอทั้งหมด',
          description:
            'ใช้ช่องค้นหาเพื่อค้นหาตามชื่อพนักงานหรือชื่อสินค้า และเลือกแท็บ "คำขอสินค้า" เพื่อจัดการคำขอที่รอพิจารณา หรือแท็บ "ประวัติคำขอสินค้า" เพื่อตรวจสอบรายการย้อนหลัง',
          sceneKey: 'admin-requests',
          hotspot: { x: 26, y: 16, w: 70, h: 14, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-req-cards',
          routePath: '/admin/requests',
          beforeStepClickSelector: '[data-tour="admin-req-tab-pending"]',
          targetSelectors: [
            '[data-tour="admin-req-content"] .admin-req-card',
            '[data-tour="admin-req-content"]',
          ],
          pointerSide: 'top',
          calloutLabel: 'เลือกอนุมัติรายสินค้า / ปฏิเสธ',
          title: 'เลือกอนุมัติเป็นรายสินค้า (พร้อมตั้งค่าสินค้าใหม่) หรือปฏิเสธพร้อมเหตุผล',
          description:
            'หากคำขอมี 2 รายการขึ้นไป สามารถกดสลับ ✓ อนุมัติ / ✕ ไม่อนุมัติ เป็นรายสินค้าได้โดยตรงบนการ์ดหรือในหน้าต่างยืนยัน (ระบบส่งเฉพาะรายการที่อนุมัติไปรายการซื้อ/รับเข้าคลัง และเก็บประวัติรายการที่ไม่อนุมัติพร้อมเหตุผลไว้ครบถ้วน) หรือกด "✕ ปฏิเสธ" เพื่อไม่อนุมัติทั้งหมด',
          tip: 'พนักงานผู้ส่งคำขอจะได้รับแจ้งเตือนผลการพิจารณา (รวมถึงกรณีอนุมัติบางส่วน) ผ่านไอคอนกระดิ่งทันที',
          sceneKey: 'admin-requests',
          hotspot: { x: 26, y: 34, w: 70, h: 56, arrowFrom: 'top' },
        },
        {
          id: 'admin-req-history',
          routePath: '/admin/requests',
          beforeStepClickSelector: '[data-tour="admin-req-tab-history"]',
          targetSelectors: ['[data-tour="admin-req-tab-history"]'],
          pointerSide: 'bottom',
          calloutLabel: 'แท็บประวัติคำขอ',
          title: 'ติดตามประวัติคำขอ (รวมอนุมัติบางส่วน) และกดลัดไปยังรายการจัดซื้อ',
          description:
            'ในแท็บ "ประวัติคำขอสินค้า" สามารถกรองดู "ทั้งหมด", "อนุมัติแล้ว", "อนุมัติบางส่วน" หรือ "ไม่อนุมัติ" พร้อมดูสถานะ ✓ อนุมัติ / ✕ ไม่อนุมัติ แยกทีละรายการสินค้า และคำขอที่อนุมัติแล้วจะมีปุ่ม "ไปรับเข้าคลัง →" พาลัดไปหน้ารายงาน › รายการซื้อ ทันที',
          sceneKey: 'admin-requests',
          hotspot: { x: 64, y: 16, w: 32, h: 13, arrowFrom: 'bottom' },
        },
      ],
    },
    {
      id: 'tour-admin-receive',
      sectionId: 'admin-receive',
      orderNumber: 4,
      shortTitle: 'รับสินค้าเข้าคลัง',
      title: 'ส่วนที่ 4: รับสินค้าเข้าคลัง (Receive)',
      subtitle: 'บันทึกรับสินค้าที่จัดซื้อเข้ามาสู่คลังจริง รองรับทั้งรายชิ้นและหลายรายการ',
      routePath: '/admin/receive',
      sceneKey: 'admin-receive',
      steps: [
        {
          id: 'admin-rcv-summary',
          routePath: '/admin/receive',
          targetSelectors: ['[data-tour="receive-summary"]'],
          pointerSide: 'bottom',
          calloutLabel: 'สรุป เพิ่มสินค้า และโหมดหลายรายการ',
          title: 'ดูยอดรอรับ เพิ่มสินค้าใหม่ที่ซื้อเพิ่ม และรับเข้า/ยกเลิกหลายรายการ',
          description:
            'รวบรวมทั้งรายการเติมสต๊อกและรายการจากคำขอพนักงานที่อนุมัติไว้ในที่เดียว สามารถกด "+ เพิ่มสินค้า" เพื่อเพิ่มสินค้าใหม่ที่ซื้อมาเพิ่มเติมนอกรายการ กด "รับเข้าหลายรายการ" เมื่อของมาส่งพร้อมกัน หรือ "ยกเลิกหลายรายการ" เพื่อข้ามรอบรายการที่ไม่ได้ซื้อ',
          tip: 'รายการเติมสต๊อกที่ข้ามรอบจะแสดงด้านล่างให้กด "คืนกลับ" หรือ "คืนกลับทั้งหมด" ได้ภายหลัง',
          sceneKey: 'admin-receive',
          hotspot: { x: 26, y: 17, w: 70, h: 19, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-rcv-filter',
          routePath: '/admin/receive',
          targetSelectors: ['[data-tour="receive-controls"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ตัวกรองที่มาของรายการ',
          title: 'ค้นหาและคัดแยกตามที่มาของรายการจัดซื้อ',
          description:
            'ใช้ช่องค้นหาชื่อสินค้า/ชื่อผู้ขอ และตัวเลือกกรอง "ทั้งหมด", "เติมสต๊อก" หรือ "คำขอพนักงาน" เพื่อตรวจนับสินค้าที่มาส่งได้อย่างเป็นระบบ',
          sceneKey: 'admin-receive',
          hotspot: { x: 26, y: 39, w: 70, h: 14, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-rcv-list',
          routePath: '/admin/receive',
          targetSelectors: [
            '[data-tour="receive-list"] .staff-receive-row',
            '[data-tour="receive-list"]',
          ],
          pointerSide: 'top',
          calloutLabel: 'ปุ่มรับเข้าคลังและยกเลิก',
          title: 'ยืนยันจำนวนรับจริงพร้อมดูตัวอย่างยอดหลังรับเข้า',
          description:
            'กด "รับเข้าคลัง" เพื่อกรอกจำนวนรับจริง ดูตัวอย่างยอดใหม่และสถานะแบบเรียลไทม์แล้วกดยืนยัน (คำขอซื้อใช้ครั้งเดียวสามารถเลือกปิดคำขอโดยไม่เพิ่มลงสต๊อกได้) หรือกด "ยกเลิก" หากไม่ได้ซื้อในรอบนี้',
          sceneKey: 'admin-receive',
          hotspot: { x: 26, y: 56, w: 70, h: 36, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-admin-users',
      sectionId: 'admin-users',
      orderNumber: 5,
      shortTitle: 'จัดการพนักงานและสิทธิ์',
      title: 'ส่วนที่ 5: จัดการพนักงานและสิทธิ์การใช้งาน (Users)',
      subtitle: 'สร้างบัญชีพนักงาน มอบหมายสิทธิ์อัปเดตสต๊อก เปลี่ยนรหัสผ่าน และระงับบัญชี',
      routePath: '/admin/users',
      sceneKey: 'admin-users',
      steps: [
        {
          id: 'admin-users-add',
          routePath: '/admin/users',
          targetSelectors: [
            '[data-tour="users-add-btn"]',
            '[data-tour="users-topbar"]',
          ],
          pointerSide: 'bottom',
          calloutLabel: 'ปุ่มเพิ่มผู้ใช้งาน',
          title: 'สร้างบัญชีผู้ใช้งานใหม่และกำหนดระดับสิทธิ์',
          description:
            'กดปุ่ม "เพิ่มผู้ใช้" เพื่อสร้างบัญชีให้พนักงานใหม่ โดยกำหนด Username ชื่อที่แสดง รหัสผ่าน (อย่างน้อย 8 ตัวอักษร) และเลือกสิทธิ์ที่เหมาะสมกับหน้าที่รับผิดชอบ',
          sceneKey: 'admin-users',
          hotspot: { x: 75, y: 16, w: 21, h: 12, arrowFrom: 'left' },
        },
        {
          id: 'admin-users-cards',
          routePath: '/admin/users',
          targetSelectors: [
            '[data-tour="users-grid"] .user-account-card',
            '[data-tour="users-grid"]',
          ],
          pointerSide: 'top',
          calloutLabel: 'เมนูจัดการบัญชีพนักงาน',
          title: 'มอบหมายสิทธิ์ เปลี่ยนรหัสผ่าน (รวมบัญชีแอดมิน) หรือปิด/เปิดบัญชี',
          description:
            'กดปุ่ม "จัดการ" บนการ์ดเพื่อมอบหมาย/ยกเลิกสิทธิ์อัปเดตสต๊อก แก้ไขข้อมูล เปลี่ยนรหัสผ่าน (ใช้เปลี่ยนได้ทั้งรหัสพนักงานและรหัสบัญชีแอดมินของคุณเอง) หรือปิด/เปิดใช้งานบัญชีโดยยังคงประวัติเดิมครบถ้วน',
          tip: 'แนะนำให้ใช้ "ปิดการใช้งานบัญชี" แทนการลบ เพื่อให้ตรวจสอบประวัติย้อนหลังและเปิดใช้งานอีกครั้งได้เสมอ',
          sceneKey: 'admin-users',
          hotspot: { x: 26, y: 33, w: 70, h: 55, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-admin-reports',
      sectionId: 'admin-reports',
      orderNumber: 6,
      shortTitle: 'รายงานสรุปและส่งออก',
      title: 'ส่วนที่ 6: รายงานสรุปและส่งออกข้อมูล (Reports)',
      subtitle: 'ดูรายการซื้อ สินค้าทั้งหมด ประวัติสต๊อกทั้งระบบ และส่งออกเอกสารครบ 3 รูปแบบ',
      routePath: '/admin/reports',
      sceneKey: 'admin-reports',
      steps: [
        {
          id: 'admin-rep-tabs',
          routePath: '/admin/reports',
          beforeStepClickSelector: '[data-tour="reports-tab-purchase"]',
          targetSelectors: ['[data-tour="reports-tabs"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ตัวเลือกประเภทรายงาน 3 แท็บ',
          title: 'เลือกดู "รายการซื้อ", "สินค้าทั้งหมด" หรือ "ประวัติการเปลี่ยนแปลง"',
          description:
            'แท็บ "รายการซื้อ" สรุปรายการที่ต้องจัดซื้อ แท็บ "สินค้าทั้งหมด" สรุปสต๊อกคงเหลือทุกชิ้นพร้อมส่งออก ส่วนแท็บ "ประวัติการเปลี่ยนแปลง" ใช้ตรวจสอบความเคลื่อนไหวของสต๊อกทุกคนในระบบ',
          sceneKey: 'admin-reports',
          hotspot: { x: 26, y: 17, w: 70, h: 12, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-rep-export',
          routePath: '/admin/reports',
          beforeStepClickSelector: '[data-tour="reports-tab-purchase"]',
          targetSelectors: ['[data-tour="reports-export"]'],
          pointerSide: 'bottom',
          calloutLabel: 'เมนูส่งออก 3 รูปแบบ',
          title: 'ส่งออกข้อมูลเป็น Text (คัดลอกอัตโนมัติ), Excel (.XLS) หรือ PDF',
          description:
            'กดปุ่ม "ส่งออก" (ใช้ได้ทั้ง 3 แท็บ) เพื่อส่งออกเป็นข้อความพร้อมคัดลอกลงคลิปบอร์ดให้อัตโนมัติ, ไฟล์ตาราง Excel (.XLS) หรือเอกสาร PDF A4 (ใบรายการซื้อมีช่องเช็กบ็อกซ์และลงนามตรวจรับ)',
          tip: 'ตัวกรองที่คุณเลือกอยู่จะถูกนำไปใช้กับไฟล์รายงานที่ส่งออกทันที',
          sceneKey: 'admin-reports',
          hotspot: { x: 76, y: 32, w: 20, h: 12, arrowFrom: 'left' },
        },
        {
          id: 'admin-rep-products',
          routePath: '/admin/reports',
          beforeStepClickSelector: '[data-tour="reports-tab-products"]',
          targetSelectors: ['[data-tour="reports-products-filters"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ตัวกรองแท็บสินค้าทั้งหมด',
          title: 'กรองหมวดหมู่ เรียงลำดับ และเลือก "รวมไม่ใช้งาน" ก่อนส่งออก',
          description:
            'ในแท็บ "สินค้าทั้งหมด" สามารถกรองตามหมวดหมู่และสถานะ (มีพอ / ใกล้หมด / หมด) เรียงตามสถานะต้องเติมก่อนหรือจำนวนคงเหลือ รวมถึงกดปุ่ม "รวมไม่ใช้งาน" หากต้องการส่งออกสินค้าที่พักไว้ด้วย',
          tip: 'เมื่อส่งออก Excel ขณะเปิด "รวมไม่ใช้งาน" ระบบจะเพิ่มคอลัมน์สถานะการใช้งานให้โดยอัตโนมัติ',
          sceneKey: 'admin-reports-products',
          hotspot: { x: 26, y: 41, w: 70, h: 22, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-rep-changes',
          routePath: '/admin/reports',
          beforeStepClickSelector: '[data-tour="reports-tab-changes"]',
          targetSelectors: ['[data-tour="reports-changes-filters"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ตัวกรองช่วงวันที่และพนักงาน',
          title: 'กรองประวัติตามปฏิทิน พ.ศ. พนักงาน และล้างประวัติเก่า',
          description:
            'ในแท็บ "ประวัติการเปลี่ยนแปลง" สามารถเลือกช่วงวันที่จากปฏิทิน พ.ศ. กรองเฉพาะพนักงาน (รวมบัญชีที่ปิดใช้งานแล้ว) แยกประเภท นับสต๊อก/จัดการสินค้า และใช้ปุ่ม "ล้างประวัติ" ตามช่วงวันที่ได้',
          tip: 'ควรส่งออกประวัติเก็บไว้ก่อนกด "ล้างประวัติ" เพราะการล้างจะลบข้อมูลถาวร',
          sceneKey: 'admin-reports',
          hotspot: { x: 26, y: 47, w: 70, h: 24, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-admin-basics',
      sectionId: 'common-basics',
      orderNumber: 7,
      shortTitle: 'เมนูนำทางและโปรไฟล์',
      title: 'ส่วนที่ 7: แถบนำทาง การแจ้งเตือน โปรไฟล์ และธีมสี',
      subtitle: 'เครื่องมือพื้นฐานบนแถบด้านบน กล้องถ่ายรูปโปรไฟล์ และการนำทางทุกหน้า',
      routePath: '/admin/overview',
      sceneKey: 'common-basics',
      steps: ADMIN_COMMON_STEPS,
    },
  ],

  staff: [
    {
      id: 'tour-staff-products',
      sectionId: 'staff-products',
      orderNumber: 1,
      shortTitle: 'จัดการสินค้าและรูปถ่าย',
      title: 'ส่วนที่ 1: จัดการสินค้า รูปภาพ และอัปเดตสต๊อก',
      subtitle: 'ตรวจนับสต๊อก เพิ่มสินค้าหลายรายการ ถ่ายรูป/ครอปรูป และตั้งไม่ใช้งาน',
      routePath: '/user/products',
      sceneKey: 'staff-products',
      steps: [
        {
          id: 'staff-prod-top',
          routePath: '/user/products',
          targetSelectors: [
            '[data-tour="products-add-btn"]',
            '[data-tour="products-top"]',
          ],
          pointerSide: 'bottom',
          calloutLabel: 'เพิ่มสินค้า + ถ่ายรูป/ครอป',
          title: 'ตรวจสอบยอดต้องเติม และเพิ่มสินค้าใหม่พร้อมรูปถ่าย',
          description:
            'ด้านบนแสดงจำนวนสินค้าที่หมดและใกล้หมด พร้อมปุ่ม "+ เพิ่มสินค้า" รองรับการถ่ายรูปจากกล้องหรืออัปโหลดและครอปจากอัลบั้ม เพิ่มหน่วยนับใหม่ได้ และสะสมเพิ่มหลายรายการพร้อมกันสูงสุด 100 รายการ',
          sceneKey: 'staff-products',
          hotspot: { x: 69, y: 16, w: 27, h: 13, arrowFrom: 'left' },
        },
        {
          id: 'staff-prod-toolbar',
          routePath: '/user/products',
          targetSelectors: ['[data-tour="products-toolbar"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ค้นหา เรียงลำดับ และตั้งไม่ใช้งาน',
          title: 'ค้นหา กรองหมวดหมู่/สถานะ เรียงลำดับ และจัดการรายการไม่ใช้งาน',
          description:
            'ใช้ช่องค้นหาร่วมกับตัวกรองหมวดหมู่ สถานะ ปุ่ม "เรียง" (หมดก่อน / น้อย→มาก / มาก→น้อย / อัปเดตล่าสุด) และใช้ปุ่ม "ไม่ใช้งาน" / "รายการที่ไม่ใช้งาน" เพื่อพักหรือนำสินค้ากลับมาใช้งานโดยไม่ลบข้อมูลเดิม',
          sceneKey: 'staff-products',
          hotspot: { x: 26, y: 31, w: 70, h: 14, arrowFrom: 'bottom' },
        },
        {
          id: 'staff-prod-card',
          routePath: '/user/products',
          targetSelectors: [
            '[data-tour="products-grid"] .product-card',
            '[data-tour="products-grid"]',
          ],
          pointerSide: 'top',
          calloutLabel: 'ปรับยอดและดูรูปขยาย',
          title: 'ปรับยอดคงเหลือ ยืนยันยอด และแตะดูรูปสินค้าขนาดใหญ่',
          description:
            'กด − / + เพื่อปรับจำนวน ดูตัวอย่างยอดใหม่แล้วกด "บันทึกยอด" (มีหน้าต่างยืนยันยอดก่อนบันทึก) ส่วนสินค้าแบบเลือกสถานะกดเลือก มีพอ / ใกล้หมด / หมด ได้โดยตรง และแตะที่รูปย่อสินค้าเพื่อดูรูปขยายขนาดใหญ่ได้',
          tip: 'เมื่อยอดคงเหลือลดลงต่ำกว่าเกณฑ์ขั้นต่ำ ระบบจะแจ้งเตือนผู้ดูแลระบบโดยอัตโนมัติ',
          sceneKey: 'staff-products',
          hotspot: { x: 26, y: 49, w: 34, h: 44, arrowFrom: 'right' },
        },
      ],
    },
    {
      id: 'tour-staff-receive',
      sectionId: 'staff-receive',
      orderNumber: 2,
      shortTitle: 'รับสินค้าเข้าคลัง',
      title: 'ส่วนที่ 2: รับสินค้าเข้าคลัง (Receive)',
      subtitle: 'บันทึกรับสินค้าที่จัดซื้อเข้ามาสู่คลังจริงอย่างถูกต้องและครบถ้วน',
      routePath: '/user/receive',
      sceneKey: 'staff-receive',
      steps: [
        {
          id: 'staff-rcv-summary',
          routePath: '/user/receive',
          targetSelectors: ['[data-tour="receive-summary"]'],
          pointerSide: 'bottom',
          calloutLabel: 'เพิ่มสินค้า และโหมดหลายรายการ',
          title: 'ดูยอดรอรับ เพิ่มสินค้าใหม่ที่ซื้อเพิ่ม และรับเข้า/ยกเลิกหลายรายการ',
          description:
            'กด "+ เพิ่มสินค้า" เพื่อเพิ่มสินค้าใหม่ที่ซื้อมาเพิ่มเติมนอกรายการ กด "รับเข้าหลายรายการ" เมื่อของมาส่งพร้อมกันหลายชิ้น หรือกด "ยกเลิกหลายรายการ" เพื่อข้ามรอบรายการที่ไม่ได้จัดซื้อ',
          tip: 'รายการเติมสต๊อกที่ข้ามรอบสามารถกด "คืนกลับ" ได้จากแถบด้านล่างทุกเมื่อ',
          sceneKey: 'staff-receive',
          hotspot: { x: 26, y: 17, w: 70, h: 19, arrowFrom: 'bottom' },
        },
        {
          id: 'staff-rcv-controls',
          routePath: '/user/receive',
          targetSelectors: ['[data-tour="receive-controls"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ตัวกรองรายการรับเข้า',
          title: 'ค้นหาและคัดแยกตามประเภท เติมสต๊อก / คำขอพนักงาน',
          description:
            'พิมพ์ชื่อสินค้าหรือชื่อผู้ขอเพื่อค้นหา หรือเลือกกรองตามที่มาของรายการ เพื่อให้การตรวจนับรับของเข้าคลังมีความถูกต้องแม่นยำ',
          sceneKey: 'staff-receive',
          hotspot: { x: 26, y: 39, w: 70, h: 14, arrowFrom: 'bottom' },
        },
        {
          id: 'staff-rcv-list',
          routePath: '/user/receive',
          targetSelectors: [
            '[data-tour="receive-list"] .staff-receive-row',
            '[data-tour="receive-list"]',
          ],
          pointerSide: 'top',
          calloutLabel: 'ปุ่มรับเข้าคลังและยกเลิก',
          title: 'ตรวจนับจำนวนจริง ดูตัวอย่างยอดใหม่ แล้วกดยืนยัน',
          description:
            'กดปุ่ม "รับเข้าคลัง" บนรายการที่ได้รับ ระบุจำนวนจริงพร้อมตรวจดูตัวอย่างยอดหลังรับเข้าและหมายเหตุ ยอดสต๊อกและประวัติจะอัปเดตทันที (หรือกด "ยกเลิก" หากไม่ได้ซื้อในรอบนี้)',
          tip: 'กรุณาตรวจสอบจำนวนสินค้าจริงให้ครบถ้วนก่อนกดยืนยันทุกครั้ง',
          sceneKey: 'staff-receive',
          hotspot: { x: 26, y: 56, w: 70, h: 36, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-staff-requests',
      sectionId: 'staff-requests',
      orderNumber: 3,
      shortTitle: 'คำขอสินค้า',
      title: 'ส่วนที่ 3: ส่งคำขอสินค้าและติดตามผล',
      subtitle: 'สร้างคำขอสั่งซื้อสินค้าใหม่หรือค้นหาเติมสินค้าเดิมหลายรายการในคำขอเดียว',
      routePath: '/user/requests',
      sceneKey: 'user-requests',
      steps: [
        {
          id: 'staff-req-tabs',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-tabs"]'],
          pointerSide: 'bottom',
          calloutLabel: 'แถบสลับแท็บคำขอ',
          title: 'สลับระหว่าง "ขอสินค้า" และ "คำขอของฉัน"',
          description:
            'เลือกแท็บ "ขอสินค้า" เพื่อสร้างใบคำขอสั่งซื้อส่งให้ผู้ดูแลระบบพิจารณา และเลือกแท็บ "คำขอของฉัน" เพื่อตรวจสอบสถานะการอนุมัติย้อนหลัง',
          sceneKey: 'user-requests',
          hotspot: { x: 34, y: 15, w: 54, h: 11, arrowFrom: 'bottom' },
        },
        {
          id: 'staff-req-mode',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-mode"]'],
          pointerSide: 'bottom',
          calloutLabel: 'สินค้าใหม่ / ค้นหาคลังเดิม',
          title: 'เลือก "+ สินค้าใหม่" หรือพิมพ์ค้นหาใน "เลือกจากคลังเดิม"',
          description:
            'เลือก "+ สินค้าใหม่" สำหรับรายการที่ยังไม่มีในระบบ (เพิ่มหน่วยนับใหม่ได้ในช่องหน่วย) หรือเลือก "เลือกจากคลังเดิม" แล้วพิมพ์ค้นหาชื่อสินค้า หมวดหมู่ หรือสถานะในช่องตัวเลือกพร้อมดูยอดคงเหลือปัจจุบันได้ทันที',
          sceneKey: 'user-requests',
          hotspot: { x: 30, y: 31, w: 62, h: 12, arrowFrom: 'bottom' },
        },
        {
          id: 'staff-req-submit',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-submit-area"]'],
          pointerSide: 'top',
          calloutLabel: 'รวมรายการและส่งคำขอ',
          title: 'เพิ่มได้หลายรายการในคำขอเดียวแล้วกดส่งคำขอ',
          description:
            'ใช้ปุ่ม "+ เพิ่มลงรายการคำขอ (เพื่อเพิ่มหลายอย่าง)" เพื่อรวมสินค้าหลายรายการไว้ในใบคำขอเดียวกัน (หากเพิ่มสินค้าซ้ำระบบบวกจำนวนรวมให้อัตโนมัติ) ใส่เหตุผลเพิ่มเติม แล้วกด "ส่งคำขอสินค้า"',
          sceneKey: 'user-requests',
          hotspot: { x: 30, y: 74, w: 62, h: 20, arrowFrom: 'top' },
        },
        {
          id: 'staff-req-mine',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-mine"]',
          targetSelectors: ['[data-tour="user-req-mine-area"]'],
          pointerSide: 'top',
          calloutLabel: 'ติดตามสถานะแยกรายสินค้า',
          title: 'ตรวจสอบผลอนุมัติรายสินค้า ยกเลิก หรือส่งคำขอใหม่',
          description:
            'ในแท็บ "คำขอของฉัน" กรองตามสถานะ (รอตรวจสอบ / อนุมัติแล้ว / อนุมัติบางส่วน / ไม่อนุมัติ) พร้อมดูป้าย ✓ อนุมัติ / ✕ ไม่อนุมัติ แยกทีละรายการ กด "✕ ยกเลิกคำขอ" เมื่อยังรอตรวจสอบ หรือกดส่งคำขอใหม่เฉพาะรายการที่ไม่อนุมัติได้ทันที',
          sceneKey: 'user-requests-mine',
          hotspot: { x: 26, y: 38, w: 70, h: 55, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-staff-history',
      sectionId: 'staff-history',
      orderNumber: 4,
      shortTitle: 'ประวัติการทำงาน',
      title: 'ส่วนที่ 4: ประวัติการทำงานของฉัน (History)',
      subtitle: 'ตรวจสอบบันทึกการนับสต๊อกและการรับสินค้าเข้าคลังย้อนหลังตามวันที่',
      routePath: '/user/history',
      sceneKey: 'user-history',
      steps: [
        {
          id: 'staff-hist-filters',
          routePath: '/user/history',
          targetSelectors: ['[data-tour="history-filters"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ตัวกรองช่วงวันที่และคำค้นหา',
          title: 'กรองประวัติตามช่วงวันที่และค้นหาชื่อสินค้า',
          description:
            'กดปุ่ม "เลือกช่วงวันที่" เพื่อดูข้อมูลวันนี้ 7 วันล่าสุด 30 วันล่าสุด หรือกำหนดช่วงวันที่เอง ควบคู่กับการพิมพ์ค้นหาชื่อสินค้า (ดูย้อนหลังได้สูงสุด 365 วัน)',
          sceneKey: 'user-history',
          hotspot: { x: 26, y: 34, w: 70, h: 15, arrowFrom: 'bottom' },
        },
        {
          id: 'staff-hist-groups',
          routePath: '/user/history',
          targetSelectors: [
            '[data-tour="history-groups"] .history-day-card',
            '[data-tour="history-groups"]',
          ],
          pointerSide: 'top',
          calloutLabel: 'บันทึกจัดกลุ่มตามวัน',
          title: 'ตรวจสอบรายการเปลี่ยนแปลงย้อนหลังรายวัน',
          description:
            'ระบบจัดกลุ่มทุกการปรับยอด การเปลี่ยนสถานะ การจัดการสินค้า และการรับเข้าคลังตามวันที่จากใหม่ไปเก่า พร้อมแสดงเวลาและรายละเอียดอย่างชัดเจน',
          sceneKey: 'user-history',
          hotspot: { x: 26, y: 53, w: 70, h: 40, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-staff-basics',
      sectionId: 'common-basics',
      orderNumber: 5,
      shortTitle: 'เมนูนำทางและโปรไฟล์',
      title: 'ส่วนที่ 5: แถบนำทาง การแจ้งเตือน โปรไฟล์ และธีมสี',
      subtitle: 'เครื่องมือพื้นฐานบนแถบด้านบน กล้องถ่ายรูปโปรไฟล์ และการนำทางทุกหน้า',
      routePath: '/user/products',
      sceneKey: 'common-basics',
      steps: USER_COMMON_STEPS('/user/products'),
    },
  ],

  user: [
    {
      id: 'tour-user-products',
      sectionId: 'user-products',
      orderNumber: 1,
      shortTitle: 'ตรวจสอบสินค้าในคลัง',
      title: 'ส่วนที่ 1: ตรวจสอบรายการสินค้าในคลัง',
      subtitle: 'ตรวจสอบยอดคงเหลือ สถานะ และรูปสินค้าทุกหมวดหมู่แบบเรียลไทม์',
      routePath: '/user/products',
      sceneKey: 'user-products',
      steps: [
        {
          id: 'user-prod-top',
          routePath: '/user/products',
          targetSelectors: ['[data-tour="products-top"]'],
          pointerSide: 'bottom',
          calloutLabel: 'สรุปสถานะคลังสินค้า',
          title: 'ดูภาพรวมจำนวนสินค้าที่ต้องเติมในคลัง',
          description:
            'กล่องสรุปด้านบนแสดงจำนวนสินค้าที่หมด ใกล้หมด และจำนวนรายการสินค้าทั้งหมดในคลังขณะนั้นแบบเรียลไทม์',
          sceneKey: 'user-products',
          hotspot: { x: 26, y: 16, w: 70, h: 14, arrowFrom: 'bottom' },
        },
        {
          id: 'user-prod-toolbar',
          routePath: '/user/products',
          targetSelectors: ['[data-tour="products-toolbar"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ค้นหา กรอง และเรียงลำดับ',
          title: 'ค้นหาชื่อสินค้า กรองหมวดหมู่/สถานะ และเรียงลำดับ',
          description:
            'พิมพ์ชื่อสินค้าในช่องค้นหา ใช้ตัวกรองหมวดหมู่และสถานะ (หมด / ใกล้หมด / มีพอ) หรือกดปุ่ม "เรียง" (หมดก่อน / น้อย→มาก / มาก→น้อย / อัปเดตล่าสุด) เพื่อตรวจสอบความพร้อมของสินค้าได้อย่างรวดเร็ว',
          sceneKey: 'user-products',
          hotspot: { x: 26, y: 33, w: 70, h: 13, arrowFrom: 'bottom' },
        },
        {
          id: 'user-prod-grid',
          routePath: '/user/products',
          targetSelectors: [
            '[data-tour="products-grid"] .product-card',
            '[data-tour="products-grid"]',
          ],
          pointerSide: 'top',
          calloutLabel: 'ยอดคงเหลือและรูปขยาย',
          title: 'ตรวจสอบยอดคงเหลือ สถานะ และแตะดูรูปสินค้าขนาดใหญ่',
          description:
            'การ์ดแต่ละใบแสดงจำนวนคงเหลือพร้อมหน่วยนับและป้ายสีสถานะ (เขียว = มีพอ, เหลือง = ใกล้หมด, แดง = หมด) หากมีรูปประกอบสามารถแตะที่รูปย่อเพื่อขยายดูขนาดใหญ่ได้ และไปส่งคำขอเพิ่มเติมได้ที่เมนูคำขอสินค้า',
          tip: 'รายการที่หมดและใกล้หมดจะถูกจัดเรียงไว้ด้านบนสุดเสมอ',
          sceneKey: 'user-products',
          hotspot: { x: 26, y: 50, w: 34, h: 40, arrowFrom: 'right' },
        },
      ],
    },
    {
      id: 'tour-user-requests',
      sectionId: 'user-requests',
      orderNumber: 2,
      shortTitle: 'ส่งคำขอสินค้า',
      title: 'ส่วนที่ 2: ส่งคำขอสินค้าและติดตามผล',
      subtitle: 'ค้นหาขอเติมสินค้าเดิมหรือขอเพิ่มสินค้าใหม่หลายรายการในคำขอเดียว',
      routePath: '/user/requests',
      sceneKey: 'user-requests',
      steps: [
        {
          id: 'user-req-tabs',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-tabs"]'],
          pointerSide: 'bottom',
          calloutLabel: 'แถบสลับแท็บคำขอ',
          title: 'สลับระหว่าง "ขอสินค้า" และ "คำขอของฉัน"',
          description:
            'ใช้แท็บ "ขอสินค้า" สำหรับกรอกและส่งคำขอใหม่ให้ผู้ดูแลระบบพิจารณา และใช้แท็บ "คำขอของฉัน" สำหรับติดตามสถานะการอนุมัติทั้งหมดของคุณ',
          sceneKey: 'user-requests',
          hotspot: { x: 34, y: 15, w: 54, h: 11, arrowFrom: 'bottom' },
        },
        {
          id: 'user-req-mode',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-mode"]'],
          pointerSide: 'bottom',
          calloutLabel: 'สินค้าใหม่ / ค้นหาคลังเดิม',
          title: 'เลือก "+ สินค้าใหม่" หรือพิมพ์ค้นหาใน "เลือกจากคลังเดิม"',
          description:
            'เลือก "+ สินค้าใหม่" หากเป็นรายการที่ยังไม่มีในระบบ (สามารถพิมพ์เพิ่มหน่วยนับใหม่ได้) หรือเลือก "เลือกจากคลังเดิม" เพื่อพิมพ์ค้นหาสินค้าที่มีอยู่แล้วพร้อมดูยอดคงเหลือปัจจุบันได้ทันที',
          sceneKey: 'user-requests',
          hotspot: { x: 30, y: 31, w: 62, h: 12, arrowFrom: 'bottom' },
        },
        {
          id: 'user-req-submit',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-submit-area"]'],
          pointerSide: 'top',
          calloutLabel: 'รวมรายการและส่งคำขอ',
          title: 'สะสมหลายรายการในคำขอเดียวแล้วกดส่งคำขอ',
          description:
            'กดปุ่ม "+ เพิ่มลงรายการคำขอ (เพื่อเพิ่มหลายอย่าง)" เพื่อเพิ่มสินค้าได้หลายรายการในใบคำขอเดียว (รายการซ้ำจะรวมยอดให้อัตโนมัติ) ระบุเหตุผลเพิ่มเติม แล้วกด "ส่งคำขอสินค้า"',
          sceneKey: 'user-requests',
          hotspot: { x: 30, y: 74, w: 62, h: 20, arrowFrom: 'top' },
        },
        {
          id: 'user-req-mine',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-mine"]',
          targetSelectors: ['[data-tour="user-req-mine-area"]'],
          pointerSide: 'top',
          calloutLabel: 'ติดตามสถานะแยกรายสินค้า',
          title: 'ตรวจสอบผลอนุมัติรายสินค้า ยกเลิก หรือส่งคำขอใหม่',
          description:
            'ในแท็บ "คำขอของฉัน" กรองตามสถานะ (รอตรวจสอบ / อนุมัติแล้ว / อนุมัติบางส่วน / ไม่อนุมัติ) พร้อมดูป้าย ✓ อนุมัติ / ✕ ไม่อนุมัติ แยกแต่ละรายการ กด "✕ ยกเลิกคำขอ" เมื่อยังรอตรวจสอบ หรือกดส่งคำขอใหม่จากรายการที่ไม่ได้รับอนุมัติได้ทันที',
          tip: 'เมื่อผู้ดูแลระบบพิจารณาคำขอแล้ว จะมีการแจ้งเตือนที่ไอคอนกระดิ่งมุมขวาบนทันที',
          sceneKey: 'user-requests-mine',
          hotspot: { x: 26, y: 38, w: 70, h: 55, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-user-history',
      sectionId: 'user-history',
      orderNumber: 3,
      shortTitle: 'ประวัติของฉัน',
      title: 'ส่วนที่ 3: ประวัติของฉัน (History)',
      subtitle: 'ตรวจสอบบันทึกการอัปเดตสต๊อกย้อนหลังและกรองตามช่วงวันที่',
      routePath: '/user/history',
      sceneKey: 'user-history',
      steps: [
        {
          id: 'user-hist-filters',
          routePath: '/user/history',
          targetSelectors: ['[data-tour="history-filters"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ตัวกรองช่วงวันที่และคำค้นหา',
          title: 'กรองประวัติตามช่วงวันที่และค้นหาชื่อสินค้า',
          description:
            'กดปุ่ม "เลือกช่วงวันที่" เพื่อเลือกช่วงเวลาสำเร็จรูปหรือกำหนดวันที่เอง และพิมพ์ชื่อสินค้าในช่องค้นหาเพื่อตรวจสอบรายการเฉพาะเจาะจง',
          sceneKey: 'user-history',
          hotspot: { x: 26, y: 34, w: 70, h: 15, arrowFrom: 'bottom' },
        },
        {
          id: 'user-hist-groups',
          routePath: '/user/history',
          targetSelectors: [
            '[data-tour="history-groups"] .history-day-card',
            '[data-tour="history-groups"]',
          ],
          pointerSide: 'top',
          calloutLabel: 'รายการประวัติรายวัน',
          title: 'ดูรายการย้อนหลังจัดกลุ่มตามวันที่',
          description:
            'ระบบจัดกลุ่มรายการปรับสต๊อกย้อนหลังแยกตามวันที่จากใหม่ไปเก่า (สูงสุด 365 วัน) พร้อมแสดงเวลาและรายละเอียดอย่างชัดเจน',
          tip: 'หากต้องการติดตามประวัติคำขอสินค้า ให้ตรวจสอบที่หน้า "คำขอสินค้า › คำขอของฉัน"',
          sceneKey: 'user-history',
          hotspot: { x: 26, y: 53, w: 70, h: 40, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-user-basics',
      sectionId: 'common-basics',
      orderNumber: 4,
      shortTitle: 'เมนูนำทางและโปรไฟล์',
      title: 'ส่วนที่ 4: แถบนำทาง การแจ้งเตือน โปรไฟล์ และธีมสี',
      subtitle: 'เครื่องมือพื้นฐานบนแถบด้านบน กล้องถ่ายรูปโปรไฟล์ และการนำทางทุกหน้า',
      routePath: '/user/products',
      sceneKey: 'common-basics',
      steps: USER_COMMON_STEPS('/user/products'),
    },
  ],
};

export function getTourSectionsForRole(role: ManualAudience): TourSectionGuide[] {
  return ROLE_TOUR_SECTIONS[role] ?? ROLE_TOUR_SECTIONS.user;
}

export function findTourSectionByManualId(
  role: ManualAudience,
  sectionId: string,
): TourSectionGuide | undefined {
  return getTourSectionsForRole(role).find(
    (section) => section.sectionId === sectionId,
  );
}
