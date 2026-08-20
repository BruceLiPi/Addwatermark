const wm = require('../../utils/watermark.js');
const exif = require('../../utils/exif.js');
const app = getApp();

Page({
  data: {
    mode: 'doc',
    srcList: [],
    // 证件防盗
    text: '仅供办理业务使用，复印无效',
    opacity: 28,
    angle: -30,
    presets: [],
    presetIndex: 0,
    // 工作照片
    fields: [],
    weatherOptions: ['晴', '阴', '雨', '雪', '多云', '雾'],
    weatherIndex: 0,
    cardTitle: '工程记录',
    cardStyle: 'engineering-blue',
    cardOpacity: 90,
    cardScale: 100,
    cardX: 50,
    cardY: 100,
    // 状态
    processing: false,
    progress: { done: 0, total: 0 }
  },

  onLoad() {
    this.setData({
      presets: app.globalData.docPresets,
      fields: JSON.parse(JSON.stringify(app.globalData.builtinTemplate.fields)),
      cardTitle: app.globalData.builtinTemplate.name
    });
    this.initCanvas();
  },

  initCanvas() {
    wx.createSelectorQuery()
      .select('#batchCanvas')
      .fields({ node: true })
      .exec((res) => {
        if (res && res[0] && res[0].node) {
          this.canvas = res[0].node;
          this.ctx = this.canvas.getContext('2d');
        }
      });
  },

  setMode(e) {
    this.setData({ mode: e.currentTarget.dataset.mode });
  },

  chooseImages() {
    wx.chooseMedia({
      count: 9,
      mediaType: ['image'],
      success: (res) => {
        const paths = res.tempFiles.map((f) => f.tempFilePath);
        const list = this.data.srcList.concat(paths).slice(0, 20);
        this.setData({ srcList: list });
      }
    });
  },

  removeImg(e) {
    const idx = e.currentTarget.dataset.index;
    const list = this.data.srcList.slice();
    list.splice(idx, 1);
    this.setData({ srcList: list });
  },

  // 证件防盗控件
  onText(e) {
    this.setData({ text: e.detail.value });
  },
  onPreset(e) {
    const idx = Number(e.detail.value);
    this.setData({ presetIndex: idx, text: this.data.presets[idx] });
  },
  onOpacity(e) {
    this.setData({ opacity: e.detail.value });
  },
  onAngle(e) {
    this.setData({ angle: e.detail.value });
  },

  // 工作照片控件
  onInput(e) {
    const key = e.currentTarget.dataset.key;
    const fields = this.data.fields.slice();
    const f = fields.find((x) => x.key === key);
    if (f) f.value = e.detail.value;
    this.setData({ fields });
  },
  onWeather(e) {
    const idx = Number(e.detail.value);
    const fields = this.data.fields.slice();
    const f = fields.find((x) => x.key === 'weather');
    if (f) f.value = this.data.weatherOptions[idx];
    this.setData({ fields, weatherIndex: idx });
  },

  loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = this.canvas.createImage();
      img.onload = () => {
        this.img = img;
        const MAX = 2000;
        const scale = Math.min(1, MAX / Math.max(img.width, img.height));
        this.cw = Math.round(img.width * scale);
        this.ch = Math.round(img.height * scale);
        this.canvas.width = this.cw;
        this.canvas.height = this.ch;
        wm.drawImageBase(this.ctx, img, this.cw, this.ch);
        resolve();
      };
      img.onerror = reject;
      img.src = src;
    });
  },

  applyExifToFields(info) {
    const fields = this.data.fields.map((f) => ({ ...f }));
    if (info) {
      if (info.dateTimeOriginal) {
        const f = fields.find((x) => x.key === 'date');
        if (f && !f.value) f.value = exif.formatExifDate(info.dateTimeOriginal);
      }
      if (info.gps) {
        const lat = info.gps.latitude.toFixed(6);
        const lon = info.gps.longitude.toFixed(6);
        const g = fields.find((x) => x.key === 'gps');
        if (g && !g.value) g.value = `${lat}, ${lon}`;
        const l = fields.find((x) => x.key === 'location');
        if (l && !l.value) l.value = `(${lat}, ${lon})`;
      }
    }
    return fields;
  },

  async renderOne(src) {
    await this.loadImage(src);
    if (this.data.mode === 'doc') {
      wm.drawTiledText(
        this.ctx,
        { text: this.data.text, angle: this.data.angle, opacity: this.data.opacity / 100 },
        this.cw,
        this.ch
      );
    } else {
      const info = await exif.parseExifFromFile(src);
      const fields = this.applyExifToFields(info).filter((f) => f.enabled !== false);
      const company = this.data.fields.find((f) => f.key === 'company');
      const logoText = company && company.value ? company.value.trim().charAt(0) : '';
      wm.drawTemplateCard(this.ctx, {
        fields: fields.map((f) => ({ label: f.label, value: f.value })),
        title: this.data.cardTitle,
        x: this.data.cardX / 100,
        y: this.data.cardY / 100,
        scale: this.data.cardScale / 100,
        opacity: this.data.cardOpacity / 100,
        style: this.data.cardStyle,
        logoText
      }, this.cw, this.ch);
    }
    return new Promise((resolve, reject) => {
      wx.canvasToTempFilePath({
        canvas: this.canvas,
        success: (r) => resolve(r.tempFilePath),
        fail: reject
      });
    });
  },

  saveTemp(path) {
    return new Promise((resolve) => {
      wx.saveImageToPhotosAlbum({
        filePath: path,
        success: () => resolve(true),
        fail: () => resolve(false)
      });
    });
  },

  async process() {
    if (this.data.srcList.length === 0) {
      wx.showToast({ title: '请先选择照片', icon: 'none' });
      return;
    }
    if (!this.canvas) {
      this.initCanvas();
      wx.showToast({ title: '画布未就绪，重试', icon: 'none' });
      return;
    }
    this.setData({ processing: true, progress: { done: 0, total: this.data.srcList.length } });
    let ok = 0;
    let fail = 0;
    for (let i = 0; i < this.data.srcList.length; i++) {
      try {
        const path = await this.renderOne(this.data.srcList[i]);
        const saved = await this.saveTemp(path);
        if (saved) ok++;
        else fail++;
      } catch (e) {
        fail++;
      }
      this.setData({ progress: { done: i + 1, total: this.data.srcList.length } });
    }
    this.setData({ processing: false });
    wx.showModal({
      title: '处理完成',
      content: `成功 ${ok} 张，失败 ${fail} 张`,
      showCancel: false
    });
  }
});
