'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseSkillList } = require('./parseSkills.js');

const samplesDir = path.join(__dirname, '..', 'samples');

test('空文字は empty で 0 件', () => {
  assert.deepEqual(parseSkillList(''), { names: [], format: 'empty' });
  assert.deepEqual(parseSkillList('  \n  '), { names: [], format: 'empty' });
});

test('形式A: U-tools実コピーからスキル名だけ取り出す', () => {
  const text = fs.readFileSync(path.join(samplesDir, 'utools-paste.txt'), 'utf8');
  const { names, format } = parseSkillList(text);
  assert.equal(format, 'alternating');
  assert.equal(names[0], 'おひとり様○');
  assert.equal(names[1], '足任せ');
  assert.ok(names.includes('レースの真髄・体'));
  assert.ok(names.includes('いざ我が道へ！'));
  assert.ok(names.includes('しとやかな足取り'));
  assert.equal(names.at(-1), 'まき直し');
  assert.equal(names.length, 50);
  assert.ok(!names.some((name) => /^\d+(?:\.\d+)?$/.test(name)));
});

test('形式A: 末尾ゼロ無しの 0.2 もペアになる', () => {
  const text = 'しとやかな足取り\n0.2\n淀みなし\n0.2\n';
  const { names, format } = parseSkillList(text);
  assert.equal(format, 'alternating');
  assert.deepEqual(names, ['しとやかな足取り', '淀みなし']);
});

test('形式B: 改行の名前のみ', () => {
  const text = fs.readFileSync(path.join(samplesDir, 'names-newline.txt'), 'utf8');
  const { names, format } = parseSkillList(text);
  assert.equal(format, 'lines');
  assert.deepEqual(names, [
    'おひとり様○',
    '足任せ',
    '力業',
    'ハイピッチ',
    'アグレッシブ',
  ]);
});

test('形式B: 空行を無視する', () => {
  const { names, format } = parseSkillList('足任せ\n\n力業\n');
  assert.equal(format, 'lines');
  assert.deepEqual(names, ['足任せ', '力業']);
});

test('形式C: カンマ区切り', () => {
  const text = fs.readFileSync(path.join(samplesDir, 'names-comma.txt'), 'utf8');
  const { names, format } = parseSkillList(text);
  assert.equal(format, 'comma');
  assert.deepEqual(names, [
    'おひとり様○',
    '足任せ',
    '力業',
    'ハイピッチ',
    'アグレッシブ',
  ]);
});

test('形式C: 読点と空白付きでも分割する', () => {
  const { names, format } = parseSkillList('おひとり様○、 足任せ、力業');
  assert.equal(format, 'comma');
  assert.deepEqual(names, ['おひとり様○', '足任せ', '力業']);
});

test('中黒は区切りにしない', () => {
  const { names, format } = parseSkillList('レースの真髄・体\nレースの真髄・速');
  assert.equal(format, 'lines');
  assert.deepEqual(names, ['レースの真髄・体', 'レースの真髄・速']);
});

test('1件だけの名前は改行リストとして扱う', () => {
  const { names, format } = parseSkillList('末脚');
  assert.equal(format, 'lines');
  assert.deepEqual(names, ['末脚']);
});
