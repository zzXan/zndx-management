/** @typedef {{address: string, username: string, password: string}} CameraSettings */
/** @typedef {{address: string, username: string, hasPassword: boolean, legacy: boolean}} CameraSettingsView */

export const videoExtensions = ['mp4', 'avi', 'mkv', 'mov', 'wmv', 'flv', 'webm', 'm4v', 'mpg', 'mpeg', 'ts', 'm2ts', '3gp'];

/** @param {unknown} value @returns {CameraSettings} */
export function validateCameraSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid camera settings');
  const { address, username, password, ...extra } = /** @type {Record<string, unknown>} */ (value);
  if (Object.keys(extra).length || typeof address !== 'string' || typeof username !== 'string' || typeof password !== 'string' ||
      address.length > 2048 || username.length > 256 || password.length > 512 || /[\uD800-\uDFFF]/u.test(address + '\0' + username + '\0' + password) ||
      /[\u0000-\u001f\u007f]/.test(username + password) || (!username && password)) throw new Error('Invalid camera settings');
  const trimmed = address.trim();
  if (!/^rtsps?:\/\/[^/?#]+/i.test(trimmed) || /[\s\u0000-\u001f\u007f\\#]/.test(trimmed) || /^rtsps?:\/\/[^/?#]*@/i.test(trimmed)) throw new Error('Invalid camera address');
  const url = new URL(trimmed);
  if (!url.hostname || url.port === '0') throw new Error('Invalid camera address');
  const settings = { address: url.href, username, password };
  if (cameraSource(settings).length > 4096) throw new Error('Invalid camera settings');
  return settings;
}

/** @param {CameraSettings} settings */
export function cameraSource({ address, username, password }) {
  if (!username) return address;
  return address.replace(/^(rtsps?:\/\/)/i, `$1${encodeURIComponent(username)}${password ? ':' + encodeURIComponent(password) : ''}@`);
}
