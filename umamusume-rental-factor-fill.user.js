// ==UserScript==
// @name         レンタル因子貼り付け
// @namespace    umamusume-rental-factor-fill
// @version      0.1.5
// @description  U-toolsのスキル一覧をウマ娘DB高度フレンド検索の因子欄へ入力する
// @match        https://uma.pure-db.com/*/advanced-search
// @match        https://uma.pure-db.com/*/advanced-search*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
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


/* パネルと因子入力。build 時にパース・正規化と結合する。 */

var URFF_PANEL_ID = 'urff-panel';
var URFF_NAP_MS = 20;
var URFF_TIMEOUT_MS = 8000;
var abortRequested = false;
var running = false;
/** 因子セクションのルート。実行中に使い回す。 */
var factorRoot = null;

function nap(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function waitFor(predicate, timeoutMs, label) {
  var timeout = timeoutMs == null ? URFF_TIMEOUT_MS : timeoutMs;
  var tag = label ? '待ち時間切れ: ' + label : '待ち時間切れ';
  var observeTarget = document.body;
  return new Promise(function (resolve, reject) {
    if (predicate()) {
      resolve(true);
      return;
    }
    var finished = false;
    function succeed() {
      if (finished) {
        return;
      }
      finished = true;
      clearTimeout(timer);
      clearInterval(poll);
      observer.disconnect();
      resolve(true);
    }
    function fail() {
      if (finished) {
        return;
      }
      finished = true;
      clearInterval(poll);
      observer.disconnect();
      reject(new Error(tag));
    }
    var timer = setTimeout(fail, timeout);
    var poll = setInterval(function () {
      if (predicate()) {
        succeed();
      }
    }, 50);
    var observer = new MutationObserver(function () {
      if (predicate()) {
        succeed();
      }
    });
    observer.observe(observeTarget, { childList: true, subtree: true });
  });
}

function isTargetPage() {
  return /\/[^/]+\/advanced-search\/?$/.test(location.pathname);
}

function findSmallestByExactText(text) {
  var best = null;
  var bestSize = Infinity;
  var nodes = document.querySelectorAll('h1, h2, h3, h4, h5, div, span, p, label');
  for (var i = 0; i < nodes.length; i++) {
    var el = nodes[i];
    if (el.id === URFF_PANEL_ID || (el.closest && el.closest('#' + URFF_PANEL_ID))) {
      continue;
    }
    if (el.textContent.trim() !== text) {
      continue;
    }
    var size = el.innerHTML.length;
    if (size < bestSize) {
      best = el;
      bestSize = size;
    }
  }
  return best;
}

function refreshFactorRoot() {
  var start = findSmallestByExactText('因子');
  var end = findSmallestByExactText('白因子合計数');
  if (!start) {
    factorRoot = null;
    return null;
  }
  var el = start;
  while (el.parentElement) {
    var parent = el.parentElement;
    if (end && parent.contains(end) && !el.contains(end)) {
      factorRoot = el;
      return el;
    }
    el = parent;
  }
  factorRoot = el;
  return el;
}

function isAfter(start, el) {
  return !!(start.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
}

function isBefore(el, end) {
  return !!(el.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING);
}

function inFactorRange(el) {
  if (factorRoot) {
    return factorRoot.contains(el);
  }
  var start = findSmallestByExactText('因子');
  var end = findSmallestByExactText('白因子合計数');
  if (!start || el === start || start.contains(el)) {
    return false;
  }
  if (!isAfter(start, el)) {
    return false;
  }
  if (end && (el === end || end.contains(el) || !isBefore(el, end))) {
    return false;
  }
  return true;
}

function isPlusButton(btn) {
  if (!btn || btn.tagName !== 'BUTTON') {
    return false;
  }
  var svg = btn.querySelector('svg');
  if (svg) {
    var cls = svg.getAttribute('class') || '';
    if (cls.indexOf('lucide-plus') !== -1) {
      return true;
    }
  }
  return btn.textContent.trim() === '+';
}

function factorPlusButtons() {
  var scope = factorRoot || document;
  return Array.prototype.filter.call(scope.querySelectorAll('button'), function (btn) {
    return isPlusButton(btn) && inFactorRange(btn);
  });
}

function triggerLabel(btn) {
  var trunc = btn.querySelector('.truncate');
  var raw = trunc ? trunc.textContent : btn.textContent;
  return String(raw).replace(/\s+/g, ' ').trim();
}

function isStarOrScopeTrigger(btn) {
  var t = triggerLabel(btn);
  if (!t) {
    return false;
  }
  if (t.indexOf('★') !== -1) {
    return true;
  }
  return t === '全体' || t === '代表' || t.indexOf('継承元') === 0;
}

function factorNameTriggers() {
  var scope = factorRoot || document;
  return Array.prototype.filter.call(
    scope.querySelectorAll('button[role="combobox"][aria-haspopup="dialog"]'),
    function (btn) {
      return inFactorRange(btn) && !isStarOrScopeTrigger(btn);
    }
  );
}

function findEmptyNameTrigger() {
  var list = factorNameTriggers();
  for (var i = 0; i < list.length; i++) {
    if (triggerLabel(list[i]) === '') {
      return list[i];
    }
  }
  return null;
}

function isTrashButton(btn) {
  if (!btn || btn.tagName !== 'BUTTON' || isPlusButton(btn)) {
    return false;
  }
  var label = (btn.getAttribute('aria-label') || '') + (btn.getAttribute('title') || '');
  if (label.indexOf('削除') !== -1) {
    return true;
  }
  var svg = btn.querySelector('svg');
  if (!svg) {
    return false;
  }
  var hay = (svg.getAttribute('class') || '') + ' ' + (svg.getAttribute('data-lucide') || '');
  return hay.indexOf('trash') !== -1;
}

/**
 * 行の赤ゴミ箱。グループ削除（トリガーより前）は使わない。
 * 最も近い祖先でゴミ箱が1つだけ、かつ名前トリガーより後ろにあるもの。
 */
function findRowDeleteButton(trigger) {
  var el = trigger;
  for (var depth = 0; depth < 10 && el; depth++) {
    el = el.parentElement;
    if (!el || el === document.body) {
      break;
    }
    var trashes = [];
    var btns = el.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      if (isTrashButton(btns[i]) && inFactorRange(btns[i])) {
        trashes.push(btns[i]);
      }
    }
    if (trashes.length === 1 && isAfter(trigger, trashes[0])) {
      return trashes[0];
    }
  }
  return null;
}

/** 候補なしで汚れた空行を消し、空状態のポップアップごと捨てる。 */
async function discardEmptyRow(trigger) {
  if (!trigger || !trigger.isConnected) {
    return;
  }
  var trash = findRowDeleteButton(trigger);
  if (!trash) {
    return;
  }
  var before = factorNameTriggers().length;
  await revealAndClick(trash);
  try {
    await waitFor(function () {
      return !trigger.isConnected || factorNameTriggers().length < before;
    }, 3000, '空行の削除');
  } catch (err) {}
}

/** 空の因子なら唯一の＋。行があるときは最後の名前トリガーより後ろの最初の＋（グループ内）。 */
function findRowAddPlus() {
  var pluses = factorPlusButtons();
  var triggers = factorNameTriggers();
  if (triggers.length === 0) {
    return pluses[0] || null;
  }
  var last = triggers[triggers.length - 1];
  for (var i = 0; i < pluses.length; i++) {
    if (isAfter(last, pluses[i])) {
      return pluses[i];
    }
  }
  return null;
}

function isClippedHidden(el) {
  if (!el || el.getAttribute('aria-hidden') === 'true') {
    return true;
  }
  var style = window.getComputedStyle(el);
  if (style.clipPath && style.clipPath.indexOf('inset(50%)') !== -1) {
    return true;
  }
  if (style.position === 'fixed' && parseFloat(style.width) < 2) {
    return true;
  }
  return false;
}

function getOpenSearchInput() {
  var inputs = document.querySelectorAll('input[role="combobox"][data-popup-open]');
  for (var i = 0; i < inputs.length; i++) {
    if (!isClippedHidden(inputs[i])) {
      return inputs[i];
    }
  }
  return null;
}

function getOpenOptions() {
  var input = getOpenSearchInput();
  if (!input) {
    return [];
  }
  var id = input.getAttribute('aria-controls');
  var list = id ? document.getElementById(id) : document.querySelector('[role="listbox"]');
  if (!list) {
    return [];
  }
  return Array.prototype.slice.call(list.querySelectorAll('[role="option"]'));
}

function optionLabel(el) {
  return String(el.textContent || '').replace(/\s+/g, ' ').trim();
}

function setNativeInputValue(input, value) {
  var desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  desc.set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(
    new InputEvent('input', { bubbles: true, data: value, inputType: 'insertFromPaste' })
  );
}

function isInViewport(el) {
  var rect = el.getBoundingClientRect();
  return rect.bottom > 12 && rect.top < window.innerHeight - 12 && rect.right > 12 && rect.left < window.innerWidth - 12;
}

function scrollIfNeeded(el) {
  if (!el || isInViewport(el)) {
    return false;
  }
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  return true;
}

function pointerClick(el) {
  el.click();
}

function dispatchEscape(el) {
  var target = el || document;
  var opts = {
    key: 'Escape',
    code: 'Escape',
    keyCode: 27,
    which: 27,
    bubbles: true,
    cancelable: true,
  };
  target.dispatchEvent(new KeyboardEvent('keydown', opts));
  target.dispatchEvent(new KeyboardEvent('keyup', opts));
}

/** ポップアップ外へ pointerdown を送り、Base UI の外側クリック閉じを使う。 */
function clickOutsidePopup() {
  var heading = findSmallestByExactText('因子');
  var panel = document.getElementById(URFF_PANEL_ID);
  var backdrop = document.querySelector('[data-base-ui-backdrop]');
  var el = heading || panel || backdrop;
  if (!el) {
    return;
  }
  var rect = el.getBoundingClientRect();
  var x = rect.left + Math.min(8, Math.max(rect.width / 2, 1));
  var y = rect.top + Math.min(8, Math.max(rect.height / 2, 1));
  var opts = {
    bubbles: true,
    cancelable: true,
    composed: true,
    view: window,
    clientX: x,
    clientY: y,
    button: 0,
    pointerId: 1,
    pointerType: 'mouse',
  };
  el.dispatchEvent(new PointerEvent('pointerdown', opts));
  el.dispatchEvent(new MouseEvent('mousedown', opts));
  el.dispatchEvent(new PointerEvent('pointerup', opts));
  el.dispatchEvent(new MouseEvent('mouseup', opts));
  el.click();
}

async function revealAndClick(el) {
  if (scrollIfNeeded(el)) {
    await nap(URFF_NAP_MS);
  }
  pointerClick(el);
}

function getOpenPopupPanel() {
  var input = getOpenSearchInput();
  if (!input) {
    return null;
  }
  var id = input.getAttribute('aria-controls');
  var list = id ? document.getElementById(id) : document.querySelector('[role="listbox"]');
  if (list) {
    return list.parentElement || list;
  }
  return input.closest('[role="dialog"]') || input.parentElement;
}

function popupShowsNoResults() {
  var panel = getOpenPopupPanel();
  if (!panel) {
    return false;
  }
  return panel.textContent.indexOf('検索結果なし') !== -1;
}

function findExactOptions(wanted) {
  return getOpenOptions().filter(function (o) {
    return toWhiteFactorName(optionLabel(o)) === wanted;
  });
}

/** 検索 input へ Escape → だめなら外側クリック。閉じるまで待ってから次へ進む。 */
async function closePopupAndWait() {
  if (!getOpenSearchInput()) {
    return;
  }
  var input = getOpenSearchInput();
  try {
    input.focus();
  } catch (err) {}
  dispatchEscape(input);
  try {
    await waitFor(function () {
      return !getOpenSearchInput();
    }, 800, 'ポップアップを閉じる');
    return;
  } catch (err) {}

  clickOutsidePopup();
  try {
    await waitFor(function () {
      return !getOpenSearchInput();
    }, 1500, 'ポップアップを閉じる(外側クリック)');
    return;
  } catch (err) {}

  clickOutsidePopup();
  dispatchEscape(getOpenSearchInput() || document.activeElement || document);
  try {
    await waitFor(function () {
      return !getOpenSearchInput();
    }, 1500, 'ポップアップを閉じる(再試行)');
  } catch (err) {}
}

function throwIfAborted() {
  if (abortRequested) {
    throw new Error('中断しました');
  }
}

async function ensureEmptyNameRow() {
  var empty = findEmptyNameTrigger();
  if (empty) {
    return empty;
  }
  var plus = findRowAddPlus();
  if (!plus) {
    throw new Error('因子欄の＋が見つかりません。ログイン後の高度フレンド検索か確認してください。');
  }
  var before = factorNameTriggers().length;
  var attempt = 0;
  while (attempt < 3 && !findEmptyNameTrigger() && factorNameTriggers().length <= before) {
    throwIfAborted();
    plus = findRowAddPlus() || plus;
    await revealAndClick(plus);
    try {
      await waitFor(function () {
        return factorNameTriggers().length > before || findEmptyNameTrigger();
      }, 4000, '因子行の追加');
    } catch (err) {
      attempt += 1;
      if (attempt >= 3) {
        throw err;
      }
      await nap(80);
    }
  }
  empty = findEmptyNameTrigger();
  if (!empty) {
    throw new Error('空の因子行を追加できませんでした。');
  }
  return empty;
}

async function selectNameInTrigger(trigger, name) {
  await closePopupAndWait();
  if (getOpenSearchInput()) {
    await closePopupAndWait();
  }
  if (getOpenSearchInput()) {
    return { skipped: true, reason: '検索欄を閉じられません' };
  }

  await revealAndClick(trigger);
  try {
    await waitFor(function () {
      return !!getOpenSearchInput();
    }, 4000, '検索欄を開く (' + name + ')');
  } catch (err) {
    await closePopupAndWait();
    return { skipped: true, reason: '検索欄が開きません' };
  }
  var input = getOpenSearchInput();
  var queryName = String(name).replace(/◎/g, '○');
  setNativeInputValue(input, queryName);
  var wanted = toWhiteFactorName(name);

  try {
    await waitFor(function () {
      if (findExactOptions(wanted).length === 1) {
        return true;
      }
      return popupShowsNoResults();
    }, 4000, '候補の表示 (' + name + ')');
  } catch (err) {
    await closePopupAndWait();
    return { skipped: true, reason: '候補が表示されません' };
  }

  var matches = findExactOptions(wanted);
  if (matches.length !== 1) {
    await closePopupAndWait();
    return {
      skipped: true,
      reason: matches.length === 0 ? '候補なし' : '一致が複数',
    };
  }
  pointerClick(matches[0]);
  try {
    await waitFor(function () {
      return toWhiteFactorName(triggerLabel(trigger)) === wanted;
    }, 4000, '選択の反映 (' + name + ')');
  } catch (err) {
    await closePopupAndWait();
    return { skipped: true, reason: '選択が反映されません' };
  }
  return { skipped: false };
}

async function fillNames(names, onProgress) {
  refreshFactorRoot();
  var skipped = [];
  for (var i = 0; i < names.length; i++) {
    throwIfAborted();
    var name = names[i];
    if (onProgress) {
      onProgress(i + 1, names.length, name);
    }
    var trigger = await ensureEmptyNameRow();
    var result = await selectNameInTrigger(trigger, name);
    if (result.skipped) {
      skipped.push(name + '（' + result.reason + '）');
      await discardEmptyRow(trigger);
    }
  }
  return skipped;
}

function formatLabel(parsed) {
  var map = {
    empty: '空',
    alternating: 'U-tools（交互行）',
    comma: 'カンマ区切り',
    lines: '改行リスト',
  };
  return map[parsed.format] || parsed.format;
}

function setStatus(text) {
  var el = document.getElementById('urff-status');
  if (el) {
    el.textContent = text;
  }
}

function setLog(lines) {
  var el = document.getElementById('urff-log');
  if (el) {
    el.textContent = lines.join('\n');
  }
}

function mountPanel() {
  if (document.getElementById(URFF_PANEL_ID)) {
    return;
  }
  var root = document.createElement('div');
  root.id = URFF_PANEL_ID;
  root.innerHTML =
    '<div class="urff-head">レンタル因子貼り付け</div>' +
    '<textarea id="urff-input" rows="5" placeholder="U-toolsのスキル一覧を貼り付け"></textarea>' +
    '<label class="urff-check"><input id="urff-one" type="checkbox"> 最初の1件だけ入れる（動作確認）</label>' +
    '<div class="urff-actions">' +
    '<button type="button" id="urff-run">実行</button>' +
    '<button type="button" id="urff-stop" disabled>中断</button>' +
    '</div>' +
    '<div id="urff-status">検索ボタンは押しません。OR切替と個数は実行後に人手で。</div>' +
    '<pre id="urff-log"></pre>';

  var style = document.createElement('style');
  style.textContent =
    '#' +
    URFF_PANEL_ID +
    '{position:fixed;right:16px;top:16px;z-index:2147483000;width:300px;' +
    'background:#1b1d22;color:#eee;border:1px solid #3a3f4b;border-radius:10px;' +
    'padding:10px 12px;font:13px/1.4 sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.4);}' +
    '#' +
    URFF_PANEL_ID +
    ' .urff-head{font-weight:700;margin-bottom:8px;}' +
    '#' +
    URFF_PANEL_ID +
    ' textarea{width:100%;box-sizing:border-box;background:#111318;color:#eee;' +
    'border:1px solid #3a3f4b;border-radius:6px;padding:6px;resize:vertical;}' +
    '#' +
    URFF_PANEL_ID +
    ' .urff-check{display:flex;gap:6px;align-items:center;margin:8px 0;font-size:12px;}' +
    '#' +
    URFF_PANEL_ID +
    ' .urff-actions{display:flex;gap:8px;margin:8px 0;}' +
    '#' +
    URFF_PANEL_ID +
    ' button{flex:1;padding:6px 8px;border-radius:6px;border:0;cursor:pointer;}' +
    '#' +
    URFF_PANEL_ID +
    ' #urff-run{background:#16a34a;color:#fff;}' +
    '#' +
    URFF_PANEL_ID +
    ' #urff-stop{background:#444;color:#ddd;}' +
    '#' +
    URFF_PANEL_ID +
    ' #urff-status{font-size:12px;color:#bbb;white-space:pre-wrap;}' +
    '#' +
    URFF_PANEL_ID +
    ' #urff-log{margin:8px 0 0;max-height:120px;overflow:auto;font-size:11px;color:#fca5a5;}';

  document.documentElement.appendChild(style);
  document.body.appendChild(root);

  document.getElementById('urff-run').addEventListener('click', onRun);
  document.getElementById('urff-stop').addEventListener('click', function () {
    abortRequested = true;
    setStatus('中断を要求しました…');
  });
}

function unmountPanel() {
  var panel = document.getElementById(URFF_PANEL_ID);
  if (panel) {
    panel.remove();
  }
}

async function onRun() {
  if (running) {
    return;
  }
  var parsed = parseSkillList(document.getElementById('urff-input').value);
  var prepared = prepareFactorNames(parsed.names);
  var names = prepared.names.slice();
  if (document.getElementById('urff-one').checked) {
    names = names.slice(0, 1);
  }
  if (names.length === 0) {
    setStatus('スキル名がありません。');
    return;
  }
  if (!findSmallestByExactText('因子')) {
    setStatus('因子欄がありません。ログイン後の高度フレンド検索で開いてください。');
    return;
  }

  running = true;
  abortRequested = false;
  document.getElementById('urff-run').disabled = true;
  document.getElementById('urff-stop').disabled = false;
  setLog([]);

  try {
    setStatus('形式: ' + formatLabel(parsed) + ' / ' + names.length + '件');
    refreshFactorRoot();
    var skipped = prepared.skipped.concat(
      await fillNames(names, function (current, total, name) {
        setStatus('形式: ' + formatLabel(parsed) + '\n' + current + ' / ' + total + '  ' + name);
      })
    );
    var msg = '完了 ' + names.length + '件。検索は人手で押してください。';
    if (skipped.length) {
      msg += '\nスキップ ' + skipped.length + '件';
    }
    setStatus(msg);
    setLog(skipped);
  } catch (err) {
    setStatus(String(err && err.message ? err.message : err));
  } finally {
    running = false;
    abortRequested = false;
    document.getElementById('urff-run').disabled = false;
    document.getElementById('urff-stop').disabled = true;
  }
}

function syncPanel() {
  if (!isTargetPage()) {
    unmountPanel();
    return;
  }
  mountPanel();
}

function patchHistory() {
  var origPush = history.pushState;
  var origReplace = history.replaceState;
  history.pushState = function () {
    origPush.apply(this, arguments);
    setTimeout(syncPanel, 50);
  };
  history.replaceState = function () {
    origReplace.apply(this, arguments);
    setTimeout(syncPanel, 50);
  };
  window.addEventListener('popstate', function () {
    setTimeout(syncPanel, 50);
  });
}

patchHistory();
syncPanel();
setInterval(syncPanel, 1000);

})();