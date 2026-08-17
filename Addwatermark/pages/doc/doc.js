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
    presetIndex: 0
  },

  onLoad() {
    this.setData({ presets: app.globalData.docPresets });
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
      this.render();
    };
    img.src = src;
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
    wm.drawTiledText(
      this.ctx,
      {
        text: this.data.text,
        angle: this.data.angle,
        opacity: this.data.opacity / 100,
        color: this.data.color
      },
      this.cw,
      this.ch
    );
  },

  save() {
    if (!this.canvas) {
      wx.showToast({ title: '请先选图', icon: 'none' });
      return;
    }
    save.saveCanvas(this.canvas).catch(() => {});
  }
});
