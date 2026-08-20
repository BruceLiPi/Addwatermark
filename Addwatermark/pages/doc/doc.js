const wm = require('../../utils/watermark.js');
const save = require('../../utils/save.js');
const app = getApp();

Page({
  data: {
    src: '',
    text: '仅供办理业务使用，复印无效',
    opacity: 28,
    angle: -30,
    color: '#ff0000',
    colors: ['#ff0000', '#000000', '#ffffff'],
    presets: [],
    presetIndex: 0,
    // 防盗文字排列密度（横向 / 纵向间距，单位 px）
    spacingX: 176,
    spacingY: 240,
    // 位置自定义：手动添加、可拖动的水印文字列表
    manualTexts: []
  },

  onLoad() {
    this.setData({ presets: app.globalData.docPresets });
  },

  onReady() {
    this.initCanvas();
    this.updateCanvasRect();
  },

  onShow() {
    this.updateCanvasRect();
  },

  updateCanvasRect() {
    wx.createSelectorQuery()
      .in(this)
      .select('#editCanvas')
      .boundingClientRect((rect) => {
        if (rect) this.canvasRect = rect;
      })
      .exec();
  },

  chooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      success: (res) => {
        const src = res.tempFiles[0].tempFilePath;
        this.setData({ src }, () => {
          this.initCanvas(() => this.loadImage(src));
        });
      }
    });
  },

  initCanvas(cb) {
    wx.createSelectorQuery()
      .select('#editCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) return;
        this.canvas = res[0].node;
        this.ctx = this.canvas.getContext('2d');
        cb && cb();
      });
  },

  loadImage(src) {
    const img = this.canvas.createImage();
    img.onload = () => {
      this.img = img;
      const MAX = 2000;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      this.cw = Math.round(img.width * scale);
      this.ch = Math.round(img.height * scale);
      this.canvas.width = this.cw;
      this.canvas.height = this.ch;
      // 根据图片尺寸初始化防盗文字排列密度默认值
      const fontSize = Math.max(20, this.cw * 0.04);
      this.setData({
        spacingX: Math.round(fontSize * 2.2),
        spacingY: Math.round(fontSize * 3)
      });
      this.render();
    };
    img.src = src;
  },

  onSpacingX(e) {
    this.setData({ spacingX: e.detail.value });
    this.render();
  },

  onSpacingY(e) {
    this.setData({ spacingY: e.detail.value });
    this.render();
  },

  // 位置自定义：添加一个可拖动的防盗文字
  onAddManual() {
    const texts = this.data.manualTexts.concat([{ id: Date.now(), x: 0.5, y: 0.5 }]);
    this.setData({ manualTexts: texts }, () => this.render());
  },

  onText(e) {
    this.setData({ text: e.detail.value });
    this.render();
  },

  onPreset(e) {
    const idx = Number(e.detail.value);
    this.setData({ presetIndex: idx, text: this.data.presets[idx] });
    this.render();
  },

  onOpacity(e) {
    this.setData({ opacity: e.detail.value });
    this.render();
  },

  onAngle(e) {
    this.setData({ angle: e.detail.value });
    this.render();
  },

  onColor(e) {
    this.setData({ color: e.currentTarget.dataset.color });
    this.render();
  },

  render() {
    if (!this.ctx || !this.img) return;
    wm.drawImageBase(this.ctx, this.img, this.cw, this.ch);
    const fontSize = Math.max(20, this.cw * 0.04);
    // 平铺防盗文字（密度可调）
    wm.drawTiledText(
      this.ctx,
      {
        text: this.data.text,
        angle: this.data.angle,
        opacity: this.data.opacity / 100,
        color: this.data.color,
        spacingX: this.data.spacingX,
        spacingY: this.data.spacingY,
        fontSize
      },
      this.cw,
      this.ch
    );
    // 位置自定义：逐个绘制可拖动文字
    this.data.manualTexts.forEach((mt) => {
      wm.drawSingleText(
        this.ctx,
        {
          text: this.data.text,
          x: mt.x,
          y: mt.y,
          angle: this.data.angle,
          opacity: this.data.opacity / 100,
          color: this.data.color,
          fontSize
        },
        this.cw,
        this.ch
      );
    });
  },

  // ===== 位置自定义：单指拖动手动水印文字 =====
  onTouchStart(e) {
    if (!this.data.manualTexts.length || !this.canvasRect || !this.cw) return;
    const t = e.touches[0];
    const cx = ((t.clientX - this.canvasRect.left) / this.canvasRect.width) * this.cw;
    const cy = ((t.clientY - this.canvasRect.top) / this.canvasRect.height) * this.ch;
    let best = -1;
    let bestD = Infinity;
    this.data.manualTexts.forEach((mt, i) => {
      const d = Math.hypot(mt.x * this.cw - cx, mt.y * this.ch - cy);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    // 命中阈值：约画布宽度的 12%
    if (best >= 0 && bestD < this.cw * 0.12) {
      this.activeIndex = best;
      this.lastTouch = { x: t.clientX, y: t.clientY };
    }
  },

  onTouchMove(e) {
    if (this.activeIndex == null || !this.canvasRect || !this.cw) return;
    const t = e.touches[0];
    const dx = ((t.clientX - this.lastTouch.x) / this.canvasRect.width) * this.cw;
    const dy = ((t.clientY - this.lastTouch.y) / this.canvasRect.height) * this.ch;
    this.lastTouch = { x: t.clientX, y: t.clientY };
    const texts = this.data.manualTexts.slice();
    const mt = texts[this.activeIndex];
    mt.x = Math.max(0, Math.min(1, mt.x + dx / this.cw));
    mt.y = Math.max(0, Math.min(1, mt.y + dy / this.ch));
    this.setData({ manualTexts: texts });
    this.render();
  },

  onTouchEnd() {
    this.activeIndex = null;
    this.lastTouch = null;
  },

  save() {
    if (!this.canvas) {
      wx.showToast({ title: '请先选图', icon: 'none' });
      return;
    }
    save.saveCanvas(this.canvas).catch(() => {});
  }
});
