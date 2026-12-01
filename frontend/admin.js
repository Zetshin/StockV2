// P=สินค้า S=ผู้ใช้ R=คำขอสินค้า N=แจ้งเตือน tab=แท็บที่เปิดอยู่
let P = [], S = [], R = [], N = [], tab = 'short';
const dr = {};

(async () => {
  const me = await guard('ADMIN');
  if (!me) return;
  setHeader(me, 'สวัสดี ' + me.full_name);
  await load();
  subscribeLive(load);
})();

const typing = () => {
  const a = document.activeElement;
  return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !!a.closest('#main');
};

let pendingRender = false;
addEventListener('focusout', () =>
  setTimeout(() => {
    if (pendingRender && !typing()) {
      pendingRender = false;
      render();
    }
  }, 80),
);

async function load() {
  const [a, b, d, n] = await Promise.all([
    api('GET', '/api/products'),
    api('GET', '/api/users'),
    api('GET', '/api/product-requests'),
    api('GET', '/api/notifications'),
  ]);
  if (a.error) toast(a.error.message);
  if (b.error) toast(b.error.message);
  if (d.error) toast(d.error.message);
  if (n.error) toast(n.error.message);
  P = a.data || [];
  S = b.data || [];
  R = d.data || [];
  N = n.data || [];
  if (tab === 'hist' && repTab === 'log') await loadLogs();
  if (typing() || $('#sheet')?.open || $('#modal')?.open) {
    pendingRender = true;
    syncBadges();
    return;
  }
  render();
}

const who = (id, fallbackName) => {
  if (fallbackName) return fallbackName;
  const u = S.find((x) => x.id === id);
  return u ? u.full_name : '-';
};
const userRoleLabel = (id) => {
  const u = S.find((x) => x.id === id);
  if (!u) return 'พนักงาน';
  return u.role === 'ADMIN' ? 'แอดมิน' : 'พนักงาน';
};
const pct = (p) =>
  isSt(p)
    ? ({ OUT_OF_STOCK: 0, LOW: 0.5, NORMAL: 1 }[p.current_status] ?? 1)
    : +(p.min_qty ?? 0) > 0
      ? +(p.current_qty ?? 0) / +(p.min_qty ?? 0)
      : 0;
const low = () =>
  P.filter((p) => stOf(p) !== 'ok').sort(
    (x, y) => pct(x) - pct(y) || +(x.current_qty ?? 0) - +(y.current_qty ?? 0),
  );
const pendingReqs = () => R.filter((x) => x.status === 'PENDING');

function syncBadges() {
  const n = low().length;
  const nb = $('#n');
  if (nb) {
    nb.hidden = !n;
    nb.textContent = String(n);
  }
  const pendingCount = pendingReqs().length;
  const fbn = $('#fbn');
  if (fbn) {
    fbn.hidden = !pendingCount;
    fbn.textContent = String(pendingCount);
  }
  const unreadNotifs = N.filter((x) => !x.is_read).length;
  setNotifCount(unreadNotifs);
}

function syncNav() {
  document.querySelectorAll('.bnav button[data-t]').forEach((b) => {
    b.classList.toggle('on', b.dataset.t === tab);
  });
  document.querySelectorAll('.more-pop button[data-t]').forEach((b) => {
    b.classList.toggle('on', b.dataset.t === tab);
  });
  const moreBtn = $('.more-btn');
  if (moreBtn) moreBtn.classList.toggle('on', tab === 'hist' || tab === 'users');
}

function go(t) {
  tab = t;
  syncNav();
  scrollTo(0, 0);
  if (t === 'hist' && repTab === 'log' && H === null) {
    render();
    loadLogs().then(render);
  } else {
    render();
  }
}

function openNotifications() {
  openNotificationsModal(N, {
    subtitle: 'แจ้งเตือนคำขอสินค้าและสต๊อกใกล้หมด/หมด',
    onRefresh: async () => {
      const r = await api('GET', '/api/notifications');
      N = r.data || [];
      syncBadges();
      return N;
    },
  });
}

function render() {
  syncBadges();
  syncNav();
  ({ short: renderShort, prod: renderProd, fb: renderFb, hist: renderHist, users: renderUsers })[tab]();
}

// ===== 1. แท็บภาพรวม =====
const NOCAT = 'ไม่ระบุหมวด';
const catOf = (p) => String(p.category || '').trim() || NOCAT;
let view = 'all', fl = '', cat = '', catList = [];

const scrollList = () => {
  const e = $('#lst');
  if (e) e.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};
const setView = (v) => {
  view = v;
  fl = '';
  render();
  scrollList();
};
const setFl = (k) => {
  view = 'low';
  fl = fl === k ? '' : k;
  render();
  scrollList();
};
const setCat = (i) => {
  const k = catList[i];
  cat = cat === k ? '' : k;
  render();
  scrollList();
};
const clearFilter = () => {
  view = 'all';
  fl = '';
  cat = '';
  render();
};

function renderShort() {
  if (cat && !P.some((p) => catOf(p) === cat)) cat = '';
  const sc = cat ? P.filter((p) => catOf(p) === cat) : P;
  if (fl && !sc.some((p) => stOf(p) !== 'ok' && stOf(p) === fl)) fl = '';

  if (!P.length) {
    $('#main').innerHTML = '<p class="empty-msg">ยังไม่มีสินค้าในระบบ กดแท็บ “สินค้า” เพื่อเพิ่มสินค้าใหม่</p>';
    return;
  }

  $('#main').innerHTML = buildOverviewHtml(P, {
    view,
    fl,
    cat,
    catList,
    NOCAT,
    catOf,
    interactive: true,
    alwaysShowClear: true,
    onView: 'setView',
    onFl: 'setFl',
    onCat: 'setCat',
    onClear: 'clearFilter',
    onDetail: 'detail',
  });
}

function detail(id) {
  const p = P.find((x) => x.id === id);
  if (!p) return;
  const S_ = isSt(p), k = stOf(p), mn = +(p.min_qty ?? 0), qty = +(p.current_qty ?? 0);
  const r = S_ ? Math.round(pct(p) * 100) : mn > 0 ? Math.round((qty / mn) * 100) : qty > 0 ? 100 : 0;
  const need = S_ ? 0 : +(mn - qty).toFixed(2);
  const boxes = S_
    ? `<div><span>สถานะ</span><b class="v-${k}">${STL[p.current_status || 'NORMAL']}</b></div><div><span>วิธีนับ</span><b>ตามสถานะ</b></div>`
    : `<div><span>คงเหลือ</span><b class="v-${k}">${fmtQ(p)}</b></div><div><span>ขั้นต่ำที่ต้องมี</span><b>${mn}${p.unit ? ' ' + esc(p.unit) : ''}</b></div>`;
  const msg = S_
    ? k === 'out' ? 'หมดแล้ว' : k === 'ok' ? 'มีพอ' : 'ใกล้หมด'
    : k === 'out' ? 'หมดแล้ว' : k === 'ok' ? 'ปกติ · ' + r + '% ของขั้นต่ำ' : 'เหลือ ' + r + '% ของขั้นต่ำ';

  const d = $('#sheet');
  d.innerHTML = `<div class="sheet-hd"><h2>${esc(p.name)}</h2></div>
  <div class="dstat">${boxes}</div>
  <div class="ctrack"><i class="s-${k}" style="width:${Math.max(0, Math.min(100, r))}%"></i></div>
  <p class="mut" style="margin:10px 0 4px"><b class="v-${k}">${msg}</b>${need > 0 ? ' · ต้องเติมอย่างน้อย ' + need + (p.unit ? ' ' + esc(p.unit) : '') : ''}${catOf(p) !== NOCAT ? ' · หมวด ' + esc(catOf(p)) : ''}</p>
  <div class="facts" style="margin-top:16px">
    <button type="button" class="fbtn sec" onclick="$('#sheet').close()">ปิด</button>
    <button type="button" class="fbtn pri" onclick="$('#sheet').close();openProd('${esc(id)}')">แก้ไข / ตั้งค่าขั้นต่ำ</button>
  </div>`;
  d.showModal();
}

// ===== 2. แท็บสินค้า =====
let pcat = '', pq = '', prodOnlyLow = false, delMode = false;
const selIds = new Set();

function toggleProdCatMenu(e) {
  if (e) e.stopPropagation();
  const menu = $('#prodCatMenu');
  const btn = $('#prodCatBtn');
  if (!menu || !btn) return;
  const open = menu.hidden;
  closePopovers();
  menu.hidden = !open;
  btn.setAttribute('aria-expanded', String(open));
}

function setPcat(v) {
  pcat = v;
  closePopovers();
  renderProd();
}

function toggleProdLow() {
  prodOnlyLow = !prodOnlyLow;
  renderProd();
}

function toggleDelMode() {
  delMode = !delMode;
  if (!delMode) selIds.clear();
  renderProd();
}

function getFilteredProducts() {
  const s = pq.trim().toLowerCase();
  return P.filter(
    (p) =>
      (!pcat || catOf(p) === pcat) &&
      (!prodOnlyLow || stOf(p) !== 'ok') &&
      (!s || String(p.name || '').toLowerCase().includes(s)),
  ).sort((a, b) => (stOf(a) === 'ok') - (stOf(b) === 'ok') || pct(a) - pct(b));
}

function toggleSelProd(id) {
  if (selIds.has(id)) selIds.delete(id);
  else selIds.add(id);
  renderProdListOnly();
}

function toggleSelAllProds() {
  const vis = getFilteredProducts();
  const allOn = vis.length > 0 && vis.every((p) => selIds.has(p.id));
  if (allOn) vis.forEach((p) => selIds.delete(p.id));
  else vis.forEach((p) => selIds.add(p.id));
  renderProdListOnly();
}

async function deleteSelectedProds() {
  const ids = [...selIds].filter((id) => P.some((p) => p.id === id));
  if (!ids.length) return;
  if (!confirm(`ลบสินค้าที่เลือก ${ids.length} รายการ? (ประวัติเดิมจะยังคงเก็บชื่อสินค้าไว้)`)) return;
  for (const id of ids) {
    const r = await api('DELETE', '/api/products/' + encodeURIComponent(id));
    if (!ok(r)) break;
    selIds.delete(id);
  }
  delMode = false;
  selIds.clear();
  toast('ลบสินค้าที่เลือกแล้ว');
  await load();
}

function prodCardHtml(p) {
  const k = stOf(p);
  const cn = catOf(p) !== NOCAT ? ' · ' + esc(catOf(p)) : '';
  const subTxt = isSt(p)
    ? `สถานะในระบบ: ${STL[p.current_status || 'NORMAL']}${cn}`
    : `ในระบบ ${fmtQ(p)} · ขั้นต่ำ ${p.min_qty ?? 0}${cn}`;

  const badgeHtml = `<span class="pbadge ${TAGC[k]}">${LVN_PROD[k]}</span>`;

  const chkHtml = delMode
    ? `<button type="button" class="pcard-chk" onclick="toggleSelProd('${esc(p.id)}')" aria-label="เลือก ${esc(p.name)}">
        ${selIds.has(p.id) ? '<img src="assets/check-on.svg" width="24" height="24" alt="">' : '<span class="chk-box"></span>'}
      </button>`
    : '';

  let ctrlHtml = '';
  if (isSt(p)) {
    ctrlHtml = `<div class="stat-segs">${['NORMAL', 'LOW', 'OUT_OF_STOCK']
      .map(
        (s) =>
          `<button type="button" class="stat-seg g-${ST_TO_CLS[s]} ${(p.current_status || 'NORMAL') === s ? 'on' : ''}" onclick="setProdStatus('${esc(p.id)}','${s}')">${STL[s]}</button>`,
      )
      .join('')}</div>`;
  } else {
    const v = dr[p.id] ?? (p.current_qty ?? 0);
    ctrlHtml = `<div class="qty-ctrl">
      <button type="button" class="step-btn" onclick="adjProd('${esc(p.id)}',-1)" aria-label="ลด">−</button>
      <input id="c${esc(p.id)}" class="qty-inp" type="number" min="0" step="any" inputmode="decimal" value="${v}" oninput="dr['${esc(p.id)}']=this.value" aria-label="จำนวนคงเหลือ">
      <button type="button" class="step-btn" onclick="adjProd('${esc(p.id)}',1)" aria-label="เพิ่ม">+</button>
      <button type="button" class="save-qty-btn" onclick="saveProdQty('${esc(p.id)}')">บันทึกยอด</button>
    </div>`;
  }

  return `<article class="pcard lv-${k} ${delMode ? 'del-mode' : ''}">
    ${chkHtml}
    <div class="pcard-top">
      <div class="pcard-info">
        <h3>${esc(p.name)}</h3>
        <p>${subTxt}</p>
      </div>
      <div class="pcard-right">
        ${badgeHtml}
        <button type="button" class="edit-link" onclick="openProd('${esc(p.id)}')">แก้ไข</button>
      </div>
    </div>
    ${ctrlHtml}
  </article>`;
}

function renderProdListOnly() {
  const vis = getFilteredProducts();
  const bulkEl = $('#bulkBar');
  if (bulkEl) {
    if (!delMode) {
      bulkEl.innerHTML = '';
      bulkEl.hidden = true;
    } else {
      bulkEl.hidden = false;
      const selCount = vis.filter((p) => selIds.has(p.id)).length;
      const allOn = vis.length > 0 && selCount === vis.length;
      const iconHtml = allOn
        ? '<img src="assets/check-on.svg" width="24" height="24" alt="">'
        : selCount > 0
          ? '<img src="assets/check-indet.svg" width="24" height="24" alt="">'
          : '<span class="chk-box"></span>';
      bulkEl.innerHTML = `<button type="button" class="bulk-sel-all" onclick="toggleSelAllProds()">${iconHtml}<span>เลือกทั้งหมด</span></button>
        <button type="button" class="bulk-del-btn" onclick="deleteSelectedProds()" ${selIds.size ? '' : 'disabled'}>
          <img src="assets/trash-white.svg" width="22" height="22" alt="">
          <span>ลบที่เลือก (${selIds.size})</span>
        </button>`;
    }
  }
  const listEl = $('#prodList');
  if (listEl) {
    listEl.innerHTML = vis.length
      ? vis.map(prodCardHtml).join('')
      : `<p class="empty-msg">${P.length ? 'ไม่พบสินค้าที่ตรงกับตัวกรอง' : 'ยังไม่มีสินค้า กด “+ เพิ่มสินค้าใหม่” เพื่อเริ่ม'}</p>`;
  }
}

function renderProd() {
  const outCount = P.filter((p) => stOf(p) === 'out').length;
  const lowCount = P.filter((p) => stOf(p) === 'low' || stOf(p) === 'crit').length;
  const needCount = outCount + lowCount;

  const extraCats = [...new Set(P.map(catOf).filter((k) => k !== NOCAT && !FILTER_CATS.includes(k)))].sort((a, b) => a.localeCompare(b, 'th'));
  const catChoices = [...FILTER_CATS, ...extraCats];
  if (pcat && !catChoices.includes(pcat)) pcat = '';

  const menuOpts = [
    { val: '', label: 'สินค้าทั้งหมด' },
    ...catChoices.map((k) => ({ val: k, label: k })),
  ]
    .map(
      (o) => `<button type="button" class="cat-opt ${pcat === o.val ? 'on' : ''}" onclick="setPcat('${esc(o.val)}')">
        <span>${esc(o.label)}</span>
        ${pcat === o.val ? '<img src="assets/check-blue.svg" width="14" height="10" alt="">' : ''}
      </button>`,
    )
    .join('');

  $('#main').innerHTML = `
    <button type="button" class="restock-hero ${needCount ? '' : 'ok'} ${prodOnlyLow ? 'sel' : ''}" onclick="toggleProdLow()">
      <b>${needCount || '✓'}</b>
      <div class="rh-txt">
        <strong>${needCount ? 'รายการที่ต้องเติม' : 'สต๊อกครบทุกรายการ'}</strong>
        <span>หมด ${outCount} · ใกล้หมด ${lowCount} · ทั้งหมด ${P.length} รายการ</span>
      </div>
    </button>
    <button type="button" class="add-prod-btn" onclick="openProd()">+ เพิ่มสินค้าใหม่</button>
    <input id="prodSearch" class="prod-search" type="search" placeholder="ค้นหาสินค้า" value="${esc(pq)}" oninput="pq=this.value;renderProdListOnly()">
    <div class="filter-row">
      <button type="button" id="prodCatBtn" class="cat-pill" data-pop-trigger aria-expanded="false" onclick="toggleProdCatMenu(event)">
        <span>${esc(pcat || 'สินค้า')}</span>
        <img src="assets/chevron-pill.svg" width="10" height="5" alt="">
      </button>
      <div id="prodCatMenu" class="pop-menu cat-menu" hidden>${menuOpts}</div>
      <button type="button" class="trash-mode-btn ${delMode ? 'on' : ''}" onclick="toggleDelMode()" aria-label="โหมดลบสินค้า" title="โหมดลบสินค้า">
        <img src="assets/trash-red.svg" width="24" height="24" alt="">
      </button>
    </div>
    <div id="bulkBar" class="bulk-bar" hidden></div>
    <div id="prodList" style="display:flex;flex-direction:column;gap:12px"></div>
  `;
  renderProdListOnly();
}

function adjProd(id, d) {
  const i = $('#c' + id);
  if (!i) return;
  const n = Math.max(0, (+i.value || 0) + d);
  i.value = dr[id] = +n.toFixed(2);
}

async function saveProdQty(id) {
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
  await load();
}

async function setProdStatus(id, s) {
  const p = P.find((x) => x.id === id);
  if (p && (p.current_status || 'NORMAL') === s) return;
  if (!ok(await api('PATCH', `/api/products/${encodeURIComponent(id)}`, { current_status: s }))) return;
  toast('บันทึกสถานะแล้ว');
  await load();
}

// ===== ฟอร์มเพิ่ม / แก้ไขสินค้า (unit บังคับเฉพาะ QUANTITY, STATUS เก็บ null) =====
function openProd(id) {
  const p = id ? P.find((x) => x.id === id) : null;
  const isEdit = !!p;
  const cur = p || {
    name: '',
    unit: 'ชิ้น',
    current_qty: 0,
    min_qty: 0,
    count_method: 'QUANTITY',
    current_status: 'NORMAL',
    category: '',
  };
  const S_ = isSt(cur);
  const curUnit = cur.unit || 'ชิ้น';
  const otherUnit = !!cur.unit && !UNITS.includes(cur.unit);
  const cats = [...new Set([...CATS, ...P.map(catOf).filter((k) => k !== NOCAT)])];
  let selMode = cur.count_method || 'QUANTITY';
  let selStat = cur.current_status || 'NORMAL';

  const d = $('#sheet');
  d.innerHTML = `<form id="prodForm" class="sheet-form">
    <div class="sheet-hd ${isEdit ? 'edit' : ''}">
      <h2>${isEdit ? '*แก้ไขสินค้า' : 'เพิ่มสินค้า'}</h2>
    </div>
    <div class="fgrp">
      <label for="pfName">ชื่อสินค้า</label>
      <input id="pfName" name="name" class="fbox" required value="${esc(cur.name)}" placeholder="เช่น น้ำดื่ม 600 มล.">
    </div>

    <div class="fgrp">
      <span class="flbl">วิธีนับสินค้า</span>
      <input type="hidden" name="count_method" id="pfModeInp" value="${esc(selMode)}">
      <button type="button" class="fsel-btn" id="pfModeBtn" onclick="toggleSheetMenu('pfModeMenu')">
        <span id="pfModeTxt">${selMode === 'STATUS' ? 'นับเป็นสถานะ (มีพอ / ใกล้หมด / หมด)' : 'นับเป็นจำนวน (เทียบกับขั้นต่ำ)'}</span>
        <img src="assets/chevron-down.svg" width="18" height="18" alt="">
      </button>
      <div class="fopt-menu" id="pfModeMenu" hidden>
        <button type="button" class="fopt-btn ${selMode === 'QUANTITY' ? 'on' : ''}" onclick="pickTrackMode('QUANTITY')">นับเป็นจำนวน (เทียบกับขั้นต่ำ)</button>
        <button type="button" class="fopt-btn ${selMode === 'STATUS' ? 'on' : ''}" onclick="pickTrackMode('STATUS')">นับเป็นสถานะ (มีพอ / ใกล้หมด / หมด)</button>
      </div>
    </div>

    <div id="pfQtyWrap" class="sheet-form" ${S_ ? 'hidden' : ''}>
      <div class="ftwo">
        <div class="fgrp">
          <label for="pfQty">จำนวนที่มีอยู่</label>
          <input id="pfQty" name="current_qty" class="fbox" type="number" min="0" step="any" inputmode="decimal" value="${cur.current_qty ?? 0}">
        </div>
        <div class="fgrp">
          <label for="pfMin">ขั้นต่ำที่ต้องมี</label>
          <input id="pfMin" name="min_qty" class="fbox" type="number" min="0" step="any" inputmode="decimal" value="${cur.min_qty ?? 0}">
        </div>
      </div>

      <div class="fgrp">
        <label for="pfUnit">หน่วยนับ</label>
        <select id="pfUnit" name="unit" class="fsel" onchange="$('#pfUnitOtherWrap').hidden=this.value!=='__other'">
          ${UNITS.map((u) => `<option value="${esc(u)}" ${curUnit === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}
          <option value="__other" ${otherUnit ? 'selected' : ''}>อื่นๆ</option>
        </select>
      </div>

      <div class="fgrp" id="pfUnitOtherWrap" ${otherUnit ? '' : 'hidden'}>
        <label for="pfUnitOther">ระบุหน่วย</label>
        <input id="pfUnitOther" name="unit_other" class="fbox" value="${otherUnit ? esc(cur.unit) : ''}" placeholder="เช่น ขวด, ถุง">
      </div>
    </div>

    <div id="pfStatWrap" class="fgrp" ${S_ ? '' : 'hidden'}>
      <span class="flbl">สถานะปัจจุบัน</span>
      <input type="hidden" name="current_status" id="pfStatInp" value="${esc(selStat)}">
      <button type="button" class="fsel-btn" onclick="toggleSheetMenu('pfStatMenu')">
        <span style="display:flex;align-items:center;gap:8px"><i class="sdot ${ST_TO_CLS[selStat]}" id="pfStatDot"></i><span id="pfStatTxt">${STL[selStat]}</span></span>
        <img src="assets/chevron-down.svg" width="18" height="18" alt="">
      </button>
      <div class="fopt-menu" id="pfStatMenu" hidden>
        ${['NORMAL', 'LOW', 'OUT_OF_STOCK']
          .map(
            (s) => `<button type="button" class="fopt-btn ${selStat === s ? 'on' : ''}" onclick="pickProdStatus('${s}')">
              <i class="sdot ${ST_TO_CLS[s]}"></i><span>${STL[s]}</span>
            </button>`,
          )
          .join('')}
      </div>
    </div>

    <div class="fgrp">
      <label for="pfCat">หมวดหมู่</label>
      <select id="pfCat" name="category" class="fsel">
        <option value="">ไม่ระบุ</option>
        ${cats.map((k) => `<option value="${esc(k)}" ${k === (cur.category || '') ? 'selected' : ''}>${esc(k)}</option>`).join('')}
      </select>
    </div>

    ${isEdit ? `<button type="button" class="del-link" onclick="delProd('${esc(id)}')">ลบสินค้านี้</button>` : ''}

    <div class="facts">
      <button type="button" class="fbtn sec" onclick="$('#sheet').close()">ยกเลิก</button>
      <button type="submit" class="fbtn pri">บันทึก</button>
    </div>
  </form>`;

  window.toggleSheetMenu = (menuId) => {
    const m = $('#' + menuId);
    if (m) m.hidden = !m.hidden;
  };
  window.pickTrackMode = (m) => {
    selMode = m;
    $('#pfModeInp').value = m;
    $('#pfModeTxt').textContent = m === 'STATUS' ? 'นับเป็นสถานะ (มีพอ / ใกล้หมด / หมด)' : 'นับเป็นจำนวน (เทียบกับขั้นต่ำ)';
    $('#pfModeMenu').hidden = true;
    $('#pfQtyWrap').hidden = m === 'STATUS';
    $('#pfStatWrap').hidden = m !== 'STATUS';
    $('#pfModeMenu').querySelectorAll('.fopt-btn').forEach((b, idx) => b.classList.toggle('on', (idx === 0 && m === 'QUANTITY') || (idx === 1 && m === 'STATUS')));
  };
  window.pickProdStatus = (s) => {
    selStat = s;
    $('#pfStatInp').value = s;
    $('#pfStatDot').className = 'sdot ' + ST_TO_CLS[s];
    $('#pfStatTxt').textContent = STL[s];
    $('#pfStatMenu').hidden = true;
  };

  $('#prodForm').onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    const name = String(v.name || '').trim();
    if (!name) return toast('กรุณากรอกชื่อสินค้า');
    const mode = v.count_method === 'STATUS' ? 'STATUS' : 'QUANTITY';
    const payload = {
      name,
      category: v.category ? String(v.category).trim() : null,
      count_method: mode,
    };
    if (mode === 'STATUS') {
      payload.current_status = v.current_status || 'NORMAL';
      payload.unit = null;
      payload.current_qty = null;
      payload.min_qty = null;
    } else {
      const u = v.unit === '__other' ? String(v.unit_other || '').trim() : String(v.unit || '').trim();
      if (!u) return toast('กรุณาระบุหน่วยนับ');
      payload.unit = u;
      payload.current_qty = Math.max(0, +v.current_qty || 0);
      payload.min_qty = Math.max(0, +v.min_qty || 0);
    }
    const res = await saveProduct(payload, id);
    if (!ok(res)) return;
    d.close();
    toast('บันทึกแล้ว');
    await load();
  };
  d.showModal();
}

async function delProd(id) {
  if (confirm('ลบสินค้านี้? (ประวัติเดิมจะยังคงเก็บชื่อสินค้าไว้)') && ok(await api('DELETE', '/api/products/' + encodeURIComponent(id)))) {
    $('#sheet').close();
    toast('ลบสินค้าแล้ว');
    await load();
  }
}

// ===== 3. แท็บคำขอสินค้า (เชื่อมต่อ /api/product-requests จริง) =====
let fbTab = 'pending', fbSub = 'all', fbQ = '';

function setFbTab(t) {
  fbTab = t;
  renderFb();
}

function setFbSub(s) {
  fbSub = s;
  renderFb();
}

function renderFb() {
  if (!R.length) {
    $('#main').innerHTML = '<p class="mut" style="padding:4px 0">ยังไม่มีคำขอสินค้าจากพนักงาน</p>';
    return;
  }
  const pendingAll = R.filter((x) => x.status === 'PENDING');
  const historyAll = R.filter((x) => x.status !== 'PENDING');
  const apprAll = historyAll.filter((x) => x.status === 'APPROVED' || x.status === 'PURCHASED');
  const rejAll = historyAll.filter((x) => x.status === 'REJECTED' || x.status === 'CANCELLED');

  $('#main').innerHTML = `
    <div class="req-search-wrap">
      <img src="assets/search.svg" width="16" height="16" alt="">
      <input id="fbSearch" class="req-search" type="search" placeholder="ค้นหาชื่อพนักงาน หรือรายการสินค้า..." value="${esc(fbQ)}" oninput="fbQ=this.value;renderFbList()">
    </div>
    <div class="req-seg">
      <button type="button" class="${fbTab === 'pending' ? 'on' : ''}" onclick="setFbTab('pending')">คำขอสินค้า (${pendingAll.length})</button>
      <button type="button" class="${fbTab === 'history' ? 'on' : ''}" onclick="setFbTab('history')">ประวัติคำขอสินค้า (${historyAll.length})</button>
    </div>
    ${
      fbTab === 'history'
        ? `<div class="req-subpills">
            <button type="button" class="req-subpill ${fbSub === 'all' ? 'on' : ''}" onclick="setFbSub('all')">ทั้งหมด (${historyAll.length})</button>
            <button type="button" class="req-subpill ${fbSub === 'approved' ? 'on' : ''}" onclick="setFbSub('approved')">อนุมัติแล้ว (${apprAll.length})</button>
            <button type="button" class="req-subpill ${fbSub === 'rejected' ? 'on' : ''}" onclick="setFbSub('rejected')">ไม่อนุมัติ/ยกเลิก (${rejAll.length})</button>
          </div>`
        : ''
    }
    <div id="fbList" style="display:flex;flex-direction:column;gap:12px"></div>
  `;
  renderFbList();
}

function renderFbList() {
  const el = $('#fbList');
  if (!el) return;
  const s = fbQ.trim().toLowerCase();
  const match = (x) =>
    !s ||
    String(x.requester_name || '').toLowerCase().includes(s) ||
    fmtReqItemsSummary(x.items).toLowerCase().includes(s) ||
    String(x.reason || '').toLowerCase().includes(s);

  const itemsLines = (items) =>
    (items || [])
      .map(
        (it) =>
          `<p class="rcard-item">${esc(it.item_name)} <b>(${it.quantity} ${esc(it.unit)})</b>${it.item_detail ? `<br><small class="mut">${esc(it.item_detail)}</small>` : ''}</p>`,
      )
      .join('');

  if (fbTab === 'pending') {
    const list = R.filter((x) => x.status === 'PENDING' && match(x));
    el.innerHTML = list.length
      ? list
          .map(
            (x) => `<article class="rcard">
              <div class="rcard-head">
                <div class="rcard-row">
                  <span class="rcard-name">${esc(x.requester_name)}</span>
                  <span class="rcard-pill">รอตรวจสอบ</span>
                </div>
                <span class="rcard-time">• ${fmtThaiDateTime(x.created_at)}</span>
              </div>
              <div class="rcard-box">
                <span class="rcard-lbl">รายการสินค้าใหม่ (${(x.items || []).length} รายการ)</span>
                ${itemsLines(x.items)}
                ${x.reason ? `<span class="rcard-lbl">เหตุผลที่ขอสินค้า</span><p class="rcard-reason">"${esc(x.reason)}"</p>` : ''}
                ${x.note ? `<span class="rcard-lbl">หมายเหตุเพิ่มเติม</span><p class="mut">${esc(x.note)}</p>` : ''}
              </div>
              <div class="rcard-acts">
                <button type="button" class="rbtn-reject" onclick="openRejectModal('${esc(x.id)}')">
                  <img src="assets/reject-red-x.svg" width="14" height="14" alt="">
                  <span>ปฏิเสธ</span>
                </button>
                <button type="button" class="rbtn-approve" onclick="approveReq('${esc(x.id)}')">
                  <img src="assets/approve-white.svg" width="15" height="15" alt="">
                  <span>อนุมัติคำขอ</span>
                </button>
              </div>
            </article>`,
          )
          .join('')
      : '<p class="empty-msg">ไม่มีคำขอสินค้าที่รอตรวจสอบ</p>';
    return;
  }

  const list = R.filter((x) => {
    if (x.status === 'PENDING' || !match(x)) return false;
    if (fbSub === 'approved') return x.status === 'APPROVED' || x.status === 'PURCHASED';
    if (fbSub === 'rejected') return x.status === 'REJECTED' || x.status === 'CANCELLED';
    return true;
  });

  el.innerHTML = list.length
    ? list
        .map((x) => {
          const isOk = x.status === 'APPROVED' || x.status === 'PURCHASED';
          const pillLabel =
            x.status === 'PURCHASED'
              ? 'จัดซื้อแล้ว'
              : x.status === 'APPROVED'
                ? 'อนุมัติแล้ว · รอจัดซื้อ'
                : x.status === 'CANCELLED'
                  ? 'ยกเลิกคำขอ'
                  : 'ไม่อนุมัติ';
          const decBy = x.reviewer_name || 'แอดมิน';
          const noteTxt = isOk
            ? x.admin_note || 'อนุมัติคำขอสินค้าแล้ว · รอจัดซื้อ'
            : x.status === 'CANCELLED'
              ? 'คำขอถูกยกเลิก'
              : `"${x.admin_note || 'ไม่ระบุเหตุผล'}"`;
          return `<article class="hrcard ${isOk ? '' : 'is-rej'}">
            <div class="hrcard-top">
              <div class="rcard-row">
                <span class="rcard-name">${esc(x.requester_name)}</span>
                <span class="hrcard-role">${esc(userRoleLabel(x.requester_id))}</span>
                <span class="hrcard-pill ${isOk ? 'ok' : 'no'}">
                  <img src="assets/${isOk ? 'approve-ok.svg' : 'reject-x.svg'}" width="12" height="12" alt="">
                  <span>${pillLabel}</span>
                </span>
              </div>
              <span class="rcard-time">• ${fmtThaiDateTime(x.created_at)}</span>
            </div>
            <div class="hrcard-box">
              <span class="lbl">รายการสินค้า</span>
              ${itemsLines(x.items)}
              ${x.reason ? `<span class="lbl">เหตุผลที่ขอสินค้า</span><p class="rsn">"${esc(x.reason)}"</p>` : ''}
              <div class="hrcard-note ${isOk ? 'ok' : 'no'}">
                <strong>${isOk ? `ความเห็นแอดมิน (${esc(decBy)}):` : x.status === 'CANCELLED' ? 'สถานะ:' : `เหตุผลที่ไม่อนุมัติ (${esc(decBy)}):`}</strong>
                <span>${esc(noteTxt)}</span>
              </div>
            </div>
            <div class="hrcard-foot">
              <span>อัปเดต: <b>${fmtThaiDateTime(x.reviewed_at || x.updated_at)}</b></span>
              ${
                x.status === 'APPROVED'
                  ? `<div style="display:flex;gap:8px">
                      <button type="button" class="uact-pw" onclick="markPurchased('${esc(x.id)}')">จัดซื้อแล้ว</button>
                      <button type="button" class="uact-del" onclick="cancelReq('${esc(x.id)}')">ยกเลิกคำขอ</button>
                    </div>`
                  : ''
              }
            </div>
          </article>`;
        })
        .join('')
    : '<p class="empty-msg">ยังไม่มีประวัติคำขอสินค้าในหมวดนี้</p>';
}

async function approveReq(id) {
  const res = await api('PATCH', `/api/product-requests/${encodeURIComponent(id)}/review`, {
    status: 'APPROVED',
    admin_note: 'อนุมัติคำขอสินค้าแล้ว · รอจัดซื้อ',
  });
  if (ok(res)) {
    toast('อนุมัติคำขอสินค้าแล้ว');
    await load();
  }
}

async function markPurchased(id) {
  const res = await api('PATCH', `/api/product-requests/${encodeURIComponent(id)}/review`, {
    status: 'PURCHASED',
    admin_note: 'จัดซื้อสินค้าเรียบร้อยแล้ว',
  });
  if (ok(res)) {
    toast('อัปเดตสถานะจัดซื้อแล้ว');
    await load();
  }
}

async function cancelReq(id) {
  if (!confirm('ยกเลิกคำขอสินค้านี้?')) return;
  if (ok(await api('PATCH', `/api/product-requests/${encodeURIComponent(id)}/cancel`))) {
    toast('ยกเลิกคำขอแล้ว');
    await load();
  }
}

const REJECT_QUICK_TAGS = [
  'สินค้าหมดสต็อกชั่วคราว',
  'จำนวนที่ขอเกินความจำเป็น',
  'ระบุเหตุผลที่ขอสินค้าไม่ชัดเจน',
  'รอรอบจัดซื้อใหม่',
];

function openRejectModal(id) {
  const row = R.find((x) => x.id === id);
  if (!row) return;
  const reqName = row.requester_name;
  const summary = fmtReqItemsSummary(row.items);

  const d = $('#sheet');
  d.innerHTML = `<form id="rejForm" class="rej-wrap">
    <div class="rej-hd">
      <div class="rej-icon"><img src="assets/modal-x-circle.svg" width="22" height="22" alt=""></div>
      <div class="rej-hd-txt">
        <h2>ไม่อนุมัติคำขอสินค้า</h2>
        <p>ระบุหมายเหตุเพื่อแจ้งกลับไปยังพนักงาน</p>
      </div>
      <button type="button" class="rej-close" onclick="$('#sheet').close()" aria-label="ปิด">
        <img src="assets/modal-close.svg" width="15" height="15" alt="">
      </button>
    </div>

    <div class="rej-target">
      <div>
        <small>รายการที่กำลังปฏิเสธ</small>
        <strong>${esc(reqName)} • <span>${esc(summary)}</span></strong>
      </div>
    </div>

    <div>
      <span class="rej-sec-lbl">เลือกเหตุผลด่วน (Quick Tags):</span>
      <div class="rej-tags">
        ${REJECT_QUICK_TAGS.map((t) => `<button type="button" class="rej-tag" onclick="pickRejTag(this, '${esc(t)}')">+ ${esc(t)}</button>`).join('')}
      </div>
    </div>

    <div>
      <label for="rejReason" class="rej-sec-lbl">หมายเหตุ / เหตุผลที่ไม่อนุมัติ <i>*</i></label>
      <textarea id="rejReason" name="note" class="rej-ta" required placeholder="พิมพ์รายละเอียดหมายเหตุที่ไม่อนุมัติ..."></textarea>
    </div>

    <div class="rej-info">
      <img src="assets/modal-bell-amber.svg" width="15" height="15" alt="">
      <span>ระบบจะส่งการแจ้งเตือนพร้อมหมายเหตุนี้ไปยัง <b>${esc(reqName)}</b> ทันที</span>
    </div>

    <div class="rej-acts">
      <button type="button" class="rej-cancel" onclick="$('#sheet').close()">ยกเลิก</button>
      <button type="submit" class="rej-submit">
        <img src="assets/modal-send.svg" width="15" height="15" alt="">
        <span>ยืนยันไม่อนุมัติและแจ้งพนักงาน</span>
      </button>
    </div>
  </form>`;

  window.pickRejTag = (btn, text) => {
    const ta = $('#rejReason');
    if (!ta) return;
    ta.value = text;
    btn.parentElement.querySelectorAll('.rej-tag').forEach((b) => b.classList.remove('on'));
    btn.classList.add('on');
    ta.focus();
  };

  $('#rejForm').onsubmit = async (e) => {
    e.preventDefault();
    const note = ($('#rejReason')?.value || '').trim();
    if (!note) return toast('กรุณาระบุเหตุผลที่ไม่อนุมัติ');
    const res = await api('PATCH', `/api/product-requests/${encodeURIComponent(id)}/review`, {
      status: 'REJECTED',
      admin_note: note,
    });
    if (!ok(res)) return;
    d.close();
    toast('ปฏิเสธคำขอและแจ้งพนักงานแล้ว');
    await load();
  };
  d.showModal();
}

// ===== 4. แท็บรายงาน (รายการซื้อ + ประวัติการเปลี่ยนแปลง) =====
let repTab = 'buy', repQ = '', H = null, logKind = 'all', logUser = '', rangeStart = null, rangeEnd = null;
const HK = { all: 'ทั้งหมด', cnt: 'นับสต๊อก', mng: 'จัดการสินค้า' };
const HACT = {
  UPDATE_QTY: 'ปรับยอด',
  UPDATE_STATUS: 'เปลี่ยนสถานะ',
  ADD_PRODUCT: 'เพิ่มสินค้า',
  EDIT_PRODUCT: 'แก้ข้อมูล',
  DELETE_PRODUCT: 'ลบสินค้า',
};

function setRepTab(t) {
  repTab = t;
  closePopovers();
  if (t === 'log' && H === null) {
    renderHist();
    loadLogs().then(renderHist);
    return;
  }
  renderHist();
}

async function loadLogs() {
  const qs = new URLSearchParams({ limit: '1000' });
  if (rangeStart) qs.set('start', rangeStart.toISOString());
  if (rangeEnd) {
    const endEx = new Date(rangeEnd);
    endEx.setDate(endEx.getDate() + 1);
    qs.set('end', endEx.toISOString());
  }
  const r = await api('GET', '/api/stock-logs?' + qs.toString());
  if (r.error) {
    toast(r.error.message);
    H = [];
    return;
  }
  H = r.data || [];
}

function getBuyItems() {
  const restock = P.filter((p) => stOf(p) !== 'ok').map((p) => {
    let qtyLabel = 'ต้องเติม';
    if (!isSt(p)) {
      const diff = Math.max(1, Math.ceil(+(p.min_qty ?? 0) - +(p.current_qty ?? 0)));
      qtyLabel = `${diff}${p.unit ? ' ' + p.unit : ''}`;
    }
    return { name: p.name, qty: qtyLabel, kind: 'เติมสต็อก · ต่ำกว่าขั้นต่ำ' };
  });
  const reqItems = [];
  R.filter((r) => r.status === 'APPROVED').forEach((r) => {
    (r.items || []).forEach((it) => {
      reqItems.push({
        requestId: r.id,
        name: it.item_name,
        qty: `${it.quantity} ${it.unit}`,
        kind: `คำขอพนักงาน (${r.requester_name})`,
      });
    });
  });
  const s = repQ.trim().toLowerCase();
  return [...restock, ...reqItems].filter(
    (x) => !s || x.name.toLowerCase().includes(s) || x.kind.toLowerCase().includes(s),
  );
}

function getFilteredLogs() {
  if (!H) return [];
  const s = repQ.trim().toLowerCase();
  return H.filter((x) => {
    if (logKind === 'cnt' && !['UPDATE_QTY', 'UPDATE_STATUS'].includes(x.action_type)) return false;
    if (logKind === 'mng' && !['ADD_PRODUCT', 'EDIT_PRODUCT', 'DELETE_PRODUCT'].includes(x.action_type)) return false;
    if (logUser && x.user_id !== logUser) return false;
    if (s && !String(x.product_name || '').toLowerCase().includes(s)) return false;
    return true;
  });
}

function hDesc(x) {
  const u = x.unit ? ' ' + esc(x.unit) : '';
  if (x.action_type === 'UPDATE_QTY') {
    const a = +(x.previous_qty ?? 0), b = +(x.new_qty ?? 0), d = +(b - a).toFixed(2);
    return `${a} → ${b}${u}<span class="dlt ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : ''}${d}${u}</span>`;
  }
  if (x.action_type === 'UPDATE_STATUS') {
    return `${esc(STL[x.previous_status] || x.previous_status || '-')} → ${esc(STL[x.new_status] || x.new_status || '-')}`;
  }
  if (x.action_type === 'ADD_PRODUCT') {
    if (x.new_qty !== null && x.new_qty !== undefined) {
      return `เพิ่มสินค้าใหม่ · เริ่มที่ ${x.new_qty}${u}`;
    }
    return `เพิ่มสินค้าใหม่ · เริ่มที่ ${esc(STL[x.new_status] || x.new_status || '-')}`;
  }
  if (x.action_type === 'EDIT_PRODUCT') {
    return x.note ? esc(x.note).replace(/\n/g, '<br>') : 'แก้ไขข้อมูลสินค้า';
  }
  return 'ลบสินค้าออกจากระบบ';
}

function fmtShortRange() {
  if (!rangeStart) return 'เลือกช่วงวันที่';
  const f = (d) => d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
  const y = (d) => d.toLocaleDateString('th-TH', { year: 'numeric' });
  if (!rangeEnd || rangeStart.getTime() === rangeEnd.getTime()) return `${f(rangeStart)} ${y(rangeStart)}`;
  if (rangeStart.getMonth() === rangeEnd.getMonth() && rangeStart.getFullYear() === rangeEnd.getFullYear()) {
    return `${rangeStart.getDate()}–${f(rangeEnd)} ${y(rangeEnd)}`;
  }
  return `${f(rangeStart)} – ${f(rangeEnd)}`;
}

function toggleEmpPop(e) {
  if (e) e.stopPropagation();
  const pop = $('#repEmpPop');
  if (!pop) return;
  const open = pop.hidden;
  closePopovers();
  pop.hidden = !open;
}

function setLogUser(id) {
  logUser = id;
  closePopovers();
  renderHist();
}

function setLogKind(k) {
  logKind = k;
  renderHist();
}

function renderHistBody() {
  const box = $('#repBody');
  if (!box) return;
  const hasData = repTab === 'buy' ? getBuyItems().length > 0 : getFilteredLogs().length > 0;
  document.querySelectorAll('.exp-btn').forEach((b) => (b.disabled = !hasData));

  if (repTab === 'buy') {
    const items = getBuyItems();
    box.innerHTML = `<div class="buy-card">
      <div class="buy-th"><span>สินค้า</span><span>จำนวน</span></div>
      ${
        items.length
          ? items
              .map(
                (x) => `<div class="buy-row">
                  <div class="buy-row-top"><b>${esc(x.name)}</b><span>${esc(x.qty)}</span></div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                    <span class="buy-sub">${esc(x.kind)}</span>
                    ${x.requestId ? `<button type="button" class="edit-link" onclick="cancelReq('${esc(x.requestId)}')">ยกเลิกคำขอ</button>` : ''}
                  </div>
                </div>`,
              )
              .join('')
          : '<p class="empty-msg">ยังไม่มีรายการซื้อที่ต้องเติมหรือคำขอที่อนุมัติ</p>'
      }
    </div>`;
    return;
  }

  if (H === null) {
    box.innerHTML = '<p class="empty-msg">กำลังโหลดประวัติ...</p>';
    return;
  }

  const L = getFilteredLogs();
  if (!L.length) {
    box.innerHTML = '<p class="empty-msg">ไม่พบประวัติการเปลี่ยนแปลงในช่วงที่เลือก</p>';
    return;
  }

  const days = {};
  L.forEach((x) => {
    const k = new Date(x.created_at).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short' });
    (days[k] = days[k] || []).push(x);
  });

  box.innerHTML = Object.keys(days)
    .map(
      (k) => `<section class="hlog-card">
        <h3 class="hlog-day">${esc(k)} · ${days[k].length} รายการ</h3>
        ${days[k]
          .map(
            (x) => `<div class="hlog-item">
              <strong class="hlog-title">${esc(x.product_name)}</strong>
              <div class="hlog-detail">${hDesc(x)}</div>
              <span class="hlog-meta">${new Date(x.created_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false })} น. · ${esc(HACT[x.action_type] || x.action_type)} · โดย ${esc(who(x.user_id, x.user_name))}</span>
            </div>`,
          )
          .join('')}
      </section>`,
    )
    .join('');
}

function renderHist() {
  if (tab !== 'hist') return;
  const sub = repTab === 'buy' ? 'รวมรายการเติมสต็อกและคำขอพนักงาน' : 'ตรวจสอบรายการย้อนหลังและส่งออกข้อมูล';
  const empName = logUser ? who(logUser) : 'พนักงานทั้งหมด';
  const empOpts = [
    `<button type="button" class="rep-emp-opt ${!logUser ? 'on' : ''}" onclick="setLogUser('')">พนักงานทั้งหมด</button>`,
    ...S.map(
      (u) => `<button type="button" class="rep-emp-opt ${logUser === u.id ? 'on' : ''}" onclick="setLogUser('${esc(u.id)}')">${esc(u.full_name)}</button>`,
    ),
  ].join('');

  $('#main').innerHTML = `
    <div class="rep-head">
      <h2>รายงาน</h2>
      <p>${sub}</p>
    </div>
    <div class="rep-tabs">
      <button type="button" class="rep-tab ${repTab === 'buy' ? 'on' : ''}" onclick="setRepTab('buy')">รายการซื้อ</button>
      <button type="button" class="rep-tab ${repTab === 'log' ? 'on' : ''}" onclick="setRepTab('log')">ประวัติการเปลี่ยนแปลง</button>
    </div>
    <div class="rep-search-row">
      <input id="repSearch" class="rep-search" type="search" placeholder="ค้นหาชื่อสินค้า" value="${esc(repQ)}" oninput="repQ=this.value;renderHistBody()">
      <button type="button" class="exp-btn xls" onclick="exportReport('xls')" aria-label="ส่งออก XLS" title="ส่งออก Excel">
        <span class="exp-doc"><span class="exp-tag">XLS</span></span>
      </button>
      <button type="button" class="exp-btn pdf" onclick="exportReport('pdf')" aria-label="ส่งออก PDF" title="พิมพ์ / บันทึก PDF">
        <span class="exp-doc"><span class="exp-tag">PDF</span></span>
      </button>
    </div>
    ${
      repTab === 'log'
        ? `<div class="rep-filters">
            <div class="rep-fgrp">
              <label>ช่วงวันที่</label>
              <button type="button" class="rep-fbtn" onclick="openDateRangeModal()">
                <span class="fleft"><span class="cal-ic"></span><span>${esc(fmtShortRange())}</span></span>
                <span>⌄</span>
              </button>
            </div>
            <div class="rep-fgrp">
              <label>พนักงาน</label>
              <button type="button" class="rep-fbtn" data-pop-trigger onclick="toggleEmpPop(event)">
                <span class="fleft"><span>${esc(empName)}</span></span>
                <span>⌄</span>
              </button>
              <div id="repEmpPop" class="pop-menu rep-emp-pop" hidden>${empOpts}</div>
            </div>
          </div>
          <div class="rep-chips">
            ${Object.keys(HK)
              .map((k) => `<button type="button" class="rep-chip ${logKind === k ? 'on' : ''}" onclick="setLogKind('${k}')">${HK[k]}</button>`)
              .join('')}
          </div>`
        : ''
    }
    <div id="repBody" style="display:flex;flex-direction:column;gap:10px"></div>
  `;
  renderHistBody();
}

function openDateRangeModal() {
  const base = rangeStart ? new Date(rangeStart) : new Date();
  let yr = base.getFullYear(), mo = base.getMonth();
  let tmpS = rangeStart ? new Date(rangeStart) : null;
  let tmpE = rangeEnd ? new Date(rangeEnd) : null;

  const d = $('#modal');
  d.className = 'center-modal';

  const drawCal = () => {
    const first = new Date(yr, mo, 1);
    const startDow = first.getDay();
    const daysInMonth = new Date(yr, mo + 1, 0).getDate();
    const mTitle = first.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
    const cells = [];
    for (let i = 0; i < startDow; i++) cells.push('<span></span>');
    for (let day = 1; day <= daysInMonth; day++) {
      const cur = new Date(yr, mo, day);
      const t = cur.getTime();
      const sT = tmpS ? tmpS.getTime() : null;
      const eT = tmpE ? tmpE.getTime() : null;
      const cls = ['cal-day'];
      if (sT === t) cls.push('start');
      else if (eT === t) cls.push('end');
      else if (sT && eT && t > sT && t < eT) cls.push('in-range');
      cells.push(`<button type="button" class="${cls.join(' ')}" onclick="pickCalDay(${yr},${mo},${day})">${day}</button>`);
    }
    const fmtD = (dt) => (dt ? dt.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) : '—');
    d.innerHTML = `<div class="cal-box">
      <div class="cal-top">
        <h2>เลือกช่วงวันที่</h2>
        <button type="button" onclick="clearCalRange()">ล้างช่วงวันที่</button>
      </div>
      <div class="cal-mnav">
        <button type="button" onclick="shiftCalMonth(-1)" aria-label="เดือนก่อนหน้า">‹</button>
        <span>${esc(mTitle)}</span>
        <button type="button" onclick="shiftCalMonth(1)" aria-label="เดือนถัดไป">›</button>
      </div>
      <div class="cal-wkdays"><span>อา</span><span>จ</span><span>อ</span><span>พ</span><span>พฤ</span><span>ศ</span><span>ส</span></div>
      <div class="cal-grid">${cells.join('')}</div>
      <div class="cal-range-bar">
        <span>เริ่ม ${fmtD(tmpS)}</span>
        <span>สิ้นสุด ${fmtD(tmpE || tmpS)}</span>
      </div>
      <p class="cal-hint">แตะวันเริ่มต้นและวันสิ้นสุด</p>
      <div class="cal-acts">
        <button type="button" class="cal-cancel" onclick="$('#modal').close()">ยกเลิก</button>
        <button type="button" class="cal-apply" onclick="applyCalRange()">ใช้ช่วงวันที่</button>
      </div>
    </div>`;
  };

  window.shiftCalMonth = (delta) => {
    const dt = new Date(yr, mo + delta, 1);
    yr = dt.getFullYear();
    mo = dt.getMonth();
    drawCal();
  };
  window.pickCalDay = (y, m, day) => {
    const picked = new Date(y, m, day);
    if (!tmpS || (tmpS && tmpE)) {
      tmpS = picked;
      tmpE = null;
    } else if (picked.getTime() < tmpS.getTime()) {
      tmpE = tmpS;
      tmpS = picked;
    } else {
      tmpE = picked;
    }
    drawCal();
  };
  window.clearCalRange = async () => {
    rangeStart = null;
    rangeEnd = null;
    d.close();
    H = null;
    renderHist();
    await loadLogs();
    renderHist();
  };
  window.applyCalRange = async () => {
    rangeStart = tmpS;
    rangeEnd = tmpE || tmpS;
    d.close();
    H = null;
    renderHist();
    await loadLogs();
    renderHist();
  };

  drawCal();
  d.showModal();
}

function exportReport(fmt) {
  if (fmt === 'pdf') {
    window.print();
    return;
  }
  const rows =
    repTab === 'buy'
      ? [['สินค้า', 'จำนวน', 'ประเภท'], ...getBuyItems().map((x) => [x.name, x.qty, x.kind])]
      : [
          ['วันที่เวลา', 'สินค้า', 'รายการ', 'รายละเอียด', 'ผู้ทำรายการ'],
          ...getFilteredLogs().map((x) => [
            fmtThaiDateTime(x.created_at),
            x.product_name,
            HACT[x.action_type] || x.action_type,
            x.action_type === 'UPDATE_QTY'
              ? `${x.previous_qty ?? 0} -> ${x.new_qty ?? 0}${x.unit ? ' ' + x.unit : ''}`
              : x.action_type === 'UPDATE_STATUS'
                ? `${STL[x.previous_status] || x.previous_status || '-'} -> ${STL[x.new_status] || x.new_status || '-'}`
                : x.note || '',
            who(x.user_id, x.user_name),
          ]),
        ];
  const csv = '\uFEFF' + rows.map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (repTab === 'buy' ? 'buy-list' : 'stock-history') + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('ส่งออกไฟล์แล้ว');
}

// ===== 5. แท็บผู้ใช้ =====
function renderUsers() {
  const listHtml = S.length
    ? S.map(
        (u) => `<article class="ucard">
          <div class="ucard-top">
            <div>
              <span class="ucard-name">${esc(u.full_name)}</span>
              <span class="mut" style="display:block;font-size:12px">@${esc(u.username)}</span>
            </div>
            <span class="urole-badge ${u.role === 'ADMIN' ? 'adm' : 'stf'}">${u.role === 'ADMIN' ? 'แอดมิน' : 'พนักงาน'}</span>
          </div>
          <div class="ucard-acts">
            <button type="button" class="uact-pw" onclick="setPw('${esc(u.id)}')">เปลี่ยนรหัสผ่าน</button>
            <button type="button" class="uact-del" onclick="delUser('${esc(u.id)}')">ลบผู้ใช้</button>
          </div>
        </article>`,
      ).join('')
    : '<p class="empty-msg">ยังไม่มีรายชื่อผู้ใช้</p>';

  $('#main').innerHTML = `
    <button type="button" class="add-user-btn" onclick="openUser()">เพิ่มผู้ใช้</button>
    <div class="user-list">${listHtml}</div>
  `;
}

function toggleSheetPw(inputId, btn) {
  const inp = $('#' + inputId);
  if (!inp) return;
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  btn.setAttribute('aria-pressed', String(show));
}

function openUser() {
  const d = $('#sheet');
  d.innerHTML = `<form id="userForm" class="sheet-form">
    <div class="sheet-hd"><h2 style="font-weight:400">เพิ่มผู้ใช้</h2></div>
    <div class="fgrp">
      <label for="ufName">ชื่อผู้ใช้งาน</label>
      <input id="ufName" name="full_name" class="fbox" required autocomplete="off" placeholder="เช่น Art, Oil, Poom">
    </div>
    <div class="fgrp">
      <label for="ufUser">Username (ใช้ล็อกอิน)</label>
      <input id="ufUser" name="username" class="fbox" type="text" required autocomplete="off" autocapitalize="none" placeholder="เช่น oil">
    </div>
    <div class="fgrp">
      <label for="ufPw">รหัสผ่าน (อย่างน้อย 6 ตัว)</label>
      <div class="fpw-wrap">
        <input id="ufPw" name="password" class="fbox" type="password" minlength="6" required autocomplete="new-password">
        <button type="button" class="fpw-eye" aria-label="แสดงรหัสผ่าน" aria-pressed="false" onclick="toggleSheetPw('ufPw',this)">
          <img src="assets/icon-eye.svg" width="21.8" height="15.8" alt="">
        </button>
      </div>
    </div>
    <div class="fgrp">
      <label for="ufPw2">ยืนยันรหัสผ่าน</label>
      <div class="fpw-wrap">
        <input id="ufPw2" name="confirm" class="fbox" type="password" minlength="6" required autocomplete="new-password">
        <button type="button" class="fpw-eye" aria-label="แสดงยืนยันรหัสผ่าน" aria-pressed="false" onclick="toggleSheetPw('ufPw2',this)">
          <img src="assets/icon-eye.svg" width="21.8" height="15.8" alt="">
        </button>
      </div>
    </div>
    <div class="fgrp">
      <label for="ufRole">สิทธิ์</label>
      <select id="ufRole" name="role" class="fsel">
        <option value="STAFF">พนักงาน</option>
        <option value="ADMIN">แอดมิน</option>
      </select>
    </div>
    <div class="facts">
      <button type="button" class="fbtn sec" onclick="$('#sheet').close()">ยกเลิก</button>
      <button type="submit" class="fbtn pri">บันทึก</button>
    </div>
  </form>`;

  $('#userForm').onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    if (v.password !== v.confirm) return toast('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
    const r = await api('POST', '/api/users', {
      username: String(v.username || '').trim(),
      password: v.password,
      full_name: String(v.full_name || '').trim(),
      role: v.role,
    });
    if (!ok(r)) return;
    d.close();
    toast('เพิ่มผู้ใช้แล้ว');
    await load();
  };
  d.showModal();
}

async function delUser(id) {
  if (confirm('ลบผู้ใช้นี้? (ประวัติเดิมจะยังคงเก็บชื่อผู้ใช้ไว้)') && ok(await api('DELETE', '/api/users/' + encodeURIComponent(id)))) {
    toast('ลบผู้ใช้แล้ว');
    await load();
  }
}

function setPw(id) {
  const u = S.find((x) => x.id === id);
  const d = $('#sheet');
  d.innerHTML = `<form id="pwForm" class="sheet-form">
    <div class="sheet-hd"><h2>เปลี่ยนรหัสผ่าน</h2></div>
    <div class="pinfo"><b>${esc(u ? u.full_name : '')}</b><p class="mut">@${esc(u ? u.username : '')}</p></div>
    <div class="fgrp">
      <label for="npw">รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</label>
      <div class="fpw-wrap">
        <input id="npw" name="password" class="fbox" type="password" minlength="6" required autocomplete="new-password">
        <button type="button" class="fpw-eye" aria-label="แสดงรหัสผ่าน" aria-pressed="false" onclick="toggleSheetPw('npw',this)">
          <img src="assets/icon-eye.svg" width="21.8" height="15.8" alt="">
        </button>
      </div>
    </div>
    <div class="facts">
      <button type="button" class="fbtn sec" onclick="$('#sheet').close()">ยกเลิก</button>
      <button type="submit" class="fbtn pri">บันทึก</button>
    </div>
  </form>`;

  $('#pwForm').onsubmit = async (e) => {
    e.preventDefault();
    const w = $('#npw').value;
    if (w.length < 6) return toast('รหัสผ่านต้องมีอย่างน้อย 6 ตัว');
    if (!ok(await api('PATCH', `/api/users/${encodeURIComponent(id)}/password`, { password: w }))) return;
    d.close();
    toast('เปลี่ยนรหัสผ่านแล้ว');
  };
  d.showModal();
}
