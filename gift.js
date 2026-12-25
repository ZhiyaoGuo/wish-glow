// 扫码与后续祝福展示共用原有弹窗，保留正文和署名排版。
function createWishDialog(card) {
  const scan = card.querySelector('#scanPanel');
  const read = card.querySelector('#giftRead');
  const title = card.querySelector('#giftTitle');

  function show(panel, text) {
    scan.hidden = panel !== scan;
    read.hidden = panel !== read;
    title.textContent = text;
    card.showModal();
    title.focus({preventScroll:true});
    card.scrollTop = 0;
  }

  function display({to, message, from}) {
    read.querySelector('#readTo').textContent = to ? '致 ' + to : '';
    read.querySelector('#readMessage').textContent = message;
    read.querySelector('#readFrom').textContent = from ? '—— ' + from : '';
    show(read, '万愿生辉');
  }

  return {scan: () => show(scan, '扫码送祝福'), display};
}
