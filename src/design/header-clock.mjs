/** @param {Date} date */
export function formatHeaderClock(date) {
  const pad = (/** @type {number} */ value) => String(value).padStart(2,'0');
  return { dateTime: `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`, weekday: `星期${'日一二三四五六'[date.getDay()]}` };
}
