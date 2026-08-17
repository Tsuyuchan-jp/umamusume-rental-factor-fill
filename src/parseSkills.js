/**
 * 貼り付けテキストからスキル名の配列を取り出す。
 * 判定順: 交互行（U-tools）→ カンマ区切り → 改行リスト。
 */

'use strict';

/** @typedef {'empty' | 'alternating' | 'comma' | 'lines'} ParseFormat */

/**
 * 重要度行かどうか（0.43 / 0.2 など）。
 * @param {string} line
 */
function isScoreLine(line) {
  return /^\d+(?:\.\d+)?$/.test(line);
}

/**
 * 空行を除いた行の配列。
 * @param {string} text
 * @returns {string[]}
 */
function nonemptyLines(text) {
  return String(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/**
 * 名前と数値が交互に並んでいるか。
 * @param {string[]} lines
 */
function isAlternatingNameScore(lines) {
  if (lines.length < 2 || lines.length % 2 !== 0) {
    return false;
  }
  for (let i = 0; i < lines.length; i += 2) {
    if (isScoreLine(lines[i]) || !isScoreLine(lines[i + 1])) {
      return false;
    }
  }
  return true;
}

/**
 * @param {string} text
 * @returns {{ names: string[], format: ParseFormat }}
 */
function parseSkillList(text) {
  if (text == null || String(text).trim() === '') {
    return { names: [], format: 'empty' };
  }

  const lines = nonemptyLines(text);

  if (isAlternatingNameScore(lines)) {
    const names = [];
    for (let i = 0; i < lines.length; i += 2) {
      names.push(lines[i]);
    }
    return { names, format: 'alternating' };
  }

  const joined = lines.join('\n');
  if (/[,、]/.test(joined)) {
    const names = lines
      .flatMap((line) => line.split(/[,、]/))
      .map((part) => part.trim())
      .filter((part) => part.length > 0 && !isScoreLine(part));
    return { names, format: 'comma' };
  }

  return {
    names: lines.filter((line) => !isScoreLine(line)),
    format: 'lines',
  };
}

module.exports = {
  parseSkillList,
  isScoreLine,
};
