function createWishDialog(card) {
  const read = card.querySelector('#giftRead');
  const title = card.querySelector('#giftTitle');

  function display({to, message, from}) {
    read.querySelector('#readTo').textContent = to ? '致 ' + to : '';
    read.querySelector('#readMessage').textContent = message;
    read.querySelector('#readFrom').textContent = from ? '—— ' + from : '';
    card.showModal();
    title.focus({preventScroll:true});
    card.scrollTop = 0;
  }

  return {display};
}
