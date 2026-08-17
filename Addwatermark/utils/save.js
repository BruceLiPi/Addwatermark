// utils/save.js
// 将画布导出为临时文件并保存到相册（含权限引导）。返回 Promise<tempFilePath>。

function saveCanvas(canvas) {
  return new Promise((resolve, reject) => {
    wx.showLoading({ title: '生成中' });
    wx.canvasToTempFilePath({
      canvas,
      success: (res) => {
        wx.saveImageToPhotosAlbum({
          filePath: res.tempFilePath,
          success: () => {
            wx.hideLoading();
            wx.showToast({ title: '已保存到相册' });
            resolve(res.tempFilePath);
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
            reject(err);
          }
        });
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '生成失败', icon: 'none' });
        reject(new Error('gen fail'));
      }
    });
  });
}

module.exports = { saveCanvas };
