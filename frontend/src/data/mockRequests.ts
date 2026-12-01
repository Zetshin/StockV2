import type { ProductRequest } from '../types/request';

export const INITIAL_MOCK_REQUESTS: ProductRequest[] = [
  {
    id: 'req-1',
    requesterName: 'Art',
    productName: 'โอรีโอ้',
    quantity: 2,
    unit: 'ห่อ',
    reason: 'ของที่จุดใช้งานหมด',
    extraNote: 'ขอรสช็อกโกแลตครับ',
    status: 'pending',
    createdAtLabel: '25 พ.ย. 2026, 09:30 น.',
  },
  {
    id: 'req-2',
    requesterName: 'Art',
    productName: 'น้ำดื่ม',
    quantity: 6,
    unit: 'ขวด',
    reason: 'ใช้สำหรับนักศึกษาฝึกงาน',
    status: 'approved',
    approvedStatusText: 'อนุมัติแล้ว · รอจัดซื้อ',
    createdAtLabel: '22 พ.ย. 2026, 10:15 น.',
    updatedAtLabel: '22 พ.ย. 2026, 10:40 น.',
  },
  {
    id: 'req-3',
    requesterName: 'Art',
    productName: 'โค้ก',
    quantity: 3,
    unit: 'กระป๋อง',
    reason: 'อยากกินโค้ก',
    status: 'rejected',
    rejectReason:
      'สินค้าในคลังไม่เพียงพอ (คงเหลือ 0)\nโปรดเลือกสินค้าอื่นหรือส่งคำขอใหม่',
    createdAtLabel: '23 พ.ย. 2026, 14:15 น.',
  },
];
