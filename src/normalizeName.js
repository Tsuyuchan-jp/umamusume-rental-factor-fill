/**
 * 因子名の突き合わせ用。◎は○に潰さない（通常スキルとしては別物のため）。
 * 白因子入力では toWhiteFactorName を使う。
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

/**
 * 白因子 combobox 用。サイト側に ◎ は無いので ○ に寄せる。
 * @param {string} s
 */
function toWhiteFactorName(s) {
  return normalizeSkillName(s).replace(/◎/g, '○');
}

/**
 * 白因子入力用。◎を○にし、正規化後キーで重複を除く（先頭を残す）。
 * @param {string[]} names
 * @returns {{ names: string[], skipped: string[] }}
 */
function prepareFactorNames(names) {
  var seen = Object.create(null);
  var prepared = [];
  var skipped = [];
  for (var i = 0; i < names.length; i++) {
    var original = names[i];
    var key = toWhiteFactorName(original);
    if (!key) {
      continue;
    }
    if (seen[key]) {
      skipped.push(original + '（白因子として重複）');
      continue;
    }
    seen[key] = true;
    prepared.push(String(original).replace(/◎/g, '○'));
  }
  return { names: prepared, skipped: skipped };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { normalizeSkillName, toWhiteFactorName, prepareFactorNames };
}
