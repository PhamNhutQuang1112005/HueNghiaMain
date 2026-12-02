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
