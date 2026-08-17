// utils/exif.js
// 纯前端解析 JPEG 的 EXIF：拍摄日期（DateTimeOriginal）与 GPS 经纬度。
// 不联网、不上传照片。微信选图后 EXIF 可能被剥离，调用方需做好回退。

function getU16(view, addr, le) {
  return view.getUint16(addr, le);
}
function getU32(view, addr, le) {
  return view.getUint32(addr, le);
}

// 解析一个 IFD，返回 { tag: { type, count, addr } }
function parseIFD(view, tiffStart, dirOffset, le) {
  const result = {};
  const count = getU16(view, tiffStart + dirOffset, le);
  for (let i = 0; i < count; i++) {
    const entry = tiffStart + dirOffset + 2 + i * 12;
    const tag = getU16(view, entry, le);
    const type = getU16(view, entry + 2, le);
    const cnt = getU32(view, entry + 4, le);
    const valueOffset = getU32(view, entry + 8, le);
    const typeSize = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 }[type] || 1;
    // 若数据 ≤4 字节则内联在 valueOffset 字段处，否则 offset 指向 tiffStart 之后的绝对位置
    const addr = cnt * typeSize <= 4 ? entry + 8 : tiffStart + valueOffset;
    result[tag] = { type, count: cnt, addr };
  }
  return result;
}

function readAscii(view, addr, len) {
  let s = '';
  for (let i = 0; i < len; i++) {
    const c = view.getUint8(addr + i);
    if (c === 0) break;
    s += String.fromCharCode(c);
  }
  return s;
}

function readRational(view, addr, le) {
  const num = getU32(view, addr, le);
  const den = getU32(view, addr + 4, le);
  return den === 0 ? 0 : num / den;
}

// 把 GPS 的 3 个有理数（度/分/秒）转十进制
function gpsToDecimal(view, addr, le, ref, positiveRef) {
  const d = readRational(view, addr, le);
  const m = readRational(view, addr + 8, le);
  const s = readRational(view, addr + 16, le);
  let dec = d + m / 60 + s / 3600;
  if (ref && ref !== positiveRef) dec = -dec;
  return dec;
}

// 解析 ArrayBuffer -> { dateTimeOriginal, gps:{latitude,longitude} } | null
function parseExif(buffer) {
  try {
    const view = new DataView(buffer);
    if (view.getUint8(0) !== 0xff || view.getUint8(1) !== 0xd8) return null; // 非 JPEG
    const len = view.byteLength;
    let offset = 2;
    let tiffStart = -1;
    while (offset + 4 < len) {
      if (view.getUint8(offset) !== 0xff) break;
      const marker = view.getUint8(offset + 1);
      if (marker === 0xe1) {
        // APP1
        const segLen = getU16(view, offset + 2, false);
        // 检查 "Exif\0\0"
        if (
          view.getUint8(offset + 4) === 0x45 &&
          view.getUint8(offset + 5) === 0x78 &&
          view.getUint8(offset + 6) === 0x69 &&
          view.getUint8(offset + 7) === 0x66
        ) {
          tiffStart = offset + 4 + 6; // "Exif\0\0" 之后
          break;
        }
        offset += 2 + segLen;
      } else if (marker === 0xda) {
        break; // 图像数据开始
      } else {
        const segLen = getU16(view, offset + 2, false);
        offset += 2 + segLen;
      }
    }
    if (tiffStart < 0) return null;

    const le = view.getUint8(tiffStart) === 0x49; // 'I' => little endian
    const firstIFD = getU32(view, tiffStart + 4, le);
    const ifd0 = parseIFD(view, tiffStart, firstIFD, le);

    let dateTimeOriginal = null;
    let gps = null;

    // Exif 子 IFD -> 拍摄日期（0x8769 是指针，其值即子 IFD 偏移）
    if (ifd0[0x8769]) {
      const exifDir = parseIFD(view, tiffStart, getU32(view, ifd0[0x8769].addr, le), le);
      if (exifDir[0x9003]) {
        dateTimeOriginal = readAscii(view, exifDir[0x9003].addr, exifDir[0x9003].count);
      }
    }
    // GPS 子 IFD
    if (ifd0[0x8825]) {
      const gpsDir = parseIFD(view, tiffStart, getU32(view, ifd0[0x8825].addr, le), le);
      if (gpsDir[0x0002] && gpsDir[0x0004]) {
        const latRef = gpsDir[0x0001] ? readAscii(view, gpsDir[0x0001].addr, 1) : 'N';
        const lonRef = gpsDir[0x0003] ? readAscii(view, gpsDir[0x0003].addr, 1) : 'E';
        const lat = gpsToDecimal(view, gpsDir[0x0002].addr, le, latRef, 'N');
        const lon = gpsToDecimal(view, gpsDir[0x0004].addr, le, lonRef, 'E');
        gps = { latitude: lat, longitude: lon };
      }
    }
    if (!dateTimeOriginal && !gps) return null;
    return { dateTimeOriginal, gps };
  } catch (e) {
    return null;
  }
}

// 格式化拍摄日期：EXIF 形如 "2024:08:16 14:30:00" -> "2024-08-16 14:30:00"
function formatExifDate(raw) {
  if (!raw) return '';
  return raw.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3').trim();
}

// 从文件路径读取并解析
function parseExifFromFile(filePath) {
  return new Promise((resolve) => {
    const fs = wx.getFileSystemManager();
    fs.readFile({
      filePath,
      success: (res) => resolve(parseExif(res.data)),
      fail: () => resolve(null)
    });
  });
}

module.exports = {
  parseExif,
  formatExifDate,
  parseExifFromFile
};
