'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

function stripExports(source) {
  return source
    .replace(/\r\n/g, '\n')
    .replace(/\nif \(typeof module !== 'undefined'[\s\S]*$/, '\n')
    .replace(/\nmodule\.exports[\s\S]*$/, '\n');
}

const header = `// ==UserScript==
// @name         レンタル因子貼り付け
// @namespace    umamusume-rental-factor-fill
// @version      0.1.0
// @description  U-toolsのスキル一覧をウマ娘DB高度フレンド検索の因子欄へ入力する
// @match        https://uma.pure-db.com/*/advanced-search
// @match        https://uma.pure-db.com/*/advanced-search*
// @grant        none
// @run-at       document-idle
// ==/UserScript==
`;

const parseSrc = stripExports(fs.readFileSync(path.join(root, 'src', 'parseSkills.js'), 'utf8'));
const normalizeSrc = stripExports(fs.readFileSync(path.join(root, 'src', 'normalizeName.js'), 'utf8'));
const mainSrc = fs.readFileSync(path.join(root, 'src', 'userscriptMain.js'), 'utf8');

const body = ['(function () {', parseSrc, normalizeSrc, mainSrc, '})();'].join('\n');

fs.writeFileSync(path.join(root, 'umamusume-rental-factor-fill.user.js'), header + '\n' + body);
console.log('wrote umamusume-rental-factor-fill.user.js');
