// เชื่อมต่อ NestJS Backend (ใช้ค่า API_BASE จาก config.js)
// เก็บสถานะล็อกอินไว้ใน sessionStorage (ปิดแท็บ/ปิดเว็บแล้วต้องล็อกอินใหม่)
const TOKEN_KEY = 'siamit_access_token';
const getToken = () => {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
};
const setToken = (t) => {
  try {
    if (t) window.sessionStorage.setItem(TOKEN_KEY, t);
    else window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {}
};

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));

function toast(m) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = m;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

function ok(r) {
  if (r && r.error) {
    toast(r.error.message || 'เกิดข้อผิดพลาด');
    return false;
  }
  return true;
}

async function api(method, path, body) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  try {
    const res = await fetch(API_BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { message: text };
      }
    }
    if (!res.ok) {
      const msg = Array.isArray(payload?.message)
        ? payload.message.join(', ')
        : payload?.message || payload?.detail || `HTTP ${res.status}`;
      if (res.status === 401 && path !== '/api/auth/login') {
        setToken('');
      }
      return { data: null, error: { message: msg, status: res.status } };
    }
    return { data: payload, error: null };
  } catch (err) {
    return {
      data: null,
      error: { message: err?.message || 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้' },
    };
  }
}

async function profile() {
  if (!getToken()) return null;
  const r = await api('GET', '/api/auth/me');
  return r.error ? null : r.data;
}

let ME = null; // โปรไฟล์ของคนที่ล็อกอินอยู่ (ใช้ร่วมกันทุกหน้า)
async function guard(role) {
  const p = await profile();
  if (!p) {
    location.href = 'index.html';
    return null;
  }
  if (role && p.role !== role) {
    location.href = p.role === 'ADMIN' ? 'admin.html' : 'staff.html';
    return null;
  }
  ME = p;
  return p;
}

async function logout() {
  if (getToken()) {
    await api('POST', '/api/auth/logout');
  }
  setToken('');
  location.href = 'index.html';
}

// เชื่อมต่อ Server-Sent Events (SSE) สำหรับอัปเดตข้อมูลแบบเรียลไทม์ข้ามหน้าจอ
let _liveSource = null;
let _liveTimer = null;
function subscribeLive(onChange) {
  const token = getToken();
  if (!token || typeof EventSource === 'undefined') return;
  if (_liveSource) {
    _liveSource.close();
    _liveSource = null;
  }
  const url = `${API_BASE}/api/events?token=${encodeURIComponent(token)}`;
  const es = new EventSource(url);
  es.addEventListener('change', () => {
    clearTimeout(_liveTimer);
    _liveTimer = setTimeout(() => {
      onChange();
    }, 120);
  });
  _liveSource = es;
}

// ===== หน่วย + วิธีนับสินค้า (ตรงตาม Schema 6 ตาราง) =====
const UNITS = ['ชิ้น', 'ขวด', 'อัน', 'ถุง', 'แพ็ค', 'กล่อง', 'ซอง', 'ม้วน', 'ชุด', 'แผง', 'ลัง', 'กระป๋อง', 'ฟอง', 'แก้ว', 'โหล', 'ห่อ'];
const STL = { NORMAL: 'มีพอ', LOW: 'ใกล้หมด', OUT_OF_STOCK: 'หมด' };
const ST_TO_CLS = { NORMAL: 'ok', LOW: 'low', OUT_OF_STOCK: 'out' };
const isSt = (p) => p.count_method === 'STATUS';
const stOf = (p) => {
  if (isSt(p)) {
    return p.current_status === 'OUT_OF_STOCK'
      ? 'out'
      : p.current_status === 'LOW'
        ? 'low'
        : 'ok';
  }
  const q = +(p.current_qty ?? 0);
  const m = +(p.min_qty ?? 0);
  if (q <= 0) return 'out';
  if (q > m) return 'ok';
  return m > 0 && q / m <= 0.25 ? 'crit' : 'low';
};
const TAGC = { ok: 'grn', low: 'amb', crit: 'org', out: 'red' };
const LVN = { ok: 'ปกติ', low: 'ใกล้หมด', crit: 'เหลือน้อยมาก', out: 'หมด' };
const LVN_PROD = { ok: 'มีในสต๊อก', low: 'ใกล้หมด', crit: 'เหลือน้อยมาก', out: 'หมด' };
const fmtQ = (p) => `${p.current_qty ?? 0}${p.unit ? ' ' + esc(p.unit) : ''}`;

const CATS = ['ของกิน', 'เครื่องดื่ม', 'ของใช้'];
const FILTER_CATS = ['ของกิน', 'เครื่องดื่ม', 'ของใช้'];

// ===== บันทึกสินค้าผ่าน NestJS API =====
async function saveProduct(v, id) {
  return id
    ? api('PATCH', `/api/products/${encodeURIComponent(id)}`, v)
    : api('POST', '/api/products', v);
}

// ===== โปรไฟล์ & ส่วนหัว =====
const avHtml = (u, cls = '') => {
  if (cls === 'hdr' || cls === 'xl') {
    return `<span class="av av-illus ${cls}"><img src="assets/avatar-default.svg" width="60" height="62" alt=""></span>`;
  }
  const initial = Array.from(String((u && (u.full_name || u.username)) || '?').trim())[0] || '?';
  return `<span class="av ${cls}">${esc(initial.toUpperCase())}</span>`;
};

function setHeader(p, text) {
  const w = $('#who');
  if (w) w.textContent = text;
  const m = $('#me');
  if (m) m.innerHTML = avHtml(p, 'hdr');
}

function setNotifCount(n) {
  const b = $('#notifBadge');
  if (!b) return;
  b.hidden = !n;
  b.textContent = n > 99 ? '99+' : String(n);
}

function openMe() {
  const d = $('#sheet');
  d.innerHTML = `<div class="sheet-hd"><h2>โปรไฟล์ของฉัน</h2></div>
  <div class="prof">${avHtml(ME, 'xl')}<div><b>${esc(ME.full_name)}</b><p class="mut">@${esc(ME.username)} · ${ME.role === 'ADMIN' ? 'แอดมิน' : 'พนักงาน'}</p></div></div>
  <div class="sheet-stack">
    <button type="button" class="fbtn sec" onclick="$('#sheet').close();confirmLogout()">ออกจากระบบ</button>
    <button type="button" class="fbtn muted" onclick="$('#sheet').close()">ปิด</button>
  </div>`;
  d.showModal();
}

// ===== ยืนยันออกจากระบบ (Figma 960:6157) =====
function confirmLogout() {
  const d = $('#modal');
  d.className = 'center-modal logout-modal';
  d.innerHTML = `<div class="logout-box">
    <h2>ยืนยันการออกจากบัญชี?</h2>
    <div class="logout-acts">
      <button type="button" class="logout-cancel" onclick="$('#modal').close()">ยกเลิก</button>
      <button type="button" class="logout-ok" onclick="$('#modal').close();logout()">ยืนยัน</button>
    </div>
  </div>`;
  d.showModal();
}

// ===== รูปแบบวันที่ภาษาไทย + Helper คำขอสินค้า =====
function fmtThaiDateTime(iso) {
  if (!iso) return '-';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '-';
  const d = dt.toLocaleDateString('th-TH-u-ca-gregory', { day: 'numeric', month: 'short', year: 'numeric' });
  const t = dt.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${d}, ${t} น.`;
}

function fmtReqItemsSummary(items) {
  return (items || [])
    .map((it) => `${it.item_name} (${it.quantity} ${it.unit})`)
    .join(', ');
}

const NOTIF_META = {
  REQUEST_SUBMITTED: { cls: 'wait', label: 'คำขอใหม่' },
  REQUEST_APPROVED: { cls: 'ok', label: 'อนุมัติแล้ว' },
  REQUEST_REJECTED: { cls: 'no', label: 'ไม่อนุมัติ' },
  LOW_STOCK: { cls: 'wait', label: 'สินค้าใกล้หมด' },
  OUT_OF_STOCK: { cls: 'no', label: 'สินค้าหมด' },
};

// ===== หน้าต่างการแจ้งเตือน (เชื่อมต่อ /api/notifications จริง) =====
function openNotificationsModal(list, opts = {}) {
  const d = $('#modal');
  d.className = 'center-modal notif-modal';
  const items = list || [];
  const unreadCount = items.filter((n) => !n.is_read).length;
  const sub = opts.subtitle || 'ติดตามสถานะคำขอสินค้าและแจ้งเตือนสต๊อก';

  const bodyHtml = items.length
    ? items
        .map((n) => {
          const meta = NOTIF_META[n.type] || { cls: 'wait', label: n.type };
          const readAction = !n.is_read ? ` onclick="markOneNotifRead('${esc(n.id)}')"` : '';
          return `<article class="notif-card" style="${n.is_read ? 'opacity:0.72' : ''}"${readAction}>
            <div class="notif-top">
              <span class="notif-pill ${meta.cls}">${meta.label}${n.is_read ? '' : ' · ใหม่'}</span>
              <p class="notif-dt">${fmtThaiDateTime(n.created_at)}</p>
            </div>
            <h3 class="notif-item">${esc(n.title)}</h3>
            <p class="notif-reason">${esc(n.message)}</p>
          </article>`;
        })
        .join('')
    : '<p class="notif-empty">ยังไม่มีรายการแจ้งเตือน</p>';

  window.markOneNotifRead = async (id) => {
    const res = await api('PATCH', `/api/notifications/${encodeURIComponent(id)}/read`);
    if (!ok(res)) return;
    if (typeof opts.onRefresh === 'function') {
      const next = await opts.onRefresh();
      openNotificationsModal(next, opts);
    }
  };

  window.markAllNotifsRead = async () => {
    const res = await api('PATCH', '/api/notifications/read-all');
    if (!ok(res)) return;
    toast('อ่านการแจ้งเตือนทั้งหมดแล้ว');
    if (typeof opts.onRefresh === 'function') {
      const next = await opts.onRefresh();
      openNotificationsModal(next, opts);
    }
  };

  d.innerHTML = `<div class="notif-box">
    <div class="notif-head">
      <h2>การแจ้งเตือน</h2>
      <p>${esc(sub)}</p>
    </div>
    <div class="notif-sum">
      <span>ยังไม่อ่าน ${unreadCount} รายการ</span>
      ${unreadCount ? '<button type="button" class="ov-clear" onclick="markAllNotifsRead()">อ่านทั้งหมด</button>' : `<b>ทั้งหมด ${items.length} รายการ</b>`}
    </div>
    <div class="notif-list">${bodyHtml}</div>
    <div class="notif-foot">
      <button type="button" class="notif-close" onclick="$('#modal').close()">ปิด</button>
    </div>
  </div>`;
  d.showModal();
}

// ===== เมนูเพิ่มเติม & ดรอปดาวน์ & Modal helper =====
function closePopovers() {
  document.querySelectorAll('.pop-menu').forEach((el) => {
    el.hidden = true;
  });
}

function toggleMoreMenu(e) {
  if (e) e.stopPropagation();
  const pop = $('#morePop');
  if (!pop) return;
  const next = pop.hidden;
  closePopovers();
  pop.hidden = !next;
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('.pop-menu') && !e.target.closest('[data-pop-trigger]')) {
    closePopovers();
  }
});

['sheet', 'modal'].forEach((id) => {
  addEventListener('DOMContentLoaded', () => {
    const d = $('#' + id);
    if (!d) return;
    d.addEventListener('click', (e) => {
      if (e.target === d) d.close();
    });
  });
});

// ===== แปลง SVG โดนัท + ภาพรวมสต๊อก (ใช้ได้ทั้ง Admin และ Staff) =====
function buildOverviewHtml(P, opts) {
  const { view, fl, cat, catList, NOCAT, interactive } = opts;
  const sc = cat ? P.filter((p) => opts.catOf(p) === cat) : P;
  const total = sc.length;
  const c = { out: 0, crit: 0, low: 0, ok: 0 };
  sc.forEach((p) => c[stOf(p)]++);
  const n = c.out + c.crit + c.low;

  const stat = (cls, key, icSrc, num, label) =>
    `<button type="button" class="ov-stat ${cls} ${view === key ? 'on' : ''}" onclick="${opts.onView}('${key}')">
      <span class="ov-sic"><img src="${icSrc}" width="14" height="14" alt=""></span>
      <b>${num}</b>
      <span>${label}</span>
    </button>`;

  const stats = `<div class="ov-stats">
    ${stat('blue', 'all', 'assets/stat-box.svg', total, 'สินค้าทั้งหมด')}
    ${stat('grn', 'ok', 'assets/stat-ok.svg', c.ok, 'ปกติ')}
    ${stat('red', 'low', 'assets/stat-warn.svg', n, 'ต้องเติม')}
  </div>`;

  const R = 34;
  const C = 2 * Math.PI * R;
  let off = 0;
  const isSegOn = (k) => (k === 'ok' ? view === 'ok' : view === 'low' && fl === k);
  const arcs = total
    ? ['ok', 'low', 'crit', 'out']
        .filter((k) => c[k])
        .map((k) => {
          const len = (c[k] / total) * C;
          const gap = c[k] < total ? 2 : 0;
          const fn = k === 'ok' ? `${opts.onView}('ok')` : `${opts.onFl}('${k}')`;
          const el = `<circle class="dn k-${k} ${isSegOn(k) ? 'on' : ''}" cx="42" cy="42" r="${R}" stroke-dasharray="${Math.max(0, len - gap)} ${C}" stroke-dashoffset="${-off}" onclick="${fn}"/>`;
          off += len;
          return el;
        })
        .join('')
    : '';
  const f = (fl && view === 'low') || view === 'ok';
  const pctOk = total ? Math.round((c.ok / total) * 100) : 0;
  const donutSvg = `<svg class="ov-donut ${f ? 'f' : ''}" width="84" height="84" viewBox="0 0 84 84" role="img" aria-label="สัดส่วนสถานะสต๊อก">
    <g transform="rotate(-90 42 42)">${arcs}</g>
    <text class="dpct" x="42" y="42" text-anchor="middle" dominant-baseline="central">${pctOk}%</text>
    <text class="dsub" x="42" y="59" text-anchor="middle">ปกติ</text>
  </svg>`;

  const legKeys = c.crit > 0 ? ['ok', 'low', 'crit', 'out'] : ['ok', 'low', 'out'];
  const leg = legKeys
    .map((k) => {
      const fn = k === 'ok' ? `${opts.onView}('ok')` : `${opts.onFl}('${k}')`;
      return `<button type="button" class="ov-leg l-${k} ${isSegOn(k) ? 'on' : ''}" onclick="${fn}">
        <i class="dot"></i><span>${LVN[k]}</span><b>${c[k]}</b>
      </button>`;
    })
    .join('');

  const donutCard = `<section class="ov-card">
    <h3 class="ov-ctitle">สถานะสต๊อก${cat ? ' · ' + esc(cat) : ''}</h3>
    <div class="ov-dwrap">${donutSvg}<div class="ov-dleg">${leg}</div></div>
    <p class="ov-hint">แตะตัวเลขในโดนัทหรือรายการด้านข้างเพื่อกรองรายการด้านล่าง</p>
  </section>`;

  const cs = {};
  P.forEach((p) => {
    const k = opts.catOf(p);
    const o = cs[k] || (cs[k] = { n: 0, ok: 0 });
    o.n++;
    if (stOf(p) === 'ok') o.ok++;
  });
  const sortedCats = Object.keys(cs).sort((a, b) => cs[b].n - cs[b].ok - (cs[a].n - cs[a].ok) || a.localeCompare(b, 'th'));
  if (catList) {
    catList.length = 0;
    catList.push(...sortedCats);
  }
  const showCat = !(sortedCats.length === 1 && sortedCats[0] === NOCAT);
  const catCard = showCat
    ? `<section class="ov-card">
        <h3 class="ov-ctitle">สรุปตามหมวดหมู่</h3>
        <div class="ov-cats">
          ${sortedCats
            .map((k, i) => {
              const o = cs[k], bad = o.n - o.ok, pc = Math.round((o.ok / o.n) * 100);
              return `<button type="button" class="ov-ccat ${cat === k ? 'on' : ''}" onclick="${opts.onCat}(${i})">
                <div class="top"><span>${esc(k)}</span><em>${o.ok}/${o.n} (${pc}%)${bad ? `<i>ต้องเติม ${bad}</i>` : ''}</em></div>
                <div class="ctr ${bad ? 'bad' : ''}"><i style="width:${pc}%"></i></div>
              </button>`;
            })
            .join('')}
        </div>
        <p class="ov-hint">แตะหมวดเพื่อดูเฉพาะหมวดนั้น (แตะซ้ำเพื่อดูทุกหมวด)</p>
      </section>`
    : '';

  const VIEWS = { low: 'ต้องเติม', all: 'สินค้าทั้งหมด', ok: 'ปกติ' };
  const pct = (p) =>
    isSt(p)
      ? ({ OUT_OF_STOCK: 0, LOW: 0.5, NORMAL: 1 }[p.current_status] ?? 1)
      : +(p.min_qty ?? 0) > 0
        ? +(p.current_qty ?? 0) / +(p.min_qty ?? 0)
        : 0;
  const isLow = (p) => stOf(p) !== 'ok';
  const inView = (p) => view === 'all' || (view === 'ok' ? !isLow(p) : isLow(p));
  const rank = (p) => (isLow(p) ? pct(p) : 99);
  const lf = sc
    .filter((p) => inView(p) && (!fl || stOf(p) === fl))
    .sort((a, b) => rank(a) - rank(b) || (rank(a) < 99 ? +(a.current_qty ?? 0) - +(b.current_qty ?? 0) : 0));

  const dflt = view === 'all' && !fl && !cat;
  const fLabel = [VIEWS[view], fl && view === 'low' && LVN[fl], cat].filter(Boolean).join(' · ');
  const listHead = `<div class="ov-lhead">
    <span>${esc(fLabel)} · ${lf.length} รายการ</span>
    ${!dflt || opts.alwaysShowClear ? `<button type="button" class="ov-clear" onclick="${opts.onClear}()">ล้างตัวกรอง</button>` : ''}
  </div>`;

  const subTxt = (p) =>
    isSt(p)
      ? 'สถานะ: ' + STL[p.current_status || 'NORMAL']
      : `เหลือ ${fmtQ(p)} · ขั้นต่ำ ${p.min_qty ?? 0}${p.unit ? ' ' + esc(p.unit) : ''}`;
  const badgeMap = {
    ok: { cls: 'ok', txt: 'ปกติ' },
    low: { cls: 'low', txt: 'ใกล้หมด' },
    crit: { cls: 'crit', txt: 'เหลือน้อยมาก' },
    out: { cls: 'out', txt: 'หมด' },
  };
  const itemsHtml = lf.length
    ? lf
        .map((p) => {
          const k = stOf(p);
          const cn = opts.catOf(p) !== NOCAT ? ' · ' + esc(opts.catOf(p)) : '';
          const b = badgeMap[k] || badgeMap.ok;
          const tag = interactive ? 'button type="button"' : 'div';
          const endTag = interactive ? 'button' : 'div';
          const clickAttr = interactive ? ` onclick="${opts.onDetail}('${esc(p.id)}')"` : '';
          return `<${tag} class="ov-item lv-${k}"${clickAttr}>
            <div class="ov-itxt">
              <b>${esc(p.name)}</b>
              <span>${subTxt(p)}${cn}</span>
            </div>
            <span class="ov-badge ${b.cls}">${b.txt}</span>
          </${endTag}>`;
        })
        .join('')
    : `<p class="ov-empty">${view === 'low' ? '✓ สต๊อกครบทุกรายการ' : 'ไม่มีรายการในตัวกรองนี้'}</p>`;

  return `${stats}${donutCard}${listHead}${catCard}<div class="ov-items" id="lst">${itemsHtml}</div>`;
}
