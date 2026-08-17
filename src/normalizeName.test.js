'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeSkillName,
  toWhiteFactorName,
  prepareFactorNames,
} = require('./normalizeName.js');

test('○◯〇を同一視し、◎は残す', () => {
  assert.equal(normalizeSkillName('右回り◯'), normalizeSkillName('右回り○'));
  assert.notEqual(normalizeSkillName('右回り◎'), normalizeSkillName('右回り○'));
});

test('空白と全角英数を畳む', () => {
  assert.equal(normalizeSkillName(' いざ我が道へ! '), 'いざ我が道へ！');
});

test('白因子名は◎を○に寄せる', () => {
  assert.equal(toWhiteFactorName('右回り◎'), toWhiteFactorName('右回り○'));
  assert.equal(toWhiteFactorName('右回り◎'), '右回り○');
});

test('prepareFactorNames: ◎と○は先頭を残して重複排除する', () => {
  const { names, skipped } = prepareFactorNames(['右回り◎', '足任せ', '右回り○']);
  assert.deepEqual(names, ['右回り○', '足任せ']);
  assert.deepEqual(skipped, ['右回り○（白因子として重複）']);
});

test('prepareFactorNames: 同じ名前の再出は除き、順序は保つ', () => {
  const { names, skipped } = prepareFactorNames(['足任せ', '力業', '足任せ']);
  assert.deepEqual(names, ['足任せ', '力業']);
  assert.deepEqual(skipped, ['足任せ（白因子として重複）']);
});

test('prepareFactorNames: ◯表記も同一キーになる', () => {
  const { names, skipped } = prepareFactorNames(['右回り◯', '右回り○']);
  assert.deepEqual(names, ['右回り◯']);
  assert.deepEqual(skipped, ['右回り○（白因子として重複）']);
});
