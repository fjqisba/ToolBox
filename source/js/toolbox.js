/*!
 * WebTools · 开发者工具箱 V1
 * 原生 JS，无依赖、无构建。挂载点 #app 由 Hexo 主题 toolbox.ejs 提供。
 *
 * 架构：一个轻量注册表 + 各工具自注册。新增工具只需调用 registerTool({...})。
 * 挂载点 #app 由 Hexo 主题 toolbox.ejs 提供。
 */
(function () {
  'use strict';

  /* ====================================================================
   * 一、DOM / 通用工具函数
   * ================================================================== */

  /** 创建元素：el(tag, props?, ...children) */
  function el(tag, props) {
    var node = document.createElement(tag);
    if (props) {
      for (var k in props) {
        if (!Object.prototype.hasOwnProperty.call(props, k)) continue;
        var v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'html') node.innerHTML = v;
        else if (k === 'style' && typeof v === 'object') { for (var s in v) node.style[s] = v[s]; }
        else if (k.indexOf('on') === 0 && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else node.setAttribute(k, v === true ? '' : v);
      }
    }
    for (var i = 2; i < arguments.length; i++) append(node, arguments[i]);
    return node;
  }
  function append(node, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(node, x); }); return; }
    node.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }

  function debounce(fn, wait) {
    var t;
    wait = wait || 120;
    return function () { var ctx = this, a = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(ctx, a); }, wait); };
  }

  /** 复制文本到剪贴板，返回是否成功 */
  function copyText(text) {
    return new Promise(function (resolve) {
      var done = function (ok) { resolve(ok); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
      } else {
        done(fallbackCopy(text));
      }
    });
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }

  var toastBox;
  function toast(msg, type) {
    if (!toastBox) { toastBox = el('div', { class: 'toast-container' }); document.body.appendChild(toastBox); }
    var t = el('div', { class: 'toast ' + (type || '') }, msg);
    toastBox.appendChild(t);
    setTimeout(function () { t.classList.add('hide'); setTimeout(function () { t.remove(); }, 260); }, 1600);
  }

  /** 复制按钮：getText 可以是函数或字符串 */
  function copyBtn(getText, label) {
    return el('button', { class: 'btn btn-sm btn-ghost', onclick: async function () {
      var text = typeof getText === 'function' ? getText() : getText;
      var ok = await copyText(text);
      toast(ok ? '已复制到剪贴板' : '复制失败', ok ? 'success' : 'error');
    } }, label || '复制');
  }

  function clearBtn(onClick) {
    return el('button', { class: 'btn btn-sm btn-ghost', onclick: onClick }, '清空');
  }

  /** 带小标签的卡片 */
  function panel(title, badge, children) {
    var head = el('div', { class: 'panel-title' }, title || '');
    if (badge) head.appendChild(el('span', { class: 'badge' }, badge));
    return el('div', { class: 'panel' }, head, children);
  }

  /** 键值结果行：kvRow('标签', value, opts) 返回 {row, set} */
  function kvRow(label, initial, opts) {
    opts = opts || {};
    var valEl = el('div', { class: 'kv-val' + (opts.mono === false ? '' : ' mono') }, initial || '—');
    var row = el('div', { class: 'kv' },
      el('div', { class: 'kv-label' }, label),
      valEl,
      copyBtn(function () { return valEl.textContent; })
    );
    return {
      row: row,
      set: function (text, muted) {
        valEl.textContent = (text == null || text === '') ? '—' : String(text);
        valEl.classList.toggle('muted', !!muted || text === '' || text == null);
      }
    };
  }

  /* ====================================================================
   * 二、哈希算法
   * ================================================================== */

  /** MD5 —— RFC 1321 直写实现（已通过 OpenSSL / md5sum / Python 多源核对） */
  var MD5 = (function () {
    var K = [
      0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
      0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
      0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
      0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
      0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
      0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
      0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
      0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391
    ];
    var S = [
      7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
      5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
      4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
      6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
    ];
    function rotl(x, c) { return (x << c) | (x >>> (32 - c)); }
    function h2(x) { return (x & 0xff).toString(16).padStart(2, '0'); }
    function wordLE(w) { w = w >>> 0; return h2(w) + h2(w >>> 8) + h2(w >>> 16) + h2(w >>> 24); }
    function md5Bytes(bytes) {
      var n = bytes.length, padLen = n + 1;
      while (padLen % 64 !== 56) padLen++;
      padLen += 8;
      var msg = new Uint8Array(padLen);
      for (var i = 0; i < n; i++) msg[i] = bytes[i];
      msg[n] = 0x80;
      var bitLen = n * 8;
      var hi = Math.floor(bitLen / 0x100000000) | 0;
      var lo = bitLen >>> 0;
      msg[padLen - 8] = lo & 0xff; msg[padLen - 7] = (lo >>> 8) & 0xff;
      msg[padLen - 6] = (lo >>> 16) & 0xff; msg[padLen - 5] = (lo >>> 24) & 0xff;
      msg[padLen - 4] = hi & 0xff; msg[padLen - 3] = (hi >>> 8) & 0xff;
      msg[padLen - 2] = (hi >>> 16) & 0xff; msg[padLen - 1] = (hi >>> 24) & 0xff;
      var A = 0x67452301, B = 0xefcdab89, C = 0x98badcfe, D = 0x10325476;
      var M = new Array(16);
      for (var blk = 0; blk < padLen; blk += 64) {
        for (var w = 0; w < 16; w++) {
          var off = blk + w * 4;
          M[w] = msg[off] | (msg[off + 1] << 8) | (msg[off + 2] << 16) | (msg[off + 3] << 24);
        }
        var a = A, b = B, c = C, d = D;
        for (var i = 0; i < 64; i++) {
          var F, g;
          if (i < 16) { F = (b & c) | (~b & d); g = i; }
          else if (i < 32) { F = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
          else if (i < 48) { F = b ^ c ^ d; g = (3 * i + 5) % 16; }
          else { F = c ^ (b | ~d); g = (7 * i) % 16; }
          F = (F + a + K[i] + M[g]) | 0;
          a = d; d = c; c = b;
          b = (b + rotl(F, S[i])) | 0;
        }
        A = (A + a) | 0; B = (B + b) | 0; C = (C + c) | 0; D = (D + d) | 0;
      }
      return wordLE(A) + wordLE(B) + wordLE(C) + wordLE(D);
    }
    function utf8Bytes(s) {
      var out = [], i = 0;
      while (i < s.length) {
        var c = s.charCodeAt(i++);
        if (c < 0x80) out.push(c);
        else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
        else { out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
      }
      return new Uint8Array(out);
    }
    return {
      hex: function (str) {
        var bytes = (typeof TextEncoder !== 'undefined')
          ? new TextEncoder().encode(String(str)) : utf8Bytes(String(str));
        return md5Bytes(bytes);
      },
      hexBytes: md5Bytes
    };
  })();

  /** SHA-1/256/384/512（Web Crypto，需 HTTPS 或 localhost） */
  function shaHex(algo, bytes) {
    if (!window.crypto || !crypto.subtle || !crypto.subtle.digest) {
      return Promise.reject(new Error('当前环境不支持 Web Crypto（需 HTTPS）'));
    }
    return crypto.subtle.digest(algo, bytes).then(function (buf) {
      var arr = new Uint8Array(buf), s = '';
      for (var i = 0; i < arr.length; i++) s += arr[i].toString(16).padStart(2, '0');
      return s;
    });
  }

  /* ====================================================================
   * 三、通用「编码 / 解码」面板（带方向切换 + 交换）
   * ================================================================== */
  function togglePanel(cfg) {
    var mode = 'encode';
    var out = el('textarea', { class: 'io mono', readonly: '', rows: 7, placeholder: '输出结果…', spellcheck: 'false' });
    var inp = el('textarea', { class: 'io mono', placeholder: cfg.placeholder || '', rows: 7, spellcheck: 'false' });
    var run = function () {
      var v = inp.value;
      if (!v) { out.value = ''; out.classList.remove('err'); return; }
      try { out.value = (mode === 'encode' ? cfg.encode(v) : cfg.decode(v)); out.classList.remove('err'); }
      catch (e) { out.value = '⚠ ' + (e.message || String(e)); out.classList.add('err'); }
    };
    inp.addEventListener('input', debounce(run, 90));
    var setMode = function (m) {
      mode = m;
      bE.classList.toggle('active', m === 'encode');
      bD.classList.toggle('active', m === 'decode');
      run();
    };
    var bE = el('button', { class: 'active', onclick: function () { setMode('encode'); } }, cfg.encLabel || '编码');
    var bD = el('button', { onclick: function () { setMode('decode'); } }, cfg.decLabel || '解码');
    var swap = function () {
      inp.value = out.value.replace(/^⚠\s/, '');
      setMode(mode === 'encode' ? 'decode' : 'encode');
      inp.focus();
    };
    var toolbar = el('div', { class: 'toolbar' },
      el('div', { class: 'seg' }, bE, bD),
      cfg.extra || '',
      el('div', { class: 'spacer' }),
      el('button', { class: 'btn btn-sm btn-ghost', onclick: swap }, '⇄ 交换并反转'),
      clearBtn(function () { inp.value = ''; out.value = ''; out.classList.remove('err'); inp.focus(); })
    );
    return el('div', {},
      toolbar,
      el('div', { class: 'io-wrap' },
        inp,
        el('div', { class: 'io-corner' })
      ),
      el('div', { style: { height: '8px' } }),
      el('div', { class: 'io-wrap' },
        out,
        el('div', { class: 'io-corner' }, copyBtn(function () { return out.value.replace(/^⚠\s/, ''); }))
      )
    );
  }

  /* ====================================================================
   * 四、工具注册表
   * ================================================================== */
  var CATEGORIES = [
    { id: 'time', name: '时间', icon: '◷' },
    { id: 'encode', name: '编码转换', icon: '⇄' },
    { id: 'hash', name: '哈希校验', icon: '#' },
    { id: 'number', name: '数字 / 进制', icon: '𝟎' },
    { id: 'format', name: '格式化', icon: '{ }' }
  ];
  var tools = [];
  function registerTool(def) { tools.push(def); }

  /* ---------- 工具 1：时间戳转换 ---------- */
  registerTool({
    id: 'timestamp', icon: '◷', category: 'time',
    name: '时间戳转换',
    description: 'Unix 时间戳与本地 / UTC / ISO 时间互转，支持秒与毫秒自动识别',
    render: function (body) {
      var pad = function (n) { return String(n).padStart(2, '0'); };

      // —— 当前时间戳（实时） ——
      var nowSec = kvRow('秒', '—');
      var nowMs = kvRow('毫秒', '—');
      var nowIso = kvRow('ISO', '—');
      var tick = function () {
        var t = Date.now();
        nowSec.set(String(Math.floor(t / 1000)));
        nowMs.set(String(t));
        nowIso.set(new Date(t).toISOString());
      };
      tick();
      setInterval(tick, 1000);

      // —— 时间戳 → 时间 ——
      var tsInput = el('input', { class: 'inp mono', type: 'text', placeholder: '粘贴时间戳，如 1700000000 或 1700000000000' });
      var rLocal = kvRow('本地时间', '—'), rUtc = kvRow('UTC 时间', '—'),
        rIso = kvRow('ISO 8601', '—'), rDay = kvRow('星期', '—'),
        rRel = kvRow('相对', '—');
      var runTs = function () {
        var raw = tsInput.value.trim();
        if (!raw) { [rLocal, rUtc, rIso, rDay, rRel].forEach(function (r) { r.set('—', true); }); return; }
        var num = Number(raw);
        if (!isFinite(num)) { rLocal.set('⚠ 非法数字', true); [rUtc, rIso, rDay, rRel].forEach(function (r) { r.set('—', true); }); return; }
        if (num < 0) num = num; // 允许负值（1970 前）
        // 自动识别秒 / 毫秒
        var ms = Math.abs(num) >= 1e12 ? num : num * 1000;
        var d = new Date(ms);
        if (isNaN(d.getTime())) { rLocal.set('⚠ 无法解析', true); return; }
        rLocal.set(d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()));
        rUtc.set(d.toUTCString());
        rIso.set(d.toISOString());
        var week = '星期' + '日一二三四五六'[d.getDay()];
        rDay.set(week);
        rRel.set(relative(Date.now() - ms));
      };
      tsInput.addEventListener('input', debounce(runTs, 100));

      // —— 时间 → 时间戳 ——
      var dtInput = el('input', { class: 'inp', type: 'datetime-local', step: '1' });
      var setNowDt = function () {
        var d = new Date();
        var v = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
        dtInput.value = v;
      };
      setNowDt();
      var oSec = kvRow('秒', '—'), oMs = kvRow('毫秒', '—');
      var runDt = function () {
        if (!dtInput.value) { oSec.set('—', true); oMs.set('—', true); return; }
        var d = new Date(dtInput.value);
        if (isNaN(d.getTime())) { oSec.set('⚠ 非法时间', true); return; }
        oSec.set(String(Math.floor(d.getTime() / 1000)));
        oMs.set(String(d.getTime()));
      };
      dtInput.addEventListener('input', runDt);
      runDt();

      body.append(
        panel('当前时间戳', '每秒刷新', [nowSec.row, nowMs.row, nowIso.row]),
        panel('时间戳 → 时间', null, [
          el('div', { class: 'field' },
            el('label', {}, '时间戳 ', el('span', { class: 'lbl-hint' }, '自动识别秒 / 毫秒')),
            tsInput,
            el('div', { class: 'toolbar', style: { marginTop: '8px' } },
              el('button', { class: 'btn btn-sm', onclick: function () { tsInput.value = String(Math.floor(Date.now() / 1000)); runTs(); } }, '使用当前秒'),
              el('button', { class: 'btn btn-sm', onclick: function () { tsInput.value = String(Date.now()); runTs(); } }, '使用当前毫秒'),
              clearBtn(function () { tsInput.value = ''; runTs(); })
            )
          ),
          rLocal.row, rUtc.row, rIso.row, rDay.row, rRel.row
        ]),
        panel('时间 → 时间戳', null, [
          el('div', { class: 'field' },
            el('label', {}, '本地日期时间'),
            el('div', { class: 'row' }, dtInput),
            el('div', { class: 'toolbar', style: { marginTop: '8px' } },
              el('button', { class: 'btn btn-sm', onclick: setNowDt }, '填入当前'),
              el('button', { class: 'btn btn-sm', onclick: runDt }, '转换')
            )
          ),
          oSec.row, oMs.row
        ])
      );
    }
  });

  function relative(deltaMs) {
    var s = Math.round(deltaMs / 1000);
    var abs = Math.abs(s), pre = s >= 0 ? '前' : '后';
    if (abs < 5) return '刚刚';
    if (abs < 60) return abs + ' 秒' + pre;
    if (abs < 3600) return Math.floor(abs / 60) + ' 分钟' + pre;
    if (abs < 86400) return Math.floor(abs / 3600) + ' 小时' + pre;
    if (abs < 2592000) return Math.floor(abs / 86400) + ' 天' + pre;
    if (abs < 31536000) return Math.floor(abs / 2592000) + ' 个月' + pre;
    return Math.floor(abs / 31536000) + ' 年' + pre;
  }

  /* ---------- 工具 2：Base64 编解码 ---------- */
  registerTool({
    id: 'base64', icon: '64', category: 'encode',
    name: 'Base64 编解码',
    description: 'Base64 编码与解码，完整支持 UTF-8 中文，可切换 URL-safe 变体',
    render: function (body) {
      var urlSafe = el('input', { type: 'checkbox' });
      var enc = function (str) {
        var b = btoa(unescape(encodeURIComponent(str)));
        if (urlSafe.checked) b = b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        return b;
      };
      var dec = function (str) {
        var s = str.trim().replace(/\s+/g, '');
        s = s.replace(/-/g, '+').replace(/_/g, '/');
        var mod = s.length % 4;
        if (mod) s += '='.repeat(4 - mod);
        return decodeURIComponent(escape(atob(s)));
      };
      var extra = el('label', { style: { marginLeft: '10px', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: 'var(--text-2)' } },
        urlSafe, 'URL-safe (- _ 去 =)');
      body.append(panel('Base64', 'UTF-8 安全', [togglePanel({
        encode: enc, decode: dec, encLabel: '编码', decLabel: '解码',
        placeholder: '输入文本或 Base64 字符串…', extra: extra
      })]));
    }
  });

  /* ---------- 工具 3：URL 编解码 ---------- */
  registerTool({
    id: 'url', icon: '%', category: 'encode',
    name: 'URL 编解码',
    description: 'encodeURIComponent / decodeURIComponent，可切换为 encodeURI 整体编码',
    render: function (body) {
      var full = el('input', { type: 'checkbox' });
      var enc = function (s) { return full.checked ? encodeURI(s) : encodeURIComponent(s); };
      var dec = function (s) { return full.checked ? decodeURI(s) : decodeURIComponent(s); };
      var extra = el('label', { style: { marginLeft: '10px', display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: 'var(--text-2)' } },
        full, 'encodeURI（保留 :/?# 等分隔符）');
      body.append(panel('URL 编解码', null, [togglePanel({
        encode: enc, decode: dec, encLabel: '编码', decLabel: '解码',
        placeholder: '输入文本或已编码 URL…', extra: extra
      })]));
    }
  });

  /* ---------- 工具 4：哈希计算 ---------- */
  registerTool({
    id: 'hash', icon: '#', category: 'hash',
    name: '哈希计算',
    description: 'MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512，支持文本与文件',
    render: function (body) {
      var text = el('textarea', { class: 'io mono', rows: 5, placeholder: '输入文本，自动计算哈希…', spellcheck: 'false' });
      var rows = {
        md5: kvRow('MD5', '—'), sha1: kvRow('SHA-1', '—'),
        sha256: kvRow('SHA-256', '—'), sha384: kvRow('SHA-384', '—'),
        sha512: kvRow('SHA-512', '—')
      };
      var drop = el('div', { class: 'drop' }, el('span', { class: 'big' }, '📄'), '点击或拖入文件以计算哈希');
      var fileInput = el('input', { type: 'file', style: { display: 'none' } });

      var computeText = function () {
        var v = text.value;
        if (!v) { Object.keys(rows).forEach(function (k) { rows[k].set('—', true); }); return; }
        var bytes = new TextEncoder().encode(v);
        rows.md5.set(MD5.hexBytes(bytes));
        var algs = [['sha1', 'SHA-1'], ['sha256', 'SHA-256'], ['sha384', 'SHA-384'], ['sha512', 'SHA-512']];
        algs.forEach(function (a) {
          shaHex(a[1], bytes).then(function (h) { rows[a[0]].set(h); }).catch(function (e) { rows[a[0]].set('⚠ ' + e.message, true); });
        });
      };
      text.addEventListener('input', debounce(computeText, 150));

      var computeFile = function (file) {
        if (!file) return;
        drop.querySelector('.fname');
        var r = new FileReader();
        r.onload = function () {
          var bytes = new Uint8Array(r.result);
          var fname = el('span', { class: 'fname' }, file.name);
          var fsize = el('span', { class: 'fsize' }, ' · ' + formatSize(file.size));
          drop.innerHTML = '';
          drop.appendChild(el('span', { class: 'big' }, '📄'));
          drop.appendChild(fname); drop.appendChild(fsize);
          rows.md5.set(MD5.hexBytes(bytes));
          [['sha1', 'SHA-1'], ['sha256', 'SHA-256'], ['sha384', 'SHA-384'], ['sha512', 'SHA-512']].forEach(function (a) {
            shaHex(a[1], bytes).then(function (h) { rows[a[0]].set(h); }).catch(function (e) { rows[a[0]].set('⚠ ' + e.message, true); });
          });
        };
        r.readAsArrayBuffer(file);
      };
      drop.addEventListener('click', function () { fileInput.click(); });
      fileInput.addEventListener('change', function () { computeFile(fileInput.files[0]); });
      drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('drag'); });
      drop.addEventListener('dragleave', function () { drop.classList.remove('drag'); });
      drop.addEventListener('drop', function (e) {
        e.preventDefault(); drop.classList.remove('drag');
        if (e.dataTransfer.files[0]) computeFile(e.dataTransfer.files[0]);
      });

      body.append(
        panel('哈希计算', null, [
          el('div', { class: 'field' }, el('label', {}, '文本输入'), text),
          el('div', { class: 'field' }, el('label', {}, '文件'), drop, fileInput),
          rows.md5.row, rows.sha1.row, rows.sha256.row, rows.sha384.row, rows.sha512.row
        ])
      );
    }
  });
  function formatSize(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1073741824) return (n / 1048576).toFixed(2) + ' MB';
    return (n / 1073741824).toFixed(2) + ' GB';
  }

  /* ---------- 工具 5：进制转换（大整数） ---------- */
  registerTool({
    id: 'radix', icon: '𝟎', category: 'number',
    name: '进制转换',
    description: '二 / 八 / 十 / 十六进制互转，基于 BigInt 支持任意大整数',
    render: function (body) {
      var inp = el('input', { class: 'inp mono', type: 'text', placeholder: '如 0xFF、0b1010、12345678901234567890', spellcheck: 'false' });
      var baseSel = el('select', { class: 'inp' },
        el('option', { value: 'auto' }, '自动识别'),
        el('option', { value: '2' }, '二进制 (2)'),
        el('option', { value: '8' }, '八进制 (8)'),
        el('option', { value: '10' }, '十进制 (10)'),
        el('option', { value: '16' }, '十六进制 (16)')
      );
      var custom = el('input', { class: 'inp', type: 'number', min: '2', max: '36', value: '36', style: { width: '80px' } });
      var r2 = kvRow('二进制 (2)', '—'), r8 = kvRow('八进制 (8)', '—'),
        r10 = kvRow('十进制 (10)', '—'), r16 = kvRow('十六进制 (16)', '—'),
        rC = kvRow('自定义进制', '—');

      function parseBigInt(str, base) {
        str = str.trim();
        var negative = false;
        if (str[0] === '-' || str[0] === '+') { negative = str[0] === '-'; str = str.slice(1); }
        if (!str) throw new Error('空值');
        // 去前缀
        if (base === 'auto') {
          if (/^0x/i.test(str)) { base = 16; str = str.slice(2); }
          else if (/^0b/i.test(str)) { base = 2; str = str.slice(2); }
          else if (/^0o/i.test(str)) { base = 8; str = str.slice(2); }
          else base = 10;
        } else {
          str = str.replace(/^0x/i, '').replace(/^0b/i, '').replace(/^0o/i, '');
        }
        base = Number(base);
        var result = 0n, bigBase = BigInt(base);
        str = str.toLowerCase();
        for (var i = 0; i < str.length; i++) {
          var ch = str[i], d;
          if (ch >= '0' && ch <= '9') d = ch.charCodeAt(0) - 48;
          else if (ch >= 'a' && ch <= 'z') d = ch.charCodeAt(0) - 87;
          else throw new Error('非法字符 “' + ch + '”');
          if (d >= base) throw new Error('字符 “' + ch + '” 超出进制 ' + base);
          result = result * bigBase + BigInt(d);
        }
        return negative ? -result : result;
      }

      var run = function () {
        var v = inp.value.trim();
        if (!v) { [r2, r8, r10, r16, rC].forEach(function (r) { r.set('—', true); }); return; }
        try {
          var n = parseBigInt(v, baseSel.value);
          var neg = n < 0n; var abs = neg ? -n : n;
          r2.set((neg ? '-' : '') + abs.toString(2));
          r8.set((neg ? '-' : '') + abs.toString(8));
          r10.set((neg ? '-' : '') + abs.toString(10));
          r16.set((neg ? '-' : '') + abs.toString(16).toUpperCase());
          var cb = Number(custom.value);
          if (cb >= 2 && cb <= 36) rC.set((neg ? '-' : '') + abs.toString(cb).toUpperCase());
          else rC.set('进制需 2-36', true);
        } catch (e) { [r2, r8, r10, r16, rC].forEach(function (r) { r.set('—', true); }); r10.set('⚠ ' + e.message, true); }
      };
      inp.addEventListener('input', debounce(run, 120));
      baseSel.addEventListener('change', run);
      custom.addEventListener('input', debounce(run, 120));
      run();

      body.append(panel('进制转换', 'BigInt 任意精度', [
        el('div', { class: 'field' },
          el('label', {}, '输入数值 ', el('span', { class: 'lbl-hint' }, '支持 0x / 0b / 0o 前缀与负号')),
          el('div', { class: 'row' }, inp, el('div', { class: 'field', style: { flex: '0 0 auto', marginBottom: '0' } }, el('label', {}, '输入进制'), baseSel))
        ),
        r2.row, r8.row, r10.row, r16.row,
        el('div', { class: 'field', style: { marginTop: '8px' } },
          el('label', {}, '自定义输出进制 (2-36)'),
          el('div', { class: 'row' }, custom)
        ),
        rC.row
      ]));
    }
  });

  /* ---------- 工具 6：JSON 格式化 ---------- */
  registerTool({
    id: 'json', icon: '{ }', category: 'format',
    name: 'JSON 格式化',
    description: '格式化 / 压缩 / 转义 / 反转义 JSON，并实时校验语法',
    render: function (body) {
      var inp = el('textarea', { class: 'io mono', rows: 8, placeholder: '粘贴 JSON 文本…', spellcheck: 'false' });
      var out = el('textarea', { class: 'io mono', rows: 10, readonly: '', placeholder: '结果…', spellcheck: 'false' });
      var status = el('div', { class: 'hint', style: { marginBottom: '8px' } }, '就绪');

      function pretty() {
        var v = inp.value;
        if (!v) { out.value = ''; setStatus('就绪', ''); return; }
        try { out.value = JSON.stringify(JSON.parse(v), null, 2); setStatus('✓ 格式化成功', 'ok'); out.classList.remove('err'); }
        catch (e) { setStatus('✗ ' + e.message, 'err'); }
      }
      function minify() {
        var v = inp.value;
        if (!v) return;
        try { out.value = JSON.stringify(JSON.parse(v)); setStatus('✓ 压缩成功', 'ok'); out.classList.remove('err'); }
        catch (e) { setStatus('✗ ' + e.message, 'err'); }
      }
      function escapeJson() {
        var v = inp.value;
        out.value = v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t');
        setStatus('✓ 已转义（' + out.value.length + ' 字符）', 'ok');
      }
      function unescapeJson() {
        var v = inp.value;
        try {
          out.value = v.replace(/\\"/g, '"').replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t').replace(/\\\\/g, '\\');
          setStatus('✓ 已反转义', 'ok');
        } catch (e) { setStatus('✗ ' + e.message, 'err'); }
      }
      function setStatus(msg, kind) {
        status.textContent = msg;
        status.style.color = kind === 'ok' ? 'var(--green)' : kind === 'err' ? 'var(--red)' : 'var(--text-3)';
        if (kind === 'err') out.classList.add('err'); else out.classList.remove('err');
      }
      // 实时校验
      inp.addEventListener('input', debounce(function () {
        var v = inp.value;
        if (!v) { setStatus('就绪', ''); return; }
        try { JSON.parse(v); setStatus('✓ 语法正确', 'ok'); }
        catch (e) { setStatus('✗ ' + e.message, 'err'); }
      }, 250));

      body.append(panel('JSON 格式化', null, [
        el('div', { class: 'toolbar' },
          el('button', { class: 'btn btn-primary btn-sm', onclick: pretty }, '格式化'),
          el('button', { class: 'btn btn-sm', onclick: minify }, '压缩'),
          el('button', { class: 'btn btn-sm', onclick: escapeJson }, '转义'),
          el('button', { class: 'btn btn-sm', onclick: unescapeJson }, '反转义'),
          el('div', { class: 'spacer' }),
          clearBtn(function () { inp.value = ''; out.value = ''; setStatus('就绪', ''); inp.focus(); })
        ),
        status,
        el('div', { class: 'io-wrap' }, inp),
        el('div', { style: { height: '8px' } }),
        el('div', { class: 'io-wrap' }, out, el('div', { class: 'io-corner' }, copyBtn(function () { return out.value; })))
      ]));
    }
  });

  /* ====================================================================
   * 五、应用外壳：侧边栏 / 路由 / 主题 / 搜索
   * ================================================================== */
  var mount, sidebar, navEl, mainHeader, mainBody, scrim;

  function getTool(id) { return tools.find(function (t) { return t.id === id; }); }

  function buildSidebar() {
    // 品牌区
    var themeBtn = el('button', { class: 'theme-toggle', title: '切换主题', onclick: toggleTheme }, themeIcon());
    var brand = el('div', { class: 'brand' },
      el('span', { class: 'logo' }, '🧰'),
      el('div', {},
        el('div', { class: 'title' }, 'WebTools'),
        el('div', { class: 'subtitle' }, '开发者工具箱')
      ),
      themeBtn
    );
    // 搜索
    var searchInp = el('input', { type: 'text', placeholder: '搜索工具…  (按 / 聚焦)' });
    searchInp.addEventListener('input', debounce(function () { filterNav(searchInp.value); }, 100));
    var search = el('div', { class: 'search' },
      el('span', { class: 'icon' }, '🔍'),
      searchInp
    );
    // 导航
    navEl = el('div', { class: 'nav' });
    CATEGORIES.forEach(function (cat) {
      var group = el('div', { class: 'nav-group', 'data-cat': cat.id });
      group.appendChild(el('div', { class: 'nav-group-title' }, cat.name));
      tools.filter(function (t) { return t.category === cat.id; }).forEach(function (t) {
        var item = el('a', { class: 'nav-item', href: '#/' + t.id, 'data-id': t.id },
          el('span', { class: 'nav-icon' }, t.icon),
          el('span', { class: 'nav-name' }, t.name)
        );
        item.addEventListener('click', function (e) {
          // 让 hashchange 处理渲染，但移动端先关抽屉
          closeSidebar();
        });
        group.appendChild(item);
      });
      navEl.appendChild(group);
    });
    var foot = el('div', { class: 'sidebar-foot' }, 'V1 · 基于 Hexo · ', el('a', { href: '#/' }, '首页'));

    sidebar = el('aside', { class: 'sidebar' }, brand, search, navEl, foot);
    scrim = el('div', { class: 'scrim', onclick: closeSidebar });

    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
        e.preventDefault(); searchInp.focus();
      }
      if (e.key === 'Escape') closeSidebar();
    });
  }

  function filterNav(q) {
    q = q.trim().toLowerCase();
    var items = navEl.querySelectorAll('.nav-item');
    items.forEach(function (it) {
      var name = it.querySelector('.nav-name').textContent.toLowerCase();
      var id = it.getAttribute('data-id');
      var match = !q || name.indexOf(q) >= 0 || id.indexOf(q) >= 0;
      it.style.display = match ? '' : 'none';
    });
    navEl.querySelectorAll('.nav-group').forEach(function (g) {
      var visible = false;
      g.querySelectorAll('.nav-item').forEach(function (it) { if (it.style.display !== 'none') visible = true; });
      g.style.display = visible ? '' : 'none';
    });
  }

  function buildMain() {
    var menuBtn = el('button', { class: 'menu-btn', onclick: openSidebar, title: '菜单' }, '☰');
    mainHeader = el('header', { class: 'main-header' }, menuBtn);
    mainBody = el('div', { class: 'main-body' });
    var main = el('main', { class: 'main' }, mainHeader, mainBody);
    return main;
  }

  function renderHome() {
    mainHeader.innerHTML = '';
    mainHeader.appendChild(el('div', { class: 'h-title' }, el('span', { class: 'h-icon' }, '🧰'), '开发者工具箱'));
    mainHeader.appendChild(el('div', { class: 'h-desc' }, '集成常用小工具 · 纯前端 · 离线可用'));
    mainBody.innerHTML = '';
    mainBody.appendChild(el('div', { class: 'home-hero' },
      el('h1', {}, '日常开发小工具，一站搞定'),
      el('p', {}, '时间戳、编码、哈希、进制、JSON —— 全部在浏览器本地计算，不上传任何数据。')
    ));
    var grid = el('div', { class: 'home-grid' });
    tools.forEach(function (t) {
      var card = el('div', { class: 'home-card', onclick: function () { location.hash = '#/' + t.id; } },
        el('div', { class: 'card-icon' }, t.icon),
        el('div', { class: 'card-name' }, t.name),
        el('div', { class: 'card-desc' }, t.description)
      );
      grid.appendChild(card);
    });
    mainBody.appendChild(grid);
    setActiveNav('');
  }

  function renderToolView(id) {
    var t = getTool(id);
    if (!t) { renderHome(); return; }
    mainHeader.innerHTML = '';
    var menuBtn = el('button', { class: 'menu-btn', onclick: openSidebar, title: '菜单' }, '☰');
    mainHeader.appendChild(menuBtn);
    mainHeader.appendChild(el('div', { class: 'h-title' }, el('span', { class: 'h-icon' }, t.icon), t.name));
    mainHeader.appendChild(el('div', { class: 'h-desc' }, t.description));
    mainBody.innerHTML = '';
    var wrap = el('div', {});
    try { t.render(wrap); } catch (e) { wrap.appendChild(el('div', { class: 'empty' }, '⚠ 工具渲染失败：' + e.message)); }
    mainBody.appendChild(wrap);
    setActiveNav(id);
    document.title = t.name + ' · WebTools 开发者工具箱';
  }

  function setActiveNav(id) {
    navEl.querySelectorAll('.nav-item').forEach(function (it) {
      it.classList.toggle('active', it.getAttribute('data-id') === id);
    });
  }

  function route() {
    var hash = location.hash.replace(/^#\/?/, '');
    if (!hash) { renderHome(); document.title = 'WebTools 开发者工具箱'; return; }
    renderToolView(hash);
  }

  /* —— 主题 —— */
  function themeIcon() {
    return (document.documentElement.getAttribute('data-theme') === 'light') ? '☀' : '☾';
  }
  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme');
    setTheme(cur === 'light' ? 'dark' : 'light');
  }
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('webtools-theme', t); } catch (e) {}
    var btn = sidebar && sidebar.querySelector('.theme-toggle');
    if (btn) btn.textContent = themeIcon();
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem('webtools-theme'); } catch (e) {}
    if (saved === 'light' || saved === 'dark') setTheme(saved);
  }

  /* —— 移动端抽屉 —— */
  function openSidebar() { sidebar.classList.add('open'); scrim.classList.add('show'); }
  function closeSidebar() { sidebar.classList.remove('open'); scrim.classList.remove('show'); }

  /* —— 初始化 —— */
  function init() {
    mount = document.getElementById('app');
    if (!mount) return;
    mount.innerHTML = '';
    buildSidebar();
    var main = buildMain();
    mount.appendChild(sidebar);
    mount.appendChild(scrim);
    mount.appendChild(main);
    initTheme();
    window.addEventListener('hashchange', route);
    route();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
