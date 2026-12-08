/* Đánh ngược đơn thu hộ: đơn COD (vd SG → AG) giao xong thì sinh 1 đơn tiền thường chiều ngược (AG → SG)
   vào Danh sách nhận hàng. Đơn này không lên phơi: bấm "xác nhận chuyển" là sang thẳng Danh sách giao hàng
   (cùng luồng đơn tiền). Gọi sau khi đã set trạng thái "Đã giao"; tự bỏ qua nếu đã đánh ngược rồi. */
function addCodReverse(cargos, cargo) {
  const amount = Number(cargo.codAmount);
  if (!(amount > 0) || cargo.codReverseOf || cargos.some(c => c.codReverseOf === cargo.id)) return;
  const from = cargo.orderStationTo ?? cargo.stationTo;
  const to = cargo.orderStationFrom ?? cargo.stationFrom;
  const d = new Date();
  cargos.unshift({
    id: Date.now() + Math.floor(Math.random() * 1000),
    code: `${cargo.code}-TH`,
    name: `Tiền thu hộ ${cargo.code} ${amount.toLocaleString('vi-VN')} VNĐ`,
    quantity: 1, originalQuantity: 1, unit: 'cái',
    cargoCategory: 'cash',
    moneyAmount: String(amount),
    codAmount: 0,
    fee: 0,
    paymentStatus: 'free',
    sender: cargo.receiver, senderPhone: cargo.receiverPhone,
    receiver: cargo.sender, receiverPhone: cargo.senderPhone,
    stationFrom: from, stationTo: to,
    orderStationFrom: from, orderStationTo: to,
    codReverseOf: cargo.id, // netting.js bỏ qua đơn này: công nợ đã tính ở đơn COD gốc
    transferTime: `${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} ${d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}`,
    receiveTime: 'Chưa nhận',
    status: 'pending',
    statusText: 'Chưa chuyển',
    manifestId: null
  });
}

/* ---------- Hộp thoại dùng chung khi giao hàng (style: .hn-dlg-* trong css/redesign.css) ----------
   role="dialog" + aria-modal, nhốt phím Tab trong hộp, Esc / bấm nền để đóng, trả focus về nút đã bấm. */
const HN_ICO = {
  box: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21 8-9-5-9 5 9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg>',
  cash: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  ban: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/></svg>',
  minus: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
};

function hnDialog(opts) {
  const prev = document.activeElement;
  const titleId = 'hnDlgTitle' + Date.now();
  const wrap = document.createElement('div');
  wrap.className = 'hn-dlg-overlay';
  wrap.innerHTML = `
    <div class="hn-dlg" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
      <div class="hn-dlg-head">
        <span class="hn-dlg-ico" aria-hidden="true">${opts.icon || ''}</span>
        <div><h3 id="${titleId}">${opts.title}</h3>${opts.subtitle ? `<p>${opts.subtitle}</p>` : ''}</div>
      </div>
      <div class="hn-dlg-body">${opts.body}</div>
    </div>`;
  const close = () => {
    wrap.remove();
    document.removeEventListener('keydown', onKey, true);
    if (prev && typeof prev.focus === 'function') { try { prev.focus(); } catch (e) { /* nút đã bị vẽ lại */ } }
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...wrap.querySelectorAll('button:not([disabled]), input:not([disabled]), [href], select, [tabindex]:not([tabindex="-1"])')];
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  document.addEventListener('keydown', onKey, true);
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
  document.body.appendChild(wrap);
  return { wrap, close };
}

/* Giao đơn có thu hộ: "Có thu hộ" (thu COD + đánh ngược như thường) hay "Hủy thu hộ" (chỉ giao, không thu, không đánh ngược).
   onChoose(true) = có thu hộ, onChoose(false) = hủy thu hộ; Quay lại / Esc / bấm nền = không làm gì. */
function askCodChoice(cargo, onChoose) {
  const amount = Number(cargo.codAmount || 0).toLocaleString('vi-VN');
  const d = hnDialog({
    icon: HN_ICO.cash,
    title: `Đơn ${cargo.code} có thu hộ`,
    subtitle: `Số tiền thu hộ: <strong>${amount}đ</strong>`,
    body: `
      <div class="hn-opts">
        <button type="button" class="hn-opt hn-opt--ok" data-opt="cod">
          <span class="hn-opt-ico">${HN_ICO.check}</span>
          <span class="hn-opt-txt"><b>Có thu hộ</b><small>Giao hàng và thu ${amount}đ, tự tạo đơn tiền chiều ngược.</small></span>
        </button>
        <button type="button" class="hn-opt hn-opt--warn" data-opt="nocod">
          <span class="hn-opt-ico">${HN_ICO.ban}</span>
          <span class="hn-opt-txt"><b>Hủy thu hộ</b><small>Chỉ giao hàng, không thu tiền và không đánh ngược.</small></span>
        </button>
      </div>
      <div class="hn-dlg-actions"><button type="button" class="hn-btn hn-btn--ghost" data-opt="back">Quay lại</button></div>`
  });
  d.wrap.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-opt]');
    if (!b) return;
    d.close();
    if (b.dataset.opt === 'cod') onChoose(true);
    else if (b.dataset.opt === 'nocod') onChoose(false);
  });
  d.wrap.querySelector('[data-opt="cod"]').focus();
}

/* Giao theo số lượng: hỏi số lượng giao lần này (mặc định giao hết). onChoose(qty). */
function askDeliveryQty(cargo, onChoose) {
  const total = Number(cargo.quantity) || 1;
  const unit = cargo.unit || 'cái';
  const codNote = Number(cargo.codAmount) > 0
    ? '<p class="hn-note">Giao một phần: thu hộ (COD) chỉ ghi nhận khi giao nốt phần còn lại.</p>' : '';
  const d = hnDialog({
    icon: HN_ICO.box,
    title: `Giao ${cargo.code}`,
    subtitle: `Còn <strong>${total} ${unit}</strong> chưa giao`,
    body: `
      <label class="hn-label" for="dlvQtyInput">Số lượng giao lần này</label>
      <div class="hn-stepper">
        <button type="button" class="hn-step" data-step="-1" aria-label="Giảm 1">${HN_ICO.minus}</button>
        <input type="text" inputmode="numeric" pattern="[0-9]*" id="dlvQtyInput" value="${total}" autocomplete="off" aria-describedby="dlvQtySum" />
        <button type="button" class="hn-step" data-step="1" aria-label="Tăng 1">${HN_ICO.plus}</button>
        <span class="hn-unit">${unit}</span>
      </div>
      <div class="hn-chips"><button type="button" class="hn-chip" data-set="${total}">Giao hết (${total})</button>${total > 2 ? `<button type="button" class="hn-chip" data-set="${Math.floor(total / 2)}">Một nửa (${Math.floor(total / 2)})</button>` : ''}</div>
      <p class="hn-sum" id="dlvQtySum" aria-live="polite"></p>
      <p class="hn-err" id="dlvQtyErr" role="alert" hidden>Nhập số từ 1 đến ${total}.</p>
      ${codNote}
      <div class="hn-dlg-actions">
        <button type="button" class="hn-btn hn-btn--ghost" data-opt="back">Quay lại</button>
        <button type="button" class="hn-btn hn-btn--primary" data-opt="ok">Xác nhận giao</button>
      </div>`
  });
  const input = d.wrap.querySelector('#dlvQtyInput');
  const sum = d.wrap.querySelector('#dlvQtySum');
  const err = d.wrap.querySelector('#dlvQtyErr');
  const ok = d.wrap.querySelector('[data-opt="ok"]');
  const read = () => { const raw = input.value.replace(/\D/g, ''); return raw === '' ? NaN : Number(raw); };
  const refresh = () => {
    const q = read();
    const valid = q >= 1 && q <= total;
    ok.disabled = !valid;
    err.hidden = valid || input.value === '';
    sum.innerHTML = valid ? `Giao <b>${q}</b> ${unit} · còn lại <b>${total - q}</b> ${unit}` : '';
    d.wrap.querySelectorAll('.hn-chip').forEach(c => c.classList.toggle('on', Number(c.dataset.set) === q));
  };
  const set = (q) => { input.value = String(Math.min(total, Math.max(1, q || 1))); refresh(); };
  input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, ''); refresh(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); if (!ok.disabled) ok.click(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); set((read() || 0) + 1); }
    if (e.key === 'ArrowDown') { e.preventDefault(); set((read() || 2) - 1); }
  });
  d.wrap.addEventListener('click', (e) => {
    const step = e.target.closest('[data-step]');
    if (step) { set((read() || 0) + Number(step.dataset.step)); return; }
    const chip = e.target.closest('[data-set]');
    if (chip) { set(Number(chip.dataset.set)); return; }
    const b = e.target.closest('button[data-opt]');
    if (!b) return;
    if (b.dataset.opt === 'back') return d.close();
    const q = read();
    if (!(q >= 1 && q <= total)) { refresh(); return; }
    d.close();
    onChoose(q);
  });
  refresh();
  input.focus(); input.select();
}
