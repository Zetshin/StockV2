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

export type TourAccent = 'blue' | 'emerald' | 'amber' | 'violet' | 'cyan' | 'rose';

export interface TourHotspot {
  /** Normalized percentages (0–100) relative to the 640×380 illustrated screen */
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
  dialogue: string;
  tip?: string;
  sceneKey: TourSceneKey;
  hotspot: TourHotspot;
}

export interface TourMission {
  id: string;
  /** Matching ManualSection id (for linking from accordion cards) */
  sectionId: string;
  stageNumber: number;
  shortTitle: string;
  title: string;
  subtitle: string;
  routePath: string;
  sceneKey: TourSceneKey;
  accent: TourAccent;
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
    calloutLabel: 'แถบเมนูหลัก',
    title: 'สลับหน้าต่างๆ จากแถบเมนู',
    dialogue:
      'ตรงนี้คือแผนที่หลักของระบบ! บนคอมจะอยู่ด้านซ้าย (กดปุ่ม ☰ เพื่อย่อ-ขยายได้) ส่วนบนมือถือจะอยู่ด้านล่าง สังเกตตัวเลขสีแดง-น้ำเงิน-เขียวที่บอกจำนวนงานด่วนแต่ละหน้าได้เลย',
    tip: 'ตัวเลขบนเมนูอัปเดตอัตโนมัติแบบเรียลไทม์ ไม่ต้องรีเฟรชหน้าเว็บ',
    sceneKey: 'common-basics',
    hotspot: { x: 2, y: 12, w: 22, h: 84, arrowFrom: 'right' },
  },
  {
    id: 'admin-basics-bell',
    routePath: '/admin/overview',
    targetSelectors: ['[data-tour="header-bell"]'],
    pointerSide: 'bottom',
    calloutLabel: 'กระดิ่งแจ้งเตือน',
    title: 'เช็กแจ้งเตือนด่วนที่ไอคอนกระดิ่ง',
    dialogue:
      'เมื่อมีสินค้าหมด ใกล้หมด หรือพนักงานส่งคำขอใหม่ จุดสีแดงจะเด้งขึ้นที่นี่ กดเพื่อเปิดดูรายการและกระโดดไปยังหน้าที่เกี่ยวข้องได้ทันที!',
    tip: 'กด "อ่านทั้งหมด" ด้านในกระดิ่งเพื่อเคลียร์ตัวเลขแจ้งเตือน',
    sceneKey: 'common-basics',
    hotspot: { x: 89, y: 2, w: 8, h: 12, arrowFrom: 'bottom' },
  },
  {
    id: 'admin-basics-profile',
    routePath: '/admin/overview',
    targetSelectors: ['[data-tour="header-profile-theme"]'],
    pointerSide: 'bottom',
    calloutLabel: 'โปรไฟล์ & โหมดมืด',
    title: 'เปลี่ยนโหมดสว่าง/มืด และแก้ไขโปรไฟล์',
    dialogue:
      'กดปุ่มพระจันทร์/ดวงอาทิตย์เพื่อสลับโหมดสว่าง-มืดได้ตามสบาย และกดที่ชื่อโปรไฟล์เพื่ออัปโหลดรูป แก้ชื่อ เปลี่ยนรหัสผ่าน หรือออกจากระบบ',
    tip: 'ระบบจะจำธีมสีที่คุณเลือกไว้ให้โดยอัตโนมัติในครั้งถัดไป',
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
    calloutLabel: 'เมนูหลักของคุณ',
    title: 'สลับใช้งานแต่ละหน้าจากแถบเมนู',
    dialogue:
      'แถบเมนูนี้พาคุณไปได้ทุกหน้าตามสิทธิ์ของคุณ บนคอมพิวเตอร์จะอยู่ด้านซ้ายมือ (ซ่อน/แสดงได้จากปุ่ม ☰) และบนมือถือจะอยู่ด้านล่างให้กดถนัดมือ!',
    tip: 'เมนู "คู่มือการใช้งาน" พร้อมให้กลับมาเปิดทัวร์ทบทวนได้ตลอดเวลา',
    sceneKey: 'common-basics',
    hotspot: { x: 2, y: 12, w: 22, h: 84, arrowFrom: 'right' },
  },
  {
    id: 'user-basics-bell',
    routePath,
    targetSelectors: ['[data-tour="header-bell"]'],
    pointerSide: 'bottom',
    calloutLabel: 'แจ้งเตือนสถานะ',
    title: 'ติดตามข่าวสารผ่านกระดิ่งแจ้งเตือน',
    dialogue:
      'เมื่อแอดมินอนุมัติหรือไม่อนุมัติคำขอของคุณ หรือมีสินค้าใกล้หมด กระดิ่งตรงนี้จะขึ้นตัวเลขสีแดงทันที แตะดูแล้วกดไปยังรายการนั้นได้เลย',
    tip: 'ระบบซิงค์แบบเรียลไทม์ เห็นผลอนุมัติทันทีไม่ต้องรอรีเฟรช',
    sceneKey: 'common-basics',
    hotspot: { x: 89, y: 2, w: 8, h: 12, arrowFrom: 'bottom' },
  },
  {
    id: 'user-basics-profile',
    routePath,
    targetSelectors: ['[data-tour="header-profile-theme"]'],
    pointerSide: 'bottom',
    calloutLabel: 'โปรไฟล์ & ธีมสี',
    title: 'ปรับแต่งโปรไฟล์ รหัสผ่าน และโหมดมืด',
    dialogue:
      'แตะปุ่มไอคอนพระจันทร์/ดวงอาทิตย์เพื่อสลับโหมดมืด-สว่าง หรือแตะชื่อของคุณเพื่อเปลี่ยนรูปโปรไฟล์ เปลี่ยนรหัสผ่าน และออกจากระบบ',
    tip: 'รหัสผ่านใหม่ควรมีอย่างน้อย 8 ตัวอักษรเพื่อความปลอดภัย',
    sceneKey: 'common-basics',
    hotspot: { x: 64, y: 2, w: 24, h: 12, arrowFrom: 'bottom' },
  },
];

export const ROLE_TOUR_MISSIONS: Record<ManualAudience, TourMission[]> = {
  admin: [
    {
      id: 'tour-admin-overview',
      sectionId: 'admin-overview',
      stageNumber: 1,
      shortTitle: 'ภาพรวมคลัง',
      title: 'ด่าน 1: ภาพรวมคลังสินค้า (Overview)',
      subtitle: 'ดูตัวเลข KPI กราฟโดนัท และเจาะดูสินค้าต้องเติมแบบทันใจ',
      routePath: '/admin/overview',
      sceneKey: 'admin-overview',
      accent: 'blue',
      steps: [
        {
          id: 'admin-ov-kpi',
          routePath: '/admin/overview',
          targetSelectors: ['[data-tour="overview-kpi"]'],
          pointerSide: 'bottom',
          calloutLabel: 'แตะการ์ดเพื่อกรอง!',
          title: 'การ์ด KPI สรุปสถานะทั้งคลัง',
          dialogue:
            'ยินดีต้อนรับสู่หน้าภาพรวม! การ์ด 3 ใบด้านบนนี้ไม่ใช่แค่ตัวเลขโชว์ แต่กดเพื่อกรองรายการสินค้าด้านล่างได้ทันที ลองแตะ "ต้องเติม" เพื่อดูเฉพาะของที่ใกล้หมดหรือหมดได้เลย',
          tip: 'แตะการ์ดเดิมซ้ำอีกครั้งเพื่อยกเลิกตัวกรองและกลับมาดูทั้งหมด',
          sceneKey: 'admin-overview',
          hotspot: { x: 26, y: 16, w: 70, h: 19, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-ov-donut',
          routePath: '/admin/overview',
          targetSelectors: ['[data-tour="overview-donut"]'],
          pointerSide: 'right',
          calloutLabel: 'กราฟโดนัทกดได้!',
          title: 'กราฟโดนัทสัดส่วนสต๊อก',
          dialogue:
            'กราฟนี้แสดงสัดส่วนสินค้า "ปกติ / ใกล้หมด / หมด" แบบเรียลไทม์ คุณสามารถจิ้มที่วงกลมสีหรือปุ่มด้านข้าง (ปกติ, ใกล้หมด, หมด) เพื่อคัดเฉพาะกลุ่มนั้นออกมาดูได้ทันที!',
          tip: 'สีเขียว = ปกติ, สีเหลือง = ใกล้หมด, สีแดง = หมดสต๊อก',
          sceneKey: 'admin-overview',
          hotspot: { x: 26, y: 38, w: 34, h: 31, arrowFrom: 'right' },
        },
        {
          id: 'admin-ov-cats',
          routePath: '/admin/overview',
          targetSelectors: ['[data-tour="overview-categories"]'],
          pointerSide: 'left',
          calloutLabel: 'เจาะรายหมวดหมู่',
          title: 'สรุปสถานะแยกตามหมวดหมู่',
          dialogue:
            'อยากรู้ว่าหมวด "เครื่องดื่ม" หรือ "ของใช้" มีอะไรต้องเติมบ้าง? แตะแถบหมวดหมู่ตรงนี้เพื่อกรองเฉพาะหมวดนั้น แถบสีแดงจะช่วยเตือนหมวดที่ต้องรีบเติมก่อน!',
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
          calloutLabel: 'แตะเพื่อปรับสต๊อกไว',
          title: 'รายการสินค้าเรียงตามความเร่งด่วน',
          dialogue:
            'สินค้าที่ "หมด" และ "ใกล้หมด" จะถูกดันขึ้นมาอยู่ด้านบนเสมอ! แตะที่การ์ดสินค้าใบไหนก็ได้ ระบบจะพาไปหน้าอัปเดตสถานะของชิ้นนั้นทันที',
          sceneKey: 'admin-overview',
          hotspot: { x: 26, y: 73, w: 70, h: 22, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-admin-products',
      sectionId: 'admin-products',
      stageNumber: 2,
      shortTitle: 'จัดการสินค้า',
      title: 'ด่าน 2: จัดการสินค้าและสต๊อก (Products)',
      subtitle: 'เพิ่มสินค้าใหม่ ปรับยอดคงเหลือด้วยปุ่ม +/− และตั้งไม่ใช้งาน',
      routePath: '/admin/products',
      sceneKey: 'admin-products',
      accent: 'emerald',
      steps: [
        {
          id: 'admin-prod-add',
          routePath: '/admin/products',
          targetSelectors: [
            '[data-tour="products-add-btn"]',
            '[data-tour="products-top"]',
          ],
          pointerSide: 'bottom',
          calloutLabel: 'เพิ่มสินค้าที่นี่!',
          title: 'ปุ่ม "+ เพิ่มสินค้าใหม่" (เพิ่มหลายชิ้นรวดได้)',
          dialogue:
            'จะเพิ่มสินค้าเข้าคลัง กดปุ่มนี้เลย! เลือกได้ทั้งแบบ "นับเป็นจำนวน" และ "เลือกสถานะ" แถมกด "+ เพิ่มลงรายการ" เพื่อเพิ่มหลายสินค้าพร้อมกันในครั้งเดียวได้ด้วย',
          tip: 'การ์ดด้านซ้ายจะคอยสรุปจำนวนสินค้าที่หมดและใกล้หมดให้เห็นตลอดเวลา',
          sceneKey: 'admin-products',
          hotspot: { x: 69, y: 16, w: 27, h: 13, arrowFrom: 'left' },
        },
        {
          id: 'admin-prod-toolbar',
          routePath: '/admin/products',
          targetSelectors: ['[data-tour="products-toolbar"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ค้นหา & ตัวกรอง',
          title: 'ค้นหาและกรองสินค้าในพริบตา',
          dialogue:
            'พิมพ์ชื่อสินค้าในช่องค้นหา หรือใช้ปุ่มเลือกหมวดหมู่และปุ่มกรองสถานะ (หมด / ใกล้หมด / มีพอ) ร่วมกัน เพื่อหาของที่ต้องการได้ภายในไม่กี่วินาที',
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
          calloutLabel: 'ตั้งไม่ใช้งานโดยไม่ลบ',
          title: 'ตั้งสินค้าเป็นไม่ใช้งาน & กู้คืนได้ทุกเมื่อ',
          dialogue:
            'สินค้าไหนพักใช้งานชั่วคราวไม่ต้องลบ! กดปุ่ม "ไม่ใช้งาน" เพื่อเลือกตั้งเป็นไม่ใช้งานหลายชิ้นพร้อมกัน ข้อมูลเดิมจะยังอยู่ครบและกดดู/กู้คืนได้ที่ปุ่ม "รายการที่ไม่ใช้งาน"',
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
          calloutLabel: 'ปรับยอดด้วย − / +',
          title: 'อัปเดตยอดคงเหลือหรือสถานะบนการ์ด',
          dialogue:
            'บนการ์ดสินค้า กดปุ่ม − / + หรือพิมพ์เลขเพิ่ม-ลด ระบบจะโชว์ยอดใหม่ให้ดูก่อน (เช่น 5 → 10) แล้วกด "บันทึกยอด" ส่วนปุ่ม "แก้ไข" และ "สถานะ" มุมขวาบนเอาไว้ปรับรายละเอียดเพิ่มเติม',
          tip: 'สินค้าแบบเลือกสถานะสามารถแตะปุ่ม มีพอ / ใกล้หมด / หมด ได้ทันทีโดยไม่ต้องนับชิ้น',
          sceneKey: 'admin-products',
          hotspot: { x: 26, y: 49, w: 34, h: 44, arrowFrom: 'right' },
        },
      ],
    },
    {
      id: 'tour-admin-requests',
      sectionId: 'admin-requests',
      stageNumber: 3,
      shortTitle: 'คำขอสินค้า',
      title: 'ด่าน 3: อนุมัติคำขอสินค้า (Requests)',
      subtitle: 'ตรวจคำขอจากพนักงาน กดอนุมัติ/ไม่อนุมัติ และดูประวัติย้อนหลัง',
      routePath: '/admin/requests',
      sceneKey: 'admin-requests',
      accent: 'amber',
      steps: [
        {
          id: 'admin-req-tabs',
          routePath: '/admin/requests',
          beforeStepClickSelector: '[data-tour="admin-req-tab-pending"]',
          targetSelectors: ['[data-tour="admin-req-controls"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ค้นหา & สลับแท็บ',
          title: 'แท็บคำขอรออนุมัติ vs ประวัติคำขอ',
          dialogue:
            'ด้านบนนี้ใช้ค้นหาคำขอตามชื่อพนักงานหรือชื่อสินค้า และสลับดูระหว่าง "คำขอสินค้า" ที่รอคุณพิจารณา กับ "ประวัติคำขอสินค้า" ที่เคยจัดการไปแล้ว',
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
          calloutLabel: 'อนุมัติ / ไม่อนุมัติ',
          title: 'พิจารณาคำขอและเพิ่มสินค้าใหม่ในคลิกเดียว',
          dialogue:
            'เมื่อกด "อนุมัติ" หากเป็นสินค้าใหม่ ระบบจะให้ตั้งค่าหมวดหมู่และขั้นต่ำในหน้าต่างเดียวกัน แล้วส่งเข้าหน้า "รับเข้าคลัง" และ "รายการซื้อ" ให้อัตโนมัติ! หรือกด "ไม่อนุมัติ" เพื่อส่งเหตุผลกลับหาพนักงาน',
          tip: 'พนักงานผู้ขอจะได้รับแจ้งเตือนที่รูปกระดิ่งทันทีที่คุณกดยืนยัน',
          sceneKey: 'admin-requests',
          hotspot: { x: 26, y: 34, w: 70, h: 56, arrowFrom: 'top' },
        },
        {
          id: 'admin-req-history',
          routePath: '/admin/requests',
          beforeStepClickSelector: '[data-tour="admin-req-tab-history"]',
          targetSelectors: ['[data-tour="admin-req-tab-history"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ดูประวัติย้อนหลัง',
          title: 'ตรวจสอบประวัติคำขอที่อนุมัติหรือปฏิเสธแล้ว',
          dialogue:
            'ในแท็บ "ประวัติคำขอสินค้า" คุณกรองดูเฉพาะที่ "อนุมัติแล้ว" หรือ "ไม่อนุมัติ" ได้ และคำขอที่อนุมัติแล้วจะมีปุ่มลัดพาไปยังหน้ารายการซื้อทันที!',
          sceneKey: 'admin-requests',
          hotspot: { x: 64, y: 16, w: 32, h: 13, arrowFrom: 'bottom' },
        },
      ],
    },
    {
      id: 'tour-admin-receive',
      sectionId: 'admin-receive',
      stageNumber: 4,
      shortTitle: 'รับเข้าคลัง',
      title: 'ด่าน 4: รับสินค้าเข้าคลัง (Receive)',
      subtitle: 'บันทึกรับของที่ซื้อมาเข้าสต๊อกจริง ทั้งทีละชิ้นและรับหลายรายการรวด',
      routePath: '/admin/receive',
      sceneKey: 'admin-receive',
      accent: 'emerald',
      steps: [
        {
          id: 'admin-rcv-summary',
          routePath: '/admin/receive',
          targetSelectors: ['[data-tour="receive-summary"]'],
          pointerSide: 'bottom',
          calloutLabel: 'รับหลายรายการรวด!',
          title: 'สรุปรายการรอรับของ & โหมดรับหลายรายการ',
          dialogue:
            'หน้านี้รวมสินค้าที่ต้องเติมและคำขอที่อนุมัติแล้วไว้ที่เดียว! ถ้าของมาส่งทีเดียวหลายกล่อง กดปุ่ม "รับเข้าหลายรายการ" เพื่อติ๊กเลือกและรับเข้าคลังพร้อมกันได้ไวสุดๆ',
          tip: 'หากรอบนี้ไม่ได้ซื้อบางรายการ กด "ยกเลิกหลายรายการ" เพื่อข้ามรอบไว้ก่อนได้',
          sceneKey: 'admin-receive',
          hotspot: { x: 26, y: 17, w: 70, h: 19, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-rcv-filter',
          routePath: '/admin/receive',
          targetSelectors: ['[data-tour="receive-controls"]'],
          pointerSide: 'bottom',
          calloutLabel: 'กรองตามที่มา',
          title: 'ค้นหาและแยกดู เติมสต๊อก / คำขอพนักงาน',
          dialogue:
            'ใช้ช่องค้นหาหรือแตะปุ่ม "เติมสต๊อก" / "คำขอพนักงาน" เพื่อแยกตรวจรับสินค้าที่มาส่งได้สะดวก ไม่สับสน',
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
          calloutLabel: 'กดรับเข้าคลังตรงนี้',
          title: 'กด "รับเข้าคลัง" เพื่อบวกสต๊อกอัตโนมัติ',
          dialogue:
            'เมื่อของถึงคลัง กดปุ่มสีเขียว "รับเข้าคลัง" แล้วตรวจจำนวนจริงที่ได้รับ ระบบจะบวกยอดเข้าคลัง บันทึกประวัติ และปิดรายการคำขอให้อัตโนมัติทันที!',
          sceneKey: 'admin-receive',
          hotspot: { x: 26, y: 56, w: 70, h: 36, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-admin-users',
      sectionId: 'admin-users',
      stageNumber: 5,
      shortTitle: 'จัดการพนักงาน',
      title: 'ด่าน 5: จัดการพนักงานและสิทธิ์ (Users)',
      subtitle: 'สร้างบัญชีใหม่ มอบหมายสิทธิ์อัปเดตสต๊อก และรีเซ็ตรหัสผ่าน',
      routePath: '/admin/users',
      sceneKey: 'admin-users',
      accent: 'violet',
      steps: [
        {
          id: 'admin-users-add',
          routePath: '/admin/users',
          targetSelectors: [
            '[data-tour="users-add-btn"]',
            '[data-tour="users-topbar"]',
          ],
          pointerSide: 'bottom',
          calloutLabel: 'สร้างบัญชีใหม่',
          title: 'เพิ่มบัญชีพนักงานใหม่เข้าสู่ระบบ',
          dialogue:
            'กดปุ่ม "เพิ่มผู้ใช้" มุมขวาบนเพื่อสร้างบัญชีให้พนักงานใหม่ กำหนด Username รหัสผ่าน (8 ตัวขึ้นไป) และเลือกสิทธิ์ได้ทันที ทุกคนที่สร้างใหม่จะมีเมนูคู่มือใช้งานติดตัวอัตโนมัติ!',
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
          calloutLabel: 'กด "จัดการ" มอบสิทธิ์',
          title: 'มอบหมายอัปเดตสต๊อก แก้รหัส หรือปิดบัญชี',
          dialogue:
            'กดปุ่ม "จัดการ" บนการ์ดพนักงานเพื่อ "มอบหมายอัปเดตสต๊อก" (อัปเกรดเป็นพนักงานรับมอบหมาย), รีเซ็ตรหัสผ่าน หรือ "ปิดการใช้งานบัญชี" เมื่อพนักงานลาออกโดยยังเก็บประวัติเดิมไว้ครบ',
          tip: 'แนะนำใช้ "ปิดการใช้งานบัญชี" แทนการลบ เพื่อให้ประวัติการนับสต๊อกย้อนหลังยังอยู่สมบูรณ์',
          sceneKey: 'admin-users',
          hotspot: { x: 26, y: 33, w: 70, h: 55, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-admin-reports',
      sectionId: 'admin-reports',
      stageNumber: 6,
      shortTitle: 'รายงานสรุป',
      title: 'ด่าน 6: รายงานสรุปและส่งออก (Reports)',
      subtitle: 'ดูใบรายการซื้อ ตรวจประวัติทั้งระบบ และส่งออก Text / Excel / PDF',
      routePath: '/admin/reports',
      sceneKey: 'admin-reports',
      accent: 'cyan',
      steps: [
        {
          id: 'admin-rep-tabs',
          routePath: '/admin/reports',
          beforeStepClickSelector: '[data-tour="reports-tab-purchase"]',
          targetSelectors: ['[data-tour="reports-tabs"]'],
          pointerSide: 'bottom',
          calloutLabel: 'เลือกประเภทรายงาน',
          title: 'สลับดู "รายการซื้อ" และ "ประวัติการเปลี่ยนแปลง"',
          dialogue:
            'หน้ารายงานมี 2 แท็บหลัก: "รายการซื้อ" สำหรับสรุปของที่ต้องไปซื้อทั้งหมด และ "ประวัติการเปลี่ยนแปลง" สำหรับตรวจสอบย้อนหลังทุกการเคลื่อนไหวของสต๊อกทั้งระบบ',
          sceneKey: 'admin-reports',
          hotspot: { x: 26, y: 17, w: 70, h: 12, arrowFrom: 'bottom' },
        },
        {
          id: 'admin-rep-export',
          routePath: '/admin/reports',
          beforeStepClickSelector: '[data-tour="reports-tab-purchase"]',
          targetSelectors: ['[data-tour="reports-export"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ส่งออก 3 รูปแบบ!',
          title: 'ส่งออกเป็น Text, Excel (.XLS) หรือ PDF',
          dialogue:
            'ปุ่ม "ส่งออก" ตรงนี้เด็ดมาก! เลือกส่งออกเป็น Text (คัดลอกส่งแชต LINE ได้เลย), Excel (.XLS) หรือ PDF พร้อมช่องติ๊กตรวจรับและช่องลงชื่อ ใช้ได้กับทั้ง 2 แท็บ!',
          tip: 'ตัวกรองที่คุณเลือกอยู่ (เช่น ช่วงวันที่ หรือพนักงาน) จะติดไปกับไฟล์ที่ส่งออกทันที',
          sceneKey: 'admin-reports',
          hotspot: { x: 76, y: 32, w: 20, h: 12, arrowFrom: 'left' },
        },
        {
          id: 'admin-rep-changes',
          routePath: '/admin/reports',
          beforeStepClickSelector: '[data-tour="reports-tab-changes"]',
          targetSelectors: ['[data-tour="reports-changes-filters"]'],
          pointerSide: 'bottom',
          calloutLabel: 'กรองวันที่ & พนักงาน',
          title: 'เจาะดูประวัติละเอียดตามช่วงวันที่และพนักงาน',
          dialogue:
            'เมื่อสลับมาที่ "ประวัติการเปลี่ยนแปลง" คุณเลือกช่วงวันที่จากปฏิทิน พ.ศ. กรองเฉพาะพนักงานคนใดคนหนึ่ง หรือกด "ล้างประวัติ" เพื่อเคลียร์ข้อมูลเก่าตามช่วงวันที่ได้เลย',
          sceneKey: 'admin-reports',
          hotspot: { x: 26, y: 47, w: 70, h: 24, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-admin-basics',
      sectionId: 'common-basics',
      stageNumber: 7,
      shortTitle: 'เมนู & เครื่องมือ',
      title: 'ด่าน 7: แถบนำทาง แจ้งเตือน และโปรไฟล์',
      subtitle: 'รู้จักปุ่มนำทาง กระดิ่งแจ้งเตือน โหมดมืด และเมนูโปรไฟล์ด้านบน',
      routePath: '/admin/overview',
      sceneKey: 'common-basics',
      accent: 'rose',
      steps: ADMIN_COMMON_STEPS,
    },
  ],

  staff: [
    {
      id: 'tour-staff-products',
      sectionId: 'staff-products',
      stageNumber: 1,
      shortTitle: 'อัปเดตสต๊อก',
      title: 'ด่าน 1: จัดการและอัปเดตสต๊อกสินค้า',
      subtitle: 'ตรวจนับสต๊อก ปรับยอดด้วยปุ่ม +/− เพิ่มสินค้า และตั้งไม่ใช้งาน',
      routePath: '/user/products',
      sceneKey: 'staff-products',
      accent: 'blue',
      steps: [
        {
          id: 'staff-prod-top',
          routePath: '/user/products',
          targetSelectors: [
            '[data-tour="products-add-btn"]',
            '[data-tour="products-top"]',
          ],
          pointerSide: 'bottom',
          calloutLabel: 'เช็กยอด & เพิ่มสินค้า',
          title: 'สรุปรายการต้องเติม & เพิ่มสินค้าใหม่',
          dialogue:
            'ในฐานะพนักงานรับมอบหมาย ด้านบนจะบอกจำนวนสินค้าที่ต้องเติม พร้อมปุ่ม "+ เพิ่มสินค้าใหม่" ให้คุณเพิ่มสินค้าเข้าคลังได้ทั้งทีละชิ้นและหลายชิ้นพร้อมกัน!',
          sceneKey: 'staff-products',
          hotspot: { x: 69, y: 16, w: 27, h: 13, arrowFrom: 'left' },
        },
        {
          id: 'staff-prod-toolbar',
          routePath: '/user/products',
          targetSelectors: ['[data-tour="products-toolbar"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ค้นหา & ตั้งไม่ใช้งาน',
          title: 'ค้นหา กรองหมวดหมู่/สถานะ และตั้งไม่ใช้งาน',
          dialogue:
            'ใช้ช่องค้นหาคู่กับตัวกรองหมวดหมู่และสถานะเพื่อหาสินค้าได้รวดเร็ว และสามารถกด "ไม่ใช้งาน" เพื่อพักสินค้าที่ยังไม่ใช้งานโดยไม่ลบข้อมูลได้ด้วย',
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
          calloutLabel: 'ปรับยอดแล้วกดบันทึก!',
          title: 'ปรับจำนวนคงเหลือหรือสถานะบนการ์ดทันที',
          dialogue:
            'กดปุ่ม − / + เพื่อเพิ่ม-ลดจำนวนตามที่นับจริง ระบบจะแสดงตัวอย่างยอดใหม่ให้เห็นก่อนกด "บันทึกยอด" และหากเป็นของแบบเลือกสถานะก็แตะ มีพอ / ใกล้หมด / หมด ได้เลย',
          tip: 'เมื่อปรับสต๊อกลดลงจนใกล้หมดหรือหมด ระบบจะส่งแจ้งเตือนไปหาแอดมินทันที',
          sceneKey: 'staff-products',
          hotspot: { x: 26, y: 49, w: 34, h: 44, arrowFrom: 'right' },
        },
      ],
    },
    {
      id: 'tour-staff-receive',
      sectionId: 'staff-receive',
      stageNumber: 2,
      shortTitle: 'รับเข้าคลัง',
      title: 'ด่าน 2: รับสินค้าเข้าคลัง (Receive)',
      subtitle: 'บันทึกรับสินค้าที่มาส่งเข้าสต๊อกจริง ทั้งรายชิ้นและหลายรายการ',
      routePath: '/user/receive',
      sceneKey: 'staff-receive',
      accent: 'emerald',
      steps: [
        {
          id: 'staff-rcv-summary',
          routePath: '/user/receive',
          targetSelectors: ['[data-tour="receive-summary"]'],
          pointerSide: 'bottom',
          calloutLabel: 'รับทีเดียวหลายชิ้น!',
          title: 'สรุปรายการรอรับของ & โหมดเลือกหลายรายการ',
          dialogue:
            'เมื่อของที่สั่งซื้อมาส่งที่คลัง เปิดหน้านี้เลย! ถ้ามาพร้อมกันหลายชิ้น กด "รับเข้าหลายรายการ" เพื่อติ๊กเลือกและบันทึกเข้าคลังทีเดียวได้ประหยัดเวลามาก',
          sceneKey: 'staff-receive',
          hotspot: { x: 26, y: 17, w: 70, h: 19, arrowFrom: 'bottom' },
        },
        {
          id: 'staff-rcv-controls',
          routePath: '/user/receive',
          targetSelectors: ['[data-tour="receive-controls"]'],
          pointerSide: 'bottom',
          calloutLabel: 'กรองรายการ',
          title: 'ค้นหาและกรองดู เติมสต๊อก / คำขอพนักงาน',
          dialogue:
            'พิมพ์ชื่อสินค้าเพื่อหาของที่เพิ่งแกะกล่อง หรือกดชิปกรองเพื่อแยกดูระหว่างรายการเติมสต๊อกกับรายการจากคำขอพนักงาน',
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
          calloutLabel: 'กดรับเข้าคลังที่นี่',
          title: 'ตรวจนับจริงแล้วกด "รับเข้าคลัง"',
          dialogue:
            'กดปุ่มสีเขียว "รับเข้าคลัง" กรอกจำนวนที่รับจริงและหมายเหตุ แล้วกดยืนยัน ยอดจะถูกบวกเข้าสต๊อกและบันทึกลงประวัติทันที',
          tip: 'กรุณาตรวจนับจำนวนจริงก่อนกดยืนยันทุกครั้งนะ!',
          sceneKey: 'staff-receive',
          hotspot: { x: 26, y: 56, w: 70, h: 36, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-staff-requests',
      sectionId: 'staff-requests',
      stageNumber: 3,
      shortTitle: 'คำขอสินค้า',
      title: 'ด่าน 3: ส่งคำขอสินค้าและติดตามผล',
      subtitle: 'ขอเติมสินค้าเดิมหรือเสนอเพิ่มสินค้าใหม่หลายรายการในคำขอเดียว',
      routePath: '/user/requests',
      sceneKey: 'user-requests',
      accent: 'amber',
      steps: [
        {
          id: 'staff-req-tabs',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-tabs"]'],
          pointerSide: 'bottom',
          calloutLabel: 'สลับแท็บตรงนี้',
          title: 'สลับระหว่าง "ขอสินค้า" และ "คำขอของฉัน"',
          dialogue:
            'อยากสั่งซื้อของใหม่หรือเติมของเดิม กดแท็บ "ขอสินค้า" และหากต้องการเช็กว่าแอดมินอนุมัติหรือยัง ให้กดแท็บ "คำขอของฉัน"',
          sceneKey: 'user-requests',
          hotspot: { x: 34, y: 15, w: 54, h: 11, arrowFrom: 'bottom' },
        },
        {
          id: 'staff-req-mode',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-mode"]'],
          pointerSide: 'bottom',
          calloutLabel: 'เลือกสินค้าใหม่/เดิม',
          title: 'เลือก "+ สินค้าใหม่" หรือ "เลือกจากคลังเดิม"',
          dialogue:
            'ถ้าเป็นของที่ยังไม่มีในระบบเลือก "+ สินค้าใหม่" แล้วกรอกชื่อ-หมวด-หน่วยนับ แต่ถ้ามีในคลังแล้วเลือก "เลือกจากคลังเดิม" เพื่อเลือกชื่อและดูยอดคงเหลือปัจจุบันได้เลย',
          sceneKey: 'user-requests',
          hotspot: { x: 30, y: 31, w: 62, h: 12, arrowFrom: 'bottom' },
        },
        {
          id: 'staff-req-submit',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-submit-area"]'],
          pointerSide: 'top',
          calloutLabel: 'รวมหลายรายการแล้วส่ง!',
          title: 'เพิ่มหลายรายการในคำขอเดียวแล้วกดส่ง',
          dialogue:
            'กดปุ่ม "+ เพิ่มลงรายการคำขอ" เพื่อสะสมของหลายอย่างในใบคำขอเดียว ใส่หมายเหตุเพิ่มเติม แล้วกด "ส่งคำขอสินค้า" ส่งตรงถึงแอดมินได้เลย!',
          sceneKey: 'user-requests',
          hotspot: { x: 30, y: 74, w: 62, h: 20, arrowFrom: 'top' },
        },
        {
          id: 'staff-req-mine',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-mine"]',
          targetSelectors: ['[data-tour="user-req-mine-area"]'],
          pointerSide: 'top',
          calloutLabel: 'ติดตามผลอนุมัติ',
          title: 'เช็กสถานะ ยกเลิก หรือส่งคำขอใหม่อีกครั้ง',
          dialogue:
            'ในแท็บ "คำขอของฉัน" ดูสถานะได้ครบ (รออนุมัติ / อนุมัติแล้ว / ไม่อนุมัติ) ถ้าถูกปฏิเสธก็อ่านเหตุผลจากแอดมินแล้วกดส่งคำขอใหม่โดยไม่ต้องพิมพ์ซ้ำทั้งหมด!',
          sceneKey: 'user-requests-mine',
          hotspot: { x: 26, y: 38, w: 70, h: 55, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-staff-history',
      sectionId: 'staff-history',
      stageNumber: 4,
      shortTitle: 'ประวัติของฉัน',
      title: 'ด่าน 4: ประวัติการทำงานของฉัน (History)',
      subtitle: 'ตรวจสอบบันทึกการอัปเดตสต๊อกและรับเข้าคลังย้อนหลังตามวันที่',
      routePath: '/user/history',
      sceneKey: 'user-history',
      accent: 'violet',
      steps: [
        {
          id: 'staff-hist-filters',
          routePath: '/user/history',
          targetSelectors: ['[data-tour="history-filters"]'],
          pointerSide: 'bottom',
          calloutLabel: 'เลือกช่วงวันที่ & ค้นหา',
          title: 'กรองประวัติตามช่วงวันที่และชื่อสินค้า',
          dialogue:
            'กดปุ่ม "เลือกช่วงวันที่" เพื่อดูเฉพาะวันนี้, 7 วันล่าสุด, 30 วันล่าสุด หรือกำหนดวันเอง และพิมพ์ชื่อสินค้าเพื่อค้นหารายการที่ต้องการได้ทันที',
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
          title: 'รายการประวัติย้อนหลังแยกตามวันที่',
          dialogue:
            'ทุกครั้งที่คุณปรับจำนวน (+/−), เปลี่ยนสถานะ หรือรับของเข้าคลัง ระบบจะบันทึกไว้เรียงจากใหม่ไปเก่าพร้อมเวลาที่ดำเนินการ ตรวจสอบย้อนหลังได้เสมอ',
          sceneKey: 'user-history',
          hotspot: { x: 26, y: 53, w: 70, h: 40, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-staff-basics',
      sectionId: 'common-basics',
      stageNumber: 5,
      shortTitle: 'เมนู & เครื่องมือ',
      title: 'ด่าน 5: แถบนำทาง แจ้งเตือน และโปรไฟล์',
      subtitle: 'รู้จักแถบเมนู กระดิ่งแจ้งเตือน โหมดมืด และการแก้ไขโปรไฟล์',
      routePath: '/user/products',
      sceneKey: 'common-basics',
      accent: 'rose',
      steps: USER_COMMON_STEPS('/user/products'),
    },
  ],

  user: [
    {
      id: 'tour-user-products',
      sectionId: 'user-products',
      stageNumber: 1,
      shortTitle: 'เช็กสินค้าในคลัง',
      title: 'ด่าน 1: ตรวจสอบรายการสินค้าในคลัง',
      subtitle: 'ดูยอดคงเหลือและสถานะสินค้าทุกหมวดหมู่แบบเรียลไทม์',
      routePath: '/user/products',
      sceneKey: 'user-products',
      accent: 'blue',
      steps: [
        {
          id: 'user-prod-top',
          routePath: '/user/products',
          targetSelectors: ['[data-tour="products-top"]'],
          pointerSide: 'bottom',
          calloutLabel: 'สรุปของต้องเติม',
          title: 'การ์ดสรุปสถานะคลังสินค้า',
          dialogue:
            'ยินดีต้อนรับสู่หน้าสินค้า! กล่องด้านบนนี้บอกทันทีว่าตอนนี้มีของหมดกี่รายการ ใกล้หมดกี่รายการ จากสินค้าทั้งหมดในคลัง',
          sceneKey: 'user-products',
          hotspot: { x: 26, y: 16, w: 70, h: 14, arrowFrom: 'bottom' },
        },
        {
          id: 'user-prod-toolbar',
          routePath: '/user/products',
          targetSelectors: ['[data-tour="products-toolbar"]'],
          pointerSide: 'bottom',
          calloutLabel: 'ค้นหา & กรองง่ายๆ',
          title: 'ค้นหาชื่อสินค้าและกรองตามหมวดหมู่/สถานะ',
          dialogue:
            'พิมพ์ชื่อสินค้าในช่องค้นหา หรือกดเลือกหมวดหมู่ (เครื่องดื่ม, ของใช้, ขนม, อาหาร) และสถานะ (หมด / ใกล้หมด / มีพอ) เพื่อเช็กของที่ต้องการในไม่กี่วินาที!',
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
          calloutLabel: 'ดูยอดคงเหลือจริง',
          title: 'การ์ดแสดงจำนวนคงเหลือและป้ายสีสถานะ',
          dialogue:
            'การ์ดแต่ละใบจะโชว์จำนวนคงเหลือพร้อมหน่วยนับและป้ายสี (เขียว = มีพอ, เหลือง = ใกล้หมด, แดง = หมด) ถ้าเห็นว่าของหมดหรืออยากเบิกเพิ่ม ไปส่งคำขอที่ด่านถัดไปได้เลย!',
          tip: 'สินค้าที่หมดและใกล้หมดจะถูกเรียงขึ้นมาด้านบนสุดเสมอ',
          sceneKey: 'user-products',
          hotspot: { x: 26, y: 50, w: 34, h: 40, arrowFrom: 'right' },
        },
      ],
    },
    {
      id: 'tour-user-requests',
      sectionId: 'user-requests',
      stageNumber: 2,
      shortTitle: 'ส่งคำขอสินค้า',
      title: 'ด่าน 2: ส่งคำขอสินค้าและติดตามผล',
      subtitle: 'ขอเติมสินค้าเดิมหรือเสนอเพิ่มสินค้าใหม่หลายอย่างในครั้งเดียว',
      routePath: '/user/requests',
      sceneKey: 'user-requests',
      accent: 'amber',
      steps: [
        {
          id: 'user-req-tabs',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-tabs"]'],
          pointerSide: 'bottom',
          calloutLabel: 'สลับ 2 แท็บหลัก',
          title: 'แท็บ "ขอสินค้า" และ "คำขอของฉัน"',
          dialogue:
            'หน้านี้แบ่งเป็น 2 ส่วนง่ายๆ: แท็บซ้าย "ขอสินค้า" เอาไว้สร้างใบคำขอส่งแอดมิน ส่วนแท็บขวา "คำขอของฉัน" เอาไว้เช็กผลอนุมัติทั้งหมดของคุณ',
          sceneKey: 'user-requests',
          hotspot: { x: 34, y: 15, w: 54, h: 11, arrowFrom: 'bottom' },
        },
        {
          id: 'user-req-mode',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-mode"]'],
          pointerSide: 'bottom',
          calloutLabel: 'สินค้าใหม่ หรือ คลังเดิม',
          title: 'เลือกที่มาของสินค้าที่ต้องการขอ',
          dialogue:
            'กด "+ สินค้าใหม่" ถ้าเป็นของที่ยังไม่มีในคลัง หรือกด "เลือกจากคลังเดิม" เพื่อเลือกจากรายชื่อของที่มีอยู่แล้วพร้อมเห็นยอดคงเหลือปัจจุบัน',
          sceneKey: 'user-requests',
          hotspot: { x: 30, y: 31, w: 62, h: 12, arrowFrom: 'bottom' },
        },
        {
          id: 'user-req-submit',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-new"]',
          targetSelectors: ['[data-tour="user-req-submit-area"]'],
          pointerSide: 'top',
          calloutLabel: 'เพิ่มหลายชิ้นแล้วส่ง!',
          title: 'รวมหลายสินค้าในคำขอเดียวแล้วกดส่ง',
          dialogue:
            'ต้องการขอหลายอย่างพร้อมกัน? กด "+ เพิ่มลงรายการคำขอ" เพื่อเก็บไว้ทีละชิ้น ใส่หมายเหตุ/ยี่ห้อที่อยากได้ แล้วกด "ส่งคำขอสินค้า" ให้แอดมินพิจารณาได้เลย!',
          sceneKey: 'user-requests',
          hotspot: { x: 30, y: 74, w: 62, h: 20, arrowFrom: 'top' },
        },
        {
          id: 'user-req-mine',
          routePath: '/user/requests',
          beforeStepClickSelector: '[data-tour="user-req-tab-mine"]',
          targetSelectors: ['[data-tour="user-req-mine-area"]'],
          pointerSide: 'top',
          calloutLabel: 'เช็กสถานะอนุมัติ',
          title: 'ติดตามผล ยกเลิก หรือส่งคำขอใหม่อีกครั้ง',
          dialogue:
            'ในแท็บ "คำขอของฉัน" กรองดูสถานะได้ทุกแบบ คำขอที่ยังรออนุมัติสามารถกดยกเลิกได้ และถ้าถูกไม่อนุมัติก็อ่านเหตุผลจากแอดมินแล้วกด "ส่งคำขอใหม่" เพื่อแก้ไขได้เลย!',
          tip: 'เมื่อแอดมินตอบกลับ จะมีแจ้งเตือนเด้งที่รูปกระดิ่งมุมขวาบนทันที',
          sceneKey: 'user-requests-mine',
          hotspot: { x: 26, y: 38, w: 70, h: 55, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-user-history',
      sectionId: 'user-history',
      stageNumber: 3,
      shortTitle: 'ประวัติของฉัน',
      title: 'ด่าน 3: ประวัติของฉัน (History)',
      subtitle: 'ตรวจสอบรายการย้อนหลังและกรองตามช่วงวันที่ได้สะดวก',
      routePath: '/user/history',
      sceneKey: 'user-history',
      accent: 'violet',
      steps: [
        {
          id: 'user-hist-filters',
          routePath: '/user/history',
          targetSelectors: ['[data-tour="history-filters"]'],
          pointerSide: 'bottom',
          calloutLabel: 'กรองช่วงวันที่',
          title: 'เลือกช่วงวันที่และค้นหาชื่อสินค้า',
          dialogue:
            'กดปุ่ม "เลือกช่วงวันที่" เพื่อดูเฉพาะวันนี้, 7 วัน, 30 วัน หรือระบุช่วงวันเอง พร้อมช่องค้นหาชื่อสินค้าเพื่อเจอรายการที่ต้องการไวๆ',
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
          calloutLabel: 'เรียงตามวันที่',
          title: 'ดูประวัติย้อนหลังจัดกลุ่มตามวัน',
          dialogue:
            'รายการย้อนหลังทั้งหมดจะจัดกลุ่มแยกตามวันที่จากใหม่ไปเก่าให้ดูง่าย พร้อมแสดงเวลาและรายละเอียดของแต่ละรายการ',
          sceneKey: 'user-history',
          hotspot: { x: 26, y: 53, w: 70, h: 40, arrowFrom: 'top' },
        },
      ],
    },
    {
      id: 'tour-user-basics',
      sectionId: 'common-basics',
      stageNumber: 4,
      shortTitle: 'เมนู & เครื่องมือ',
      title: 'ด่าน 4: แถบนำทาง แจ้งเตือน และโปรไฟล์',
      subtitle: 'รู้จักแถบเมนู กระดิ่งแจ้งเตือน โหมดมืด และเมนูโปรไฟล์',
      routePath: '/user/products',
      sceneKey: 'common-basics',
      accent: 'rose',
      steps: USER_COMMON_STEPS('/user/products'),
    },
  ],
};

export function getMissionsForRole(role: ManualAudience): TourMission[] {
  return ROLE_TOUR_MISSIONS[role] ?? ROLE_TOUR_MISSIONS.user;
}

export function findMissionBySectionId(
  role: ManualAudience,
  sectionId: string,
): TourMission | undefined {
  return getMissionsForRole(role).find((mission) => mission.sectionId === sectionId);
}
