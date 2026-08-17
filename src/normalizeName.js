/**
 * 因子名の突き合わせ用。◎は○に潰さない（別スキルのため）。
 * @param {string} s
 */
function normalizeSkillName(s) {
  return String(s)
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[○◯〇]/g, '○')
    .replace(/[!！]/g, '！')
    .replace(/[\s\u3000]+/g, '')
    .trim();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { normalizeSkillName };
}
