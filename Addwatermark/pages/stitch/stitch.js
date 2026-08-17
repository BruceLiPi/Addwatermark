const save = require('../../utils/save.js');

Page({
  data: {
    srcList: [],
    mode: 'grid',
    bg: '#ffffff',
    bgs: ['#ffffff', '#000000']
  },

  onReady() {
    wx.createSelectorQuery()
      .select('#stitchCanvas')
      .fields({ node: true })
      .exec((res) => {
        if (res && res[0] && res[0].node) {
          this.canvas = res[0].node;
          this.ctx = this.canvas.getContext('2d');
        }
      });
  },

  chooseImages() {
    wx.chooseMedia({
      count: 9,
      mediaType: ['image'],
      success: (res) => {
        const paths = res.tempFiles.map((f) => f.tempFilePath);
        const list = this.data.srcList.concat(paths).slice(0, 9);
        this.setData({ srcList: list }, () => this.build());
      }
    });
  },

  removeImg(e) {
    const idx = e.currentTarget.dataset.index;
    const list = this.data.srcList.slice();
    list.splice(idx, 1);
    this.setData({ srcList: list }, () => this.build());
  },

  setMode(e) {
    this.setData({ mode: e.currentTarget.dataset.mode }, () => this.build());
  },

  onBg(e) {
    this.setData({ bg: e.currentTarget.dataset.bg }, () => this.build());
  },

  loadImg(src) {
    return new Promise((resolve, reject) => {
      const img = this.canvas.createImage();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  },

  // 将图片以 cover 方式绘制到 (x,y,w,h)
  drawCover(img, x, y, w, h) {
    const ctx = this.ctx;
    const iw = img.width;
    const ih = img.height;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  },

  async build() {
    const n = this.data.srcList.length;
    if (n < 2 || !this.canvas) return;
    let cols, rows;
    if (this.data.mode === 'h') {
      cols = n;
      rows = 1;
    } else if (this.data.mode === 'v') {
      cols = 1;
      rows = n;
    } else {
      cols = Math.ceil(Math.sqrt(n));
      rows = Math.ceil(n / cols);
    }
    const TARGET = 1080;
    const cell = Math.floor(TARGET / cols);
    const cw = cell * cols;
    const ch = cell * rows;
    this.canvas.width = cw;
    this.canvas.height = ch;

    const ctx = this.ctx;
    ctx.fillStyle = this.data.bg;
    ctx.fillRect(0, 0, cw, ch);

    try {
      const imgs = await Promise.all(this.data.srcList.map((s) => this.loadImg(s)));
      imgs.forEach((img, i) => {
        const x = (i % cols) * cell;
        const y = Math.floor(i / cols) * cell;
        this.drawCover(img, x, y, cell, cell);
      });
    } catch (e) {
      wx.showToast({ title: '图片加载失败', icon: 'none' });
    }
  },

  save() {
    if (!this.canvas) {
      wx.showToast({ title: '请先选择照片', icon: 'none' });
      return;
    }
    save.saveCanvas(this.canvas).catch(() => {});
  }
});
