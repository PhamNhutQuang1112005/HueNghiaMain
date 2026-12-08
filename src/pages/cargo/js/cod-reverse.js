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


/* Giao đơn có thu hộ: hỏi 1 lần — "Có thu hộ" (thu COD + đánh ngược như thường) hay "Hủy thu hộ" (chỉ giao, không thu, không đánh ngược).
   onChoose(true) = có thu hộ, onChoose(false) = hủy thu hộ; bấm ra ngoài / Quay lại = không làm gì. */
function askCodChoice(cargo, onChoose) {
  const amount = Number(cargo.codAmount || 0).toLocaleString('vi-VN');
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed; inset:0; z-index:99999; background:rgba(15,23,42,.55); display:flex; align-items:center; justify-content:center; padding:16px;';
  wrap.innerHTML = `
    <div style="background:#fff; border-radius:14px; padding:22px; width:100%; max-width:420px; box-shadow:0 20px 50px rgba(0,0,0,.3); font-family:inherit;">
      <h3 style="margin:0 0 6px; font-size:17px; font-weight:800; color:#0f172a;">Đơn ${cargo.code} có thu hộ</h3>
      <p style="margin:0 0 16px; font-size:14px; color:#475569;">Số tiền thu hộ: <strong style="color:#0f172a;">${amount}đ</strong></p>
      <div style="display:flex; flex-direction:column; gap:10px;">
        <button type="button" data-opt="cod" style="padding:12px; border:none; border-radius:10px; background:#15803d; color:#fff; font-weight:800; font-size:14.5px; cursor:pointer;">Có thu hộ (giao + thu ${amount}đ)</button>
        <button type="button" data-opt="nocod" style="padding:12px; border:1.5px solid #b91c1c; border-radius:10px; background:#fff; color:#b91c1c; font-weight:800; font-size:14.5px; cursor:pointer;">Hủy thu hộ (chỉ giao, không đánh ngược)</button>
        <button type="button" data-opt="back" style="padding:8px; border:none; background:none; color:#64748b; font-weight:700; cursor:pointer;">Quay lại</button>
      </div>
    </div>`;
  wrap.addEventListener('click', (e) => {
    const opt = e.target.closest('button[data-opt]');
    if (!opt && e.target !== wrap) return;
    wrap.remove();
    if (opt && opt.dataset.opt === 'cod') onChoose(true);
    else if (opt && opt.dataset.opt === 'nocod') onChoose(false);
  });
  document.body.appendChild(wrap);
}
