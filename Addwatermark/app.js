App({
  globalData: {
    // 内置「施工记录」模板（字段顺序即信息卡渲染顺序）
    builtinTemplate: {
      name: '工程记录',
      fields: [
        { key: 'project', label: '项目名称', type: 'text', value: '', enabled: true },
        { key: 'location', label: '地点', type: 'location', value: '', enabled: true },
        { key: 'company', label: '施工单位', type: 'text', value: '', enabled: true },
        { key: 'content', label: '施工内容', type: 'text', value: '', enabled: true },
        { key: 'date', label: '拍照日期', type: 'date', value: '', enabled: true },
        { key: 'weather', label: '天气', type: 'weather', value: '', enabled: true },
        { key: 'gps', label: '经纬度', type: 'gps', value: '', enabled: true }
      ],
      cardStyle: 'engineering-blue',
      cardOpacity: 90,
      cardScale: 100,
      cardX: 50,
      cardY: 100
    },
    // 证件防盗水印预设语
    docPresets: [
      '仅供办理业务使用，复印无效',
      '此件仅供核查，他用无效',
      '仅供入职资料使用',
      '此复印件涂改无效'
    ]
  },

  onLaunch() {
    // 读取用户自定义模板
    try {
      this.globalData.userTemplates = wx.getStorageSync('userTemplates') || [];
    } catch (e) {
      this.globalData.userTemplates = [];
    }
  }
});
