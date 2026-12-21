(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const card = $('giftCard'), editor = $('giftEditor'), extra = $('giftExtra');
  const share = $('giftShare'), unlock = $('giftUnlock'), read = $('giftRead');
  const link = $('giftUrl'), password = $('giftPassword'), key = $('giftKey');
  const error = $('giftError');
  const fields = {
    to:[$('giftTo'),'收件人'], from:[$('giftFrom'),'署名'], message:[$('giftMessage'),'祝福正文'],
    hint:[$('giftHint'),'口令提示'], name:[$('giftName'),'礼物名称'], content:[$('giftContent'),'礼物内容']
  };
  const {limits, length} = giftCodec;
  const unsupported = '当前环境无法使用本地加密，请在新版浏览器中通过 HTTPS 或 localhost 打开。';
  let revision = 0, packet, purpose;

  function clearError() {
    const invalid = card.querySelector('[aria-invalid]');
    invalid?.removeAttribute('aria-invalid');
    invalid?.removeAttribute('aria-describedby');
    error.textContent = '';
    if (error.parentElement !== card) card.append(error);
  }

  function warn(text, input) {
    clearError();
    error.textContent = text;
    if (input) {
      if (extra.contains(input)) extra.open = true;
      input.setAttribute('aria-invalid','true');
      input.setAttribute('aria-describedby','giftError');
      const container = input.closest('.gift-pair') || input.closest('label, .gift-secret');
      container.after(error);
      input.focus();
    }
    error.scrollIntoView({block:'nearest'});
  }

  function mask(input, hidden = true) {
    input.type = hidden ? 'password' : 'text';
    input.nextElementSibling.setAttribute('aria-label', hidden ? '显示口令' : '隐藏口令');
  }
  for (const input of [password,key]) {
    input.nextElementSibling.onclick = () => mask(input, input.type !== 'password');
  }

  function busy(form, active) {
    for (const control of form.elements) control.disabled = active;
    const writing = form === editor;
    $(writing ? 'giftGenerate' : 'giftDecrypt').querySelector('span').textContent = writing
      ? (active ? '正在加密…' : '生成分享链接') : (active ? '正在解密…' : '解密祝福卡');
  }

  function clearRead() {
    for (const id of ['readTo','readMessage','readFrom','readName','readContent']) $(id).textContent = '';
  }

  function show(panel, title) {
    ++revision;
    clearError();
    for (const form of [editor,unlock]) busy(form, false);
    for (const view of [editor, share, unlock, read]) view.hidden = view !== panel;
    clearRead();
    $('copyStatus').textContent = '';
    key.value = '';
    mask(key);
    mask(password);
    $('giftTitle').textContent = title;
    if (!card.open) card.showModal();
    $('giftTitle').focus({preventScroll:true});
    card.scrollTop = 0;
  }

  function updateEditor() {
    const count = length(fields.message[0].value);
    $('wishLength').textContent = count + ' / ' + limits.message;
    $('wishLength').classList.toggle('over', count > limits.message);
    extra.querySelector('small').textContent =
      fields.name[0].value.trim() || fields.content[0].value.trim() ? '已添加' : '选填';
  }
  editor.oninput = () => { clearError(); updateEditor(); };
  unlock.oninput = clearError;

  function reset() {
    ++revision;
    clearRead();
    clearError();
    editor.reset();
    unlock.reset();
    extra.open = false;
    packet = null;
    link.value = '';
    $('giftRecipient').textContent = $('giftClue').textContent = '';
    updateEditor();
  }

  function edit() {
    link.value = '';
    packet = null;
    show(editor, '制作祝福卡');
    if (!window.crypto?.subtle) warn(unsupported);
  }
  $('greet').onclick = () => { reset(); edit(); };
  $('giftClose').onclick = () => card.close();
  card.onclose = () => { if (!card.open) reset(); };

  function draft(encrypt) {
    const data = {};
    for (const [name,[input,label]] of Object.entries(fields)) {
      const value = input.value;
      if (input.required && !value.trim()) return warn('请填写' + label, input);
      if (length(value) > limits[name]) return warn(label + '最多 ' + limits[name] + ' 个字符', input);
      data[name] = ['message','content'].includes(name) && value.trim() ? value : value.trim();
    }
    if (data.name && !data.content) return warn('请补充礼物内容', fields.content[0]);
    if (data.content && !data.name) return warn('请补充礼物名称', fields.name[0]);
    if (encrypt) {
      const secret = password.value.trim();
      if (length(secret) < 6 || length(password.value) > 128) {
        return warn('请设置 6–128 个字符的专属口令', password);
      }
      if (data.hint.includes(secret) || data.to.includes(secret)) {
        return warn('收件人和提示会公开，请勿在其中写入口令', password);
      }
    }
    return data;
  }

  function display(data, title, backText, back) {
    show(read, title);
    $('readTo').textContent = '致 ' + data.to;
    $('readMessage').textContent = data.message;
    $('readFrom').textContent = '—— ' + data.from;
    $('readExtra').hidden = !data.name;
    $('readName').textContent = data.name;
    $('readContent').textContent = data.content;
    $('giftBack').textContent = backText;
    $('giftBack').onclick = back;
  }
  $('giftPreview').onclick = () => {
    const data = draft(false);
    if (data) display(data, '祝福卡预览', '返回编辑', edit);
  };

  function showLink() {
    show(share, '祝福卡已加密');
    const local = location.protocol === 'file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
    $('giftScope').textContent = local
      ? '当前是本机地址，仅供本地验证。分享给他人请在公开的 HTTPS 页面生成链接。'
      : '请将链接和口令分开发送。链接不含本地相册，口令遗失无法找回。';
  }

  editor.onsubmit = async event => {
    event.preventDefault();
    if (!window.crypto?.subtle) return warn(unsupported);
    const data = draft(true);
    if (!data) return;
    clearError();
    busy(editor, true);
    const task = revision;
    try {
      const token = await giftCodec.seal(data, password.value);
      if (!card.open || task !== revision) return;
      editor.reset();
      extra.open = false;
      link.value = location.href.split(/[?#]/)[0] + '#gift=' + token;
      showLink();
    } catch {
      if (!card.open || task !== revision) return;
      busy(editor, false);
      warn('加密失败，请重新生成链接。');
    }
  };

  link.onclick = () => link.select();
  $('giftCopy').onclick = async () => {
    const task = revision;
    try {
      await navigator.clipboard.writeText(link.value);
      if (task === revision) $('copyStatus').textContent = '链接已复制';
    } catch {
      if (task !== revision) return;
      link.focus();
      link.select();
      $('copyStatus').textContent = '自动复制失败，已选中链接，请手动复制。';
    }
  };

  function receive(token, action) {
    purpose = action;
    show(unlock, {test:'验证口令', edit:'解密后编辑', read:'收到一张祝福卡'}[action]);
    $('giftCancelTest').hidden = action === 'read';
    try {
      packet = giftCodec.parse(token);
    } catch {
      show(null, '无法读取祝福卡');
      warn('链接无效、内容不完整或版本不支持，请重新获取完整链接。');
      return;
    }
    $('giftRecipient').textContent = packet.to;
    $('giftClue').textContent = packet.hint ? '口令提示 · ' + packet.hint : '';
    if (!window.crypto?.subtle) {
      $('giftDecrypt').disabled = true;
      warn(unsupported);
    }
  }
  $('giftTest').onclick = () => receive(new URL(link.value).hash.slice(6), 'test');
  $('giftEdit').onclick = () => receive(new URL(link.value).hash.slice(6), 'edit');
  $('giftCancelTest').onclick = showLink;

  unlock.onsubmit = async event => {
    event.preventDefault();
    if (!window.crypto?.subtle) return warn(unsupported);
    if (!key.value.trim() || length(key.value) > 128) return warn('请输入有效的专属口令', key);
    clearError();
    busy(unlock, true);
    const task = revision;
    try {
      const data = await giftCodec.unseal(packet, key.value);
      if (!card.open || task !== revision) return;
      if (purpose === 'edit') {
        for (const [name,[input]] of Object.entries(fields)) input.value = data[name];
        extra.open = !!data.name;
        updateEditor();
        edit();
      } else if (purpose === 'test') {
        display(data, '解密验证成功', '返回分享链接', showLink);
      } else {
        display(data, '冬日心愿', '回到圣诞树', () => card.close());
      }
    } catch {
      if (!card.open || task !== revision) return;
      busy(unlock, false);
      key.value = '';
      mask(key);
      warn('口令不正确或链接已损坏，请核对后重试。', key);
    }
  };

  function followLink() {
    if (location.hash.startsWith('#gift=')) {
      reset();
      receive(location.hash.slice(6), 'read');
    } else if (card.open) card.close();
  }
  window.addEventListener('hashchange', followLink);
  window.addEventListener('pagehide', () => {
    if (card.open) card.close();
    reset();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) followLink(); });
  followLink();
})();
