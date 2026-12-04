// หน้าพนักงาน: ภาพรวม / นับสต๊อก (สินค้า) / คำขอสินค้าใหม่ / ประวัติของฉัน
let me, P = [], R = [], N = [], LG = null, q = '', sc = '', onlyLow = false, pending = false, tab = 'prod';
const dr = {};
const NOCAT = 'ไม่ระบุหมวด';
const catOf = (p) => String(p.category || '').trim() || NOCAT;
const isLow = (p) => stOf(p) !== 'ok';
const pct = (p) =>
  isSt(p)
    ? ({ OUT_OF_STOCK: 0, LOW: 0.5, NORMAL: 1 }[p.current_status] ?? 1)
    : +(p.min_qty ?? 0) > 0
      ? +(p.current_qty ?? 0) / +(p.min_qty ?? 0)
      : 0;

(async () => {
  me = await guard();
  if (!me) return;
  setHeader(me, 'สวัสดี ' + me.full_name);
  await load();
  subscribeLive(load);
})();

const typing = () => {
  const a = document.activeElement;
  return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !!a.closest('#main');
};

addEventListener('focusout', () =>
  setTimeout(() => {
    if (pending && !typing()) {
      pending = false;
      draw();
    }
  }, 80),
);

async function load() {
  const [p, r, n] = await Promise.all([
    api('GET', '/api/products'),
    api('GET', '/api/product-requests/mine'),
    api('GET', '/api/notifications'),
  ]);
  if (p.error) toast(p.error.message);
  if (r.error) toast(r.error.message);
  if (n.error) toast(n.error.message);
  P = p.data || [];
  R = r.data || [];
  N = n.data || [];
  if (tab === 'hist') await loadMine();
  syncStaffBadges();
  if (typing() || $('#sheet')?.open || $('#modal')?.open) {
    pending = true;
    return;
  }
  draw();
}

function syncStaffBadges() {
  const nLow = P.filter(isLow).length;
  const nb = $('#n');
  if (nb) {
    nb.hidden = !nLow;
    nb.textContent = String(nLow);
  }
  const unreadNotifs = N.filter((x) => !x.is_read).length;
  setNotifCount(unreadNotifs);
}

function syncStaffNav() {
  document.querySelectorAll('.bnav button[data-t]').forEach((b) => {
    b.classList.toggle('on', b.dataset.t === tab);
  });
  document.querySelectorAll('.more-pop button[data-t]').forEach((b) => {
    b.classList.toggle('on', b.dataset.t === tab);
  });
  const moreBtn = $('.more-btn');
  if (moreBtn) moreBtn.classList.toggle('on', tab === 'hist');
}

function go(t) {
  tab = t;
  syncStaffNav();
  scrollTo(0, 0);
  if (t === 'hist') {
    LG = null;
    draw();
    loadMine().then(draw);
  } else {
    draw();
  }
}

function openNotifications() {
  openNotificationsModal(N, {
    subtitle: 'ติดตามสถานะคำขอสินค้าของคุณ',
    onRefresh: async () => {
      const res = await api('GET', '/api/notifications');
      N = res.data || [];
      syncStaffBadges();
      return N;
    },
  });
}

const draw = () => {
  syncStaffBadges();
  syncStaffNav();
  if (tab === 'short') return drawOverview();
  if (tab === 'req') return drawRequests();
  if (tab === 'hist') return drawHist();
  return drawCount();
};

// ===== 1. ภาพรวม (Staff Overview) =====
let ovView = 'all', ovFl = '', ovCat = '', ovCatList = [];
const setOvView = (v) => { ovView = v; ovFl = ''; drawOverview(); };
const setOvFl = (k) => { ovView = 'low'; ovFl = ovFl === k ? '' : k; drawOverview(); };
const setOvCat = (i) => { const k = ovCatList[i]; ovCat = ovCat === k ? '' : k; drawOverview(); };
const clearOvFilter = () => { ovView = 'all'; ovFl = ''; ovCat = ''; drawOverview(); };
const jumpToProd = (id) => {
  const p = P.find((x) => x.id === id);
  q = p ? p.name : '';
  sc = '';
  onlyLow = false;
  go('prod');
};

function drawOverview() {
  if (!P.length) {
    $('#main').innerHTML = '<p class="empty-msg">ยังไม่มีสินค้าในระบบ กดแท็บ “สินค้า” เพื่อเพิ่มสินค้าใหม่</p>';
    return;
  }
  $('#main').innerHTML = buildOverviewHtml(P, {
    view: ovView,
    fl: ovFl,
    cat: ovCat,
    catList: ovCatList,
    NOCAT,
    catOf,
    interactive: true,
    alwaysShowClear: true,
    onView: 'setOvView',
    onFl: 'setOvFl',
    onCat: 'setOvCat',
    onClear: 'clearOvFilter',
    onDetail: 'jumpToProd',
  });
}

// ===== 2. สินค้า =====
function toggleUserCatMenu(e) {
  if (e) e.stopPropagation();
  const menu = $('#userCatMenu');
  const btn = $('#userCatBtn');
  if (!menu || !btn) return;
  const open = menu.hidden;
  closePopovers();
  menu.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
}

function setSc(v) {
  sc = v;
  closePopovers();
  drawCount();
}

function toggleLow() {
  onlyLow = !onlyLow;
  drawCount();
}

function drawCount() {
  const nLow = P.filter(isLow).length;
  const extraCats = [...new Set(P.map(catOf).filter((k) => k !== NOCAT && !FILTER_CATS.includes(k)))].sort((a, b) => a.localeCompare(b, 'th'));
  const catChoices = [...FILTER_CATS, ...extraCats];
  if (sc && !catChoices.includes(sc)) sc = '';

  const menuOpts = [
    { val: '', label: 'สินค้าทั้งหมด' },
    ...catChoices.map((k) => ({ val: k, label: k })),
  ]
    .map(
      (o) => `<button type="button" class="cat-opt ${sc === o.val ? 'on' : ''}" onclick="setSc('${esc(o.val)}')">
        <span>${esc(o.label)}</span>
        ${sc === o.val ? '<img src="assets/check-blue.svg" width="14" height="10" alt="">' : ''}
      </button>`,
    )
    .join('');

  $('#main').innerHTML = `
    <button type="button" class="restock-hero ${nLow ? '' : 'ok'} ${onlyLow ? 'sel' : ''}" onclick="toggleLow()">
      <b>${nLow || '✓'}</b>
      <div class="rh-txt">
        <strong>${nLow ? 'รายการที่ต้องเติม' : 'สต๊อกครบทุกรายการ'}</strong>
        <span>${nLow ? (onlyLow ? 'แตะเพื่อดูสินค้าทั้งหมด' : 'แตะเพื่อดูเฉพาะที่ต้องเติม') : 'สินค้าทุกหมวดมีจำนวนเพียงพอ'}</span>
      </div>
    </button>
    <button type="button" class="add-prod-btn" onclick="openProd()">+ เพิ่มสินค้าใหม่</button>
    <input id="sq" class="prod-search" type="search" placeholder="ค้นหาสินค้า" value="${esc(q)}" oninput="q=this.value;list()">
    <div class="filter-row">
      <button type="button" id="userCatBtn" class="cat-pill" data-pop-trigger aria-expanded="false" onclick="toggleUserCatMenu(event)">
        <span>${esc(sc || 'สินค้าทั้งหมด')}</span>
        <img src="assets/chevron-pill.svg" width="10" height="5" alt="">
      </button>
      <div id="userCatMenu" class="pop-menu cat-menu" hidden>${menuOpts}</div>
    </div>
    <div id="pl" style="display:flex;flex-direction:column;gap:12px"></div>
  `;
  list();
}

function card(p) {
  const k = stOf(p), cn = catOf(p) !== NOCAT ? ' · ' + esc(catOf(p)) : '';
  const subTxt = isSt(p)
    ? `สถานะในระบบ: ${STL[p.current_status || 'NORMAL']}${cn}`
    : `ในระบบ ${fmtQ(p)} · ขั้นต่ำ ${p.min_qty ?? 0}${cn}`;

  const badgeHtml = `<span class="pbadge ${TAGC[k]}">${LVN_PROD[k]}</span>`;

  const head = `<div class="pcard-top">
    <div class="pcard-info">
      <h3>${esc(p.name)}</h3>
      <p>${subTxt}</p>
    </div>
    <div class="pcard-right">
      ${badgeHtml}
      <button type="button" class="edit-link" onclick="openProd('${esc(p.id)}')">แก้ไข</button>
    </div>
  </div>`;

  if (isSt(p)) {
    return `<article class="pcard lv-${k}">${head}
      <div class="stat-segs">${['NORMAL', 'LOW', 'OUT_OF_STOCK']
        .map(
          (s) =>
            `<button type="button" class="stat-seg g-${ST_TO_CLS[s]} ${(p.current_status || 'NORMAL') === s ? 'on' : ''}" onclick="setStatus('${esc(p.id)}','${s}')">${STL[s]}</button>`,
        )
        .join('')}</div>
    </article>`;
  }

  const v = dr[p.id] ?? (p.current_qty ?? 0);
  return `<article class="pcard lv-${k}">${head}
    <div class="qty-ctrl">
      <button type="button" class="step-btn" onclick="adj('${esc(p.id)}',-1)" aria-label="ลด">−</button>
      <input id="c${esc(p.id)}" class="qty-inp" type="number" min="0" step="any" inputmode="decimal" value="${v}" oninput="dr['${esc(p.id)}']=this.value" aria-label="จำนวนที่นับได้">
      <button type="button" class="step-btn" onclick="adj('${esc(p.id)}',1)" aria-label="เพิ่ม">+</button>
      <button type="button" class="save-qty-btn" onclick="save('${esc(p.id)}')">บันทึกยอด</button>
    </div>
  </article>`;
}

function list() {
  const s = q.trim().toLowerCase();
  const L = P.filter(
    (p) => (!sc || catOf(p) === sc) && (!onlyLow || isLow(p)) && (!s || String(p.name || '').toLowerCase().includes(s)),
  ).sort((a, b) => (stOf(a) === 'ok') - (stOf(b) === 'ok') || pct(a) - pct(b));
  const pl = $('#pl');
  if (!pl) return;
  pl.innerHTML = L.length
    ? L.map(card).join('')
    : `<p class="empty-msg">${P.length ? 'ไม่พบสินค้า' : 'ยังไม่มีสินค้า กด “+ เพิ่มสินค้าใหม่” เพื่อเริ่ม'}</p>`;
}

async function setStatus(id, s) {
  const p = P.find((x) => x.id === id);
  if (p && (p.current_status || 'NORMAL') === s) return;
  if (!ok(await api('PATCH', `/api/products/${encodeURIComponent(id)}`, { current_status: s }))) return;
  toast('บันทึกสถานะแล้ว');
  await load();
}

function adj(id, d) {
  const i = $('#c' + id);
  if (!i) return;
  const n = Math.max(0, (+i.value || 0) + d);
  i.value = dr[id] = +n.toFixed(2);
}

async function save(id) {
  const i = $('#c' + id);
  if (!i) return;
  const v = i.value.trim(), p = P.find((x) => x.id === id);
  if (v === '' || isNaN(+v) || +v < 0) return toast('กรอกจำนวนให้ถูกต้อง');
  if (p && +v === +(p.current_qty ?? 0)) {
    delete dr[id];
    return toast('ยอดเท่าเดิม');
  }
  if (!ok(await api('PATCH', `/api/products/${encodeURIComponent(id)}`, { current_qty: +v }))) return;
  delete dr[id];
  toast('บันทึกยอดแล้ว');
  if (document.activeElement) document.activeElement.blur();
  await load();
}

// ===== เพิ่ม / แก้ไขสินค้า (พนักงาน) =====
const nrm = (s) => String(s || '').toLowerCase().replace(/[^0-9a-z\u0E00-\u0E7F]/g, '');

function openProd(id) {
  const p = id ? P.find((x) => x.id === id) : null;
  const cur = p || { name: '', unit: 'ชิ้น', category: '', current_qty: 0, count_method: 'QUANTITY', current_status: 'NORMAL' };
  const S_ = isSt(cur);
  const curUnit = cur.unit || 'ชิ้น';
  const other = !!cur.unit && !UNITS.includes(cur.unit);
  const cats = [...new Set([...CATS, ...P.map(catOf).filter((k) => k !== NOCAT)])];
  let selMode = cur.count_method || 'QUANTITY';

  const d = $('#sheet');
  d.innerHTML = `<form id="staffProdForm" class="sheet-form">
    <div class="sheet-hd ${id ? 'edit' : ''}"><h2>${id ? '*แก้ไขสินค้า' : 'เพิ่มสินค้าใหม่'}</h2></div>
    <div class="fgrp">
      <label for="spName">ชื่อสินค้า</label>
      <input id="spName" name="name" class="fbox" required value="${esc(cur.name)}" placeholder="เช่น น้ำดื่ม 600 มล.">
    </div>
    ${
      !id
        ? `<div class="fgrp">
            <label for="spMode">วิธีนับสินค้า</label>
            <select id="spMode" name="count_method" class="fsel" onchange="toggleStaffProdMode(this.value)">
              <option value="QUANTITY" ${selMode === 'QUANTITY' ? 'selected' : ''}>นับเป็นจำนวน (เทียบกับขั้นต่ำ)</option>
              <option value="STATUS" ${selMode === 'STATUS' ? 'selected' : ''}>นับเป็นสถานะ (มีพอ / ใกล้หมด / หมด)</option>
            </select>
          </div>`
        : ''
    }
    <div id="spQtyWrap" class="sheet-form" ${S_ ? 'hidden' : ''}>
      <div class="ftwo">
        <div class="fgrp">
          <label for="spUnit">หน่วยนับ</label>
          <select id="spUnit" name="unit" class="fsel" onchange="$('#uo').hidden=this.value!=='__other'">
            ${UNITS.map((u) => `<option value="${esc(u)}" ${curUnit === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}
            <option value="__other" ${other ? 'selected' : ''}>อื่นๆ</option>
          </select>
        </div>
        ${
          id
            ? '<div class="fgrp"><span class="flbl">ยอดคงเหลือ</span><div class="fbox" style="display:flex;align-items:center;color:var(--mut)">แก้บนการ์ดสินค้า</div></div>'
            : '<div class="fgrp"><label for="spQty">จำนวนที่มีตอนนี้</label><input id="spQty" name="current_qty" class="fbox" type="number" min="0" step="any" inputmode="decimal" value="0"></div>'
        }
      </div>
      <div class="fgrp" id="uo" ${other ? '' : 'hidden'}>
        <label for="spUnitOther">ระบุหน่วย</label>
        <input id="spUnitOther" name="unit_other" class="fbox" value="${other ? esc(cur.unit) : ''}" placeholder="เช่น ขวด, ถุง">
      </div>
    </div>
    <div id="spStatWrap" class="fgrp" ${!id && S_ ? '' : 'hidden'}>
      <label for="spStat">สถานะปัจจุบัน</label>
      <select id="spStat" name="current_status" class="fsel">
        <option value="NORMAL">มีพอ</option>
        <option value="LOW">ใกล้หมด</option>
        <option value="OUT_OF_STOCK">หมด</option>
      </select>
    </div>
    <div class="fgrp">
      <label for="spCat">หมวดหมู่</label>
      <select id="spCat" name="category" class="fsel">
        <option value="">ไม่ระบุ</option>
        ${cats.map((k) => `<option value="${esc(k)}" ${k === (cur.category || '') ? 'selected' : ''}>${esc(k)}</option>`).join('')}
      </select>
    </div>
    <p class="mut">${id ? 'แก้ยอดคงเหลือหรือสถานะได้ที่การ์ดสินค้า' : 'แอดมินสามารถมาปรับขั้นต่ำเพิ่มเติมได้ภายหลัง'}</p>
    <div class="facts">
      <button type="button" class="fbtn sec" onclick="$('#sheet').close()">ยกเลิก</button>
      <button type="submit" class="fbtn pri">บันทึก</button>
    </div>
  </form>`;

  window.toggleStaffProdMode = (m) => {
    selMode = m;
    $('#spQtyWrap').hidden = m === 'STATUS';
    $('#spStatWrap').hidden = m !== 'STATUS';
  };

  $('#staffProdForm').onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    const name = String(v.name || '').trim();
    if (!name) return toast('กรุณากรอกชื่อสินค้า');
    if (!id && P.some((x) => nrm(x.name) === nrm(name)) && !confirm(`มีสินค้าชื่อ “${name}” อยู่แล้ว ต้องการเพิ่มซ้ำหรือไม่?`)) {
      return;
    }
    const mode = id ? cur.count_method : selMode;
    const payload = {
      name,
      category: v.category ? String(v.category).trim() : null,
    };
    if (!id) {
      payload.count_method = mode;
      if (mode === 'STATUS') {
        payload.current_status = v.current_status || 'NORMAL';
        payload.unit = null;
      } else {
        const u = v.unit === '__other' ? String(v.unit_other || '').trim() : String(v.unit || '').trim();
        if (!u) return toast('กรุณาระบุหน่วยนับ');
        payload.unit = u;
        payload.current_qty = Math.max(0, +v.current_qty || 0);
        payload.min_qty = 0;
      }
    } else if (mode === 'QUANTITY') {
      const u = v.unit === '__other' ? String(v.unit_other || '').trim() : String(v.unit || '').trim();
      if (!u) return toast('กรุณาระบุหน่วยนับ');
      payload.unit = u;
    }
    if (!ok(await saveProduct(payload, id))) return;
    d.close();
    toast('บันทึกแล้ว');
    await load();
  };
  d.showModal();
}

// ===== 3. แท็บคำขอสินค้าใหม่ (รองรับหลายรายการ เชื่อมต่อ /api/product-requests) =====
const REQ_REASONS = ['หมด', 'ใช้รับรองลูกค้า', 'เติมของส่วนกลาง', 'ใช้งานด่วน'];
let draftItems = [{ item_name: '', quantity: 1, unit: 'ชิ้น', item_detail: '' }];

function addDraftItem() {
  draftItems.push({ item_name: '', quantity: 1, unit: 'ชิ้น', item_detail: '' });
  renderDraftItems();
}

function removeDraftItem(idx) {
  if (draftItems.length <= 1) return;
  draftItems.splice(idx, 1);
  renderDraftItems();
}

function updateDraftItem(idx, key, val) {
  if (!draftItems[idx]) return;
  draftItems[idx][key] = val;
}

function renderDraftItems() {
  const box = $('#draftItemsBox');
  if (!box) return;
  box.innerHTML = draftItems
    .map(
      (it, i) => `<div style="border:1px solid #dbe4f3;border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px;background:#f8faff">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="flbl">รายการที่ ${i + 1}</span>
          ${draftItems.length > 1 ? `<button type="button" class="edit-link" style="color:#dc2626" onclick="removeDraftItem(${i})">ลบ</button>` : ''}
        </div>
        <input class="fbox" required placeholder="ชื่อสินค้าใหม่ * เช่น โอรีโอ้, น้ำดื่ม 600 มล." value="${esc(it.item_name)}" oninput="updateDraftItem(${i},'item_name',this.value)">
        <div class="ftwo">
          <input class="fbox" type="number" min="0.01" step="any" required placeholder="จำนวน *" value="${it.quantity}" oninput="updateDraftItem(${i},'quantity',+this.value||0)">
          <input class="fbox" required placeholder="หน่วยนับ * เช่น ห่อ, ขวด" value="${esc(it.unit)}" oninput="updateDraftItem(${i},'unit',this.value)">
        </div>
        <input class="fbox" placeholder="รายละเอียดเพิ่มเติม เช่น ยี่ห้อ ขนาด (ไม่บังคับ)" value="${esc(it.item_detail)}" oninput="updateDraftItem(${i},'item_detail',this.value)">
      </div>`,
    )
    .join('');
}

async function cancelMyReq(id) {
  if (!confirm('ยกเลิกคำขอสินค้านี้?')) return;
  if (ok(await api('PATCH', `/api/product-requests/${encodeURIComponent(id)}/cancel`))) {
    toast('ยกเลิกคำขอแล้ว');
    await load();
  }
}

function drawRequests() {
  const listHtml = R.length
    ? R.map((r) => {
        const isWait = r.status === 'PENDING';
        const isOk = r.status === 'APPROVED' || r.status === 'PURCHASED';
        const pillCls = isWait ? 'wait' : isOk ? 'ok' : 'no';
        const pillTxt =
          isWait
            ? 'รอตรวจสอบ'
            : r.status === 'PURCHASED'
              ? 'จัดซื้อแล้ว'
              : r.status === 'APPROVED'
                ? 'อนุมัติแล้ว · รอจัดซื้อ'
                : r.status === 'CANCELLED'
                  ? 'ยกเลิกแล้ว'
                  : 'ไม่อนุมัติ';
        const barTxt = isWait
          ? 'แอดมินกำลังตรวจสอบคำขอ'
          : isOk
            ? r.admin_note || 'อนุมัติคำขอสินค้าแล้ว · รอจัดซื้อ'
            : r.status === 'CANCELLED'
              ? 'คุณยกเลิกคำขอนี้แล้ว'
              : `เหตุผลที่ไม่อนุมัติ (${r.reviewer_name || 'แอดมิน'}): "${r.admin_note || 'ไม่ระบุเหตุผล'}"`;
        return `<article class="notif-card">
          <div class="notif-top">
            <span class="notif-pill ${pillCls}">${pillTxt}</span>
            <p class="notif-dt">${fmtThaiDateTime(r.created_at)}</p>
          </div>
          <h3 class="notif-item">${esc(fmtReqItemsSummary(r.items))}</h3>
          <p class="notif-reason">เหตุผล: ${esc(r.reason)}${r.note ? ` · ${esc(r.note)}` : ''}</p>
          <div class="notif-bar ${pillCls}">${esc(barTxt)}</div>
          ${isWait ? `<div style="margin-top:8px;text-align:right"><button type="button" class="uact-del" onclick="cancelMyReq('${esc(r.id)}')">ยกเลิกคำขอ</button></div>` : ''}
        </article>`;
      }).join('')
    : '<p class="empty-msg">ยังไม่มีคำขอสินค้าที่คุณส่ง</p>';

  $('#main').innerHTML = `
    <section class="sreq-card">
      <div>
        <h3>ส่งคำขอสินค้าใหม่</h3>
        <p class="mut">เพิ่มรายการสินค้าใหม่ที่ต้องการสั่งซื้อ แล้วส่งให้แอดมินพิจารณา</p>
      </div>
      <form id="reqForm" class="sheet-form">
        <div id="draftItemsBox" style="display:flex;flex-direction:column;gap:10px"></div>
        <button type="button" class="edit-link" style="text-align:left" onclick="addDraftItem()">+ เพิ่มรายการสินค้าในคำขอนี้</button>
        <div class="fgrp">
          <label for="reqReason">เหตุผลที่ขอสินค้า *</label>
          <div class="rej-tags" style="margin-bottom:6px">
            ${REQ_REASONS.map((t) => `<button type="button" class="rej-tag" onclick="$('#reqReason').value='${esc(t)}'">${esc(t)}</button>`).join('')}
          </div>
          <input id="reqReason" name="reason" class="fbox" required placeholder="เลือกเหตุผลด้านบน หรือพิมพ์เอง">
        </div>
        <div class="fgrp">
          <label for="reqNote">หมายเหตุเพิ่มเติม (ไม่บังคับ)</label>
          <textarea id="reqNote" name="note" class="fta" placeholder="เช่น ขอรสช็อกโกแลตครับ"></textarea>
        </div>
        <button type="submit" class="fbtn pri" style="width:100%">ส่งคำขอสินค้า</button>
      </form>
    </section>
    <div class="ov-lhead" style="margin-top:4px"><span>คำขอของฉัน · ${R.length} รายการ</span></div>
    <div style="display:flex;flex-direction:column;gap:10px">${listHtml}</div>
  `;

  renderDraftItems();

  $('#reqForm').onsubmit = async (e) => {
    e.preventDefault();
    const reason = ($('#reqReason')?.value || '').trim();
    const note = ($('#reqNote')?.value || '').trim();
    const items = draftItems
      .map((it) => ({
        item_name: String(it.item_name || '').trim(),
        quantity: Number(it.quantity),
        unit: String(it.unit || '').trim(),
        item_detail: String(it.item_detail || '').trim() || null,
      }))
      .filter((it) => it.item_name);

    if (!items.length) return toast('กรุณากรอกชื่อสินค้าอย่างน้อย 1 รายการ');
    if (items.some((it) => !it.unit || !(it.quantity > 0))) {
      return toast('กรุณากรอกจำนวนและหน่วยนับให้ครบทุกรายการ');
    }
    if (!reason) return toast('กรุณาระบุเหตุผลที่ขอสินค้า');

    const res = await api('POST', '/api/product-requests', {
      reason,
      note: note || null,
      items,
    });
    if (!ok(res)) return;
    draftItems = [{ item_name: '', quantity: 1, unit: 'ชิ้น', item_detail: '' }];
    toast('ส่งคำขอสินค้าให้แอดมินแล้ว');
    await load();
  };
}

// ===== 4. ประวัติของฉัน (30 วันล่าสุด) =====
async function loadMine() {
  const r = await api('GET', '/api/stock-logs/mine?days=30&limit=500');
  LG = r.error ? [] : r.data || [];
}
const ACT = {
  UPDATE_QTY: 'ปรับยอด',
  UPDATE_STATUS: 'เปลี่ยนสถานะ',
  ADD_PRODUCT: 'เพิ่มสินค้า',
  EDIT_PRODUCT: 'แก้ข้อมูล',
  DELETE_PRODUCT: 'ลบสินค้า',
};
function myDesc(x) {
  const u = x.unit ? ' ' + esc(x.unit) : '';
  if (x.action_type === 'UPDATE_QTY') {
    const a = +(x.previous_qty ?? 0), b = +(x.new_qty ?? 0), d = +(b - a).toFixed(2);
    return `${a} → ${b}${u}<span class="dlt ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : ''}${d}${u}</span>`;
  }
  if (x.action_type === 'UPDATE_STATUS') {
    return `${esc(STL[x.previous_status] || x.previous_status || '-')} → ${esc(STL[x.new_status] || x.new_status || '-')}`;
  }
  if (x.action_type === 'EDIT_PRODUCT') {
    return x.note ? esc(x.note).replace(/\n/g, '<br>') : 'แก้ไขข้อมูลสินค้า';
  }
  return x.action_type === 'ADD_PRODUCT' ? 'เพิ่มสินค้าใหม่' : 'ลบสินค้า';
}
function drawHist() {
  if (LG === null) {
    $('#main').innerHTML = '<p class="empty-msg">กำลังโหลด...</p>';
    return;
  }
  if (!LG.length) {
    $('#main').innerHTML = '<p class="empty-msg">ยังไม่มีประวัติการนับของคุณใน 30 วันล่าสุด</p>';
    return;
  }
  const days = {};
  LG.forEach((x) => {
    const k = new Date(x.created_at).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short' });
    (days[k] = days[k] || []).push(x);
  });
  $('#main').innerHTML =
    `<div class="restock-hero ok"><b>${LG.length}</b><div class="rh-txt"><strong>รายการที่คุณทำ</strong><span>ย้อนหลัง 30 วันล่าสุด</span></div></div>` +
    Object.keys(days)
      .map(
        (k) => `<section class="hlog-card">
          <h3 class="hlog-day">${esc(k)} · ${days[k].length} รายการ</h3>
          ${days[k]
            .map(
              (x) => `<div class="hlog-item">
                <strong class="hlog-title">${esc(x.product_name)}</strong>
                <div class="hlog-detail">${myDesc(x)}</div>
                <span class="hlog-meta">${new Date(x.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false })} น. · ${esc(ACT[x.action_type] || x.action_type)}</span>
              </div>`,
            )
            .join('')}
        </section>`,
      )
      .join('');
}
