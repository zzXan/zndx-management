/** @param {string} preload */
export function createWindowOptions(preload) {
  return {
    width: 1648, height: 928, useContentSize: true,
    minWidth: 1024, minHeight: 600, frame: false, show: false,
    backgroundColor: '#06152f', title: '中南大楼智能综合系统',
    webPreferences: {
      preload, contextIsolation: true, nodeIntegration: false,
      sandbox: true, webSecurity: true,
    },
  };
}
/** @param {string} senderUrl @param {string} appUrl @param {boolean} mainFrame */
export function isTrustedSender(senderUrl, appUrl, mainFrame) {
  return mainFrame && senderUrl === appUrl;
}
