'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeSkillName } = require('./normalizeName.js');

test('○◯〇を同一視し、◎は残す', () => {
  assert.equal(normalizeSkillName('右回り◯'), normalizeSkillName('右回り○'));
  assert.notEqual(normalizeSkillName('右回り◎'), normalizeSkillName('右回り○'));
});

test('空白と全角英数を畳む', () => {
  assert.equal(normalizeSkillName(' いざ我が道へ! '), 'いざ我が道へ！');
});
