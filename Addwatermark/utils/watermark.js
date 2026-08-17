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

// 模板信息卡（工作照片用）。fields: [{label, value}]，自动跳过空值。title 为卡片标题
function drawTemplateCard(ctx, fields, cw, ch, title) {
  const valid = fields.filter((f) => f.value && String(f.value).trim() !== '');
  if (valid.length === 0) return;

  const pad = cw * 0.04;
  const fontSize = Math.max(16, cw * 0.038);
  const lineH = fontSize * 1.6;
  const titleH = fontSize * 1.4;
  const cardH = pad * 2 + titleH + valid.length * lineH;
  const cardY = ch - cardH;

  // 半透明黑底
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, cardY, cw, cardH);
  ctx.restore();

  // 标题
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${fontSize}px sans-serif`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(title || '记录', pad, cardY + pad);

  // 字段列表
  ctx.font = `${fontSize}px sans-serif`;
  let y = cardY + pad + titleH;
  for (const f of valid) {
    ctx.fillText(`${f.label}：${f.value}`, pad, y);
    y += lineH;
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
  drawTemplateCard,
  drawImageWatermark
};
