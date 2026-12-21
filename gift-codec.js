const giftCodec = (() => {
  'use strict';
  const version = 1;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', {fatal:true});
  const saltSize = 16, ivSize = 12;
  const limits = {to:24, from:24, message:400, hint:60, name:32, content:240};
  const length = value => Array.from(value).length;

  function base64url(bytes) {
    return btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }

  function check(fields, names) {
    for (const name of names) {
      const value = fields[name];
      if (typeof value !== 'string' || length(value) > limits[name] ||
        (!['hint','name','content'].includes(name) && !value.trim())) {
        throw new Error('无效的祝福卡字段');
      }
    }
  }

  async function derive(password, salt, usage) {
    const raw = encoder.encode(password);
    const material = await crypto.subtle.importKey('raw', raw, 'PBKDF2', false, ['deriveKey']);
    raw.fill(0);
    return crypto.subtle.deriveKey(
      {name:'PBKDF2', hash:'SHA-256', salt, iterations:600000}, material,
      {name:'AES-GCM', length:256}, false, [usage]
    );
  }

  // v1：版本、公开信息字节数（大端 2 字节）、公开 JSON、盐、IV、密文和认证标签。
  // 整个头部参与 GCM 认证，篡改昵称或提示后无法通过解密验证。
  async function seal({to, hint, from, message, name, content}, password) {
    const meta = encoder.encode(JSON.stringify({to, hint}));
    const salt = crypto.getRandomValues(new Uint8Array(saltSize));
    const iv = crypto.getRandomValues(new Uint8Array(ivSize));
    const header = new Uint8Array([version, meta.length >> 8, meta.length & 255, ...meta, ...salt, ...iv]);
    const key = await derive(password, salt, 'encrypt');
    const body = encoder.encode(JSON.stringify({from, message, name, content}));
    const cipher = await crypto.subtle.encrypt({name:'AES-GCM', iv, additionalData:header}, key, body);
    return base64url(new Uint8Array([...header, ...new Uint8Array(cipher)]));
  }

  function parse(token) {
    if (token.length > 8192 || !/^[\w-]+$/.test(token)) throw new Error('无效的编码');
    const bytes = Uint8Array.from(atob(token.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
    if (bytes[0] !== version || base64url(bytes) !== token) throw new Error('无效的版本或编码');
    const saltStart = 3 + new DataView(bytes.buffer).getUint16(1);
    const ivStart = saltStart + saltSize;
    const end = ivStart + ivSize;
    if (bytes.length <= end + 16) throw new Error('不完整的祝福卡');
    const meta = JSON.parse(decoder.decode(bytes.subarray(3, saltStart)));
    check(meta, ['to','hint']);
    return {
      to:meta.to, hint:meta.hint,
      header:bytes.subarray(0, end), salt:bytes.subarray(saltStart, ivStart),
      iv:bytes.subarray(ivStart, end), cipher:bytes.subarray(end)
    };
  }

  async function unseal({to, hint, header, salt, iv, cipher}, password) {
    const key = await derive(password, salt, 'decrypt');
    const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv, additionalData:header}, key, cipher);
    const body = JSON.parse(decoder.decode(plain));
    check(body, ['from','message','name','content']);
    const {from, message, name, content} = body;
    if (!!name.trim() !== !!content.trim()) throw new Error('礼物信息不完整');
    return {to, hint, from, message, name, content};
  }

  return {limits, length, seal, parse, unseal};
})();
