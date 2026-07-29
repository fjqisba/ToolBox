// MD5 (RFC 1321 直写实现) —— 回归测试
// 用 Node 内置 crypto(OpenSSL) 作为 oracle，并硬锚定 RFC 1321 公布的 "abc" 值。
var crypto = require('crypto');

var MD5 = (function () {
  var K = [
    0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee,
    0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
    0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be,
    0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
    0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa,
    0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
    0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed,
    0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
    0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c,
    0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
    0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05,
    0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
    0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039,
    0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
    0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1,
    0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391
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
    var n = bytes.length;
    var padLen = n + 1;
    while (padLen % 64 !== 56) padLen++;
    padLen += 8;
    var msg = new Uint8Array(padLen);
    for (var i = 0; i < n; i++) msg[i] = bytes[i];
    msg[n] = 0x80;
    var bitLen = n * 8;
    var hi = Math.floor(bitLen / 0x100000000) | 0;
    var lo = bitLen >>> 0;
    msg[padLen - 8] = lo & 0xff;
    msg[padLen - 7] = (lo >>> 8) & 0xff;
    msg[padLen - 6] = (lo >>> 16) & 0xff;
    msg[padLen - 5] = (lo >>> 24) & 0xff;
    msg[padLen - 4] = hi & 0xff;
    msg[padLen - 3] = (hi >>> 8) & 0xff;
    msg[padLen - 2] = (hi >>> 16) & 0xff;
    msg[padLen - 1] = (hi >>> 24) & 0xff;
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
      var bytes = typeof TextEncoder !== 'undefined'
        ? new TextEncoder().encode(String(str))
        : utf8Bytes(String(str));
      return md5Bytes(bytes);
    },
    hexBytes: md5Bytes
  };
})();

// 硬锚定 RFC 1321 公布值(已多源核对)
var anchors = [
  ['', 'd41d8cd98f00b204e9800998ecf8427e'],
  ['a', '0cc175b9c0f1b6a831c399e269772661'],
  ['abc', '900150983cd24fb0d6963f7d28e17f72'],
  ['abcdefghijklmnopqrstuvwxyz', 'c3fcd3d76192e4007dfb496cca67e13b'],
  ['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 'd174ab98d277d9f5a5611c2c9f419d9f'],
  ['12345678901234567890123456789012345678901234567890123456789012345678901234567890', '57edf4a22be3c955ac49da2e2107b67a']
];
var pass = 0, fail = 0;
anchors.forEach(function (c) {
  var got = MD5.hex(c[0]);
  var ok = got === c[1];
  console.log((ok ? 'OK  ' : 'FAIL') + ' anchor md5(' + JSON.stringify(c[0]).slice(0, 30) + ')');
  ok ? pass++ : fail++;
});
// 与 OpenSSL 全量交叉校验
var fails = [];
for (var n = 0; n <= 256; n++) {
  var s = '';
  for (var k = 0; k < n; k++) s += String.fromCharCode((k * 7 + 3) % 95 + 32);
  var got = MD5.hex(s);
  var exp = crypto.createHash('md5').update(s, 'utf8').digest('hex');
  if (got !== exp) fails.push(n);
}
['中文', 'café', 'αβγ😀🎉', 'message digest', 'The quick brown fox jumps over the lazy dog'].forEach(function (s) {
  var got = MD5.hex(s), exp = crypto.createHash('md5').update(s, 'utf8').digest('hex');
  if (got !== exp) fails.push(s);
});
// 字节模式与字符串模式一致
if (MD5.hexBytes(new TextEncoder().encode('abc')) !== '900150983cd24fb0d6963f7d28e17f72') fails.push('hexBytes(abc)');

console.log('openssl cross-check fails: ' + fails.length + (fails.length ? ' → ' + fails.slice(0, 10) : ''));
fails.length ? fail++ : pass++;
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
