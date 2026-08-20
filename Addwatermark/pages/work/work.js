const exif = require('../../utils/exif.js');
const wm = require('../../utils/watermark.js');
const app = getApp();

Page({
  data: {
    src: '',
    fields: [],
    templates: [],
    selectedTpl: -1,
    weatherOptions: ['晴', '阴', '雨', '雪', '多云', '雾'],
    weatherIndex: 0,
    // 拍照日期模式：manual 手动输入 / photo 读取照片拍摄日期
    dateMode: 'manual',
    dateModeOptions: ['手动输入', '照片拍摄日期'],
    dateModeIndex: 0,
    cardTitle: '工程记录',
    // 信息卡样式与交互状态
    cardStyles: [],
    cardStyleKeys: [],
    currentStyle: 'engineering-blue',
    cardOpacity: 90,
    cardScale: 100,
    cardX: 50,  // 百分比 0~100，卡片底部中心水平位置
    cardY: 100  // 百分比 0~100，卡片底部垂直位置（100 表示贴底）
  },

  onLoad() {
    const norm = (fields) => fields.map((f) => ({ ...f, enabled: f.enabled !== false }));
    const pending = app.globalData.pendingTemplate;
    let fields, title, cardState;
    if (pending) {
      app.globalData.pendingTemplate = null;
      fields = norm(pending.fields);
      title = pending.name;
      cardState = pending.cardState || {};
    } else {
      const tpl = JSON.parse(JSON.stringify(app.globalData.builtinTemplate));
      fields = norm(tpl.fields);
      title = tpl.name;
      cardState = {
        currentStyle: tpl.cardStyle,
        cardOpacity: tpl.cardOpacity,
        cardScale: tpl.cardScale,
        cardX: tpl.cardX,
        cardY: tpl.cardY
      };
    }

    const styleKeys = Object.keys(wm.CARD_STYLES);
    const styles = styleKeys.map((k) => ({ key: k, name: wm.CARD_STYLES[k].name }));
    const templates = wx.getStorageSync('userTemplates') || [];
    this.setData({
      fields,
      cardTitle: title,
      templates,
      cardStyles: styles,
      cardStyleKeys: styleKeys,
      currentStyle: cardState.currentStyle || 'engineering-blue',
      cardOpacity: cardState.cardOpacity != null ? cardState.cardOpacity : 90,
      cardScale: cardState.cardScale != null ? cardState.cardScale : 100,
      cardX: cardState.cardX != null ? cardState.cardX : 50,
      cardY: cardState.cardY != null ? cardState.cardY : 100
    });

    this.lastTouches = null;
    this.lastCenter = null;
    this.lastDistance = 0;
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

  // 初始化 Canvas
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

  // 选图
  chooseImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      success: (res) => {
        const src = res.tempFiles[0].tempFilePath;
        // 保留已选模板/已输入的字段内容，仅重新读取 EXIF
        const fields = this.data.fields.slice();
        this.setData({ src, fields }, () => {
          this.initCanvas(() => {
            this.loadImage(src, () => this.readExif(src));
          });
        });
      }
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
        this._exifDate = exif.formatExifDate(info.dateTimeOriginal);
        // 仅在「照片拍摄日期」模式下自动填充日期
        if (this.data.dateMode === 'photo') {
          const f = fields.find((x) => x.key === 'date');
          if (f) f.value = this._exifDate;
        }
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

  // 字段开关
  onToggle(e) {
    const key = e.currentTarget.dataset.key;
    const checked = e.detail.value;
    const fields = this.data.fields.slice();
    const f = fields.find((x) => x.key === key);
    if (f) f.enabled = checked;
    this.setData({ fields });
    this.render();
  },

  // 字段输入
  onInput(e) {
    const key = e.currentTarget.dataset.key;
    const value = e.detail.value;
    const fields = this.data.fields.slice();
    const f = fields.find((x) => x.key === key);
    if (f) f.value = value;
    this.setData({ fields });
    this.render();
  },

  // 选择已添加的模板
  onSelectTemplate(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const tpl = this.data.templates[idx];
    if (!tpl) return;
    const fields = tpl.fields.map((f) => ({ ...f, enabled: f.enabled !== false }));
    const cs = tpl.cardState || {};
    this.setData({
      fields,
      cardTitle: tpl.name,
      selectedTpl: idx,
      currentStyle: cs.currentStyle || 'engineering-blue',
      cardOpacity: cs.cardOpacity != null ? cs.cardOpacity : 90,
      cardScale: cs.cardScale != null ? cs.cardScale : 100,
      cardX: cs.cardX != null ? cs.cardX : 50,
      cardY: cs.cardY != null ? cs.cardY : 100
    });
  },

  // 增加一个自定义字段
  onAddCustom() {
    const fields = this.data.fields.slice();
    const n = fields.filter((f) => f.custom).length + 1;
    fields.push({
      key: 'custom_' + Date.now(),
      label: '自定义' + n,
      type: 'text',
      value: '',
      enabled: true,
      custom: true
    });
    this.setData({ fields });
  },

  // 拍照日期模式切换：手动输入 / 照片拍摄日期
  onDateMode(e) {
    const idx = Number(e.detail.value);
    const mode = idx === 1 ? 'photo' : 'manual';
    const fields = this.data.fields.slice();
    const f = fields.find((x) => x.key === 'date');

    if (mode === 'photo') {
      if (this._exifDate) {
        if (f) f.value = this._exifDate;
        this.setData({ fields, dateMode: 'photo', dateModeIndex: 1 });
        this.render();
      } else if (this.data.src) {
        exif.parseExifFromFile(this.data.src).then((info) => {
          if (info && info.dateTimeOriginal) {
            this._exifDate = exif.formatExifDate(info.dateTimeOriginal);
            const fs2 = this.data.fields.slice();
            const ff = fs2.find((x) => x.key === 'date');
            if (ff) ff.value = this._exifDate;
            this.setData({ fields: fs2, dateMode: 'photo', dateModeIndex: 1 });
            this.render();
          } else {
            wx.showToast({ title: '未读取到拍摄日期', icon: 'none' });
            this.setData({ dateModeIndex: 0 });
          }
        });
        this.setData({ dateMode: 'photo' });
        return;
      } else {
        wx.showToast({ title: '请先选择照片', icon: 'none' });
        this.setData({ dateModeIndex: 0 });
        return;
      }
    } else {
      if (f) f.value = '';
      this.setData({ fields, dateMode: 'manual', dateModeIndex: 0 });
      this.render();
    }
  },

  // 天气选择
  onWeather(e) {
    const idx = Number(e.detail.value);
    const fields = this.data.fields.slice();
    const f = fields.find((x) => x.key === 'weather');
    if (f) f.value = this.data.weatherOptions[idx];
    this.setData({ fields, weatherIndex: idx });
    this.render();
  },

  // 样式切换
  onStyleChange(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ currentStyle: key });
    this.render();
  },

  // 透明度滑块
  onOpacityChange(e) {
    this.setData({ cardOpacity: e.detail.value });
    this.render();
  },

  // 缩放滑块
  onScaleChange(e) {
    this.setData({ cardScale: e.detail.value });
    this.render();
  },

  // 重置位置
  resetCard() {
    this.setData({ cardX: 50, cardY: 100, cardScale: 100, cardOpacity: 90 });
    this.render();
  },

  // 渲染
  render() {
    if (!this.ctx || !this.img) return;
    wm.drawImageBase(this.ctx, this.img, this.cw, this.ch);
    const cardFields = this.data.fields
      .filter((f) => f.enabled !== false)
      .map((f) => ({ label: f.label, value: f.value }));

    // 找到施工单位字段作为 logo 文字
    const company = this.data.fields.find((f) => f.key === 'company');
    const logoText = company && company.value ? company.value.trim().charAt(0) : '';

    wm.drawTemplateCard(this.ctx, {
      fields: cardFields,
      title: this.data.cardTitle,
      x: this.data.cardX / 100,
      y: this.data.cardY / 100,
      scale: this.data.cardScale / 100,
      opacity: this.data.cardOpacity / 100,
      style: this.data.currentStyle,
      logoText
    }, this.cw, this.ch);
  },

  // 触摸：拖动 + 双指缩放
  onTouchStart(e) {
    this.lastTouches = e.touches;
    if (e.touches.length >= 2) {
      this.lastDistance = this.getDistance(e.touches);
      this.lastCenter = this.getCenter(e.touches);
    }
  },

  onTouchMove(e) {
    if (!this.lastTouches || e.touches.length === 0) return;

    if (e.touches.length >= 2 && this.lastTouches.length >= 2) {
      // 双指缩放
      const distance = this.getDistance(e.touches);
      const scaleDelta = distance / this.lastDistance;
      let newScale = this.data.cardScale * scaleDelta;
      newScale = Math.max(50, Math.min(200, newScale));
      this.lastDistance = distance;

      // 双指同时也可拖动中心点
      const center = this.getCenter(e.touches);
      this.moveByPixel(center.x - this.lastCenter.x, center.y - this.lastCenter.y);
      this.lastCenter = center;

      this.setData({ cardScale: Math.round(newScale) });
      this.render();
    } else if (e.touches.length === 1 && this.lastTouches.length >= 1) {
      // 单指拖动
      const t = e.touches[0];
      const last = this.lastTouches[0];
      this.moveByPixel(t.clientX - last.clientX, t.clientY - last.clientY);
      this.lastTouches = e.touches;
      this.render();
    }
  },

  onTouchEnd() {
    this.lastTouches = null;
    this.lastDistance = 0;
    this.lastCenter = null;
  },

  getDistance(touches) {
    const dx = touches[1].clientX - touches[0].clientX;
    const dy = touches[1].clientY - touches[0].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  },

  getCenter(touches) {
    return {
      x: (touches[0].clientX + touches[1].clientX) / 2,
      y: (touches[0].clientY + touches[1].clientY) / 2
    };
  },

  // 根据像素位移换算为画布比例位移（canvas 显示尺寸与内部尺寸不同）
  moveByPixel(px, py) {
    const rect = this.canvasRect;
    if (!rect || rect.width === 0 || !this.cw || !this.ch) return;
    const dX = (px / rect.width) * 100;
    const dY = (py / rect.height) * 100;
    let cardX = this.data.cardX + dX;
    let cardY = this.data.cardY + dY;
    // 允许稍微超出边界，提升拖拽手感
    cardX = Math.max(-10, Math.min(110, cardX));
    cardY = Math.max(-10, Math.min(110, cardY));
    this.setData({ cardX: Math.round(cardX), cardY: Math.round(cardY) });
  },

  // 保存为我的模板
  saveTemplate() {
    wx.showModal({
      title: '保存为我的模板',
      editable: true,
      placeholderText: '模板名称',
      success: (r) => {
        if (!r.confirm) return;
        const name = (r.content || '').trim() || '我的模板';
        const tpl = {
          name,
          fields: this.data.fields.map((f) => ({ ...f })),
          cardState: {
            currentStyle: this.data.currentStyle,
            cardOpacity: this.data.cardOpacity,
            cardScale: this.data.cardScale,
            cardX: this.data.cardX,
            cardY: this.data.cardY
          }
        };
        let list = wx.getStorageSync('userTemplates') || [];
        list.push(tpl);
        wx.setStorageSync('userTemplates', list);
        app.globalData.userTemplates = list;
        wx.showToast({ title: '已保存' });
      }
    });
  },

  // 生成并保存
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
