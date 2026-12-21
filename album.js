window.createAlbum = function createAlbum({ change, notice }) {
  const titles = [
    '雪夜木屋', '雪国列车', '峡湾极光', '热可可', '小镇灯火',
    '林间赤狐', '壁炉之夜', '雪松晨光', '圣诞礼物'
  ];
  const limit = 20;
  let selection = 0;
  let writes = Promise.resolve();
  let urls = [];

  function show(blobs) {
    const old = urls;
    urls = blobs.map(blob => URL.createObjectURL(blob));
    const list = urls.length
      ? urls.map((src, i) => ({ src, title: '冬日 ' + String(i + 1).padStart(2, '0') }))
      : titles.map((title, i) => ({ src: 'photos/' + (i + 1) + '.jpg', title }));
    change(list, !!urls.length);
    old.forEach(url => URL.revokeObjectURL(url));
  }

  function storage(blobs) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('wish-glow-album', 1);
      let blocked = false;
      open.onupgradeneeded = () => open.result.createObjectStore('album');
      open.onerror = () => reject(open.error);
      open.onblocked = () => {
        blocked = true;
        reject(new Error('相册被占用'));
      };
      open.onsuccess = () => {
        const db = open.result;
        try {
          if (blocked) return;
          const tx = db.transaction('album', blobs ? 'readwrite' : 'readonly');
          const store = tx.objectStore('album');
          const op = !blobs ? store.get('photos')
            : blobs.length ? store.put(blobs, 'photos') : store.delete('photos');
          tx.oncomplete = () => resolve(op.result);
          tx.onabort = () => reject(tx.error);
        } catch (error) {
          reject(error);
        } finally {
          db.close();
        }
      };
    });
  }

  async function compress(file) {
    if (!file.size || file.size > 32 * 1024 * 1024) return null;
    // 只解码有对应文件头的栅格图，再编码以去掉原始元数据。
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const magic = String.fromCharCode(...head);
    if (!magic.startsWith('\xff\xd8\xff') && !magic.startsWith('\x89PNG\r\n\x1a\n')
      && !(magic.startsWith('RIFF') && magic.endsWith('WEBP'))) return null;
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    try {
      const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#fff7e6';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    } finally {
      bitmap.close();
      canvas.width = canvas.height = 0;
    }
  }

  async function load() {
    ++selection;
    show([]);
    const initial = urls;
    try {
      await writes;
      const photos = await storage();
      if (initial !== urls || !photos) return;
      if (!Array.isArray(photos) || photos.length > limit ||
        !photos.every(item => item instanceof Blob && item.type === 'image/jpeg')) {
        notice('相册数据异常，已使用示例照片');
        return;
      }
      show(photos);
    } catch {
      if (initial === urls) notice('无法读取本地相册，已使用示例照片');
    }
  }

  async function update(photos, message) {
    const id = selection;
    show(photos);
    // 界面立即更新，按操作顺序写入，避免旧相册覆盖后来的选择。
    writes = writes.then(() => storage(photos)).then(() => true, () => false);
    const saved = await writes;
    if (id === selection) notice(message + (saved ? '' : '，未能保存，仅本次有效'));
  }

  async function replace(files) {
    const list = Array.from(files);
    if (!list.length) return;
    const id = ++selection;
    const photos = [];
    notice('正在处理照片…');
    for (const file of list.slice(0, limit)) {
      const blob = await compress(file).catch(() => null);
      if (id !== selection) return;
      if (blob) photos.push(blob);
    }
    if (!photos.length) return notice('请选择 32 MB 以内的 JPG、PNG 或 WebP 图片');
    const skipped = list.length - photos.length;
    return update(photos, '已更换 ' + photos.length + ' 张照片' + (skipped ? '，跳过 ' + skipped + ' 张' : ''));
  }

  async function restore() {
    ++selection;
    return update([], '已恢复示例照片');
  }

  return { load, replace, restore };
};
