const exif = require('../../utils/exif.js');
const wm = require('../../utils/watermark.js');
const app = getApp();

Page({
  data: {
    src: '',
    fields: [],
    weatherOptions: ['晴', '阴', '雨', '雪', '多云', '雾'],
    weatherIndex: 0,
    cardTitle: '工程记录'
  },

  onLoad() {
    const norm = (fields) => fields.map((f) => ({ ...f, enabled: f.enabled !== false }));
    const pending = app.globalData.pendingTemplate;
    if (pending) {
      app.globalData.pendingTemplate = null;
      this.setData({
        fields: norm(pending.fields),
        cardTitle: pending.name
      });
    } else {
      const tpl = JSON.parse(JSON.stringify(app.globalData.builtinTemplate));
      this.setData({ fields: norm(tpl.fields), cardTitle: tpl.name });
    }
  },

  // 滑动开关：控制该字段是否纳入信息卡
  onToggle(e) {
    const key = e.currentTarget.dataset.key;
    const checked = e.detail.value;
    const fields = this.data.fields.slice();
    const f = fields.find((x) => x.key === key);
    if (f) f.enabled = checked;
    this.setData({ fields });
    this.render();
  },

  saveTemplate() {
    wx.showModal({
      title: '保存为我的模板',
      editable: true,
      placeholderText: '模板名称',
      success: (r) => {
        if (!r.confirm) return;
        const name = (r.content || '').trim() || '我的模板';
        const tpl = { name, fields: this.data.fields.map((f) => ({ ...f })) };
        let list = wx.getStorageSync('userTemplates') || [];
        list.push(tpl);
        wx.setStorageSync('userTemplates', list);
        app.globalData.userTemplates = list;
        wx.showToast({ title: '已保存' });
      }
    });
  },

  chooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      success: (res) => {
        const src = res.tempFiles[0].tempFilePath;
        // 选新图时重置字段值（保留 GPS/日期待读取）
        const fields = this.data.fields.map((f) => ({ ...f, value: '' }));
        this.setData({ src, fields }, () => {
          this.initCanvas(() => {
            this.loadImage(src, () => this.readExif(src));
          });
        });
      }
    });
  },

  initCanvas(cb) {
    wx.createSelectorQuery()
      .select('#editCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) {
          cb && cb();
          return;
        }
        this.canvas = res[0].node;
        this.ctx = this.canvas.getContext('2d');
        cb && cb();
      });
  },

  loadImage(src, cb) {
    const img = this.canvas.createImage();
    img.onload = () => {
      this.img = img;
      const MAX = 2000;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      this.cw = Math.round(img.width * scale);
      this.ch = Math.round(img.height * scale);
      this.canvas.width = this.cw;
      this.canvas.height = this.ch;
      cb && cb();
      this.render();
    };
    img.src = src;
  },

  readExif(src) {
    exif.parseExifFromFile(src).then((info) => {
      if (!info) {
        wx.showToast({ title: '未读取到拍摄信息', icon: 'none' });
        return;
      }
      const fields = this.data.fields.slice();
      if (info.dateTimeOriginal) {
        const f = fields.find((x) => x.key === 'date');
        if (f) f.value = exif.formatExifDate(info.dateTimeOriginal);
      }
      if (info.gps) {
        const lat = info.gps.latitude.toFixed(6);
        const lon = info.gps.longitude.toFixed(6);
        const gps = fields.find((x) => x.key === 'gps');
        if (gps) gps.value = `${lat}, ${lon}`;
        const loc = fields.find((x) => x.key === 'location');
        if (loc && !loc.value) loc.value = `(${lat}, ${lon})`;
      }
      this.setData({ fields });
      this.render();
    });
  },

  onInput(e) {
    const key = e.currentTarget.dataset.key;
    const value = e.detail.value;
    const fields = this.data.fields.slice();
    const f = fields.find((x) => x.key === key);
    if (f) f.value = value;
    this.setData({ fields });
    this.render();
  },

  onWeather(e) {
    const idx = Number(e.detail.value);
    const fields = this.data.fields.slice();
    const f = fields.find((x) => x.key === 'weather');
    if (f) f.value = this.data.weatherOptions[idx];
    this.setData({ fields, weatherIndex: idx });
    this.render();
  },

  render() {
    if (!this.ctx || !this.img) return;
    wm.drawImageBase(this.ctx, this.img, this.cw, this.ch);
    const cardFields = this.data.fields
      .filter((f) => f.enabled !== false)
      .map((f) => ({ label: f.label, value: f.value }));
    wm.drawTemplateCard(this.ctx, cardFields, this.cw, this.ch, this.data.cardTitle);
  },

  save() {
    if (!this.canvas) {
      wx.showToast({ title: '请先选图', icon: 'none' });
      return;
    }
    wx.showLoading({ title: '生成中' });
    wx.canvasToTempFilePath({
      canvas: this.canvas,
      success: (res) => this.saveToAlbum(res.tempFilePath),
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '生成失败', icon: 'none' });
      }
    });
  },

  saveToAlbum(path) {
    wx.saveImageToPhotosAlbum({
      filePath: path,
      success: () => {
        wx.hideLoading();
        wx.showToast({ title: '已保存到相册' });
      },
      fail: (err) => {
        wx.hideLoading();
        if (/auth|deny/i.test(err.errMsg || '')) {
          wx.showModal({
            title: '需要相册权限',
            content: '请在设置中开启“保存到相册”权限',
            confirmText: '去设置',
            success: (r) => {
              if (r.confirm) wx.openSetting();
            }
          });
        } else {
          wx.showToast({ title: '保存失败', icon: 'none' });
        }
      }
    });
  }
});
