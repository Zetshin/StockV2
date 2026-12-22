import type { ManualAudience } from './manualContent';

export type TourSceneKey =
  | 'admin-overview'
  | 'admin-products'
  | 'admin-requests'
  | 'admin-receive'
  | 'admin-users'
  | 'admin-reports'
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
    title: 'สลับหน้าการทำงานผ่านแถบเมนูหลัก',
    description:
      'ใช้แถบเมนูนี้เพื่อสลับไปยังทุกส่วนงานของระบบ บนหน้าจอคอมพิวเตอร์สามารถย่อ-ขยายเมนูได้จากปุ่มมุมซ้ายบน พร้อมตัวเลขสรุปรายการเร่งด่วนที่อัปเดตอัตโนมัติ',
    tip: 'ตัวเลขสีแดงคือสินค้าต้องเติม สีน้ำเงินคือคำขอรออนุมัติ และสีเขียวคือรายการรอรับเข้าคลัง',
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
    calloutLabel: 'โปรไฟล์และการแสดงผล',
    title: 'จัดการบัญชีส่วนตัวและสลับโหมดการแสดงผล',
    description:
      'กดที่ชื่อบัญชีผู้ใช้เพื่อแก้ไขข้อมูลส่วนตัว เปลี่ยนรูปโปรไฟล์ เปลี่ยนรหัสผ่าน หรือออกจากระบบ และสามารถสลับโหมดสว่าง/โหมดมืดได้จากปุ่มไอคอนด้านข้าง',
    tip: 'ระบบจะบันทึกค่าธีมการแสดงผลที่คุณเลือกไว้โดยอัตโนมัติ',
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
      'ใช้แถบเมนูหลักนี้ในการสลับหน้าการทำงานทั้งหมดที่บัญชีของคุณได้รับสิทธิ์ บนหน้าจอคอมพิวเตอร์แสดงด้านซ้าย (ย่อ-ขยายได้) และบนมือถือแสดงเป็นแถบด้านล่าง',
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
      'เมื่อผู้ดูแลระบบอนุมัติหรือไม่อนุมัติคำขอสินค้า หรือมีสินค้าใกล้หมดในคลัง จะมีจุดแจ้งเตือนแสดงที่ไอคอนกระดิ่ง กดเพื่อตรวจสอบและเข้าสู่รายการได้ทันที',
    tip: 'ข้อมูลอัปเดตแบบเรียลไทม์โดยไม่จำเป็นต้องรีเฟรชหน้าเว็บ',
    sceneKey: 'common-basics',
    hotspot: { x: 89, y: 2, w: 8, h: 12, arrowFrom: 'bottom' },
  },
  {
    id: 'user-basics-profile',
    routePath,
    targetSelectors: ['[data-tour="header-profile-theme"]'],
    pointerSide: 'bottom',
    calloutLabel: 'โปรไฟล์และการแสดงผล',
    title: 'แก้ไขโปรไฟล์ รหัสผ่าน และธีมสี',
    description:
      'กดที่ชื่อบัญชีของคุณเพื่อปรับปรุงชื่อที่แสดง รูปโปรไฟล์ หรือเปลี่ยนรหัสผ่านของตนเอง รวมถึงสามารถสลับโหมดสว่าง/โหมดมืดได้จากปุ่มไอคอนด้านข้าง',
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
            'แสดงสัดส่วนสินค้าพร้อมใช้งานในแต่ละหมวดหมู่ พร้อมระบุจำนวนรายการที่ต้องเติม กดที่ชื่อหมวดหมู่เพื่อเจาะดูรายการเฉพาะหมวดนั้นได้ทันที',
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
      shortTitle: 'จัดการสินค้าและสต๊อก',
      title: 'ส่วนที่ 2: จัดการสินค้าและสต๊อก (Products)',
      subtitle: 'เพิ่มสินค้าใหม่ ปรับยอดคงเหลือ แก้ไขข้อมูล และจัดการรายการไม่ใช้งาน',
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
          calloutLabel: 'ปุ่มเพิ่มสินค้าใหม่',
          title: 'เพิ่มสินค้าเข้าคลัง (รองรับทั้งรายชิ้นและหลายรายการ)',
          description:
            'กดปุ่ม "+ เพิ่มสินค้าใหม่" เพื่อกำหนดชื่อ หมวดหมู่ รูปภาพ และวิธีติดตามสต๊อก (แบบนับจำนวนหรือเลือกสถานะ) พร้อมรองรับการสะสมเพิ่มหลายรายการในครั้งเดียว',
          tip: 'กล่องสรุปด้านซ้ายแสดงยอดสินค้าที่หมดและใกล้หมดแบบเรียลไทม์',
          sceneKey: 'admin-products',
          hotspot: { x: 69, y: 16, w: 27, h: 13, arrowFrom: 'left' },
        },
        {
          id: 'admin-prod-toolbar',
          routePath: '/admin/products',
          targetSelectors: ['[data-tour="products-toolbar"]'],
          pointerSide: 'bottom',
          calloutLabel: 'แถบค้นหาและตัวกรอง',
          title: 'ค้นหาและคัดกรองสินค้าตามหมวดหมู่หรือสถานะ',
          description:
            'ใช้ช่องค้นหาร่วมกับตัวกรองหมวดหมู่และสถานะ (หมด / ใกล้หมด / มีพอ) เพื่อเข้าถึงรายการสินค้าที่ต้องการตรวจสอบหรือปรับปรุงยอดได้อย่างแม่นยำ',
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
            'สำหรับสินค้าที่พักการใช้งานชั่วคราว สามารถกดปุ่ม "ไม่ใช้งาน" เพื่อนำออกจากรายการหลักหลายรายการพร้อมกัน โดยข้อมูลและประวัติเดิมยังคงอยู่ครบและนำกลับมาใช้งานได้ตลอดเวลา',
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
          calloutLabel: 'การ์ดควบคุมยอดสต๊อก',
          title: 'ปรับยอดคงเหลือ เปลี่ยนสถานะ และแก้ไขข้อมูลบนการ์ด',
          description:
            'ใช้ปุ่ม − / + หรือระบุตัวเลขเพิ่ม-ลด เพื่อตรวจสอบยอดใหม่ก่อนกด "บันทึกยอด" ส่วนสินค้าแบบเลือกสถานะสามารถกดเปลี่ยนได้โดยตรง พร้อมปุ่ม "แก้ไข" และ "สถานะ" มุมขวาบน',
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
      subtitle: 'พิจารณาอนุมัติหรือไม่อนุมัติคำขอจากพนักงาน พร้อมตรวจสอบประวัติย้อนหลัง',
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
          title: 'สลับดูคำขอรออนุมัติและประวัติคำขอทั้งหมด',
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
          calloutLabel: 'ส่วนพิจารณาอนุมัติ',
          title: 'อนุมัติคำขอ (พร้อมตั้งค่าสินค้าใหม่) หรือไม่อนุมัติพร้อมเหตุผล',
          description:
            'เมื่อกด "อนุมัติ" หากมีรายการสินค้าใหม่ ระบบจะให้กำหนดหมวดหมู่และจำนวนขั้นต่ำทันทีแล้วส่งต่อเข้ารายการสั่งซื้อและหน้ารับเข้าคลังอัตโนมัติ หากไม่อนุมัติสามารถระบุเหตุผลเพื่อแจ้งพนักงานได้',
          tip: 'พนักงานผู้ส่งคำขอจะได้รับแจ้งเตือนผลการพิจารณาผ่านไอคอนกระดิ่งทันที',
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
          title: 'ติดตามประวัติคำขอที่ดำเนินการแล้ว',
          description:
            'ในแท็บ "ประวัติคำขอสินค้า" สามารถกรองดูตามสถานะ "ทั้งหมด", "อนุมัติแล้ว" หรือ "ไม่อนุมัติ" และเชื่อมต่อไปยังรายการจัดซื้อในหน้ารายงานสรุปได้โดยตรง',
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
          calloutLabel: 'สรุปและโหมดรับหลายรายการ',
          title: 'ตรวจสอบยอดรอรับเข้าคลังและรับเข้าพร้อมกันหลายรายการ',
          description:
            'รวบรวมทั้งรายการเติมสต๊อกและคำขอพนักงานที่อนุมัติแล้วไว้ในที่เดียว สามารถกด "รับเข้าหลายรายการ" เมื่อมีสินค้าส่งมอบพร้อมกันหลายชิ้น หรือ "ยกเลิกหลายรายการ" เพื่อข้ามรอบการจัดซื้อ',
          tip: 'รายการที่ข้ามรอบสามารถกดคืนกลับเข้าสู่รายการรับเข้าคลังได้ภายหลัง',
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
            'ใช้ช่องค้นหาและตัวเลือกกรอง "ทั้งหมด", "เติมสต๊อก" หรือ "คำขอพนักงาน" เพื่อตรวจนับและตรวจสอบสินค้าที่มาส่งได้อย่างเป็นระบบ',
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
          calloutLabel: 'ปุ่มบันทึกรับเข้าคลัง',
          title: 'ยืนยันจำนวนรับจริงเพื่อปรับเพิ่มยอดสต๊อกอัตโนมัติ',
          description:
            'กดปุ่ม "รับเข้าคลัง" บนรายการที่ได้รับสินค้าแล้ว จากนั้นยืนยันจำนวนจริงและหมายเหตุ ระบบจะบวกยอดเข้าสต๊อกและปิดสถานะคำขอที่เชื่อมโยงให้โดยอัตโนมัติ',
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
      subtitle: 'สร้างบัญชีพนักงาน มอบหมายสิทธิ์อัปเดตสต๊อก รีเซ็ตรหัสผ่าน และระงับบัญชี',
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
          title: 'มอบหมายสิทธิ์อัปเดตสต๊อก เปลี่ยนรหัสผ่าน หรือปิดการใช้งานบัญชี',
          description:
            'กดปุ่ม "จัดการ" บนการ์ดของพนักงานเพื่อมอบหมาย/ยกเลิกสิทธิ์อัปเดตสต๊อก แก้ไขข้อมูล รีเซ็ตรหัสผ่าน หรือปิดการใช้งานบัญชีชั่วคราวโดยยังคงรักษาประวัติการทำงานเดิมไว้ครบถ้วน',
          tip: 'แนะนำให้ใช้ "ปิดการใช้งานบัญชี" แทนการลบ เพื่อให้ตรวจสอบประวัติย้อนหลังได้เสมอ',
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
      subtitle: 'สรุปรายการสั่งซื้อ ตรวจสอบประวัติสต๊อกทั้งระบบ และส่งออกเอกสาร',
      routePath: '/admin/reports',
      sceneKey: 'admin-reports',
      steps: [
        {
          id: 'admin-rep-tabs',
          routePath: '/admin/reports',
          beforeStepClickSelector: '[data-tour="reports-tab-purchase"]',
          targetSelectors: ['[data-tour="reports-tabs"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ตัวเลือกประเภทรายงาน',
          title: 'เลือกดู "รายการซื้อ", "สินค้าทั้งหมด" หรือ "ประวัติการเปลี่ยนแปลง"',
          description:
            'แท็บ "รายการซื้อ" ใช้สรุปรายการที่ต้องดำเนินการจัดซื้อ แท็บ "สินค้าทั้งหมด" ใช้ดูสรุปสินค้าคงคลังและส่งออกข้อมูลทุกชิ้น ส่วนแท็บ "ประวัติการเปลี่ยนแปลง" ใช้ตรวจสอบบันทึกการปรับสต๊อกและการจัดการสินค้าของพนักงานทุกคนในระบบ',
          sceneKey: 'admin-reports',
          hotspot: { x: 26, y: 17, w: 70, h: 12, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-rep-export',
          routePath: '/admin/reports',
          beforeStepClickSelector: '[data-tour="reports-tab-purchase"]',
          targetSelectors: ['[data-tour="reports-export"]'],
          pointerSide: 'bottom',
          calloutLabel: 'เมนูส่งออกเอกสาร',
          title: 'ส่งออกข้อมูลเป็น Text, Excel (.XLS) หรือ PDF',
          description:
            'กดปุ่ม "ส่งออก" เพื่อเลือกรูปแบบเอกสารที่ต้องการ ทั้งข้อความสำหรับคัดลอกส่งต่อ ไฟล์ตาราง Excel สำหรับคำนวณ หรือไฟล์ PDF สำหรับพิมพ์และลงนามตรวจรับ',
          tip: 'เงื่อนไขตัวกรองที่เลือกอยู่จะถูกนำไปใช้กับไฟล์รายงานที่ส่งออกทันที',
          sceneKey: 'admin-reports',
          hotspot: { x: 76, y: 32, w: 20, h: 12, arrowFrom: 'left' },
        },
        {
          id: 'admin-rep-changes',
          routePath: '/admin/reports',
          beforeStepClickSelector: '[data-tour="reports-tab-changes"]',
          targetSelectors: ['[data-tour="reports-changes-filters"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ตัวกรองช่วงวันที่และพนักงาน',
          title: 'กรองประวัติอย่างละเอียดตามช่วงวันที่ พนักงาน และประเภทงาน',
          description:
            'ในแท็บประวัติการเปลี่ยนแปลง สามารถเลือกช่วงวันที่จากปฏิทิน พ.ศ. กรองเฉพาะผู้ดำเนินการที่ต้องการ รวมถึงใช้ปุ่ม "ล้างประวัติ" เพื่อจัดการข้อมูลเก่าตามช่วงวันที่ได้',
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
      title: 'ส่วนที่ 7: แถบนำทาง การแจ้งเตือน และโปรไฟล์',
      subtitle: 'เครื่องมือพื้นฐานบนแถบด้านบนและการนำทางที่ใช้ร่วมกันทุกหน้า',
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
      shortTitle: 'จัดการและอัปเดตสต๊อก',
      title: 'ส่วนที่ 1: จัดการและอัปเดตสต๊อกสินค้า',
      subtitle: 'ตรวจนับสต๊อก ปรับยอดคงเหลือ เพิ่มสินค้าใหม่ และตั้งรายการไม่ใช้งาน',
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
          calloutLabel: 'สรุปยอดและเพิ่มสินค้า',
          title: 'ตรวจสอบสรุปรายการต้องเติมและเพิ่มสินค้าใหม่',
          description:
            'ด้านบนแสดงจำนวนสินค้าที่หมดและใกล้หมด พร้อมปุ่ม "+ เพิ่มสินค้าใหม่" สำหรับพนักงานรับมอบหมาย เพื่อบันทึกสินค้าใหม่เข้าคลังได้ทั้งทีละรายการและหลายรายการพร้อมกัน',
          sceneKey: 'staff-products',
          hotspot: { x: 69, y: 16, w: 27, h: 13, arrowFrom: 'left' },
        },
        {
          id: 'staff-prod-toolbar',
          routePath: '/user/products',
          targetSelectors: ['[data-tour="products-toolbar"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ค้นหาและตั้งไม่ใช้งาน',
          title: 'ค้นหา กรองหมวดหมู่/สถานะ และจัดการรายการไม่ใช้งาน',
          description:
            'ใช้ช่องค้นหาร่วมกับตัวกรองหมวดหมู่และสถานะเพื่อค้นหาสินค้าอย่างรวดเร็ว และสามารถใช้ปุ่ม "ไม่ใช้งาน" เพื่อพักสินค้าที่ยังไม่ได้ใช้งานโดยไม่ลบข้อมูลเดิม',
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
          calloutLabel: 'ปรับยอดและบันทึก',
          title: 'ปรับยอดคงเหลือหรือสถานะบนการ์ดสินค้า',
          description:
            'กดปุ่ม − / + เพื่อปรับจำนวนให้ตรงกับการตรวจนับจริง ตรวจสอบตัวอย่างยอดใหม่แล้วกด "บันทึกยอด" ส่วนสินค้าแบบเลือกสถานะสามารถกดเลือก มีพอ / ใกล้หมด / หมด ได้โดยตรง',
          tip: 'เมื่อยอดคงเหลือลดลงถึงเกณฑ์ขั้นต่ำ ระบบจะแจ้งเตือนผู้ดูแลระบบโดยอัตโนมัติ',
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
          calloutLabel: 'โหมดรับหลายรายการ',
          title: 'สรุปรายการรอรับของและรับเข้าหลายรายการพร้อมกัน',
          description:
            'เมื่อสินค้าที่สั่งซื้อถูกจัดส่งถึงคลัง สามารถกดปุ่ม "รับเข้าหลายรายการ" เพื่อเลือกรายการที่มาส่งพร้อมกันและยืนยันรับเข้าคลังในครั้งเดียว',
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
            'พิมพ์ชื่อสินค้าเพื่อค้นหาหรือเลือกกรองตามที่มาของรายการ เพื่อให้การตรวจนับรับของเข้าคลังมีความถูกต้องแม่นยำ',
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
          calloutLabel: 'ปุ่มรับเข้าคลัง',
          title: 'ตรวจนับจำนวนจริงแล้วกด "รับเข้าคลัง"',
          description:
            'กดปุ่ม "รับเข้าคลัง" บนรายการที่ได้รับ จากนั้นระบุจำนวนที่ตรวจนับได้จริงและหมายเหตุ ยอดคงเหลือในคลังและบันทึกประวัติจะอัปเดตทันที',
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
      subtitle: 'สร้างคำขอสั่งซื้อสินค้าใหม่หรือเติมสินค้าเดิมหลายรายการในคำขอเดียว',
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
          calloutLabel: 'เลือกที่มาของสินค้า',
          title: 'เลือกรูปแบบ "+ สินค้าใหม่" หรือ "เลือกจากคลังเดิม"',
          description:
            'เลือก "+ สินค้าใหม่" สำหรับรายการที่ยังไม่มีในระบบ หรือเลือก "เลือกจากคลังเดิม" เพื่อค้นหาชื่อสินค้าที่มีอยู่แล้วพร้อมตรวจสอบยอดคงเหลือปัจจุบัน',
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
            'ใช้ปุ่ม "+ เพิ่มลงรายการคำขอ" เพื่อรวมสินค้าหลายรายการไว้ในใบคำขอเดียวกัน ระบุเหตุผลหรือรายละเอียดเพิ่มเติม แล้วกด "ส่งคำขอสินค้า"',
          sceneKey: 'user-requests',
          hotspot: { x: 30, y: 74, w: 62, h: 20, arrowFrom: 'top' },
        },
        {
          id: 'staff-req-mine',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-mine"]',
          targetSelectors: ['[data-tour="user-req-mine-area"]'],
          pointerSide: 'top',
          calloutLabel: 'ติดตามสถานะคำขอ',
          title: 'ตรวจสอบสถานะ ยกเลิก หรือส่งคำขอใหม่อีกครั้ง',
          description:
            'ในแท็บ "คำขอของฉัน" สามารถกรองดูตามสถานะ ยกเลิกคำขอที่รออนุมัติ และหากคำขอถูกปฏิเสธสามารถอ่านเหตุผลพร้อมกดส่งคำขอใหม่โดยดึงรายการเดิมมาแก้ไขได้ทันที',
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
            'กดปุ่ม "เลือกช่วงวันที่" เพื่อดูข้อมูลวันนี้ 7 วันล่าสุด 30 วันล่าสุด หรือกำหนดช่วงวันที่เอง ควบคู่กับการพิมพ์ค้นหาชื่อสินค้า',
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
            'ระบบจัดกลุ่มทุกการปรับยอด การเปลี่ยนสถานะ และการรับเข้าคลังตามวันที่จากใหม่ไปเก่า พร้อมแสดงเวลาและรายละเอียดอย่างชัดเจน',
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
      title: 'ส่วนที่ 5: แถบนำทาง การแจ้งเตือน และโปรไฟล์',
      subtitle: 'เครื่องมือพื้นฐานบนแถบด้านบนและการนำทางที่ใช้ร่วมกันทุกหน้า',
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
      subtitle: 'ตรวจสอบยอดคงเหลือและสถานะสินค้าทุกหมวดหมู่แบบเรียลไทม์',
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
          calloutLabel: 'ค้นหาและกรองสินค้า',
          title: 'ค้นหาชื่อสินค้าและกรองตามหมวดหมู่หรือสถานะ',
          description:
            'พิมพ์ชื่อสินค้าในช่องค้นหา หรือใช้ตัวกรองหมวดหมู่และสถานะ (หมด / ใกล้หมด / มีพอ) เพื่อตรวจสอบความพร้อมของสินค้าที่ต้องการได้อย่างรวดเร็ว',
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
          calloutLabel: 'ข้อมูลยอดคงเหลือ',
          title: 'ตรวจสอบจำนวนคงเหลือและป้ายสถานะบนการ์ดสินค้า',
          description:
            'การ์ดแต่ละใบแสดงจำนวนคงเหลือพร้อมหน่วยนับและป้ายสีสถานะ (เขียว = มีพอ, เหลือง = ใกล้หมด, แดง = หมด) หากต้องการเบิกหรือสั่งซื้อเพิ่มเติมสามารถส่งคำขอได้ที่เมนูคำขอสินค้า',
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
      subtitle: 'ขอเติมสินค้าเดิมในคลังหรือขอเพิ่มสินค้าใหม่หลายรายการในคำขอเดียว',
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
          calloutLabel: 'เลือกที่มาของสินค้า',
          title: 'เลือก "+ สินค้าใหม่" หรือ "เลือกจากคลังเดิม"',
          description:
            'เลือก "+ สินค้าใหม่" หากเป็นรายการที่ยังไม่มีในระบบ หรือเลือก "เลือกจากคลังเดิม" เพื่อเลือกจากรายชื่อสินค้าที่มีอยู่แล้วพร้อมดูยอดคงเหลือปัจจุบัน',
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
            'กดปุ่ม "+ เพิ่มลงรายการคำขอ" เพื่อเพิ่มสินค้าได้หลายรายการในใบคำขอเดียว ระบุรายละเอียดหรือเหตุผลเพิ่มเติม แล้วกด "ส่งคำขอสินค้า" เพื่อส่งให้ผู้ดูแลระบบพิจารณา',
          sceneKey: 'user-requests',
          hotspot: { x: 30, y: 74, w: 62, h: 20, arrowFrom: 'top' },
        },
        {
          id: 'user-req-mine',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-mine"]',
          targetSelectors: ['[data-tour="user-req-mine-area"]'],
          pointerSide: 'top',
          calloutLabel: 'ติดตามสถานะคำขอ',
          title: 'ตรวจสอบผลอนุมัติ ยกเลิก หรือส่งคำขอใหม่อีกครั้ง',
          description:
            'ในแท็บ "คำขอของฉัน" สามารถกรองดูสถานะคำขอ ยกเลิกคำขอที่รออนุมัติ หรือกดส่งคำขอใหม่จากรายการที่ไม่ได้รับอนุมัติโดยดึงข้อมูลเดิมมาปรับแก้ไขได้ทันที',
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
      subtitle: 'ตรวจสอบบันทึกการดำเนินการย้อนหลังและกรองตามช่วงวันที่',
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
            'ระบบจัดกลุ่มรายการย้อนหลังแยกตามวันที่จากใหม่ไปเก่าโดยอัตโนมัติ พร้อมแสดงเวลาและรายละเอียดของแต่ละรายการ',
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
      title: 'ส่วนที่ 4: แถบนำทาง การแจ้งเตือน และโปรไฟล์',
      subtitle: 'เครื่องมือพื้นฐานบนแถบด้านบนและการนำทางที่ใช้ร่วมกันทุกหน้า',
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
