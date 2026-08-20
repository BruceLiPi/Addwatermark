// utils/watermark.js
// Canvas 2D 绘制引擎：平铺文字、模板信息卡、图片水印。供各页面复用。

// 将图片绘制到画布（画布尺寸已等于图片尺寸，直接铺满）
function drawImageBase(ctx, img, cw, ch) {
  ctx.drawImage(img, 0, 0, cw, ch);
}

// 平铺文字水印（证件防盗用）。opts: { text, angle, opacity, fontSize, color, spacingX, spacingY }
function drawTiledText(ctx, opts, cw, ch) {
  const {
    text = '仅供办理业务使用，复印无效',
    angle = -30,
    opacity = 0.28,
    fontSize = Math.max(20, cw * 0.04),
    color = '#ff0000',
    spacingX = fontSize * 2.2,
    spacingY = fontSize * 3
  } = opts;

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.fillStyle = color;
  ctx.font = `${fontSize}px sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  ctx.translate(cw / 2, ch / 2);
  ctx.rotate((angle * Math.PI) / 180);

  const textW = ctx.measureText(text).width;
  const stepX = textW + spacingX;
  const stepY = fontSize + spacingY;
  const diag = Math.sqrt(cw * cw + ch * ch);

  for (let y = -diag; y < diag; y += stepY) {
    for (let x = -diag; x < diag; x += stepX) {
      ctx.fillText(text, x, y);
    }
  }
  ctx.restore();
}

// 单个防盗文字（位置自定义用）。opts: { text, x, y, angle, opacity, color, fontSize }
// x, y 为画布比例 0~1，文字以该点为中心旋转绘制
function drawSingleText(ctx, opts, cw, ch) {
  const {
    text = '仅供办理业务使用，复印无效',
    x = 0.5,
    y = 0.5,
    angle = -30,
    opacity = 0.28,
    color = '#ff0000',
    fontSize = Math.max(20, cw * 0.04)
  } = opts;

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.fillStyle = color;
  ctx.font = `${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.translate(cw * x, ch * y);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

// 信息卡内置样式。key 作为唯一标识。
const CARD_STYLES = {
  'engineering-blue': {
    name: '工程蓝',
    bg: ['#3b82f6', '#1d4ed8'],
    secondaryBg: 'rgba(255,255,255,0.18)',
    titleColor: '#ffffff',
    textColor: '#ffffff',
    labelColor: 'rgba(255,255,255,0.85)',
    accentColor: '#f59e0b',
    logoBg: '#ffffff',
    logoColor: '#1d4ed8',
    radius: 10
  },
  'engineering-dark': {
    name: '商务黑',
    bg: ['rgba(30,41,59,0.82)', 'rgba(15,23,42,0.92)'],
    secondaryBg: 'rgba(255,255,255,0.10)',
    titleColor: '#ffffff',
    textColor: '#e2e8f0',
    labelColor: 'rgba(226,232,240,0.80)',
    accentColor: '#38bdf8',
    logoBg: '#38bdf8',
    logoColor: '#0f172a',
    radius: 10
  },
  'engineering-light': {
    name: '简约白',
    bg: ['rgba(255,255,255,0.90)', 'rgba(248,250,252,0.95)'],
    secondaryBg: 'rgba(241,245,249,0.95)',
    titleColor: '#1e293b',
    textColor: '#334155',
    labelColor: '#64748b',
    accentColor: '#2563eb',
    logoBg: '#2563eb',
    logoColor: '#ffffff',
    radius: 10
  },
  'engineering-red': {
    name: '中国红',
    bg: ['#ef4444', '#b91c1c'],
    secondaryBg: 'rgba(255,255,255,0.18)',
    titleColor: '#ffffff',
    textColor: '#ffffff',
    labelColor: 'rgba(255,255,255,0.85)',
    accentColor: '#fbbf24',
    logoBg: '#ffffff',
    logoColor: '#b91c1c',
    radius: 10
  },
  'engineering-minimal': {
    name: '极简',
    bg: null,
    secondaryBg: null,
    titleColor: '#ffffff',
    textColor: '#ffffff',
    labelColor: 'rgba(255,255,255,0.85)',
    accentColor: '#fbbf24',
    logoBg: 'rgba(255,255,255,0.90)',
    logoColor: '#1e293b',
    radius: 0
  }
};

function getCardStyle(key) {
  return CARD_STYLES[key] || CARD_STYLES['engineering-blue'];
}

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// 圆角矩形
function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

// 模板信息卡（工作照片用）。
// options: {
//   fields: [{label, value}],
//   title,
//   x, y,        // 卡片底部中心点相对画布比例，默认 0.5, 1.0（贴底）
//   scale,       // 整体缩放，默认 1
//   opacity,     // 0~1，默认 0.9
//   style,       // 样式 key
//   logoText     // 左侧 Logo 内文字，默认取 title 第一个字或"工"
// }
function drawTemplateCard(ctx, options, cw, ch) {
  const {
    fields = [],
    title = '记录',
    x = 0.5,
    y = 1.0,
    scale = 1,
    opacity = 0.9,
    style = 'engineering-blue',
    logoText
  } = options;

  const valid = fields.filter((f) => f.value && String(f.value).trim() !== '');
  if (valid.length === 0) return;

  const styleDef = getCardStyle(style);

  // 基准尺寸（基于画布宽度 92%）
  const baseW = cw * 0.92;
  const pad = baseW * 0.04;
  const titleFont = Math.max(18, baseW * 0.055);
  const textFont = Math.max(13, baseW * 0.038);
  const lineH = textFont * 1.55;
  const logoSize = titleFont + textFont + pad;
  const innerW = baseW - pad * 2;

  // 计算标题需要的宽度（仅为了适配短标题时卡片不要太宽，实际仍以 baseW 为准）
  ctx.save();
  ctx.font = `bold ${titleFont}px sans-serif`;
  const titleW = ctx.measureText(title).width;
  ctx.font = `${textFont}px sans-serif`;
  let maxRowW = 0;
  for (const f of valid) {
    const w = ctx.measureText(`${f.label}：${f.value}`).width;
    if (w > maxRowW) maxRowW = w;
  }
  ctx.restore();

  // 卡片分左侧 logo 区 + 右侧内容区
  const rightW = Math.max(innerW - logoSize, Math.max(titleW, maxRowW) + pad);
  const cardW = rightW + logoSize + pad * 2;
  const rightTitleH = titleFont * 1.5;
  const rowsH = valid.length * lineH;
  const rightH = Math.max(logoSize, rightTitleH + rowsH + pad);
  const cardH = rightH + pad * 2;

  // 缩放
  const drawW = cardW * scale;
  const drawH = cardH * scale;
  // y 表示卡片底部中心位置，drawY 为左上角坐标
  const drawX = cw * x - drawW / 2;
  const drawY = ch * y - drawH;

  ctx.save();
  ctx.globalAlpha = opacity;

  // 背景（含渐变/纯色）
  if (styleDef.bg) {
    if (styleDef.bg.length >= 2 && typeof styleDef.bg[0] === 'string' && !styleDef.bg[0].startsWith('rgba')) {
      const grd = ctx.createLinearGradient(drawX, drawY, drawX + drawW, drawY + drawH);
      grd.addColorStop(0, styleDef.bg[0]);
      grd.addColorStop(1, styleDef.bg[1]);
      ctx.fillStyle = grd;
    } else {
      ctx.fillStyle = styleDef.bg[0];
    }
    roundRect(ctx, drawX, drawY, drawW, drawH, styleDef.radius * scale);
    ctx.fill();
  }

  // 左侧 logo 区域：圆形背景 + 文字
  const logoX = drawX + pad * scale;
  const logoY = drawY + (cardH * scale - logoSize * scale) / 2;
  const logoS = logoSize * scale;
  ctx.save();
  ctx.beginPath();
  ctx.arc(logoX + logoS / 2, logoY + logoS / 2, logoS / 2, 0, Math.PI * 2);
  ctx.fillStyle = styleDef.logoBg;
  ctx.fill();
  ctx.fillStyle = styleDef.logoColor;
  ctx.font = `bold ${logoS * 0.45}px sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const lt = logoText || (title ? title.charAt(0) : '工');
  ctx.fillText(lt, logoX + logoS / 2, logoY + logoS / 2);
  ctx.restore();

  // 右侧内容区
  const rightX = logoX + logoS + pad * scale;
  const rightY = drawY + pad * scale;
  const rightWi = drawW - logoS - pad * 3 * scale;

  // 标题
  ctx.fillStyle = styleDef.titleColor;
  ctx.font = `bold ${titleFont * scale}px sans-serif`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(title, rightX, rightY);

  // 字段列表，两行一列或自动换行
  let rowY = rightY + rightTitleH * scale;
  ctx.font = `${textFont * scale}px sans-serif`;
  for (const f of valid) {
    const labelW = ctx.measureText(`${f.label}：`).width;
    ctx.fillStyle = styleDef.labelColor;
    ctx.fillText(`${f.label}：`, rightX, rowY);
    ctx.fillStyle = styleDef.textColor;
    ctx.fillText(String(f.value), rightX + labelW, rowY);
    rowY += lineH * scale;
  }

  // 如果行数较少，底部加一条装饰线/强调条
  if (styleDef.accentColor) {
    ctx.fillStyle = styleDef.accentColor;
    ctx.fillRect(drawX, drawY + drawH - 4 * scale, drawW, 4 * scale);
  }

  ctx.restore();
}

// 单点图片水印（Logo）。opts: { img, x, y, w, opacity }，坐标用 0~1 比例
function drawImageWatermark(ctx, opts, cw, ch) {
  const { img, x = 0.8, y = 0.08, w = cw * 0.18, opacity = 1 } = opts;
  if (!img) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  const drawW = w;
  const drawH = (img.height / img.width) * drawW;
  ctx.drawImage(img, cw * x - drawW / 2, ch * y, drawW, drawH);
  ctx.restore();
}

module.exports = {
  drawImageBase,
  drawTiledText,
  drawSingleText,
  drawTemplateCard,
  drawImageWatermark,
  CARD_STYLES,
  getCardStyle
};
