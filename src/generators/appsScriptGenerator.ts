import { BoardConfig } from '../types';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toSafeJsStringLiteral(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function generateCodeGs(config: BoardConfig): string {
  const safeTitle = toSafeJsStringLiteral(config.classTitle.trim() || '수업용 익명 질문 게시판');
  const safeSubtitle = toSafeJsStringLiteral(
    config.classSubtitle.trim() || '수업 중 궁금한 점을 편하게 남겨주세요. 모든 질문은 완전 익명으로 기록됩니다.'
  );
  const safeMaxLength = Math.max(100, Math.min(1000, Math.round(config.maxQuestionLength || 400)));

  return `/**
 * 클래스 큐엔에이 — 수업용 익명 질문 게시판 (Google Apps Script 서버 코드)
 *
 * [필수 초기 설정]
 * Apps Script 좌측 메뉴 → [프로젝트 설정(톱니바퀴)] → [스크립트 속성]에 아래 2개 항목을 추가하세요.
 *   1) CLASS_CODE      : 학생 입장 코드 (예: CLASS2026)
 *   2) ADMIN_PASSWORD  : 교수자 관리 비밀번호 (예: 나만의 비밀번호)
 *
 * [선택 설정 항목]
 *   3) CLASS_TITLE     : 수업 제목 (미설정 시 아래 DEFAULT_TITLE 사용)
 *   4) CLASS_SUBTITLE  : 수업 안내 문구 (미설정 시 아래 DEFAULT_SUBTITLE 사용)
 */

var BOARD_CONFIG = {
  QUESTIONS_SHEET: 'Questions',
  LIKES_SHEET: 'Likes',
  ALLOWED_CATEGORIES: ['개념', '과제', '기타'],
  MAX_QUESTION_LENGTH: ${safeMaxLength},
  DEFAULT_TITLE: ${safeTitle},
  DEFAULT_SUBTITLE: ${safeSubtitle},
  LOCK_TIMEOUT_MS: 10000
};

var QUESTION_HEADERS = [
  'id',
  'category',
  'content',
  'createdAt',
  'likesCount',
  'isPinned',
  'isAnswered',
  'isDeleted'
];

var LIKE_HEADERS = [
  'questionId',
  'voterHash',
  'likedAt'
];

/**
 * 웹 앱 진입점 — index.html 화면을 반환합니다.
 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle(getPublicTitle_())
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * 시트와 헤더 행을 미리 생성하고 싶을 때 편집기에서 1회 실행할 수 있는 함수입니다.
 */
function initializeSheets() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, BOARD_CONFIG.QUESTIONS_SHEET, QUESTION_HEADERS);
  ensureSheet_(ss, BOARD_CONFIG.LIKES_SHEET, LIKE_HEADERS);
  return { ok: true, message: 'Questions 및 Likes 시트 초기화가 완료되었습니다.' };
}

/**
 * 공개 수업 제목/부제목을 반환합니다 (입장 코드 입력 전 화면 표시용).
 */
function getPublicMeta() {
  var props = PropertiesService.getScriptProperties();
  return {
    ok: true,
    title: getPublicTitle_(),
    subtitle: props.getProperty('CLASS_SUBTITLE') || BOARD_CONFIG.DEFAULT_SUBTITLE,
    maxQuestionLength: BOARD_CONFIG.MAX_QUESTION_LENGTH,
    configured: Boolean(props.getProperty('CLASS_CODE') && props.getProperty('ADMIN_PASSWORD'))
  };
}

/**
 * 학생이 입력한 수업 입장 코드를 서버에서 검증합니다.
 */
function verifyClassCode(classCode) {
  var check = assertClassCode_(classCode);
  if (!check.ok) {
    return check;
  }
  return {
    ok: true,
    title: getPublicTitle_(),
    subtitle: getPublicSubtitle_()
  };
}

/**
 * 질문 목록과 현재 사용자의 공감 여부를 반환합니다.
 */
function getBoardData(classCode, voterToken) {
  var check = assertClassCode_(classCode);
  if (!check.ok) {
    return check;
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var qSheet = ensureSheet_(ss, BOARD_CONFIG.QUESTIONS_SHEET, QUESTION_HEADERS);
  var lSheet = ensureSheet_(ss, BOARD_CONFIG.LIKES_SHEET, LIKE_HEADERS);

  var voterHash = voterToken ? hashToken_(String(voterToken)) : '';
  var likedSet = {};

  if (voterHash) {
    var likeRows = readDataRows_(lSheet, LIKE_HEADERS.length);
    for (var i = 0; i < likeRows.length; i++) {
      if (String(likeRows[i][1]) === voterHash) {
        likedSet[String(likeRows[i][0])] = true;
      }
    }
  }

  var qRows = readDataRows_(qSheet, QUESTION_HEADERS.length);
  var questions = [];
  for (var j = 0; j < qRows.length; j++) {
    var row = qRows[j];
    var id = String(row[0] || '');
    var isDeleted = toBoolean_(row[7]);
    if (!id || isDeleted) continue;

    questions.push({
      id: id,
      category: normalizeCategory_(row[1]),
      content: stripFormulaPrefix_(String(row[2] || '')),
      createdAt: toIsoString_(row[3]),
      likesCount: Math.max(0, Number(row[4]) || 0),
      isPinned: toBoolean_(row[5]),
      isAnswered: toBoolean_(row[6]),
      likedByMe: Boolean(likedSet[id])
    });
  }

  return {
    ok: true,
    title: getPublicTitle_(),
    subtitle: getPublicSubtitle_(),
    maxQuestionLength: BOARD_CONFIG.MAX_QUESTION_LENGTH,
    questions: questions
  };
}

/**
 * 새 익명 질문을 시트에 추가합니다.
 */
function addQuestion(classCode, category, content, voterToken) {
  var check = assertClassCode_(classCode);
  if (!check.ok) {
    return check;
  }

  var safeCategory = String(category || '').trim();
  if (BOARD_CONFIG.ALLOWED_CATEGORIES.indexOf(safeCategory) === -1) {
    return { ok: false, error: '올바른 질문 분류를 선택해 주세요.' };
  }

  var trimmedContent = String(content || '').trim();
  if (trimmedContent.length < 2) {
    return { ok: false, error: '질문을 2자 이상 입력해 주세요.' };
  }
  if (trimmedContent.length > BOARD_CONFIG.MAX_QUESTION_LENGTH) {
    return {
      ok: false,
      error: '질문은 최대 ' + BOARD_CONFIG.MAX_QUESTION_LENGTH + '자까지 작성할 수 있습니다.'
    };
  }

  return withScriptLock_(function () {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var qSheet = ensureSheet_(ss, BOARD_CONFIG.QUESTIONS_SHEET, QUESTION_HEADERS);

    var id = 'q-' + Utilities.getUuid().slice(0, 8);
    var createdAt = new Date().toISOString();

    qSheet.appendRow([
      id,
      safeCategory,
      sanitizeForSheet_(trimmedContent),
      createdAt,
      0,
      false,
      false,
      false
    ]);

    return {
      ok: true,
      question: {
        id: id,
        category: safeCategory,
        content: trimmedContent,
        createdAt: createdAt,
        likesCount: 0,
        isPinned: false,
        isAnswered: false,
        likedByMe: false
      }
    };
  });
}

/**
 * 1인당 1회 공감 토글 (Likes 시트 기준 중복 방지 및 집계 동기화).
 */
function toggleLike(classCode, questionId, voterToken) {
  var check = assertClassCode_(classCode);
  if (!check.ok) {
    return check;
  }

  var targetId = String(questionId || '').trim();
  var rawToken = String(voterToken || '').trim();
  if (!targetId || rawToken.length < 8) {
    return { ok: false, error: '유효하지 않은 공감 요청입니다.' };
  }

  var voterHash = hashToken_(rawToken);

  return withScriptLock_(function () {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var qSheet = ensureSheet_(ss, BOARD_CONFIG.QUESTIONS_SHEET, QUESTION_HEADERS);
    var lSheet = ensureSheet_(ss, BOARD_CONFIG.LIKES_SHEET, LIKE_HEADERS);

    var qIndex = findRowIndexById_(qSheet, targetId, QUESTION_HEADERS.length);
    if (qIndex === -1) {
      return { ok: false, error: '해당 질문을 찾을 수 없습니다.' };
    }

    var qRowValues = qSheet.getRange(qIndex, 1, 1, QUESTION_HEADERS.length).getValues()[0];
    if (toBoolean_(qRowValues[7])) {
      return { ok: false, error: '삭제된 질문에는 공감할 수 없습니다.' };
    }

    var likeRows = readDataRows_(lSheet, LIKE_HEADERS.length);
    var existingLikeRow = -1;
    var currentQuestionLikes = 0;

    for (var i = 0; i < likeRows.length; i++) {
      var rId = String(likeRows[i][0] || '');
      var rHash = String(likeRows[i][1] || '');
      if (rId === targetId) {
        currentQuestionLikes++;
        if (rHash === voterHash) {
          existingLikeRow = i + 2; // 헤더 행(1) 다음부터 시작
        }
      }
    }

    var likedByMe = false;
    var nextCount = currentQuestionLikes;

    if (existingLikeRow !== -1) {
      lSheet.deleteRow(existingLikeRow);
      likedByMe = false;
      nextCount = Math.max(0, currentQuestionLikes - 1);
    } else {
      lSheet.appendRow([targetId, voterHash, new Date().toISOString()]);
      likedByMe = true;
      nextCount = currentQuestionLikes + 1;
    }

    qSheet.getRange(qIndex, 5).setValue(nextCount);

    return {
      ok: true,
      questionId: targetId,
      likedByMe: likedByMe,
      likesCount: nextCount
    };
  });
}

/**
 * 교수자 비밀번호를 검증합니다.
 */
function verifyAdminPassword(classCode, adminPassword) {
  var codeCheck = assertClassCode_(classCode);
  if (!codeCheck.ok) {
    return codeCheck;
  }
  return assertAdminPassword_(adminPassword);
}

/**
 * 교수자 전용: 질문 상단 고정 / 해제 토글
 */
function togglePin(classCode, adminPassword, questionId) {
  var auth = assertAdminAccess_(classCode, adminPassword);
  if (!auth.ok) return auth;

  return withScriptLock_(function () {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var qSheet = ensureSheet_(ss, BOARD_CONFIG.QUESTIONS_SHEET, QUESTION_HEADERS);
    var rowIndex = findRowIndexById_(qSheet, String(questionId || ''), QUESTION_HEADERS.length);
    if (rowIndex === -1) {
      return { ok: false, error: '해당 질문을 찾을 수 없습니다.' };
    }

    var current = toBoolean_(qSheet.getRange(rowIndex, 6).getValue());
    var next = !current;
    qSheet.getRange(rowIndex, 6).setValue(next);

    return { ok: true, questionId: String(questionId), isPinned: next };
  });
}

/**
 * 교수자 전용: 답변 완료 / 대기 상태 토글
 */
function toggleAnswered(classCode, adminPassword, questionId) {
  var auth = assertAdminAccess_(classCode, adminPassword);
  if (!auth.ok) return auth;

  return withScriptLock_(function () {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var qSheet = ensureSheet_(ss, BOARD_CONFIG.QUESTIONS_SHEET, QUESTION_HEADERS);
    var rowIndex = findRowIndexById_(qSheet, String(questionId || ''), QUESTION_HEADERS.length);
    if (rowIndex === -1) {
      return { ok: false, error: '해당 질문을 찾을 수 없습니다.' };
    }

    var current = toBoolean_(qSheet.getRange(rowIndex, 7).getValue());
    var next = !current;
    qSheet.getRange(rowIndex, 7).setValue(next);

    return { ok: true, questionId: String(questionId), isAnswered: next };
  });
}

/**
 * 교수자 전용: 질문 삭제 (시트에서 isDeleted=true 처리로 이력 안전 보관)
 */
function deleteQuestion(classCode, adminPassword, questionId) {
  var auth = assertAdminAccess_(classCode, adminPassword);
  if (!auth.ok) return auth;

  return withScriptLock_(function () {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var qSheet = ensureSheet_(ss, BOARD_CONFIG.QUESTIONS_SHEET, QUESTION_HEADERS);
    var rowIndex = findRowIndexById_(qSheet, String(questionId || ''), QUESTION_HEADERS.length);
    if (rowIndex === -1) {
      return { ok: false, error: '해당 질문을 찾을 수 없습니다.' };
    }

    qSheet.getRange(rowIndex, 6).setValue(false);
    qSheet.getRange(rowIndex, 8).setValue(true);

    return { ok: true, questionId: String(questionId) };
  });
}

/* =========================== 내부 유틸리티 함수 =========================== */

function getPublicTitle_() {
  return PropertiesService.getScriptProperties().getProperty('CLASS_TITLE') || BOARD_CONFIG.DEFAULT_TITLE;
}

function getPublicSubtitle_() {
  return PropertiesService.getScriptProperties().getProperty('CLASS_SUBTITLE') || BOARD_CONFIG.DEFAULT_SUBTITLE;
}

function assertClassCode_(inputCode) {
  var expected = PropertiesService.getScriptProperties().getProperty('CLASS_CODE');
  if (!expected) {
    return {
      ok: false,
      error: '수업 입장 코드(CLASS_CODE)가 아직 설정되지 않았습니다. 스크립트 속성에서 먼저 설정해 주세요.'
    };
  }
  var provided = String(inputCode || '').trim();
  if (!safeEqual_(provided, String(expected).trim())) {
    return { ok: false, error: '수업 입장 코드가 일치하지 않습니다.' };
  }
  return { ok: true };
}

function assertAdminPassword_(inputPassword) {
  var expected = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!expected) {
    return {
      ok: false,
      error: '교수자 비밀번호(ADMIN_PASSWORD)가 아직 설정되지 않았습니다. 스크립트 속성에서 먼저 설정해 주세요.'
    };
  }
  var provided = String(inputPassword || '').trim();
  if (!safeEqual_(provided, String(expected).trim())) {
    return { ok: false, error: '교수자 비밀번호가 일치하지 않습니다.' };
  }
  return { ok: true };
}

function assertAdminAccess_(classCode, adminPassword) {
  var codeCheck = assertClassCode_(classCode);
  if (!codeCheck.ok) return codeCheck;
  return assertAdminPassword_(adminPassword);
}

function safeEqual_(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function hashToken_(rawToken) {
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    'class-qna-v1:' + rawToken,
    Utilities.Charset.UTF_8
  );
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var byteVal = (bytes[i] < 0 ? bytes[i] + 256 : bytes[i]).toString(16);
    if (byteVal.length === 1) hex += '0';
    hex += byteVal;
  }
  return hex.slice(0, 32);
}

function sanitizeForSheet_(text) {
  if (/^[=+\\-@\\t\\r]/.test(text)) {
    return "'" + text;
  }
  return text;
}

function stripFormulaPrefix_(text) {
  if (text.length > 1 && text.charAt(0) === "'" && /^[=+\\-@\\t\\r]/.test(text.charAt(1))) {
    return text.slice(1);
  }
  return text;
}

function ensureSheet_(spreadsheet, sheetName, headers) {
  var sheet = spreadsheet.getSheetByName(sheetName);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#EEF2FF');
    headerRange.setFontColor('#312E81');
    sheet.setFrozenRows(1);
    if (sheetName === BOARD_CONFIG.QUESTIONS_SHEET) {
      sheet.setColumnWidth(1, 110);
      sheet.setColumnWidth(2, 80);
      sheet.setColumnWidth(3, 460);
      sheet.setColumnWidth(4, 180);
      sheet.setColumnWidth(5, 90);
      sheet.setColumnWidth(6, 80);
      sheet.setColumnWidth(7, 90);
      sheet.setColumnWidth(8, 80);
    }
  }
  return sheet;
}

function readDataRows_(sheet, colCount) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  return sheet.getRange(2, 1, lastRow - 1, colCount).getValues();
}

function findRowIndexById_(sheet, targetId, colCount) {
  var rows = readDataRows_(sheet, colCount);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || '') === targetId) {
      return i + 2;
    }
  }
  return -1;
}

function normalizeCategory_(value) {
  var str = String(value || '').trim();
  return BOARD_CONFIG.ALLOWED_CATEGORIES.indexOf(str) !== -1 ? str : '기타';
}

function toBoolean_(val) {
  return val === true || String(val).toUpperCase() === 'TRUE';
}

function toIsoString_(val) {
  if (val instanceof Date) return val.toISOString();
  var str = String(val || '');
  var parsed = new Date(str);
  return isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function withScriptLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(BOARD_CONFIG.LOCK_TIMEOUT_MS)) {
    return { ok: false, error: '요청이 많습니다. 잠시 후 다시 시도해 주세요.' };
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}
`;
}

export function generateIndexHtml(config: BoardConfig): string {
  const safeTitle = escapeHtml(config.classTitle.trim() || '수업용 익명 질문 게시판');
  const safeSubtitle = escapeHtml(
    config.classSubtitle.trim() || '수업 중 궁금한 점을 편하게 남겨주세요. 모든 질문은 완전 익명으로 기록됩니다.'
  );
  const safePlaceholder = escapeHtml(
    config.placeholderText.trim() || '수업 중 궁금한 내용을 자유롭게 작성해 주세요.'
  );
  const safeMaxLength = Math.max(100, Math.min(1000, Math.round(config.maxQuestionLength || 400)));

  return `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Noto+Sans+KR:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
      rel="stylesheet"
    />
    <style>
      :root {
        --bg: #f8fafc;
        --surface: #ffffff;
        --border: #e2e8f0;
        --border-strong: #cbd5e1;
        --text: #0f172a;
        --text-secondary: #475569;
        --text-muted: #64748b;
        --primary: #4f46e5;
        --primary-hover: #4338ca;
        --primary-soft: #eef2ff;
        --primary-border: #c7d2fe;
        --success: #059669;
        --danger: #dc2626;
        --danger-soft: #fef2f2;
      }

      * { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        background: var(--bg);
        color: var(--text);
        font-family: "Plus Jakarta Sans", "Noto Sans KR", -apple-system, BlinkMacSystemFont, sans-serif;
        -webkit-font-smoothing: antialiased;
      }

      button, input, textarea, select {
        font-family: inherit;
      }

      button:focus-visible, input:focus-visible, textarea:focus-visible {
        outline: 2px solid var(--primary);
        outline-offset: 2px;
      }

      .hidden { display: none !important; }
      .tabular-nums { font-variant-numeric: tabular-nums; }

      /* 입장 코드 화면 */
      .gate-wrap {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px 16px;
      }
      .gate-card {
        width: 100%;
        max-width: 440px;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 16px;
        padding: 36px 32px;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
      }
      .gate-kicker {
        font-size: 13px;
        font-weight: 600;
        color: var(--primary);
        margin: 0 0 10px 0;
      }
      .gate-title {
        font-size: 24px;
        font-weight: 700;
        line-height: 1.3;
        letter-spacing: -0.02em;
        margin: 0 0 10px 0;
      }
      .gate-subtitle {
        font-size: 14px;
        line-height: 1.6;
        color: var(--text-muted);
        margin: 0 0 28px 0;
      }

      .field-label {
        display: block;
        font-size: 13px;
        font-weight: 600;
        color: var(--text);
        margin-bottom: 8px;
      }
      .text-input, .textarea-input {
        width: 100%;
        border: 1px solid var(--border-strong);
        border-radius: 10px;
        padding: 12px 14px;
        font-size: 15px;
        color: var(--text);
        background: var(--surface);
        transition: border-color 150ms ease, box-shadow 150ms ease;
      }
      .text-input:focus, .textarea-input:focus {
        border-color: var(--primary);
        outline: none;
        box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.12);
      }
      .textarea-input {
        resize: vertical;
        min-height: 124px;
        line-height: 1.6;
      }

      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        white-space: nowrap;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 600;
        padding: 10px 16px;
        border: 1px solid transparent;
        cursor: pointer;
        transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease, transform 100ms ease;
        min-height: 40px;
      }
      .btn:active:not(:disabled) { transform: scale(0.99); }
      .btn:disabled { opacity: 0.55; cursor: not-allowed; }
      .btn-primary {
        background: var(--primary);
        color: #ffffff;
      }
      .btn-primary:hover:not(:disabled) { background: var(--primary-hover); }
      .btn-secondary {
        background: var(--surface);
        color: var(--text-secondary);
        border-color: var(--border);
      }
      .btn-secondary:hover:not(:disabled) {
        background: #f8fafc;
        color: var(--text);
        border-color: var(--border-strong);
      }
      .btn-indigo-soft {
        background: var(--primary-soft);
        color: var(--primary);
        border-color: var(--primary-border);
      }
      .btn-full { width: 100%; min-height: 46px; }
      .btn-sm {
        padding: 6px 10px;
        min-height: 32px;
        font-size: 12px;
        border-radius: 8px;
      }

      .error-msg {
        margin-top: 10px;
        font-size: 13px;
        color: var(--danger);
        line-height: 1.45;
      }

      /* 메인 레이아웃 */
      .app-header {
        background: var(--surface);
        border-bottom: 1px solid var(--border);
      }
      .container {
        width: 100%;
        max-width: 920px;
        margin: 0 auto;
        padding: 0 20px;
      }
      .header-inner {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 18px 0;
        flex-wrap: wrap;
      }
      .board-title {
        font-size: 20px;
        font-weight: 700;
        letter-spacing: -0.02em;
        margin: 0;
      }
      .board-meta {
        font-size: 13px;
        color: var(--text-muted);
        margin: 4px 0 0 0;
      }
      .header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .main-content {
        padding: 28px 0 56px;
      }
      .subtitle-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 20px;
        flex-wrap: wrap;
      }
      .subtitle-text {
        font-size: 14px;
        color: var(--text-secondary);
        line-height: 1.55;
        margin: 0;
      }
      .stats-line {
        font-size: 13px;
        color: var(--text-muted);
        white-space: nowrap;
      }

      /* 검색 및 필터 툴바 */
      .toolbar {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 14px;
        margin-bottom: 20px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .toolbar-top {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      .search-wrap {
        flex: 1;
        min-width: 200px;
        position: relative;
      }
      .search-input {
        width: 100%;
        height: 40px;
        border: 1px solid var(--border);
        border-radius: 9px;
        padding: 0 12px 0 36px;
        font-size: 14px;
        background: #f8fafc;
        color: var(--text);
      }
      .search-input:focus {
        background: var(--surface);
        border-color: var(--primary);
        outline: none;
        box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1);
      }
      .search-icon {
        position: absolute;
        left: 11px;
        top: 50%;
        transform: translateY(-50%);
        color: #94a3b8;
        pointer-events: none;
      }
      .segmented {
        display: inline-flex;
        align-items: center;
        background: #f1f5f9;
        border-radius: 9px;
        padding: 3px;
        gap: 2px;
      }
      .seg-btn {
        border: none;
        background: transparent;
        color: var(--text-secondary);
        font-size: 13px;
        font-weight: 500;
        padding: 6px 12px;
        border-radius: 7px;
        cursor: pointer;
        white-space: nowrap;
        min-height: 32px;
        transition: background-color 140ms ease, color 140ms ease;
      }
      .seg-btn:hover { color: var(--text); }
      .seg-btn.active {
        background: var(--surface);
        color: var(--text);
        font-weight: 600;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
      }
      .toolbar-bottom {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        border-top: 1px solid #f1f5f9;
        padding-top: 12px;
      }

      /* 질문 목록 */
      .question-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .q-card {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 20px;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 20px;
        transition: border-color 150ms ease, background-color 150ms ease;
      }
      .q-card.pinned {
        border-color: var(--primary-border);
        background: #fafaff;
      }
      .q-body { flex: 1; min-width: 0; }
      .q-meta {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 12px;
        color: var(--text-muted);
        margin-bottom: 8px;
      }
      .q-meta-pin { color: var(--primary); font-weight: 600; }
      .q-meta-answered { color: var(--success); font-weight: 600; }
      .q-content {
        margin: 0;
        font-size: 15px;
        line-height: 1.65;
        color: var(--text);
        white-space: pre-wrap;
        word-break: break-word;
      }
      .q-admin-row {
        margin-top: 14px;
        padding-top: 12px;
        border-top: 1px solid #f1f5f9;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .admin-action-btn {
        background: transparent;
        border: 1px solid var(--border);
        border-radius: 8px;
        padding: 5px 10px;
        font-size: 12px;
        font-weight: 500;
        color: var(--text-secondary);
        cursor: pointer;
        white-space: nowrap;
        min-height: 30px;
      }
      .admin-action-btn:hover {
        background: #f8fafc;
        color: var(--text);
        border-color: var(--border-strong);
      }
      .admin-action-btn.active {
        background: var(--primary-soft);
        border-color: var(--primary-border);
        color: var(--primary);
      }
      .admin-action-btn.danger {
        color: var(--danger);
      }
      .admin-action-btn.danger:hover {
        background: var(--danger-soft);
        border-color: #fecaca;
      }

      /* 공감 버튼 */
      .like-btn {
        flex-shrink: 0;
        min-width: 62px;
        min-height: 62px;
        padding: 8px 10px;
        border-radius: 12px;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--text-secondary);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        cursor: pointer;
        transition: all 150ms ease;
      }
      .like-btn:hover:not(:disabled) {
        border-color: var(--primary-border);
        color: var(--primary);
        background: #fafaff;
      }
      .like-btn.liked {
        border-color: var(--primary);
        background: var(--primary-soft);
        color: var(--primary);
      }
      .like-btn:disabled { opacity: 0.6; cursor: wait; }
      .like-count {
        font-family: "JetBrains Mono", monospace;
        font-size: 14px;
        font-weight: 600;
        line-height: 1.2;
      }
      .like-label {
        font-size: 11px;
        font-weight: 500;
      }

      /* 빈 상태 / 스켈레톤 */
      .empty-box {
        background: var(--surface);
        border: 1px dashed var(--border-strong);
        border-radius: 14px;
        padding: 48px 20px;
        text-align: center;
      }
      .empty-title {
        font-size: 16px;
        font-weight: 600;
        margin: 0 0 6px 0;
      }
      .empty-desc {
        font-size: 14px;
        color: var(--text-muted);
        margin: 0 0 18px 0;
      }
      .skeleton {
        height: 102px;
        border-radius: 14px;
        background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
        background-size: 200% 100%;
        animation: shimmer 1.2s infinite;
      }
      @keyframes shimmer {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
      }

      /* 모달 */
      .modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.45);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        z-index: 50;
      }
      .modal-card {
        width: 100%;
        max-width: 520px;
        background: var(--surface);
        border-radius: 16px;
        border: 1px solid var(--border);
        padding: 24px;
        box-shadow: 0 20px 50px rgba(15, 23, 42, 0.14);
      }
      .modal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 18px;
      }
      .modal-title {
        font-size: 18px;
        font-weight: 700;
        margin: 0;
      }
      .modal-close {
        border: none;
        background: transparent;
        color: var(--text-muted);
        font-size: 22px;
        line-height: 1;
        padding: 4px 8px;
        border-radius: 8px;
        cursor: pointer;
      }
      .modal-close:hover { background: #f1f5f9; color: var(--text); }
      .modal-footer {
        margin-top: 18px;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
      }
      .char-counter {
        font-family: "JetBrains Mono", monospace;
        font-size: 12px;
        color: var(--text-muted);
        text-align: right;
        margin-top: 6px;
      }

      .category-group {
        display: flex;
        gap: 8px;
        margin-bottom: 16px;
      }
      .cat-choice {
        flex: 1;
        min-height: 40px;
        border-radius: 10px;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--text-secondary);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
      }
      .cat-choice.selected {
        border-color: var(--primary);
        background: var(--primary-soft);
        color: var(--primary);
      }

      /* 토스트 */
      .toast {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
        background: #0f172a;
        color: #ffffff;
        padding: 11px 18px;
        border-radius: 10px;
        font-size: 13px;
        font-weight: 500;
        z-index: 60;
        box-shadow: 0 10px 25px rgba(15, 23, 42, 0.2);
        max-width: calc(100vw - 32px);
        text-align: center;
      }
      .toast.error { background: #b91c1c; }

      .auto-refresh-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        color: var(--text-muted);
      }

      @media (max-width: 640px) {
        .gate-card { padding: 28px 20px; }
        .q-card { padding: 16px; gap: 14px; }
        .like-btn { min-width: 54px; min-height: 54px; }
        .header-actions { width: 100%; }
        .header-actions .btn-primary { flex: 1; }
      }
    </style>
  </head>
  <body>
    <!-- 1. 수업 입장 코드 화면 -->
    <div id="gateView" class="gate-wrap">
      <div class="gate-card">
        <p class="gate-kicker">수업용 익명 질문 게시판</p>
        <h1 id="gateTitle" class="gate-title">${safeTitle}</h1>
        <p id="gateSubtitle" class="gate-subtitle">${safeSubtitle}</p>

        <form id="entryForm">
          <label for="classCodeInput" class="field-label">수업 입장 코드</label>
          <input
            id="classCodeInput"
            type="text"
            class="text-input"
            placeholder="선생님이 안내한 코드를 입력하세요"
            autocomplete="off"
            required
          />
          <div id="gateError" class="error-msg hidden"></div>
          <div style="margin-top: 16px;">
            <button id="entrySubmitBtn" type="submit" class="btn btn-primary btn-full">
              게시판 입장하기
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- 2. 메인 질문 게시판 -->
    <div id="boardView" class="hidden">
      <header class="app-header">
        <div class="container">
          <div class="header-inner">
            <div>
              <h1 id="boardTitle" class="board-title">${safeTitle}</h1>
              <p id="boardStatusLine" class="board-meta">완전 익명 · 실시간 구글 시트 저장</p>
            </div>
            <div class="header-actions">
              <button id="refreshBtn" type="button" class="btn btn-secondary">새로고침</button>
              <button id="adminToggleBtn" type="button" class="btn btn-secondary">교수자 모드</button>
              <button id="openAskBtn" type="button" class="btn btn-primary">질문 올리기</button>
            </div>
          </div>
        </div>
      </header>

      <main class="main-content">
        <div class="container">
          <div class="subtitle-bar">
            <p id="boardSubtitle" class="subtitle-text">${safeSubtitle}</p>
            <div id="statsLine" class="stats-line tabular-nums">질문 0 · 답변 완료 0</div>
          </div>

          <section class="toolbar" aria-label="질문 검색 및 필터">
            <div class="toolbar-top">
              <div class="search-wrap">
                <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input id="searchInput" type="search" class="search-input" placeholder="질문 키워드 검색..." />
              </div>

              <div class="segmented" role="group" aria-label="정렬">
                <button type="button" class="seg-btn active" data-sort="popular">인기순</button>
                <button type="button" class="seg-btn" data-sort="latest">최신순</button>
              </div>
            </div>

            <div class="toolbar-bottom">
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <div class="segmented" role="group" aria-label="분류 필터">
                  <button type="button" class="seg-btn active" data-cat="전체">전체</button>
                  <button type="button" class="seg-btn" data-cat="개념">개념</button>
                  <button type="button" class="seg-btn" data-cat="과제">과제</button>
                  <button type="button" class="seg-btn" data-cat="기타">기타</button>
                </div>

                <div class="segmented" role="group" aria-label="답변 상태 필터">
                  <button type="button" class="seg-btn active" data-status="all">전체 상태</button>
                  <button type="button" class="seg-btn" data-status="pending">답변 대기</button>
                  <button type="button" class="seg-btn" data-status="answered">답변 완료</button>
                </div>
              </div>

              <label class="auto-refresh-row">
                <input id="autoRefreshChk" type="checkbox" />
                <span>30초마다 자동 새로고침</span>
              </label>
            </div>
          </section>

          <div id="questionList" class="question-list"></div>
        </div>
      </main>
    </div>

    <!-- 3. 질문 작성 모달 -->
    <div id="askModal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="askModalTitle">
      <div class="modal-card">
        <div class="modal-header">
          <h2 id="askModalTitle" class="modal-title">익명 질문 남기기</h2>
          <button id="closeAskBtn" type="button" class="modal-close" aria-label="닫기">&times;</button>
        </div>

        <form id="askForm">
          <label class="field-label">질문 분류</label>
          <div class="category-group" id="askCategoryGroup">
            <button type="button" class="cat-choice selected" data-value="개념">개념</button>
            <button type="button" class="cat-choice" data-value="과제">과제</button>
            <button type="button" class="cat-choice" data-value="기타">기타</button>
          </div>

          <label for="askContent" class="field-label">질문 내용 (완전 익명)</label>
          <textarea
            id="askContent"
            class="textarea-input"
            maxlength="${safeMaxLength}"
            placeholder="${safePlaceholder}"
            required
          ></textarea>
          <div id="charCounter" class="char-counter tabular-nums">0 / ${safeMaxLength}</div>
          <div id="askError" class="error-msg hidden"></div>

          <div class="modal-footer">
            <button id="cancelAskBtn" type="button" class="btn btn-secondary">취소</button>
            <button id="submitAskBtn" type="submit" class="btn btn-primary">등록하기</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 4. 교수자 비밀번호 모달 -->
    <div id="adminModal" class="modal-backdrop hidden" role="dialog" aria-modal="true" aria-labelledby="adminModalTitle">
      <div class="modal-card" style="max-width:400px;">
        <div class="modal-header">
          <h2 id="adminModalTitle" class="modal-title">교수자 모드 인증</h2>
          <button id="closeAdminBtn" type="button" class="modal-close" aria-label="닫기">&times;</button>
        </div>

        <form id="adminForm">
          <label for="adminPassInput" class="field-label">교수자 비밀번호</label>
          <input
            id="adminPassInput"
            type="password"
            class="text-input"
            placeholder="비밀번호를 입력하세요"
            autocomplete="off"
            required
          />
          <div id="adminError" class="error-msg hidden"></div>

          <div class="modal-footer">
            <button id="cancelAdminBtn" type="button" class="btn btn-secondary">취소</button>
            <button id="submitAdminBtn" type="submit" class="btn btn-primary">인증하기</button>
          </div>
        </form>
      </div>
    </div>

    <div id="toast" class="toast hidden" role="status" aria-live="polite"></div>

    <script>
      (function () {
        var VOTER_KEY = 'class_qna_voter_token_v1';
        var state = {
          classCode: '',
          adminPassword: '',
          isAdmin: false,
          maxQuestionLength: ${safeMaxLength},
          questions: [],
          sortMode: 'popular',
          categoryFilter: '전체',
          statusFilter: 'all',
          searchQuery: '',
          selectedAskCategory: '개념',
          pendingLikeIds: {},
          confirmDeleteId: '',
          autoRefreshTimer: null
        };

        var el = {
          gateView: document.getElementById('gateView'),
          gateTitle: document.getElementById('gateTitle'),
          gateSubtitle: document.getElementById('gateSubtitle'),
          entryForm: document.getElementById('entryForm'),
          classCodeInput: document.getElementById('classCodeInput'),
          gateError: document.getElementById('gateError'),
          entrySubmitBtn: document.getElementById('entrySubmitBtn'),

          boardView: document.getElementById('boardView'),
          boardTitle: document.getElementById('boardTitle'),
          boardSubtitle: document.getElementById('boardSubtitle'),
          boardStatusLine: document.getElementById('boardStatusLine'),
          statsLine: document.getElementById('statsLine'),
          refreshBtn: document.getElementById('refreshBtn'),
          adminToggleBtn: document.getElementById('adminToggleBtn'),
          openAskBtn: document.getElementById('openAskBtn'),
          searchInput: document.getElementById('searchInput'),
          autoRefreshChk: document.getElementById('autoRefreshChk'),
          questionList: document.getElementById('questionList'),

          askModal: document.getElementById('askModal'),
          closeAskBtn: document.getElementById('closeAskBtn'),
          cancelAskBtn: document.getElementById('cancelAskBtn'),
          askForm: document.getElementById('askForm'),
          askCategoryGroup: document.getElementById('askCategoryGroup'),
          askContent: document.getElementById('askContent'),
          charCounter: document.getElementById('charCounter'),
          askError: document.getElementById('askError'),
          submitAskBtn: document.getElementById('submitAskBtn'),

          adminModal: document.getElementById('adminModal'),
          closeAdminBtn: document.getElementById('closeAdminBtn'),
          cancelAdminBtn: document.getElementById('cancelAdminBtn'),
          adminForm: document.getElementById('adminForm'),
          adminPassInput: document.getElementById('adminPassInput'),
          adminError: document.getElementById('adminError'),
          submitAdminBtn: document.getElementById('submitAdminBtn'),

          toast: document.getElementById('toast')
        };

        var toastTimer = null;
        function showToast(text, isError) {
          el.toast.textContent = text;
          el.toast.classList.toggle('error', Boolean(isError));
          el.toast.classList.remove('hidden');
          if (toastTimer) clearTimeout(toastTimer);
          toastTimer = setTimeout(function () {
            el.toast.classList.add('hidden');
          }, 2600);
        }

        function getVoterToken() {
          try {
            var token = localStorage.getItem(VOTER_KEY);
            if (!token || token.length < 16) {
              token = 'v_' + Math.random().toString(36).slice(2) + '_' + Date.now().toString(36);
              localStorage.setItem(VOTER_KEY, token);
            }
            return token;
          } catch (e) {
            if (!window.__tempVoterToken) {
              window.__tempVoterToken = 'v_' + Math.random().toString(36).slice(2) + '_' + Date.now().toString(36);
            }
            return window.__tempVoterToken;
          }
        }

        function formatRelativeTime(iso) {
          var date = new Date(iso);
          if (isNaN(date.getTime())) return '';
          var diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
          if (diffSec < 60) return '방금 전';
          var diffMin = Math.floor(diffSec / 60);
          if (diffMin < 60) return diffMin + '분 전';
          var diffHr = Math.floor(diffMin / 60);
          if (diffHr < 24) return diffHr + '시간 전';
          return (date.getMonth() + 1) + '월 ' + date.getDate() + '일';
        }

        function loadPublicMeta() {
          if (typeof google === 'undefined' || !google.script) return;
          google.script.run
            .withSuccessHandler(function (res) {
              if (!res || !res.ok) return;
              if (res.title) {
                el.gateTitle.textContent = res.title;
                el.boardTitle.textContent = res.title;
                document.title = res.title;
              }
              if (res.subtitle) {
                el.gateSubtitle.textContent = res.subtitle;
                el.boardSubtitle.textContent = res.subtitle;
              }
              if (!res.configured) {
                el.gateError.textContent = '아직 스크립트 속성(CLASS_CODE, ADMIN_PASSWORD)이 설정되지 않았습니다.';
                el.gateError.classList.remove('hidden');
              }
            })
            .getPublicMeta();
        }

        function renderSkeletons() {
          el.questionList.textContent = '';
          for (var i = 0; i < 3; i++) {
            var sk = document.createElement('div');
            sk.className = 'skeleton';
            el.questionList.appendChild(sk);
          }
        }

        function loadBoardData(showLoading) {
          if (showLoading) renderSkeletons();
          google.script.run
            .withSuccessHandler(function (res) {
              if (!res || !res.ok) {
                showToast((res && res.error) || '질문을 불러오지 못했습니다.', true);
                return;
              }
              state.questions = Array.isArray(res.questions) ? res.questions : [];
              if (res.title) el.boardTitle.textContent = res.title;
              if (res.subtitle) el.boardSubtitle.textContent = res.subtitle;
              if (res.maxQuestionLength) {
                state.maxQuestionLength = res.maxQuestionLength;
                el.askContent.maxLength = res.maxQuestionLength;
                updateCharCount();
              }
              renderQuestions();
            })
            .withFailureHandler(function () {
              showToast('서버 통신 중 오류가 발생했습니다.', true);
              renderQuestions();
            })
            .getBoardData(state.classCode, getVoterToken());
        }

        function getFilteredQuestions() {
          var q = state.searchQuery.trim().toLowerCase();
          var list = state.questions.filter(function (item) {
            if (state.categoryFilter !== '전체' && item.category !== state.categoryFilter) return false;
            if (state.statusFilter === 'pending' && item.isAnswered) return false;
            if (state.statusFilter === 'answered' && !item.isAnswered) return false;
            if (q && item.content.toLowerCase().indexOf(q) === -1 && item.category.toLowerCase().indexOf(q) === -1) {
              return false;
            }
            return true;
          });

          list.sort(function (a, b) {
            if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
            if (state.sortMode === 'popular') {
              if (b.likesCount !== a.likesCount) return b.likesCount - a.likesCount;
            }
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          });
          return list;
        }

        function renderQuestions() {
          var total = state.questions.length;
          var answeredCount = state.questions.filter(function (item) { return item.isAnswered; }).length;
          el.statsLine.textContent = '질문 ' + total + ' · 답변 완료 ' + answeredCount;

          var visible = getFilteredQuestions();
          el.questionList.textContent = '';

          if (visible.length === 0) {
            var empty = document.createElement('div');
            empty.className = 'empty-box';
            var title = document.createElement('p');
            title.className = 'empty-title';
            title.textContent = total === 0 ? '아직 등록된 질문이 없습니다' : '조건에 맞는 질문이 없습니다';
            var desc = document.createElement('p');
            desc.className = 'empty-desc';
            desc.textContent = total === 0
              ? '첫 번째 익명 질문을 남겨 수업을 함께 만들어 보세요.'
              : '검색어나 필터 조건을 바꿔서 다시 확인해 보세요.';
            empty.appendChild(title);
            empty.appendChild(desc);

            if (total === 0) {
              var btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'btn btn-primary';
              btn.textContent = '첫 질문 올리기';
              btn.addEventListener('click', openAskModal);
              empty.appendChild(btn);
            }
            el.questionList.appendChild(empty);
            return;
          }

          visible.forEach(function (item) {
            var card = document.createElement('article');
            card.className = 'q-card' + (item.isPinned ? ' pinned' : '');

            var body = document.createElement('div');
            body.className = 'q-body';

            var meta = document.createElement('div');
            meta.className = 'q-meta';

            var parts = [];
            if (item.isPinned) parts.push({ text: '상단 고정', cls: 'q-meta-pin' });
            parts.push({ text: item.category, cls: '' });
            parts.push({ text: formatRelativeTime(item.createdAt), cls: '' });
            if (item.isAnswered) parts.push({ text: '답변 완료', cls: 'q-meta-answered' });

            parts.forEach(function (part, idx) {
              if (idx > 0) {
                var dot = document.createElement('span');
                dot.textContent = '·';
                dot.setAttribute('aria-hidden', 'true');
                meta.appendChild(dot);
              }
              var span = document.createElement('span');
              if (part.cls) span.className = part.cls;
              span.textContent = part.text;
              meta.appendChild(span);
            });

            var content = document.createElement('p');
            content.className = 'q-content';
            content.textContent = item.content;

            body.appendChild(meta);
            body.appendChild(content);

            if (state.isAdmin) {
              var adminRow = document.createElement('div');
              adminRow.className = 'q-admin-row';

              var pinBtn = document.createElement('button');
              pinBtn.type = 'button';
              pinBtn.className = 'admin-action-btn' + (item.isPinned ? ' active' : '');
              pinBtn.textContent = item.isPinned ? '고정 해제' : '상단 고정';
              pinBtn.addEventListener('click', function () { handleTogglePin(item.id); });

              var ansBtn = document.createElement('button');
              ansBtn.type = 'button';
              ansBtn.className = 'admin-action-btn' + (item.isAnswered ? ' active' : '');
              ansBtn.textContent = item.isAnswered ? '대기로 변경' : '답변 완료';
              ansBtn.addEventListener('click', function () { handleToggleAnswered(item.id); });

              adminRow.appendChild(pinBtn);
              adminRow.appendChild(ansBtn);

              if (state.confirmDeleteId === item.id) {
                var confirmBtn = document.createElement('button');
                confirmBtn.type = 'button';
                confirmBtn.className = 'admin-action-btn danger';
                confirmBtn.textContent = '삭제 확인';
                confirmBtn.addEventListener('click', function () { handleDelete(item.id); });

                var cancelDelBtn = document.createElement('button');
                cancelDelBtn.type = 'button';
                cancelDelBtn.className = 'admin-action-btn';
                cancelDelBtn.textContent = '취소';
                cancelDelBtn.addEventListener('click', function () {
                  state.confirmDeleteId = '';
                  renderQuestions();
                });

                adminRow.appendChild(confirmBtn);
                adminRow.appendChild(cancelDelBtn);
              } else {
                var delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'admin-action-btn danger';
                delBtn.textContent = '삭제';
                delBtn.addEventListener('click', function () {
                  state.confirmDeleteId = item.id;
                  renderQuestions();
                });
                adminRow.appendChild(delBtn);
              }

              body.appendChild(adminRow);
            }

            var likeBtn = document.createElement('button');
            likeBtn.type = 'button';
            likeBtn.className = 'like-btn' + (item.likedByMe ? ' liked' : '');
            likeBtn.disabled = Boolean(state.pendingLikeIds[item.id]);
            likeBtn.setAttribute('aria-pressed', item.likedByMe ? 'true' : 'false');
            likeBtn.addEventListener('click', function () { handleToggleLike(item.id); });

            var countSpan = document.createElement('span');
            countSpan.className = 'like-count tabular-nums';
            countSpan.textContent = String(item.likesCount);

            var labelSpan = document.createElement('span');
            labelSpan.className = 'like-label';
            labelSpan.textContent = item.likedByMe ? '공감됨' : '공감';

            likeBtn.appendChild(countSpan);
            likeBtn.appendChild(labelSpan);

            card.appendChild(body);
            card.appendChild(likeBtn);
            el.questionList.appendChild(card);
          });
        }

        function handleToggleLike(questionId) {
          if (state.pendingLikeIds[questionId]) return;
          var target = state.questions.find(function (q) { return q.id === questionId; });
          if (!target) return;

          var prevLiked = target.likedByMe;
          var prevCount = target.likesCount;
          target.likedByMe = !prevLiked;
          target.likesCount = Math.max(0, prevCount + (target.likedByMe ? 1 : -1));
          state.pendingLikeIds[questionId] = true;
          renderQuestions();

          google.script.run
            .withSuccessHandler(function (res) {
              delete state.pendingLikeIds[questionId];
              if (!res || !res.ok) {
                target.likedByMe = prevLiked;
                target.likesCount = prevCount;
                showToast((res && res.error) || '공감 처리에 실패했습니다.', true);
              } else {
                target.likedByMe = res.likedByMe;
                target.likesCount = res.likesCount;
              }
              renderQuestions();
            })
            .withFailureHandler(function () {
              delete state.pendingLikeIds[questionId];
              target.likedByMe = prevLiked;
              target.likesCount = prevCount;
              showToast('네트워크 오류로 공감 처리에 실패했습니다.', true);
              renderQuestions();
            })
            .toggleLike(state.classCode, questionId, getVoterToken());
        }

        function handleTogglePin(questionId) {
          google.script.run
            .withSuccessHandler(function (res) {
              if (!res || !res.ok) {
                showToast((res && res.error) || '고정 상태 변경 실패', true);
                return;
              }
              var target = state.questions.find(function (q) { return q.id === questionId; });
              if (target) target.isPinned = res.isPinned;
              showToast(res.isPinned ? '질문을 상단에 고정했습니다.' : '질문 고정을 해제했습니다.');
              renderQuestions();
            })
            .togglePin(state.classCode, state.adminPassword, questionId);
        }

        function handleToggleAnswered(questionId) {
          google.script.run
            .withSuccessHandler(function (res) {
              if (!res || !res.ok) {
                showToast((res && res.error) || '답변 상태 변경 실패', true);
                return;
              }
              var target = state.questions.find(function (q) { return q.id === questionId; });
              if (target) target.isAnswered = res.isAnswered;
              showToast(res.isAnswered ? '답변 완료로 표시했습니다.' : '답변 대기로 변경했습니다.');
              renderQuestions();
            })
            .toggleAnswered(state.classCode, state.adminPassword, questionId);
        }

        function handleDelete(questionId) {
          google.script.run
            .withSuccessHandler(function (res) {
              if (!res || !res.ok) {
                showToast((res && res.error) || '질문 삭제 실패', true);
                return;
              }
              state.questions = state.questions.filter(function (q) { return q.id !== questionId; });
              state.confirmDeleteId = '';
              showToast('질문을 삭제했습니다.');
              renderQuestions();
            })
            .deleteQuestion(state.classCode, state.adminPassword, questionId);
        }

        function openAskModal() {
          el.askError.classList.add('hidden');
          el.askModal.classList.remove('hidden');
          el.askContent.focus();
        }
        function closeAskModal() {
          el.askModal.classList.add('hidden');
        }
        function updateCharCount() {
          el.charCounter.textContent = el.askContent.value.length + ' / ' + state.maxQuestionLength;
        }

        function updateAdminUI() {
          el.adminToggleBtn.textContent = state.isAdmin ? '교수자 모드 종료' : '교수자 모드';
          el.adminToggleBtn.classList.toggle('btn-indigo-soft', state.isAdmin);
          el.adminToggleBtn.classList.toggle('btn-secondary', !state.isAdmin);
          el.boardStatusLine.textContent = state.isAdmin
            ? '교수자 관리 모드 활성 · 고정·답변 완료·삭제 가능'
            : '완전 익명 · 실시간 구글 시트 저장';
        }

        // 이벤트 바인딩
        el.entryForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var code = el.classCodeInput.value.trim();
          if (!code) return;
          el.gateError.classList.add('hidden');
          el.entrySubmitBtn.disabled = true;
          el.entrySubmitBtn.textContent = '확인 중...';

          google.script.run
            .withSuccessHandler(function (res) {
              el.entrySubmitBtn.disabled = false;
              el.entrySubmitBtn.textContent = '게시판 입장하기';
              if (!res || !res.ok) {
                el.gateError.textContent = (res && res.error) || '입장 코드를 확인해 주세요.';
                el.gateError.classList.remove('hidden');
                return;
              }
              state.classCode = code;
              el.gateView.classList.add('hidden');
              el.boardView.classList.remove('hidden');
              loadBoardData(true);
            })
            .withFailureHandler(function () {
              el.entrySubmitBtn.disabled = false;
              el.entrySubmitBtn.textContent = '게시판 입장하기';
              el.gateError.textContent = '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
              el.gateError.classList.remove('hidden');
            })
            .verifyClassCode(code);
        });

        el.refreshBtn.addEventListener('click', function () {
          loadBoardData(false);
          showToast('최신 질문을 불러왔습니다.');
        });
        el.openAskBtn.addEventListener('click', openAskModal);
        el.closeAskBtn.addEventListener('click', closeAskModal);
        el.cancelAskBtn.addEventListener('click', closeAskModal);
        el.askContent.addEventListener('input', updateCharCount);

        el.askCategoryGroup.addEventListener('click', function (e) {
          var btn = e.target.closest('.cat-choice');
          if (!btn) return;
          state.selectedAskCategory = btn.dataset.value;
          Array.prototype.forEach.call(el.askCategoryGroup.querySelectorAll('.cat-choice'), function (b) {
            b.classList.toggle('selected', b === btn);
          });
        });

        el.askForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var content = el.askContent.value.trim();
          if (content.length < 2) {
            el.askError.textContent = '질문을 2자 이상 입력해 주세요.';
            el.askError.classList.remove('hidden');
            return;
          }
          el.askError.classList.add('hidden');
          el.submitAskBtn.disabled = true;
          el.submitAskBtn.textContent = '등록 중...';

          google.script.run
            .withSuccessHandler(function (res) {
              el.submitAskBtn.disabled = false;
              el.submitAskBtn.textContent = '등록하기';
              if (!res || !res.ok) {
                el.askError.textContent = (res && res.error) || '질문 등록에 실패했습니다.';
                el.askError.classList.remove('hidden');
                return;
              }
              state.questions.unshift(res.question);
              el.askContent.value = '';
              updateCharCount();
              closeAskModal();
              renderQuestions();
              showToast('익명 질문이 등록되었습니다.');
            })
            .withFailureHandler(function () {
              el.submitAskBtn.disabled = false;
              el.submitAskBtn.textContent = '등록하기';
              el.askError.textContent = '서버 오류로 등록하지 못했습니다.';
              el.askError.classList.remove('hidden');
            })
            .addQuestion(state.classCode, state.selectedAskCategory, content, getVoterToken());
        });

        el.adminToggleBtn.addEventListener('click', function () {
          if (state.isAdmin) {
            state.isAdmin = false;
            state.adminPassword = '';
            state.confirmDeleteId = '';
            updateAdminUI();
            renderQuestions();
            showToast('교수자 모드를 종료했습니다.');
            return;
          }
          el.adminError.classList.add('hidden');
          el.adminPassInput.value = '';
          el.adminModal.classList.remove('hidden');
          el.adminPassInput.focus();
        });

        function closeAdminModal() {
          el.adminModal.classList.add('hidden');
        }
        el.closeAdminBtn.addEventListener('click', closeAdminModal);
        el.cancelAdminBtn.addEventListener('click', closeAdminModal);

        el.adminForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var pw = el.adminPassInput.value.trim();
          if (!pw) return;
          el.submitAdminBtn.disabled = true;
          el.submitAdminBtn.textContent = '확인 중...';

          google.script.run
            .withSuccessHandler(function (res) {
              el.submitAdminBtn.disabled = false;
              el.submitAdminBtn.textContent = '인증하기';
              if (!res || !res.ok) {
                el.adminError.textContent = (res && res.error) || '비밀번호가 일치하지 않습니다.';
                el.adminError.classList.remove('hidden');
                return;
              }
              state.isAdmin = true;
              state.adminPassword = pw;
              closeAdminModal();
              updateAdminUI();
              renderQuestions();
              showToast('교수자 모드가 활성화되었습니다.');
            })
            .withFailureHandler(function () {
              el.submitAdminBtn.disabled = false;
              el.submitAdminBtn.textContent = '인증하기';
              el.adminError.textContent = '서버 연결 오류입니다.';
              el.adminError.classList.remove('hidden');
            })
            .verifyAdminPassword(state.classCode, pw);
        });

        el.searchInput.addEventListener('input', function () {
          state.searchQuery = el.searchInput.value;
          renderQuestions();
        });

        document.addEventListener('click', function (e) {
          var sortBtn = e.target.closest('[data-sort]');
          if (sortBtn) {
            state.sortMode = sortBtn.dataset.sort;
            document.querySelectorAll('[data-sort]').forEach(function (b) {
              b.classList.toggle('active', b === sortBtn);
            });
            renderQuestions();
            return;
          }
          var catBtn = e.target.closest('[data-cat]');
          if (catBtn) {
            state.categoryFilter = catBtn.dataset.cat;
            document.querySelectorAll('[data-cat]').forEach(function (b) {
              b.classList.toggle('active', b === catBtn);
            });
            renderQuestions();
            return;
          }
          var statusBtn = e.target.closest('[data-status]');
          if (statusBtn) {
            state.statusFilter = statusBtn.dataset.status;
            document.querySelectorAll('[data-status]').forEach(function (b) {
              b.classList.toggle('active', b === statusBtn);
            });
            renderQuestions();
          }
        });

        el.autoRefreshChk.addEventListener('change', function () {
          if (state.autoRefreshTimer) {
            clearInterval(state.autoRefreshTimer);
            state.autoRefreshTimer = null;
          }
          if (el.autoRefreshChk.checked) {
            state.autoRefreshTimer = setInterval(function () {
              if (state.classCode && !state.confirmDeleteId) {
                loadBoardData(false);
              }
            }, 30000);
          }
        });

        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            closeAskModal();
            closeAdminModal();
          }
        });

        loadPublicMeta();
      })();
    </script>
  </body>
</html>
`;
}
