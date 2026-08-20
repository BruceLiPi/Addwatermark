const app = getApp();
const wm = require('../../utils/watermark.js');

Page({
  data: {
    templates: []
  },

  onShow() {
    this.refresh();
  },

  refresh() {
    const list = (wx.getStorageSync('userTemplates') || []).map((tpl) => {
      const styleName = tpl.cardState && tpl.cardState.currentStyle
        ? (wm.CARD_STYLES[tpl.cardState.currentStyle] || {}).name || tpl.cardState.currentStyle
        : '工程蓝';
      return { ...tpl, _styleName: styleName };
    });
    this.setData({ templates: list });
    app.globalData.userTemplates = list;
  },

  useTemplate(e) {
    const idx = e.currentTarget.dataset.index;
    const tpl = this.data.templates[idx];
    app.globalData.pendingTemplate = {
      name: tpl.name,
      fields: tpl.fields.map((f) => ({ ...f })),
      cardState: tpl.cardState || {}
    };
    wx.navigateTo({ url: '/pages/work/work' });
  },

  delTemplate(e) {
    const idx = e.currentTarget.dataset.index;
    const list = this.data.templates.slice();
    list.splice(idx, 1);
    wx.setStorageSync('userTemplates', list);
    this.setData({ templates: list });
  },

  clearAll() {
    if (this.data.templates.length === 0) return;
    wx.showModal({
      title: '确认清空',
      content: '将删除所有已保存的模板，不可恢复。',
      success: (r) => {
        if (r.confirm) {
          wx.removeStorageSync('userTemplates');
          this.setData({ templates: [] });
        }
      }
    });
  }
});
