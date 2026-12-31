/**
 * 아르스킨 일일보고 웹앱 백엔드 (Google Apps Script)
 * - 이 스크립트를 "아르스킨 일일보고 시트"에 바인딩(확장 프로그램 > Apps Script)해서 붙여넣고
 *   배포 > 새 배포 > 웹 앱 / 실행: 나 / 액세스: 모든 사용자 로 배포한 뒤 URL을 config.js 에 넣는다.
 * - 데이터는 월별 탭("2026-11")에 한 행 = 한 항목으로 저장된다.
 *   id | 날짜 | 구분 | 열 | 상태 | 내용 | 시작 | 종료 | 수정시각
 */
// 사람별 일일보고 시트(허용 목록). 웹앱은 이름(who)만 보내고, 여기 없는 이름은 거부한다.
var REPORT_SHEETS = {
  '박선희': '1uQzBVCdV0h840CFLDAbAXP2riNBSM7iuw0MjmdGgrtQ',
  '전성환': '1wx4ttcTh2Wro7xjFLIss6wcEqkAWouM1FYYnuiGIltw',
  '양욱정': '1h4kk5Q8EIOrm8T9Gfsb5dSa-xuw6o7usf_K0vLKR1SQ',
  '공통': '1i4kLJttpdo0uQwdUspIDgMBcVdkojFEAJp7lDrUmMMU', // 공유 캘린더(구분=일정)·공통 업무
  '원장님': '1P3QPPH6vb7ZuEfiZ0F2UeZxppuGFnlkAZoLWlTpvdnM', // 원장님 워크시트 (월~토)
};
var CALENDAR_SS_ID = '1onONNURdaBteNOeEP4VGANBYLQHlipe451M4rnKqBLo';
var CALENDAR_TAB = '컨텐츠 캘린더';
// 인증: 비밀값은 코드에 두지 않고 스크립트 속성(프로젝트 설정 → 스크립트 속성)에서만 읽는다.
//   ACCESS_CODES      = {"사람별코드":"이름", ...}  (JSON)
//   REVENUE_VIEW_KEY  = 매출표 비밀번호
// 속성이 없으면 모든 요청을 거부한다(실패 시 차단).
// 외부 AI 검수용 임시 코드: 코드 원문은 저장소에 두지 않고 SHA-256 해시만 둔다. 관리자 화면 전체를 '읽기만' 할 수 있고,
// 만료 시각이 지나거나 ?action=auditEnd 로 종료하면(스크립트 속성 AUDIT_REVOKED) 더는 통하지 않는다.
var AUDIT_ = { hash: '0d73290891ab0de047d0648c67c1d95f72a7df0133a632f34e04992f195f4fdc', until: '2026-12-11T15:00:00Z' }; // 3차 검수용(1주일, 12-12 00:00 KST 만료). 접근은 공통 시트 auditLog 탭에 기록
function isAudit_(code) {
  if (!code || !AUDIT_.hash || new Date() > new Date(AUDIT_.until)) return false;
  if (PropertiesService.getScriptProperties().getProperty('AUDIT_REVOKED') === AUDIT_.hash) return false;
  var hex = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(code), Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  return hex === AUDIT_.hash;
}
// 검수 코드로 들어온 요청을 공통 시트 auditLog 탭에 남긴다(실패해도 요청은 계속)
function auditLog_(kind, action, op) {
  try {
    var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('auditLog');
    if (!sh) { sh = ss.insertSheet('auditLog'); sh.getRange('A:D').setNumberFormat('@'); sh.appendRow(['시각(KST)', '방식', 'action', 'op']); sh.setFrozenRows(1); }
    sh.appendRow([Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), kind, String(action || '').slice(0, 40), String(op || '').slice(0, 40)]);
  } catch (e) {}
}
// 한 요청 안에서 같은 코드를 여러 번 확인하므로(권한·범위 검사) 스크립트 속성 읽기를 한 번으로 줄인다. 전역은 요청마다 새로 시작된다.
var MEMBER_MEMO_ = {};
function memberFor_(code) { var k = '#' + String(code || ''); if (!Object.prototype.hasOwnProperty.call(MEMBER_MEMO_, k)) MEMBER_MEMO_[k] = memberLookup_(code); return MEMBER_MEMO_[k]; }
function memberLookup_(code) {
  if (isAudit_(code)) return ADMIN; // 읽기 전용(쓰기는 doPost_ 에서 막음)
  var raw = PropertiesService.getScriptProperties().getProperty('ACCESS_CODES');
  if (!raw || !code) return '';
  try { var map = JSON.parse(raw); return Object.prototype.hasOwnProperty.call(map, code) ? String(map[code]) : ''; } catch (e) { return ''; }
}
var HEADER = ['id', '날짜', '구분', '열', '상태', '내용', '시작', '종료', '수정시각', '생성일', '완료일', '원본id', '순서'];
var NCOL = HEADER.length;
function todayKst_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd'); }

function doGet(e) { try { return doGet_(e); } catch (err) { return json({ error: String(err.message || err) }); } }
function doGet_(e) {
  var p = e.parameter || {};
  if (p.action === 'sbCheck') { var SP = PropertiesService.getScriptProperties(); return json({ key: !!sbKey_(), synced: SP.getProperty('SB_SYNCED') || '', err: SP.getProperty('SB_ERR') || '' }); } // Supabase 연결 점검(값 없이 상태만)
  if (!memberFor_(p.code)) return json({ error: 'unauthorized' });
  if (isAudit_(p.code)) { // 검수 코드: 종료 요청, 부수효과 있는 조회 막기
    auditLog_('GET', p.action || ('rows:' + (p.who || '')), '');
    if (p.action === 'auditEnd') { PropertiesService.getScriptProperties().setProperty('AUDIT_REVOKED', AUDIT_.hash); return json({ ok: true, message: '검수용 코드를 종료했습니다. 이제 이 코드로는 접속할 수 없습니다.' }); }
    if (p.action === 'jandiTest') return json({ error: '검수용 코드는 읽기 전용입니다' });
    p.fresh = '0'; // 새로고침 수집(블로그·Instagram 쓰기) 없이 읽기만
  }
  if (revenueOnly_(memberFor_(p.code))) { // 매출표만 허용된 계정: 다른 데이터는 읽지 못함
    if (p.action === 'boot') return json({ me: memberFor_(p.code), admin: false, revenueOnly: true, deny: denyFor_(memberFor_(p.code)), holidays: holidays_(false), tags: [], deletedTags: [], leaves: [], staff: [], tasks: [] });
    if (p.action !== 'ping') return json({ error: '매출표 전용 계정입니다' });
  }
  if (p.action === 'multi') { // 여러 조회를 한 번에(요청 수·서버 기동 시간을 줄여 빠르게). q = [{action|who,from,to...}, ...] 최대 8개
    var qs; try { qs = JSON.parse(p.q || '[]'); } catch (err) { qs = null; }
    if (!Array.isArray(qs) || qs.length > 8) return json({ error: '요청 형식을 확인해 주세요' });
    return json({ results: qs.map(function (q) {
      var sub = {}; Object.keys(q || {}).forEach(function (k) { sub[k] = String(q[k]); }); sub.code = p.code; if (sub.who == null && p.who != null) sub.who = p.who;
      if (sub.action === 'multi' || sub.action === 'auditEnd' || sub.action === 'jandiTest') return { error: '함께 보낼 수 없는 요청입니다' };
      try { return JSON.parse(doGet_({ parameter: sub }).getContent()); } catch (err) { return { error: String(err.message || err) }; }
    }) });
  }
  if (p.action === 'ping') return json({ v: 28, auth: 'code', content: true, instagram: true, revenue: true }); // 웹앱이 사람별 시트 지원 여부를 확인
  if (p.action === 'content') { try { return json(contentData(p.fresh === '1', memberFor_(p.code))); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'calendar') { var cg = calendarGrid(); sbSnapPut_('calendar', { grid: cg }); return json({ grid: cg }); }
  if (p.action === 'igAll') return json(igAll_());
  if (p.action === 'igMedia') { try { return json(igMedia_(p.media)); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'director') { try { return json({ tasks: directorList_(), me: memberFor_(p.code) }); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'trash') { try { if (readScope_(memberFor_(p.code), p.code, p.who) !== 'all') return json({ error: '권한이 없습니다' }); return json({ rows: trashList_(p.who) }); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'reelsPlan') { try { return json({ items: reelsPlan_() }); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'leaves') { try { return json({ leaves: leaveVisible_(memberFor_(p.code)) }); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'hospitalLeaves') { try { return json(hospitalLeaves_(memberFor_(p.code), isAudit_(p.code))); } catch (err) { return json({ error: err.message }); } } // 연월차 캘린더: 전 직원 일정(날짜·이름·종류)
  if (p.action === 'jandiTest') { return json(jandiSend_('✅ 아르스킨 대시보드 잔디 연결 시험', (memberFor_(p.code) || '') + '님이 연결을 시험했습니다.')); }
  if (p.action === 'boot') { // 첫 화면에 필요한 작은 데이터들을 한 번에 (요청 수를 줄여 빠르게)
    try { var me = memberFor_(p.code), adm = me === ADMIN; if (!isAudit_(p.code)) try { xsPermMigrate_(); } catch (e) {} // 오버타임·오프표 권한을 권한표로(처음 한 번)
      return json({ sv: SERVER_VERSION, me: me, admin: adm, deny: adm ? [] : denyFor_(me), ro: roFor_(me), staff: staffList_(), perms: adm ? permsView_() : undefined, permsV: adm ? PERMS_V : undefined, permsRo: adm ? roAll_() : undefined, members: adm ? memberNames_() : undefined, holidays: holidays_(false), tags: tagList_(), deletedTags: tagTrashList_(), leaves: leaveVisible_(memberFor_(p.code)), tasks: directorList_(), cards: cardsAll_(), prefs: prefsGet_(me), marketer: isMarketer_(me), offboard: leaveAdmin_(me), selfLeave: !isAudit_(p.code) && leaveCanEdit_(me), leavePerms: leavePermManager_(me) && !adm ? leavePerms_(me) : undefined, inventory: inventoryAccess_(me), nudgeText: isMarketer_(me) ? nudgeText_(me) : null }); } catch (err) { return json({ error: err.message }); }
  }
  if (p.action === 'blogTags') { try { return json({ tags: blogTags_(p.url) }); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'notifs') { try { callWatchOn_(); var nMe = memberFor_(p.code), nl = notifList_(nMe); nl.leaveWait = leaveWaitCount_(nMe); return json(nl); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'tags') { try { return json({ tags: tagList_() }); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'nudgeAcks') { try { return json({ acks: nudgeAcks_(memberFor_(p.code), p.since) }); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'nudges') { try { return json({ nudges: memberFor_(p.code) === DIRECTOR ? nudgeList_(p.since) : [] }); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'holidays') { try { return json({ holidays: holidays_(p.fresh === '1') }); } catch (err) { return json({ error: err.message }); } }
  if (p.action === 'metaAds') { try { return json({ metaAds: metaAdsStatus_() }); } catch (err) { return json({ error: err.message }); } } // Meta 광고 자동 수집 상태(읽기 전용, 토큰은 돌려주지 않음)
  if (!sheetIdFor(p.who)) return json({ error: 'no sheet for ' + p.who });
  var scope = readScope_(memberFor_(p.code), p.code, p.who);
  if (!scope) return json({ error: '권한이 없습니다' });
  var rows = listRows(p.who, p.from, p.to);
  return json({ rows: rows });
}
// 사람별 시트 조회 범위: 'all' | ''(차단). 원장님은 마케터 보고서를 모두 볼 수 있고, 쓰기는 doPost_에서 막는다(본인·공통·원장님 시트만)
function readScope_(me, code, who) {
  if (!me) return '';
  if (me === ADMIN || isAudit_(code) || who === me || who === '공통') return 'all';
  if (me === DIRECTOR) return 'all';
  if (who !== DIRECTOR && denyFor_(me).indexOf('daily') >= 0) return ''; // 일간보고서 메뉴를 막은 계정: 남의 보고서 조회도 막는다
  return 'all';
}

// 어떤 오류든 JSON으로 돌려준다(오류 페이지가 나가면 브라우저에는 'Failed to fetch'로만 보임)
function doPost(e) { var out; try { out = doPost_(e); } catch (err) { return json({ error: /lock|잠금|timed out/i.test(String(err)) ? '다른 저장이 진행 중이라 잠시 밀렸어요. 자동으로 다시 시도합니다.' : String(err.message || err), retry: true }); }
  try { sbFlush_(); } catch (x) { console.warn('Supabase 반영 실패: ' + x.message); } // 읽기 사본(일간보고·공용 캘린더) → 실패해도 10분마다 시트로 다시 맞춤
  try { rtNotify_(e, out); } catch (x) {} // 실시간 신호는 실패해도 저장 결과에 영향 없음
  return out;
}
// 실시간 반영: 저장에 성공하면 Supabase Realtime으로 "어느 영역이 바뀌었는지"만 방송한다(내용 없음). 열린 화면(rt-kit.js)이 그 부분만 다시 불러온다.
// RT_ 는 공개 키라 코드에 둔다(config.js 와 같은 값). 비어 있으면 아무것도 하지 않음. 조회·개인 설정 요청은 보내지 않는다.
var RT_ = { url: 'https://igzwswoudjtqpseyfzda.supabase.co', key: 'sb_publishable_y2oYsRGe-zUhpDttDy0D2Q_r9QoODe8' };
var RT_SKIP_ = { sbSession: 1, memo: 1, prefsSave: 1, notifRead: 1, myAlias: 1, gauth: 1, ping: 1, feedback: 1, jandiTest: 1, nudgeAck: 1 };
var RT_READ_OP_ = /^(list|log|load|mine|imgGet|events|folders|download|config|clientId|meta|read|get|view)$/;
function rtNotify_(e, out) {
  var url = RT_.url, key = RT_.key;
  if (!url || !key || !out) return;
  var b = JSON.parse(e.postData.contents || '{}'), a = String(b.action || '');
  if (!a || RT_SKIP_[a] || RT_READ_OP_.test(String(b.op || ''))) return;
  if (out.getContent().slice(0, 9) === '{"error":') return;
  rtSend_({ a: a === 'xsheet' ? 'xsheet:' + String(b.kind || '') : a, w: String(b.who || '').slice(0, 20), cid: String(b.cid || '').slice(0, 12) });
}
function rtSend_(payload) {
  UrlFetchApp.fetch(RT_.url.replace(/\/$/, '') + '/realtime/v1/api/broadcast', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: RT_.key },
    payload: JSON.stringify({ messages: [{ topic: 'arskin', event: 'change', payload: payload }] }) });
}
// ---------- Supabase 읽기 사본(일간보고·공용 캘린더) ----------
// 원본은 시트. 저장할 때 바뀐 행을 모아 요청 끝에 한 번에 보내고(sbFlush_), 10분마다 최근 3개월을 시트 내용으로 다시 맞춘다(sbResync).
// 화면은 접속 코드로 받은 세션 토큰(sbSession)으로 Supabase에서 바로 읽는다. secret 키는 스크립트 속성 SUPABASE_SECRET 에만 둔다.
var SB_BUF_ = { up: [], del: [] };
function sbKey_() { return String(PropertiesService.getScriptProperties().getProperty('SUPABASE_SECRET') || '').replace(/\s+/g, ''); } // 붙여 넣다 생긴 공백·줄바꿈 무시
function sbRpc_(fn, args) {
  var k = sbKey_(); if (!k) throw new Error('Supabase 비밀 키(SUPABASE_SECRET)가 아직 없습니다');
  var res = UrlFetchApp.fetch(RT_.url + '/rest/v1/rpc/' + fn, { method: 'post', contentType: 'application/json', headers: { apikey: k }, payload: JSON.stringify(args), muteHttpExceptions: true });
  if (res.getResponseCode() >= 300) throw new Error('Supabase ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200));
  return res.getContentText();
}
function contentDirty_() { CacheService.getScriptCache().remove('content-v3'); }
function sbSnapPut_(key, data) { try { if (sbKey_()) sbRpc_('arskin_snap_put', { p_key: key, p_data: data }); } catch (e) { console.warn('Supabase 묶음 반영 실패: ' + e.message); } }
function sbContentPush_() { CacheService.getScriptCache().remove('content-v3'); contentData(false); sbSnapPut_('calendar', { grid: calendarGrid() }); } // 콘텐츠 스튜디오 묶음을 시트에서 다시 읽어 Supabase로
function sbUp_(who, vals) { var o = toObj(vals.map(String)); o.who = who; SB_BUF_.up.push(o); }
function sbFlush_() {
  if (!SB_BUF_.up.length && !SB_BUF_.del.length) return;
  var b = SB_BUF_; SB_BUF_ = { up: [], del: [] };
  if (sbKey_()) sbRpc_('arskin_put', { p: b });
}
function sbWindow_(full) { var d = new Date(); d.setMonth(d.getMonth() - 1, 1); var e = new Date(); e.setMonth(e.getMonth() + 2, 0); return [full ? '2026-01-01' : isoDate(d), isoDate(e)]; }
function sbResync(full) { // 시간 트리거(10분) · 첫 세션 발급 때 전체(full)
  if (full !== true) try { igAuto_(); } catch (e) { console.warn('인스타 자동 수집 실패: ' + e.message); } // Supabase 키가 없어도 인스타 토큰 연장·수집은 돈다
  if (!sbKey_()) return 0;
  var w = sbWindow_(full === true), n = 0, lock = LockService.getScriptLock(); lock.waitLock(30000);
  try { SB_BUF_ = { up: [], del: [] }; Object.keys(REPORT_SHEETS).forEach(function (who) { n += Number(sbRpc_('arskin_sync', { p_who: who, p_from: w[0], p_to: w[1], p_rows: listRows(who, w[0], w[1]) })) || 0; }); }
  finally { lock.releaseLock(); }
  try { sbContentPush_(); } catch (e) {}
  return n;
}
function sbSession_(code) {
  var me = memberFor_(code); if (!me) throw new Error('unauthorized');
  if (!sbKey_()) return { off: true };
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('SB_SYNCED') !== '1') { // 처음 한 번: 전체 옮기기 + 10분 동기화 트리거
    sbResync(true);
    ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'sbResync') ScriptApp.deleteTrigger(t); });
    ScriptApp.newTrigger('sbResync').timeBased().everyMinutes(10).create();
    P.setProperty('SB_SYNCED', '1');
  }
  var whos = revenueOnly_(me) ? [] : Object.keys(REPORT_SHEETS).filter(function (w) { return readScope_(me, code, w); }).concat(['content']);
  var tok = Utilities.getUuid() + Utilities.getUuid(), hours = 72;
  var hash = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tok, Utilities.Charset.UTF_8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  sbRpc_('arskin_session', { p_hash: hash, p_member: me, p_whos: whos, p_hours: hours });
  return { token: tok, expires: new Date(Date.now() + (hours - 1) * 36e5).toISOString() };
}
function doPost_(e) {
  var body = JSON.parse(e.postData.contents || '{}');
  if (body.action === 'babzRequests') { try { return json(babzRequests_(body)); } catch (err) { return json({ error: err.message }); } } // 밥즈 작업 요청 조회·처리 표시(전용 키)
  if (body.action === 'autoNotify') { try { return json(autoNotify_(body)); } catch (err) { return json({ error: err.message }); } } // 자동화 루틴 완료 소식 → 키 주인의 알림 「완료 소식」 탭
  if (body.action === 'reelsRefAdd') { try { return json(reelsRefAdd_(body)); } catch (err) { return json({ error: err.message }); } } // 자동화 루틴용: 단톡방 레퍼런스 → 영상 기획
  if (body.action === 'subtaskAdd') { try { return json(subtaskAdd_(body)); } catch (err) { return json({ error: err.message }); } } // 자동화 루틴용(전용 키)
  if (body.action === 'gauth') { try { return json(gauth_(body)); } catch (err) { return json({ error: err.message }); } } // 구글 로그인·가입 신청(접속 코드 없이)
  if (!memberFor_(body.code)) return json({ error: 'unauthorized' });
  if (isAudit_(body.code)) auditLog_('POST', body.action, body.op);
  if (body.action === 'sbSession') { try { return json(sbSession_(body.code)); } catch (err) { PropertiesService.getScriptProperties().setProperty('SB_ERR', new Date().toISOString() + ' ' + String(err.message).slice(0, 300)); return json({ error: err.message }); } } // Supabase 읽기 토큰
  if (isAudit_(body.code) && body.action === 'memo' && body.op === 'load') { try { return json(memoApply_(memoPeek_(memberFor_(body.code)), { op: 'load' }, new Date().toISOString())); } catch (err) { return json({ error: err.message }); } } // 검수: 메모 읽기만(폴더·파일을 새로 만들지 않음)
  if (body.action === 'myAlias') { try { return json({ staff: myAlias_(memberFor_(body.code), body.alias, isAudit_(body.code)) }); } catch (err) { return json({ error: err.message }); } } // 내 별칭(화면 표시 이름)
  if (body.action === 'offboard') { try { return json(offboard_(body, memberFor_(body.code), isAudit_(body.code))); } catch (err) { return json({ error: err.message }); } } // 퇴사 처리
  if (body.action === 'signups') { try { return json(signups_(body, memberFor_(body.code), isAudit_(body.code))); } catch (err) { return json({ error: err.message }); } } // 가입 신청 승인(관리자)
  if (body.action === 'accounts') { try { return json(accounts_(body, memberFor_(body.code), isAudit_(body.code))); } catch (err) { return json({ error: err.message }); } } // 직원 계정(접속 코드)
  if (body.action === 'price') { try { return json(price_(body, memberFor_(body.code))); } catch (err) { return json({ error: err.message }); } } // 수가표(읽기 전용)
  if (body.action === 'notice') { try { return json(notice_(body, memberFor_(body.code), isAudit_(body.code))); } catch (err) { return json({ error: err.message }); } } // 원내 공지
  if (body.action === 'xsheet') { try { return json(xsheet_(body, memberFor_(body.code), isAudit_(body.code))); } catch (err) { return json({ error: err.message }); } } // 오버타임·오프표
  if (body.action === 'stock') { try { return json(stock_(body, memberFor_(body.code), isAudit_(body.code) || !canEdit_(memberFor_(body.code), 'stock'))); } catch (err) { return json({ error: err.message }); } } // 간호·피부 재고 · 부족 알림
  if (body.action === 'inventory' && body.op === 'save' && !canEdit_(memberFor_(body.code), 'stock')) return json({ error: '보기 전용 권한이라 저장할 수 없어요' });
  if (body.action === 'inventory') { try { return json(inventory_(body, memberFor_(body.code), isAudit_(body.code))); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'calls') { try { return json(calls_(body, memberFor_(body.code), isAudit_(body.code) || !canEdit_(memberFor_(body.code), 'calls'))); } catch (err) { return json({ error: err.message }); } } // 광고 콜 DB
  if (body.action === 'trial') { try { return json(trial_(body, memberFor_(body.code), isAudit_(body.code) || !canEdit_(memberFor_(body.code), 'trial'))); } catch (err) { return json({ error: err.message }); } } // 체험단(대행사별 시트)
  if (isAudit_(body.code)) return json({ error: '검수용 코드는 읽기 전용이라 저장·수정할 수 없습니다' });
  if (!writeAllowed_(body, memberFor_(body.code))) return json({ error: '이 메뉴는 보기 권한만 있어 저장·수정할 수 없어요. 관리자에게 편집 권한을 요청하세요' });
  if (body.action === 'feedback') { try { return json(feedback_(body, memberFor_(body.code))); } catch (err) { return json({ error: err.message }); } } // 건의·제보
  if (body.action === 'memo') { try { return json(memo_(body, memberFor_(body.code))); } catch (err) { return json({ error: err.message }); } } // 개인 메모장(본인 것만)
  if (revenueOnly_(memberFor_(body.code)) && ['revenueArchive', 'revenueRows', 'revenue'].indexOf(body.action) < 0) return json({ error: '매출표 전용 계정입니다' });
  if (body.action === 'revenueArchive') { try { return json(revenueArchive_(body, memberFor_(body.code))); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'revenueRows') { try { return json({ rows: revenueRows_(body.revenueKey) }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'revenue') { try { return json(revenueData_(body.viewKey)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'contentPlanDelete' || body.action === 'contentPlanAddMany') { try { return json({ plan: body.action === 'contentPlanDelete' ? contentPlanDelete_(body) : contentPlanAddMany_(body.rows) }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'contentPlanSave' || body.action === 'contentPlanAdd') {
    try { return json({ plan: contentPlanWrite(body) }); } catch (err) { return json({ error: err.message }); }
  }
  if (body.action === 'directorSave' || body.action === 'directorDelete') { try { return json({ tasks: directorEdit_(body, memberFor_(body.code)) }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'trashRestore') { var lk = LockService.getScriptLock(); lk.waitLock(10000); try { return json({ restored: trashRestore_(body.keys || []) }); } catch (err) { return json({ error: err.message }); } finally { lk.releaseLock(); } }
  if (body.action === 'reelsStep') { try { return json(reelsStep_(body.row, body.step, body.on === true)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'reelsAdd') { try { return json(reelsAdd_(body.title, body.kind, body.type)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'planRename') { try { return json(planRename_(body.row, body.title, body.owner)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'reelsDelete') { try { return json(reelsDelete_(body.row)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'reelsTitle') { try { return json(reelsTitle_(body.row, body.title)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'reelsType') { try { return json(reelsType_(body.row, body.type, body.kind)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'reelsReject') { try { return json({ ok: reelsShot_(body.row, '기각') }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'reelsShot') { try { return json({ ok: reelsShot_(body.row, body.undo ? '' : undefined) }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'leaveLog') { try { return json({ log: leaveLogList_(memberFor_(body.code)) }); } catch (err) { return json({ error: err.message }); } }
  if (['leaveSync', 'leaveAdd', 'leaveDelete', 'staffSave'].indexOf(body.action) >= 0 && !canEdit_(memberFor_(body.code), 'hospital')) return json({ error: '보기 전용 권한이라 저장할 수 없어요' });
  if (body.action === 'leaveSync') { try { return json(leaveSync_(memberFor_(body.code))); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'leaveAdd' || body.action === 'leaveDelete') { try { var lv = leaveEdit_(body, memberFor_(body.code)); return json({ leaves: lv, note: LEAVE_NOTE_, requested: LEAVE_ASKED_ }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'leaveDecide' || body.action === 'leaveWithdraw') { try { var lq = leaveReqEdit_(body, memberFor_(body.code)); return json({ leaves: lq, note: LEAVE_NOTE_ }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'tagDelete' || body.action === 'tagRestore') { try { tagTrash_(body.action, String(body.tag || ''), memberFor_(body.code)); return json({ tags: tagList_(), deletedTags: tagTrashList_() }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'tagSave') { try { return json({ tags: tagSave_(body) }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'nudgeAck') { try { if (memberFor_(body.code) !== DIRECTOR) throw new Error('원장님만 확인할 수 있습니다'); return json({ n: nudgeAck_(body.at) }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'nudge') { try { var me = memberFor_(body.code); if (!isMarketer_(me)) throw new Error('재촉은 마케터만 할 수 있습니다'); var nt = nudgeText_(me); nudgeSheet_().appendRow([new Date().toISOString(), me, '', nt.msg]); jandiSend_(nt.msg, me + '님이 재촉했습니다.'); return json({ ok: true }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'notify' || body.action === 'notifRead') { try { return json(body.action === 'notify' ? notify_(memberFor_(body.code), body) : notifRead_(memberFor_(body.code), body)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'prefsSave') { try { return json({ prefs: prefsSave_(memberFor_(body.code), body) }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'cardsSave') { try { return json({ cards: cardsSave_(memberFor_(body.code), body.who, body.cards) }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'nudgeTextSave') { try { return json({ nudgeText: nudgeTextSave_(memberFor_(body.code), body) }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'trialSync') { try { return json(trialSync_(body.date)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'trialApprove') { try { return json(trialApprove_(memberFor_(body.code), body)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'generate') { try { return json(generateDay_(body.who, body.date, body.force === true)); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'staffSave') { try { var sMe = memberFor_(body.code); if (denyFor_(sMe).indexOf('hospital') >= 0 && sMe !== ADMIN) throw new Error('연월차 캘린더 권한이 없습니다'); if (!inList_(OFFBOARDERS, sMe) && sMe !== ADMIN) throw new Error('직원 명단은 관리자·원장님·실장·팀장만 바꿀 수 있습니다'); var sv = staffSave_(body.staff); denyFor_.staff = null; CANON_ = null; return json({ staff: sv, perms: sMe === ADMIN ? permsView_() : undefined, permsV: sMe === ADMIN ? PERMS_V : undefined, permsRo: sMe === ADMIN ? roAll_() : undefined }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'permsSave') { try { if (memberFor_(body.code) !== ADMIN) throw new Error('권한은 관리자(미스타전)만 바꿀 수 있습니다'); if (body.v !== PERMS_V) throw new Error('예전 화면이라 권한을 저장하지 않았어요. 새로고침한 뒤 다시 바꿔 주세요'); permsSave_(body.perms, body.ro, body.v); return json({ permsV: PERMS_V, perms: permsView_(), permsRo: roAll_() }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'calendarPermissionSave') { try { return json({ leavePerms: leavePermsSave_(body.changes, memberFor_(body.code)) }); } catch (err) { return json({ error: err.message }); } }
  if (body.action === 'holidayAdd' || body.action === 'holidayDelete') { try { if (memberFor_(body.code) !== ADMIN) throw new Error('휴일은 관리자(미스타전)만 바꿀 수 있습니다'); return json({ holidays: holidayEdit_(body) }); } catch (err) { return json({ error: err.message }); } }
  var who = body.who;
  if (!sheetIdFor(who)) return json({ error: 'no sheet for ' + who });
  var writer = memberFor_(body.code);
  var reelsSync = body.action === 'upsert' && who === '전성환' && REEL_KEYS_.some(function (k) { return canEdit_(writer, k); }) && (body.rows || []).every(function (o) { return o.section === '릴스업무'; }); // 원장님 숙제·내부 촬영 완료 → 릴스 담당(미스타전) 릴스 업무에 촬영 표시(누구 계정에서든 릴스업무 행만)
  if (who !== writer && who !== '공통' && who !== DIRECTOR && !reelsSync) return json({ error: '다른 사람의 일일보고는 볼 수만 있습니다' });
  var lock = LockService.getScriptLock();
  lock.waitLock(30000); // 자동 생성·체험단 연동과 겹쳐도 기다렸다 저장
  try {
    if (body.action === 'upsert') (body.rows || []).forEach(function (o) {
      if (who !== writer && reelsSync) { var rs = o.id && o.date && monthSheet(who, o.date, false), ri = rs && findRow(rs, o.id); if (ri && rs.getRange(ri, 3).getDisplayValue() !== '릴스업무') return; } // 남의 시트: 이미 있는 릴스업무 줄만 고칠 수 있음
      upsertRow(who, o);
    });
    else if (body.action === 'delete') (body.ids || []).forEach(function (id) { deleteRow(who, id); });
    else return json({ error: 'unknown action' });
  } finally {
    lock.releaseLock();
  }
  return json({ ok: true });
}

function sheetIdFor(who) {
  return Object.prototype.hasOwnProperty.call(REPORT_SHEETS, who) ? REPORT_SHEETS[who] : '';
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function monthSheet(who, date, create) {
  var ss = SpreadsheetApp.openById(sheetIdFor(who));
  var name = String(date).slice(0, 7);
  var sh = ss.getSheetByName(name);
  if (!sh && create) {
    sh = ss.insertSheet(name, 0);
    sh.getRange('A:M').setNumberFormat('@');
    sh.appendRow(HEADER);
    sh.setFrozenRows(1);
  }
  return sh;
}

// from, to: 'YYYY-MM-DD' (둘 다 포함)
function listRows(who, from, to) {
  var out = [];
  var months = {};
  var d = new Date(from + 'T00:00:00');
  var end = new Date(to + 'T00:00:00');
  for (; d <= end; d.setDate(d.getDate() + 1)) months[isoDate(d).slice(0, 7)] = 1;
  Object.keys(months).forEach(function (m) {
    var sh = monthSheet(who, m + '-01', false);
    if (!sh || sh.getLastRow() < 2) return;
    sh.getRange(2, 1, sh.getLastRow() - 1, NCOL).getDisplayValues().forEach(function (r) {
      if (r[1] >= from && r[1] <= to) out.push(toObj(r));
    });
  });
  return out;
}

function toObj(r) {
  return { id: r[0], date: r[1], section: r[2], col: r[3], status: r[4], text: r[5], start: r[6], end: r[7], updated: r[8], created: r[9] || r[1], completed: r[10], origin: r[11] || r[0], order: r[12] || '' };
}

function upsertRow(who, o) {
  if (!o.id || !o.date) return;
  var sh = monthSheet(who, o.date, true);
  var idx = findRow(sh, o.id);
  // 생성일·완료일·원본id 는 서버가 관리: 클라이언트가 안 보내도 기존 값을 유지한다
  var prev = idx ? sh.getRange(idx, 10, 1, 4).getDisplayValues()[0] : ['', '', '', ''];
  var done = o.status === 'done' || o.status === '⭕';
  var vals = [o.id, o.date, o.section || '', o.col || '', o.status || '', o.text || '', o.start || '', o.end || '', new Date().toISOString(),
    o.created || prev[0] || todayKst_(), done ? (/^\d{4}-\d{2}-\d{2}$/.test(String(o.completed || '')) ? o.completed : prev[1] || todayKst_()) : '', o.origin || prev[2] || o.id, o.order != null && o.order !== '' ? String(o.order) : prev[3]];
  if (idx) sh.getRange(idx, 1, 1, NCOL).setValues([vals]);
  else { sh.appendRow(vals); idPos_(sh)[o.id] = sh.getLastRow(); }
  sbUp_(who, vals);
}

function deleteRow(who, idWithDate) {
  // "YYYY-MM-DD|id" 또는 id 만 (id 앞 8자리가 날짜)
  var parts = String(idWithDate).split('|');
  var id = parts[parts.length - 1];
  var date = parts.length > 1 ? parts[0] : id.slice(0, 4) + '-' + id.slice(4, 6) + '-' + id.slice(6, 8);
  var sh = monthSheet(who, date, false);
  if (!sh) return;
  var idx = findRow(sh, id);
  if (!idx) return;
  var row = sh.getRange(idx, 1, 1, NCOL).getDisplayValues()[0];
  trashSheet_().appendRow([new Date().toISOString(), who].concat(row)); // 휴지통에 먼저 보관
  sh.deleteRow(idx); SB_BUF_.del.push({ who: who, id: id });
  var pos = idPos_(sh); delete pos[id]; Object.keys(pos).forEach(function (k) { if (pos[k] > idx) pos[k]--; }); // 아래 줄들이 한 칸씩 올라감
}

/* ---------- 휴지통: 지운 행을 14일 보관, 복원 가능 ---------- */
var TRASH_DAYS = 14;
function trashSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통'));
  var sh = ss.getSheetByName('trash');
  if (!sh) { sh = ss.insertSheet('trash'); sh.getRange('A:O').setNumberFormat('@'); sh.appendRow(['삭제시각', '시트'].concat(HEADER)); sh.setFrozenRows(1); }
  return sh;
}
function trashList_(who) {
  var sh = trashSheet_(), last = sh.getLastRow();
  if (last < 2) return [];
  var vals = sh.getRange(2, 1, last - 1, NCOL + 2).getDisplayValues();
  var cutoff = new Date(Date.now() - TRASH_DAYS * 864e5).toISOString();
  for (var i = vals.length - 1; i >= 0; i--) if (vals[i][0] && vals[i][0] < cutoff) sh.deleteRow(i + 2); // 오래된 것 정리
  return vals.filter(function (r) { return r[0] >= cutoff && (!who || r[1] === who || (r[1] === '공통' && who !== PLAN_TRASH)); })
    .map(function (r) { var o = toObj(r.slice(2)); o.deletedAt = r[0]; o.who = r[1]; return o; });
}
function trashRestore_(keys) { // keys: ['삭제시각|id', ...]
  var sh = trashSheet_(), last = sh.getLastRow();
  if (last < 2) return 0;
  var vals = sh.getRange(2, 1, last - 1, NCOL + 2).getDisplayValues(), n = 0;
  for (var i = vals.length - 1; i >= 0; i--) {
    if (keys.indexOf(vals[i][0] + '|' + vals[i][2]) < 0) continue;
    var o = toObj(vals[i].slice(2));
    if (vals[i][1] === PLAN_TRASH) { contentPlanAddMany_([JSON.parse(o.end)], true); sh.deleteRow(i + 2); n++; continue; } // 영상 기획은 빈 행에 되돌림
    upsertRow(vals[i][1], { id: o.id, date: o.date, section: o.section, col: o.col, status: o.status, text: o.text, start: o.start, end: o.end, created: o.created, origin: o.origin, order: o.order });
    sh.deleteRow(i + 2); n++;
  }
  return n;
}

// 한 요청 안에서 시트별 id 열을 한 번만 읽어 위치표로 재사용한다(여러 줄 저장 때 줄마다 다시 읽지 않게). 전역은 요청마다 새로 시작된다.
var ID_POS_ = {};
function idPos_(sh) {
  var k = sh.getParent().getId() + '#' + sh.getSheetId();
  if (!ID_POS_[k]) { var m = {}, last = sh.getLastRow(); if (last >= 2) sh.getRange(2, 1, last - 1, 1).getDisplayValues().forEach(function (r, i) { if (!(r[0] in m)) m[r[0]] = i + 2; }); ID_POS_[k] = m; }
  return ID_POS_[k];
}
function findRow(sh, id) { return idPos_(sh)[id] || 0; }

function calendarGrid() {
  var sh = SpreadsheetApp.openById(CALENDAR_SS_ID).getSheetByName(CALENDAR_TAB);
  return sh.getRange(1, 1, Math.min(sh.getLastRow(), 60), 8).getDisplayValues();
}

function isoDate(d) {
  return Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd');
}


// 콘텐츠 스튜디오. 원본 시트의 셀/열 배치와 기존 보고서 API는 유지합니다.
var CONTENT_SOURCES = [
  { ch: 'hongzz', sheet: 'dr.hongzz+영상리스트', col: 3, width: 6 },
  { ch: 'global', sheet: 'dr.hongzz_global', col: 3, width: 6 },
  { ch: 'figo', sheet: 'Figo', col: 3, width: 6 },
  { ch: 'arskin', sheet: 'arskin_hongdae', col: 3, width: 6 },
  { ch: 'won', sheet: '블로그 업로드', col: 3, width: 4 },
  { ch: 'jasa', sheet: '블로그 업로드', col: 9, width: 4 },
  { ch: 'tistory', sheet: '티스토리 업로드', col: 3, width: 4, optional: true } // 새로고침을 처음 누르면 탭이 생긴다
];
// 콘텐츠 스튜디오 '새로고침' = 시트 새로고침: 블로그 새 글(RSS)을 시트에 이어 붙인다(링크 기준 중복 없음)
// 표 모양은 모두 같다: col-1=no. col=날짜 col+1=제목 col+2=링크 col+3=키워드, 4행부터 데이터
var BLOG_SOURCES_ = [
  { name: '원개블', rss: 'https://rss.blog.naver.com/drhongadrian.xml', sheet: '블로그 업로드', col: 3 },   // B~F
  { name: '자사블', rss: 'https://rss.blog.naver.com/arskin_hongdae.xml', sheet: '블로그 업로드', col: 9 }, // H~L
  { name: '티스토리', rss: 'https://ideas51659.tistory.com/rss', sheet: '티스토리 업로드', col: 3, kw: true, create: '티스토리(ideas51659) 업로드 현황' }
];
function blogSheet_(ss, src) {
  var sh = ss.getSheetByName(src.sheet); if (sh || !src.create) return sh;
  sh = ss.insertSheet(src.sheet); // 처음 한 번: 블로그 업로드 탭과 같은 모양으로 만든다
  sh.getRange(2, src.col - 1).setValue(src.create);
  sh.getRange(3, src.col - 1, 1, 5).setValues([['no.', '날짜', '제목', '링크', '키워드']]);
  sh.setFrozenRows(3); return sh;
}
function blogCrawl_() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { added: 0, busy: true };
  try {
    var ss = SpreadsheetApp.openById(CALENDAR_SS_ID), added = 0, errors = [];
    BLOG_SOURCES_.forEach(function (src) {
      try {
        var sh = blogSheet_(ss, src); if (!sh) throw new Error(src.sheet + ' 탭이 없습니다');
        var res = UrlFetchApp.fetch(src.rss, { muteHttpExceptions: true, headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
        var items = XmlService.parse(res.getContentText()).getRootElement().getChild('channel').getChildren('item');
        var last = sh.getLastRow(), have = {}, lastRow = 3, lastNo = 0;
        if (last >= 4) sh.getRange(4, src.col - 1, last - 3, 4).getDisplayValues().forEach(function (r, i) { // no.·날짜·제목·링크
          if (r[3]) { have[blogKey_(r[3])] = 1; lastRow = 4 + i; lastNo = Math.max(lastNo, +r[0] || 0); } });
        var fresh = items.map(function (it) {
          var link = String(it.getChildText('link') || '').split('?')[0];
          var kw = src.kw ? it.getChildren('category').map(function (c) { return c.getText().trim(); }).filter(String).join(', ') : '';
          return { key: blogKey_(link), link: link, title: String(it.getChildText('title') || '').trim(), date: new Date(it.getChildText('pubDate')), kw: kw };
        }).filter(function (x) { return x.key && !have[x.key] && !isNaN(x.date); }).sort(function (a, b) { return a.date - b.date; });
        if (!fresh.length) return;
        var w = src.kw ? 5 : 4; // 네이버 키워드 칸은 사람이 채우던 칸이라 비워 둔다
        sh.getRange(lastRow + 1, src.col - 1, fresh.length, w).setValues(fresh.map(function (x, i) { var r = [lastNo + i + 1, x.date, x.title, x.link]; if (src.kw) r.push(x.kw); return r; }));
        sh.getRange(lastRow + 1, src.col, fresh.length, 1).setNumberFormat('yyyy. M. d');
        added += fresh.length;
      } catch (e) { errors.push(src.name + ': ' + (e.message || e)); }
    });
    if (added) contentDirty_();
    return { added: added, errors: errors };
  } finally { lock.releaseLock(); }
}
// 같은 글인지: 네이버는 블로그id/글번호, 그 밖(티스토리 등)은 주소에서 ?·끝 / 를 뺀 것
function blogKey_(url) { var s = String(url || '').trim(), m = s.match(/blog\.naver\.com\/([\w-]+)\/(\d{6,20})/); return m ? m[1] + '/' + m[2] : /^https?:\/\//.test(s) ? s.split(/[?#]/)[0].replace(/^http:/, 'https:').replace(/\/$/, '') : ''; }
function contentData(fresh, who) {
  var babzReq = null; if (fresh) babzReq = babzRequest_('새로고침', who); // 새로고침 버튼 = 밥즈 작업 요청도 남긴다(실패해도 새로고침은 계속)
  var blog = null; if (fresh) { try { blog = blogCrawl_(); } catch (e) { blog = { added: 0, errors: [String(e.message || e)] }; } }
  var instagram = instagramSync_(fresh, !fresh); // 평소엔 트리거가 수집한 마지막 결과만 읽는다(화면을 열 때 Instagram 을 기다리지 않게)
  var cache = CacheService.getScriptCache(), hit = cache.get('content-v3');
  if (hit && !fresh) { var cached = JSON.parse(hit); cached.instagram = instagram; return cached; }
  var ss = SpreadsheetApp.openById(CALENDAR_SS_ID);
  var out = { updated: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), instagram: instagram };
  CONTENT_SOURCES.forEach(function(source) {
    var sh = ss.getSheetByName(source.sheet);
    if (!sh && source.optional) { out[source.ch] = []; return; }
    if (!sh) throw new Error('시트 연결을 확인해 주세요: ' + source.sheet);
    var count = sh.getLastRow() - 3;
    out[source.ch] = count > 0 ? sh.getRange(4, source.col, count, source.width).getDisplayValues().filter(function(r) { return r[0] && r[2]; }) : [];
  });
  out.plan = contentPlanRead(ss);
  var payload = JSON.stringify(out);
  // Apps Script 캐시 항목 제한(100 KB)을 넘는 데이터는 캐시 없이 정상 반환합니다.
  if (Utilities.newBlob(payload).getBytes().length < 95000) cache.put('content-v3', payload, 120); // 저장·삭제 때는 바로 지우므로 2분 보관
  sbSnapPut_('content', out); // 시트에서 새로 읽었을 때마다 Supabase 사본도 갱신(화면은 평소 거기서 바로 읽음)
  if (blog) out.blog = blog; // 이번 새로고침 결과만(캐시에는 넣지 않음)
  if (babzReq) out.babzRequest = babzReq;
  return out;
}
function contentPlanSheet(ss) {
  var sh = ss.getSheetByName('dr.hongzz+영상리스트');
  if (!sh) throw new Error('영상 기획 시트를 찾을 수 없습니다.');
  return sh;
}
function contentPlanRead(ss) {
  var sh = contentPlanSheet(ss), count = sh.getLastRow() - 3;
  if (count < 1) return [];
  return sh.getRange(4, 10, count, 7).getDisplayValues().map(function(v, i) { return { row: i + 4, v: v }; }).filter(function(r) { return r.v.some(function(x) { return String(x).trim(); }); });
}
function contentClean(values) {
  if (!Array.isArray(values) || values.length !== 7) throw new Error('입력 형식을 확인해 주세요.');
  return values.map(function(x) { return String(x == null ? '' : x).slice(0, 2000); });
}
function contentPlanWrite(body) {
  var after = contentClean(body.action === 'contentPlanAdd' ? body.values : body.after);
  if (!after.some(function(x) { return x.trim(); })) throw new Error('내용을 하나 이상 입력해 주세요.');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.openById(CALENDAR_SS_ID), sh = contentPlanSheet(ss), row;
    if (body.action === 'contentPlanSave') {
      row = Number(body.row); var before = contentClean(body.before);
      if (!Number.isInteger(row) || row < 4 || row > sh.getLastRow()) throw new Error('행 번호가 올바르지 않습니다.');
      var now = sh.getRange(row, 10, 1, 7).getDisplayValues()[0];
      if (!now.every(function(x, i) { return String(x).trim() === before[i].trim(); })) throw new Error('다른 사람이 먼저 수정했어요. 새로고침 후 다시 저장해 주세요.');
    } else {
      var last = Math.max(4, sh.getLastRow()), values = sh.getRange(4, 10, last - 3, 7).getDisplayValues(); row = last + 1;
      for (var i = 0; i < values.length; i++) if (values[i].every(function(x) { return !String(x).trim(); })) { row = i + 4; break; }
      if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 1);
    }
    // 사용자 입력이 수식으로 실행되지 않도록 문자열로 저장합니다.
    sh.getRange(row, 10, 1, 7).setValues([after.map(function(x) { return /^=/.test(x) ? "'" + x : x; })]);
    SpreadsheetApp.flush(); contentDirty_();
    return contentPlanRead(ss);
  } finally { lock.releaseLock(); }
}

// Instagram 게시물·좋아요·조회수·댓글 수집. 토큰은 프로젝트 설정의 스크립트 속성에서만 읽습니다.
// 이름은 계정별 IG_ACCESS_TOKEN, IG_ACCESS_TOKEN_ARSKIN … 또는 IG_ACCESS_TOKENS(여러 개를 줄바꿈·쉼표로) (계정은 /me로 자동 확인).
// 토큰은 60일이면 풀리므로 igRenew_ 가 7일마다 스스로 연장한다. 이미 만료된 토큰만 사람이 한 번 다시 넣으면 된다.
// 시트에는 다른 수집기·사람도 쓸 수 있어, 있는 글은 좋아요·조회수·댓글 숫자만 고치고 날짜·제목은 건드리지 않는다(링크로 비교).
// 선택: IG_GRAPH_VERSION (기본 v24.0).
var IG_ACCOUNT_SHEETS = {
  'dr.hongzz': 'dr.hongzz+영상리스트', 'dr.hongzz_global': 'dr.hongzz_global',
  'figo_seoul': 'Figo', 'arskin_hongdae': 'arskin_hongdae'
};
function igTokens_() {
  var all = PropertiesService.getScriptProperties().getProperties();
  var raw = all.IG_ACCESS_TOKENS || Object.keys(all).filter(function (k) { return /^IG_ACCESS_TOKEN(_[A-Z0-9]+)*$/.test(k); }).sort().map(function (k) { return all[k]; }).join(' ');
  return raw.split(/[\s,]+/).filter(function (t, i, list) { return t && list.indexOf(t) === i; }).slice(0, 8);
}
function igReq_(path, token) {
  var version = PropertiesService.getScriptProperties().getProperty('IG_GRAPH_VERSION') || 'v24.0';
  if (!/^v\d+\.\d+$/.test(version)) throw new Error('Instagram API 버전 설정을 확인해 주세요.');
  return { url: 'https://graph.instagram.com/' + version + '/' + path, headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
}
function instagramRequest_(path, token) { var q = igReq_(path, token); return igParse_(UrlFetchApp.fetch(q.url, q)); }
function igParse_(response) {
  var data;
  try { data = JSON.parse(response.getContentText()); } catch (err) { throw new Error('Instagram 응답을 읽지 못했습니다.'); }
  if (response.getResponseCode() >= 400 || data.error) {
    var code = data.error && data.error.code;
    throw new Error(code === 190 ? 'Instagram 토큰이 만료되었거나 유효하지 않습니다.' : 'Instagram 연결 실패' + (code ? ' (코드 ' + code + ')' : ''));
  }
  return data;
}
// 토큰 자동 연장: 만료 전 토큰은 연장하면 다시 60일. 7일마다(실패하면 하루 뒤) 연장해 같은 속성에 다시 넣는다. 토큰 값은 기록·로그에 남기지 않는다.
function igRenew_() {
  var P = PropertiesService.getScriptProperties(), all = P.getProperties(), now = Date.now(), st;
  try { st = JSON.parse(all.IG_RENEW_STATE || '{}'); } catch (e) { st = {}; }
  Object.keys(all).filter(function (k) { return /^IG_ACCESS_TOKEN(S|(_[A-Z0-9]+)*)$/.test(k); }).forEach(function (k) {
    all[k].split(/[\s,]+/).filter(Boolean).forEach(function (token, i) {
      var id = k + '#' + i, tail = token.slice(-12), old = st[id];
      if (old && old.t === tail && now < old.next) return; // 사람이 새 토큰을 넣으면 끝자리가 달라져 바로 다시 연장
      try {
        var d = igParse_(UrlFetchApp.fetch('https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=' + encodeURIComponent(token), { muteHttpExceptions: true }));
        if (!d.access_token) throw new Error('연장 응답이 비어 있습니다.');
        var cur = P.getProperty(k) || ''; // 그사이 사람이 바꿨으면 덮어쓰지 않는다
        if (cur.indexOf(token) >= 0) P.setProperty(k, cur.split(token).join(d.access_token));
        st[id] = { t: d.access_token.slice(-12), next: now + 7 * 864e5, until: now + (Number(d.expires_in) || 0) * 1000 };
      } catch (err) { st[id] = { t: tail, next: now + 864e5, error: String(err.message).slice(0, 80) }; console.warn('인스타 토큰 연장 실패(' + k + ')'); }
    });
  });
  P.setProperty('IG_RENEW_STATE', JSON.stringify(st));
}
// sbResync(10분 트리거)에 얹혀 돈다: 토큰 연장 확인 + 30분에 한 번 수집
function igAuto_() {
  if (!igTokens_().length) return;
  igRenew_();
  if (Date.now() - (Number(PropertiesService.getScriptProperties().getProperty('IG_LAST_SYNC_MS')) || 0) > 29 * 60 * 1000) instagramSync_(true);
}
// peek: 수집하지 않고 마지막 결과만(화면을 열 때). force: 지금 바로 수집(새로고침 버튼·트리거)
function instagramSync_(force, peek) {
  var props = PropertiesService.getScriptProperties();
  if (force && !peek) try { igRenew_(); } catch (e) { console.warn('인스타 토큰 연장 확인 실패: ' + e.message); } // 수동 새로고침·syncInstagramNow 트리거에서도 연장 먼저 확인(7일 안이면 내부에서 건너뜀)
  var tokens = igTokens_();
  if (!tokens.length) return { configured: false, message: 'Instagram 자동 수집 설정이 필요합니다.', accounts: [] };
  var last = function () { try { return JSON.parse(props.getProperty('IG_LAST_SYNC_RESULT')) || { configured: true, accounts: [] }; } catch (err) { return { configured: true, accounts: [] }; } };
  if (peek || !force) return last();
  var asked = Date.now(), lock = LockService.getUserLock();
  if (!lock.tryLock(20000)) return { configured: true, busy: true, accounts: [] };
  var result = { configured: true, updated: Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), accounts: [] };
  try {
    if (Number(props.getProperty('IG_LAST_SYNC_MS')) > asked) return last(); // 기다리는 사이 다른 수집이 끝났으면 그 결과를 쓴다
    var ss = SpreadsheetApp.openById(CALENDAR_SS_ID), seen = {}, reqs = [];
    // 모든 계정을 한꺼번에 요청(계정 수만큼 기다리지 않게). 최근 50개
    tokens.forEach(function (t) { reqs.push(igReq_('me?fields=id,username', t), igReq_('me/media?fields=id,caption,permalink,timestamp,like_count,comments_count&limit=50', t)); });
    var res = [], jobs = [], why = '토큰이 없습니다.';
    try { res = UrlFetchApp.fetchAll(reqs); } catch (err) { why = 'Instagram에 연결하지 못했습니다.'; }
    if (res.length) tokens.forEach(function (token, i) {
      try {
        var username = String(igParse_(res[i * 2]).username || '').toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(IG_ACCOUNT_SHEETS, username)) throw new Error('연결 대상 계정이 아닙니다.');
        if (seen[username]) return; seen[username] = true;
        jobs.push({ user: username, token: token, media: igParse_(res[i * 2 + 1]).data || [] });
      } catch (err) { why = err.message; }
    });
    // 만료된 토큰은 어느 계정 것인지 알 수 없으므로, 읽히지 않은 계정을 이름으로 알려 준다
    Object.keys(IG_ACCOUNT_SHEETS).forEach(function (u) { if (!seen[u]) result.accounts.push({ account: u, ok: false, error: why }); });
    // 조회수는 글마다 따로 물어야 해서 계정별 최근 15개만. 통계 권한이 없으면 시트의 조회수를 그대로 둔다
    var ask = [], who = [];
    jobs.forEach(function (j) { j.media.slice(0, 15).forEach(function (m) { ask.push(igReq_(m.id + '/insights?metric=views', j.token)); who.push(m); }); });
    if (ask.length) try {
      UrlFetchApp.fetchAll(ask).forEach(function (r, i) { try { var v = igParse_(r).data[0].values[0].value; if (typeof v === 'number') who[i].views = v; } catch (e) {} });
    } catch (e) { console.warn('인스타 조회수 읽기 실패: ' + e.message); }
    jobs.forEach(function (j) {
      try {
        var sh = ss.getSheetByName(IG_ACCOUNT_SHEETS[j.user]);
        if (!sh) throw new Error('계정의 원본 시트를 찾을 수 없습니다.');
        var writeLock = LockService.getScriptLock(), added; writeLock.waitLock(10000);
        try { added = instagramMerge_(sh, j.media, j.user); SpreadsheetApp.flush(); } finally { writeLock.releaseLock(); }
        result.accounts.push({ account: j.user, ok: true, added: added, fetched: j.media.length });
      } catch (err) { result.accounts.push({ account: j.user, ok: false, error: err.message }); }
    });
    props.setProperty('IG_LAST_SYNC_MS', String(Date.now()));
    props.setProperty('IG_LAST_SYNC_RESULT', JSON.stringify(result));
    contentDirty_();
    return result;
  } finally { lock.releaseLock(); }
}
function instagramLinkKey_(value) {
  var text = String(value || '');
  // 계정명이 낀 주소(instagram.com/계정/reel/코드)도 같은 코드로 본다. 공유 주소(/share/reel/코드, /share/코드)는 그 코드끼리만 같게 본다(원본 코드와는 다를 수 있음).
  var match = text.match(/instagram\.com\/(?:share\/)?(?:[^/?#]+\/)?(?:p|reels?|tv)\/([\w-]+)/i) || text.match(/instagram\.com\/share\/([\w-]+)/i);
  return match ? match[1] : text.trim().replace(/\?.*$/, '').replace(/\/$/, '');
}
function instagramLiteral_(value) {
  var text = String(value == null ? '' : value).slice(0, 2000);
  return /^=/.test(text) ? "'" + text : text;
}
// B:H = no. 날짜 캡션 링크 좋아요 조회수 댓글. 새 글은 최근 45일 것만 추가(예전에 일부러 뺀 글이 되살아나지 않게).
function instagramMerge_(sh, media, user) {
  function scan() { // 지금 시트 상태: 링크별 행·숫자, 빈 행, 마지막 행, 가장 큰 no.
    var last = Math.max(3, sh.getLastRow());
    var values = last > 3 ? sh.getRange(4, 2, last - 3, 7).getValues() : [];
    var links = {}, free = [], no = 0;
    values.forEach(function (row, i) {
      if (row[3]) { var k = instagramLinkKey_(row[3]); if (!links[k]) links[k] = { row: i + 4, nums: row.slice(4) }; no = Math.max(no, Number(row[0]) || 0); }
      else if (row.slice(1).every(function (v) { return !String(v).trim(); })) free.push(i + 4);
    });
    return { links: links, free: free, last: last, no: no };
  }
  function updateNums(old, nums) {
    var next = nums.map(function (v, i) { return v == null ? old.nums[i] : v; });
    if (next.some(function (v, i) { return String(v) !== String(old.nums[i]); })) sh.getRange(old.row, 6, 1, 3).setValues([next]);
  }
  var added = 0, first = scan();
  media.slice().sort(function (a, b) { return String(a.timestamp).localeCompare(String(b.timestamp)); }).forEach(function (m) {
    if (!m.permalink || !m.timestamp) return;
    var key = instagramLinkKey_(m.permalink), nums = [m.like_count, m.views, m.comments_count];
    if (first.links[key]) { updateNums(first.links[key], nums); return; }
    var date = new Date(String(m.timestamp).replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
    if (isNaN(date.getTime()) || Date.now() - date.getTime() > 45 * 864e5) return;
    // 새 글을 쓰기 직전에 다시 읽는다: 다른 수집기·사람이 그사이 넣은 글이면 중복 추가하지 않고 숫자만 맞춘다.
    // 빈 행·마지막 행·no.도 최신값으로 잡아 남이 쓴 행을 덮지 않는다.
    try { SpreadsheetApp.flush(); } catch (e) {}
    var now = scan(), old = now.links[key];
    if (old) { updateNums(old, nums); first.links[key] = old; return; }
    var row = now.free.length ? now.free[0] : now.last + 1;
    if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), row - sh.getMaxRows());
    sh.getRange(row, 2, 1, 7).setValues([[now.no + 1, Utilities.formatDate(date, 'Asia/Seoul', 'yyyy. M. d'), instagramLiteral_('[@' + user + '] ' + (m.caption || '게시물')), m.permalink].concat(nums.map(function (v) { return v == null ? '' : v; }))]);
    first.links[key] = { row: row, nums: nums }; added++;
  });
  return added;
}
// Apps Script에서 한 번 직접 실행: 권한 승인 + 10분 간격 자동 수집 트리거 설치.
function installInstagramSync() {
  var result = instagramSync_(true);
  if (!result.configured) throw new Error('프로젝트 설정 → 스크립트 속성에 IG_ACCESS_TOKEN_계정이름을 먼저 입력해 주세요.');
  if (!result.accounts.some(function(account) { return account.ok; })) throw new Error('Instagram 연결을 확인해 주세요. ' + result.accounts.map(function(account) { return account.error; }).join(' / '));
  ScriptApp.getProjectTriggers().forEach(function(trigger) { if (trigger.getHandlerFunction() === 'syncInstagramNow') ScriptApp.deleteTrigger(trigger); });
  ScriptApp.newTrigger('syncInstagramNow').timeBased().everyMinutes(10).create();
  return result;
}
function syncInstagramNow() { return instagramSync_(true); }
// 팝업 직접 재생(action=igMedia): 연결된 계정의 게시물이면 영상·썸네일 주소만 돌려준다(파일은 저장하지 않음, 토큰도 돌려주지 않음).
// 게시물 코드 → API id 목록은 계정별로 6시간 캐시. 목록에 없으면(새 글일 수 있어) 2분이 지난 목록만 최신 1쪽을 더 읽어 합친다. 연결된 계정 글이 아니면 { found: false }.
// 읽지 못한 계정(토큰 만료 등)은 10분간 빈 목록으로 두어, 누를 때마다 다시 시도하느라 느려지지 않게 한다.
function igIndex_(token, i, fresh) {
  var cache = CacheService.getScriptCache(), ck = 'igix:' + i, hit = JSON.parse(cache.get(ck) || 'null');
  if (hit && (!fresh || hit.bad || Date.now() - hit.t < 120000)) return hit.m;
  var map = hit ? hit.m : {}, after = '';
  try {
    for (var page = 0; page < (hit ? 1 : 5); page++) {
      var batch = instagramRequest_('me/media?fields=id,permalink&limit=100' + (after ? '&after=' + encodeURIComponent(after) : ''), token);
      (batch.data || []).forEach(function (x) { if (x.permalink) map[instagramLinkKey_(x.permalink)] = x.id; });
      after = batch.paging && batch.paging.next && batch.paging.cursors && batch.paging.cursors.after;
      if (!after) break;
    }
  } catch (err) { if (!hit) cache.put(ck, JSON.stringify({ t: Date.now(), m: {}, bad: 1 }), 600); throw err; }
  try { cache.put(ck, JSON.stringify({ t: Date.now(), m: map }), 21600); } catch (e) {} // 캐시 한도(100KB)를 넘으면 캐시 없이
  return map;
}
function igPick_(m) {
  var kids = m.children && m.children.data || [];
  return { found: true, items: (kids.length ? kids : [m]).map(function (x) { return { video: x.media_type === 'VIDEO', url: x.media_url || '', thumb: x.thumbnail_url || '' }; }) };
}
// 화면이 한가할 때 미리 받아 두는 묶음(action=igAll): 연결된 계정마다 최근 100개의 주소. 1시간 캐시(글마다 한 칸, igMedia 와 함께 씀).
function igAll_() {
  var cache = CacheService.getScriptCache(), all = {};
  igTokens_().forEach(function (token, i) {
    try {
      var codes = JSON.parse(cache.get('igall:' + i) || 'null');
      if (codes) { var got = cache.getAll(codes.map(function (c) { return 'igm:' + c; })); codes.forEach(function (c) { if (got['igm:' + c]) all[c] = JSON.parse(got['igm:' + c]).items; }); return; }
      codes = []; var put = {}, after = '';
      for (var page = 0; page < 2; page++) {
        var batch = instagramRequest_('me/media?fields=permalink,media_type,media_url,thumbnail_url,children%7Bmedia_type,media_url,thumbnail_url%7D&limit=50' + (after ? '&after=' + encodeURIComponent(after) : ''), token);
        (batch.data || []).forEach(function (m) { if (!m.permalink) return; var c = instagramLinkKey_(m.permalink), v = igPick_(m); codes.push(c); all[c] = v.items; put['igm:' + c] = JSON.stringify(v); });
        after = batch.paging && batch.paging.next && batch.paging.cursors && batch.paging.cursors.after;
        if (!after) break;
      }
      cache.putAll(put, 3600); cache.put('igall:' + i, JSON.stringify(codes), 3500);
    } catch (err) { console.warn('인스타 주소 묶음 실패: ' + err.message); cache.put('igall:' + i, '[]', 600); } // 읽지 못한 계정은 10분간 건너뜀
  });
  return { media: all };
}
function igMedia_(code) {
  code = String(code || ''); if (!/^[\w-]{5,40}$/.test(code)) throw new Error('게시물 주소를 확인해 주세요.');
  var tokens = igTokens_();
  var cache = CacheService.getScriptCache(), hit = cache.get('igm:' + code), failed = '';
  if (hit) return JSON.parse(hit);
  for (var pass = 0; pass < 2; pass++) for (var i = 0; i < tokens.length; i++) {
    try {
      var id = igIndex_(tokens[i], i, pass === 1)[code]; if (!id) continue;
      var m = instagramRequest_(id + '?fields=media_type,media_url,thumbnail_url,children%7Bmedia_type,media_url,thumbnail_url%7D', tokens[i]);
      var out = igPick_(m);
      cache.put('igm:' + code, JSON.stringify(out), 3600); // 주소는 만료되므로 1시간만
      return out;
    } catch (err) { failed = err.message; } // 한 계정 오류가 다른 계정 조회를 막지 않게
  }
  if (failed) throw new Error(failed);
  return { found: false };
}

// 월간 매출표: 공개 API_KEY와 별개인 비공개 조회키가 있어야 읽을 수 있습니다.
var REVENUE_SS_ID = '1XoxsdvRVo8-L_zSuZp6kWzLdlHLqikXRVhYgnIZmQpw';
// 매출표 원본(월간요약 A1:AF100)을 비밀번호 확인 후 표시값 그대로 돌려준다. 화면 파싱은 revenue-model.js가 한다.
function revenueKeyCheck_(provided) {
  var expected = PropertiesService.getScriptProperties().getProperty('REVENUE_VIEW_KEY');
  if (!expected) throw new Error('매출표 비밀번호가 아직 설정되지 않았습니다.');
  if (String(provided || '') !== expected) throw new Error('매출 비밀번호가 맞지 않습니다.');
}
// 달별 분석 보관: 원본 매출 시트(소유자만 접근)의 '_분석보관' 탭 [월 | 분석 JSON | 저장시각 | 저장자]
function revenueArchive_(b, me) {
  revenueKeyCheck_(b.revenueKey);
  var ss = SpreadsheetApp.openById(REVENUE_SS_ID), sh = ss.getSheetByName('_분석보관');
  if (!sh) { sh = ss.insertSheet('_분석보관'); sh.getRange('A:D').setNumberFormat('@'); sh.appendRow(['월', '분석', '저장시각', '저장자']); sh.hideSheet(); }
  var last = sh.getLastRow(), rows = last > 1 ? sh.getRange(2, 1, last - 1, 6).getValues() : [];
  // 시트가 '2026-11'을 날짜로 바꿔 둔 경우도 'yyyy-MM'으로 읽는다. 5열 = 원본 파일 Drive id, 6열 = 원본 파일 이름
  rows = rows.map(function (r) { return [r[0] instanceof Date ? Utilities.formatDate(r[0], 'Asia/Seoul', 'yyyy-MM') : String(r[0]), r[1], r[2], r[3], String(r[4] || ''), String(r[5] || '')]; });
  // 'yyyy-MM' = 그 달 분석, 'yyyy-MM#담당자' = 그 담당자의 일일마감 원본 요약(이름 없이)
  if (b.op === 'list') { var keys = rows.map(function (r) { return String(r[0]); }).filter(String), files = {}; rows.forEach(function (r) { if (r[4]) files[r[0]] = r[5] || '원본.xlsx'; });
    var sm = revenueSheetMonth_(ss); if (sm && keys.indexOf(sm) >= 0 && !files[sm]) files[sm] = '매출 원본 시트(엑셀)'; // 원본 시트가 그 달 자료일 때만 시트 내보내기로 대신
    return { months: keys.filter(function (k) { return k.indexOf('#') < 0; }).sort().reverse(), parts: keys.filter(function (k) { return k.indexOf('#') > 0; }), files: files, saved: rows.reduce(function (o, r) { o[r[0]] = String(r[2] instanceof Date ? r[2].toISOString() : r[2]); return o; }, {}) }; }
  var month = String(b.month || ''); if (!/^\d{4}-\d{2}(#[^#]{1,20})?$/.test(month)) throw new Error('월 형식이 올바르지 않습니다');
  var idx = -1; for (var i = 0; i < rows.length; i++) if (String(rows[i][0]) === month) { idx = i + 2; break; }
  if (b.op === 'get') { if (idx < 0) throw new Error('보관된 분석이 없습니다'); return { data: JSON.parse(sh.getRange(idx, 2).getValue()), saved: String(rows[idx - 2][2] instanceof Date ? rows[idx - 2][2].toISOString() : rows[idx - 2][2]) }; }
  if (b.op === 'file') { // 원본 파일 내려받기(매출 비밀번호 확인 후)
    var fid = idx > 0 ? rows[idx - 2][4] : '';
    if (!fid) { // 따로 보관된 원본이 없으면: 가장 최근 달은 매출 원본 시트를 엑셀로 내려준다
      if (month !== revenueSheetMonth_(ss)) throw new Error('이 달은 원본 파일이 보관되어 있지 않아요. 그 달 파일을 한 번 다시 올리면 원본도 함께 보관돼요. (매출 원본 시트는 ' + (revenueSheetMonth_(ss) || '다른 달') + ' 자료라 대신 내려줄 수 없어요)');
      var res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + REVENUE_SS_ID + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) throw new Error('매출 원본 시트를 엑셀로 내보내지 못했어요 (' + res.getResponseCode() + ')');
      return { name: month + ' 매출 원본 시트.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', data: Utilities.base64Encode(res.getBlob().getBytes()), fromSheet: true };
    }
    var fb = DriveApp.getFileById(fid).getBlob(); return { name: rows[idx - 2][5] || fb.getName(), mime: fb.getContentType(), data: Utilities.base64Encode(fb.getBytes()) };
  }
  if (b.op !== 'save' && b.op !== 'saveFile') throw new Error('unknown op');
  // 올리기는 업로드 토큰(스크립트 속성 REVENUE_ADMIN_KEYS, 쉼표로 여러 개)이 있어야 한다
  var admins = String(PropertiesService.getScriptProperties().getProperty('REVENUE_ADMIN_KEYS') || '').split(',').map(function (x) { return x.trim(); }).filter(String);
  if (!admins.length) throw new Error('업로드 토큰이 아직 설정되지 않았습니다 (스크립트 속성 REVENUE_ADMIN_KEYS)');
  if (admins.indexOf(String(b.adminKey || '')) < 0) throw new Error('업로드 토큰이 맞지 않습니다');
  if (b.op === 'saveFile') { // 원본 엑셀을 Drive '아르스킨 매출 원본' 폴더에 보관하고 그 달 줄 5·6열에 연결
    if (idx < 0) throw new Error('먼저 분석을 보관해 주세요');
    var bytes = Utilities.base64Decode(String(b.data || '')); if (bytes.length > 15 * 1024 * 1024) throw new Error('파일이 너무 큽니다 (15MB 이하)');
    var P = PropertiesService.getScriptProperties(), rid = P.getProperty('REVENUE_FILES_ROOT'), root = null;
    try { root = rid ? DriveApp.getFolderById(rid) : null; if (root && root.isTrashed()) root = null; } catch (e) { root = null; }
    if (!root) { root = DriveApp.createFolder('아르스킨 매출 원본'); P.setProperty('REVENUE_FILES_ROOT', root.getId()); }
    var name = String(b.name || '원본.xlsx').replace(/[\\/:*?"<>|]/g, '_').slice(0, 120), old = rows[idx - 2][4];
    var f = root.createFile(Utilities.newBlob(bytes, String(b.mime || 'application/octet-stream'), month.replace('#', '_') + ' ' + name));
    sh.getRange(idx, 5, 1, 2).setValues([[f.getId(), name]]);
    if (old) try { DriveApp.getFileById(old).setTrashed(true); } catch (e) {} // 같은 달 예전 원본은 휴지통으로
    return { ok: true };
  }
  var text = JSON.stringify(b.data || {}); if (text.length > 45000) throw new Error('분석 결과가 너무 큽니다');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { var row = [month, text, new Date().toISOString(), me]; sh.getRange('A:A').setNumberFormat('@'); if (idx > 0) sh.getRange(idx, 1, 1, 4).setValues([row]); else sh.appendRow(row); } finally { lock.releaseLock(); }
  return { ok: true };
}
// 매출 원본 시트가 몇 월 자료인지: 월간요약 A1 'YYYY년 M월' → 'YYYY-MM'
function revenueSheetMonth_(ss) {
  try { var t = String(ss.getSheetByName('월간요약').getRange('A1').getDisplayValue()), m = t.match(/(\d{4})년\s*(\d{1,2})월/); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) : ''; } catch (e) { return ''; }
}
function revenueRows_(provided) {
  revenueKeyCheck_(provided);
  var sh = SpreadsheetApp.openById(REVENUE_SS_ID).getSheetByName('월간요약');
  if (!sh || sh.getSheetId() !== 1411519381) throw new Error('월간요약 시트를 확인해 주세요.');
  return sh.getRange('A1:AF100').getDisplayValues();
}
function revenueData_(provided) {
  var expected = PropertiesService.getScriptProperties().getProperty('REVENUE_VIEW_KEY');
  if (!expected) throw new Error('매출표 조회 연결을 준비 중입니다.');
  if (String(provided || '') !== expected) throw new Error('매출표 조회키를 확인해 주세요.');
  var ss = SpreadsheetApp.openById(REVENUE_SS_ID), sh = ss.getSheetByName('월간요약');
  if (!sh || sh.getSheetId() !== 1411519381) throw new Error('월간요약 시트를 확인해 주세요.');
  var range = sh.getRange('A1:AF100');
  var out = revenueParse_(range.getValues(), range.getDisplayValues());
  out.updated = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
  return out;
}
function revenueNumber_(value) {
  if (typeof value === 'number') return isFinite(value) ? value : null;
  var text = String(value == null ? '' : value).trim();
  if (!text || text.charAt(0) === '#') return null;
  var number = Number(text.replace(/[₩원,%\s]/g, ''));
  return isFinite(number) ? number : null;
}
function revenueParse_(values, display) {
  var title = String((display[0] || [])[0] || ''), match = title.match(/(\d{4})년\s*(\d{1,2})월/);
  if (!match) throw new Error('월간요약의 기준 연월을 확인해 주세요.');
  var year = Number(match[1]), month = Number(match[2]);
  if ((display[5] || [])[0] !== '날짜' || (display[5] || [])[2] !== '총금액' || (display[2] || [])[0] !== '보고 건수') throw new Error('월간요약 열 구성이 변경되었습니다.');
  var number = function(r,c) { return revenueNumber_((values[r] || [])[c]); };
  var total = number(3,2), count = number(3,0);
  if (total == null || count == null) throw new Error('월간 합계에 계산 오류가 있습니다. 원본 시트를 확인해 주세요.');
  var metric = { total: total, count: count, vegas: number(3,4), upsellBasis: number(3,6), checkDifference: number(3,16) };
  var paymentCols = [[8,'강남언니/바비톡'],[10,'카드'],[12,'현금'],[14,'큐릭'],[18,'기타/계좌']];
  var payments = paymentCols.map(function(x) { return { name: x[1], value: number(3,x[0]) }; });
  var daily = [];
  for (var r = 6; r < 37; r++) {
    var label = String((display[r] || [])[0] || ''), date = label.match(/^(\d{1,2})-(\d{1,2})$/);
    if (!date || Number(date[1]) !== month) continue;
    var day = Number(date[2]);
    daily.push({ day: day, label: label, weekday: new Date(Date.UTC(year,month-1,day)).getUTCDay(), count: number(r,1), total: number(r,2), cumulative: number(r,10) });
  }
  var staff = [];
  for (var r = 6; r < 9; r++) if ((display[r] || [])[13]) staff.push({ name: display[r][13], count: number(r,14), total: number(r,15), checkDifference: number(r,22) });
  var categories = [];
  for (var r = 6; r < 21; r++) if ((display[r] || [])[26]) {
    var ratio = number(r,28); if (typeof (values[r] || [])[28] === 'string' && String(values[r][28]).indexOf('%') >= 0 && ratio != null) ratio /= 100;
    categories.push({ name: display[r][26], count: number(r,27), ratio: ratio, domestic: number(r,29), overseas: number(r,30) });
  }
  var countryHeader = -1;
  for (var r = 40; r < Math.min(display.length,100); r++) if ((display[r] || [])[0] === '국가별 총금액') { countryHeader = r + 1; break; }
  var countries = [];
  if (countryHeader >= 0) for (var c = 1; c <= 6; c++) {
    var sum = 0, valid = true;
    for (var r = countryHeader+1; r < Math.min(values.length,countryHeader+33); r++) {
      if (!/^\d{1,2}-\d{1,2}$/.test(String((display[r] || [])[0] || ''))) continue;
      var v = number(r,c); if (v == null) valid = false; else sum += v;
    }
    countries.push({ name: display[countryHeader][c], value: valid ? sum : null });
  }
  var active = daily.filter(function(d) { return d.count > 0; });
  var validDaily = daily.length === new Date(Date.UTC(year, month, 0)).getUTCDate() && daily.every(function(d) { return d.total != null && d.count != null; });
  var sumDaily = validDaily ? daily.reduce(function(sum,d) { return sum+d.total; },0) : null;
  var sumCount = validDaily ? daily.reduce(function(sum,d) { return sum+d.count; },0) : null;
  var sumPayments = payments.every(function(x) { return x.value != null; }) ? payments.reduce(function(sum,x) { return sum+x.value; },0) : null;
  var sumCountries = countries.length && countries.every(function(x) { return x.value != null; }) ? countries.reduce(function(sum,x) { return sum+x.value; },0) : null;
  metric.recordedDays = active.length; metric.averageRecord = count ? total/count : null;
  metric.averageRecordedDay = active.length ? total/active.length : null;
  var abroad = countries.filter(function(x) { return x.name !== '국내'; });
  metric.overseasShare = total && abroad.length && abroad.every(function(x) { return x.value != null; }) ? abroad.reduce(function(sum,x) { return sum+x.value; },0)/total : null;
  var weeks = [];
  var firstOffset = (new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7;
  daily.forEach(function(d) { var i = Math.floor((d.day-1+firstOffset)/7); if (!weeks[i]) weeks[i]={ name: (i+1)+'주차', total: 0, count: 0, days: 0, valid: true }; weeks[i].days++; if(d.total==null||d.count==null) weeks[i].valid=false; else { weeks[i].total+=d.total; weeks[i].count+=d.count; } });
  return { schema: 1, title: title, year: year, month: month, metric: metric, daily: daily, staff: staff, payments: payments, countries: countries, categories: categories, weeks: weeks.filter(Boolean),
    checks: { staffDifference: staff.length && staff.every(function(s) { return s.total != null; }) ? total-staff.reduce(function(sum,s) { return sum+s.total; },0) : null, cumulativeDifference: daily.length && daily[daily.length-1].cumulative != null ? total-daily[daily.length-1].cumulative : null, dailyDifference: sumDaily == null ? null : total-sumDaily, countDifference: sumCount == null ? null : count-sumCount, paymentDifference: sumPayments == null ? null : total-sumPayments, countryDifference: sumCountries == null ? null : total-sumCountries } };
}

/* ---------- 공휴일: '대한민국의 휴일' 캘린더를 공통 시트 holidays 탭에 캐시 ---------- */
var HOLIDAY_CAL = 'ko.south_korea#holiday@group.v.calendar.google.com';
var HOLIDAY_HEADER = ['날짜', '이름', '출처']; // 출처: auto(캘린더) | manual(직접 추가)

function holidaySheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통'));
  var sh = ss.getSheetByName('holidays');
  if (!sh) { sh = ss.insertSheet('holidays'); sh.getRange('A:C').setNumberFormat('@'); sh.appendRow(HOLIDAY_HEADER); sh.setFrozenRows(1); }
  return sh;
}
function holidayRows_(sh) { return sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues().filter(function (r) { return r[0]; }); }
function holidayWrite_(sh, rows) {
  rows.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, 3).setValues(rows);
}
function holidayFetch_(year) {
  var cal = CalendarApp.getCalendarById(HOLIDAY_CAL) || CalendarApp.subscribeToCalendar(HOLIDAY_CAL);
  var out = [];
  cal.getEvents(new Date(year, 0, 1), new Date(year + 1, 0, 1)).forEach(function (ev) {
    if (!ev.isAllDayEvent() || /기념일/.test(ev.getDescription()) || /노동절|근로자/.test(ev.getTitle())) return; // 기념일·노동절(병원 근무일)은 휴일 아님
    for (var d = new Date(ev.getAllDayStartDate()); d < ev.getAllDayEndDate(); d.setDate(d.getDate() + 1))
      out.push([Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd'), ev.getTitle(), 'auto']);
  });
  return out;
}
// 올해·내년 auto 행이 없거나 fresh 요청이면 캘린더에서 다시 받아 그 해의 auto 행만 교체 (manual 행은 유지)
function holidays_(fresh) {
  var sh = holidaySheet_(), rows = holidayRows_(sh), y = Number(todayKst_().slice(0, 4)), changed = false;
  [y, y + 1].forEach(function (yr) {
    var has = rows.some(function (r) { return r[2] === 'auto' && r[0].slice(0, 4) === String(yr); });
    if (has && !fresh) return;
    var got = holidayFetch_(yr);
    if (!got.length) return; // 캘린더 응답이 비면 기존 캐시 유지
    rows = rows.filter(function (r) { return !(r[2] === 'auto' && r[0].slice(0, 4) === String(yr)); }).concat(got);
    changed = true;
  });
  if (changed) { var lock = LockService.getScriptLock(); lock.waitLock(10000); try { holidayWrite_(sh, rows); } finally { lock.releaseLock(); } }
  return rows.filter(function (r) { return !(r[2] === 'auto' && /노동절|근로자/.test(r[1])); }).map(function (r) { return { date: r[0], name: r[1], source: r[2] }; });
}
function holidayEdit_(body) {
  var date = String(body.date || ''), name = String(body.name || '').trim().slice(0, 40);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('날짜 형식이 올바르지 않습니다');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = holidaySheet_();
    var rows = holidayRows_(sh).filter(function (r) { return !(r[2] === 'manual' && r[0] === date); }); // 직접 추가한 휴일만 지울 수 있음
    if (body.action === 'holidayAdd') rows.push([date, name || '휴무', 'manual']);
    holidayWrite_(sh, rows);
    return rows.map(function (r) { return { date: r[0], name: r[1], source: r[2] }; });
  } finally { lock.releaseLock(); }
}

/* ---------- 날짜 보고서 자동 생성: 직전 근무일의 이어갈 업무를 그날로 복사 ---------- */
var TASK_KEYS_ = ['주간고정', '데일리고정', '배치예정', '팔로업', '변동업무', '릴스업무'];
var FLOW_ = ['배치예정', '변동업무', '팔로업'];
var NO_CARRY_ = ['타임라인', '마케팅공통', '회의', '회의일정', '프로젝트', '하위업무', '원장님완료', '원장님리스트', '원장님숙제']; // 원장님 섹션은 원장님 숙제 페이지로 대체
function isoWeek_(d) { // 'YYYY-Www' (월요일 시작, ISO 8601)
  var t = new Date(d + 'T00:00:00Z'), wd = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - wd);
  var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return t.getUTCFullYear() + '-W' + ('0' + Math.ceil(((t - y0) / 864e5 + 1) / 7)).slice(-2);
}
function shiftKst_(d, n) { var t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
function newId_(d, i) { return d.replace(/-/g, '') + '-' + Date.now().toString(36) + ('00' + i.toString(36)).slice(-3); }
function isWorkday_(d, who) { // 마케터 월~금, 원장님 월~토 (공휴일 제외)
  var wd = new Date(d + 'T00:00:00Z').getUTCDay();
  return wd !== 0 && (wd !== 6 || who === DIRECTOR) && !holidays_(false).some(function (h) { return h.date === d; });
}
// 멱등: 같은 사람·날짜는 한 번만 자동 생성 (사용자가 그날 행을 지워도 다시 만들지 않음). force 는 '전일 가져오기' 버튼.
// 생성 기록은 스크립트 속성 GEN_MARKS 하나(JSON)에 최근 60일만 보관. 예전 방식(GEN_사람_날짜 키 하나씩)은 처음 실행 때 옮기고 지운다.
function genMarks_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('GEN_MARKS') || '{}'); } catch (e) { return {}; } }
function genMarksSave_(marks) {
  var cut = shiftKst_(todayKst_(), -60), keep = {};
  Object.keys(marks).forEach(function (k) { if (k.slice(-10) >= cut) keep[k] = 1; });
  PropertiesService.getScriptProperties().setProperty('GEN_MARKS', JSON.stringify(keep));
}
function generateDay_(who, d, force) {
  if (!sheetIdFor(who) || who === '공통') throw new Error('no sheet for ' + who);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d))) throw new Error('날짜 형식이 올바르지 않습니다');
  var mark = who + '_' + d;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var marks = genMarks_(), setMark = function () { marks[mark] = 1; genMarksSave_(marks); };
    if (!force && (marks[mark] || listRows(who, d, d).length)) return { rows: [], skipped: true };
    var prev = listRows(who, shiftKst_(d, -30), shiftKst_(d, -1));
    var src = prev.map(function (r) { return r.date; }).sort().pop();
    if (!src) { setMark(); return { rows: [], src: '' }; }
    var srcRows = prev.filter(function (r) { return r.date === src; });
    var isDone = function (r) { return r.status === 'done' || r.status === '⭕'; };
    // 이월 규칙: 데일리=매일 시작 전으로 / 주간=같은 주엔 상태 유지, 새 주엔 시작 전으로 / 그 외 업무=완료되면 끝
    var newWeek = isoWeek_(d) !== isoWeek_(src);
    var parents = srcRows.filter(function (r) {
      if (/^rep:[dw]$/.test(r.col) && String(r.section).indexOf('카드:') === 0) return true; // 직접 만든 카드의 반복 항목: 완료해도 계속
      if (who === DIRECTOR) return ['타임라인', '원장님일정', '원장님완료'].indexOf(r.section) < 0 && !((r.section === '원장님리스트' || r.section === '원장님숙제' || r.section === '팔로업' || String(r.section).indexOf('카드:') === 0) && isDone(r)); // 원장님: 끝난 리스트·숙제·일정은 넘기지 않음
      if (NO_CARRY_.indexOf(r.section) >= 0) return false;
      if (r.section === '데일리고정' || r.section === '주간고정') return true;
      return !((TASK_KEYS_.indexOf(r.section) >= 0 || String(r.section).indexOf('카드:') === 0) && isDone(r)); // 직접 만든 카드도 완료되면 끝
    });
    var ids = {}, n = 0, copies = [];
    parents.forEach(function (r) {
      ids[r.id] = newId_(d, n++);
      var st = r.section === '데일리고정' || (r.section === '주간고정' && newWeek) || r.col === 'rep:d' || (r.col === 'rep:w' && newWeek) ? 'todo' : r.status;
      var c = copyOf_(r, ids[r.id], d, st, r.col);
      if (who !== DIRECTOR && FLOW_.indexOf(r.section) >= 0) // 원장님 팔로업은 제자리. 자동 배치: 하위 업무 있으면 팔로업, 시작 전이면 배치예정, 진행 중이면 변동업무
        c.section = srcRows.some(function (x) { return x.section === '하위업무' && x.col === r.id; }) ? '팔로업' : (st === 'todo' || !st) && r.section !== '변동업무' ? '배치예정' : '변동업무'; // 이미 변동업무에 배치한 건 시작 전이어도 그대로
      if (st === r.status && isDone(r)) c.completed = r.completed; // 같은 주 주간업무는 완료일도 유지
      copies.push(c);
    });
    srcRows.forEach(function (r) {
      if (!((r.section === '프로젝트' || r.section === '하위업무') && ids[r.col])) return;
      var weeklyReset = newWeek && srcRows.some(function (p) { return p.id === r.col && p.section === '주간고정'; });
      if (weeklyReset) return; // 주간고정의 하위 업무는 그 주에만: 새 주에는 넘기지 않음(주간고정 업무 자체는 시작 전으로 다시)
      copies.push(copyOf_(r, newId_(d, n++), d, r.status, ids[r.col]));
    });
    if (copies.length) {
      var sh = monthSheet(who, d, true), now = new Date().toISOString();
      ID_POS_ = {}; // 여러 줄을 한꺼번에 붙이므로 위치표는 다시 읽게
      var cv = copies.map(function (o) { return [o.id, o.date, o.section, o.col, o.status, o.text, o.start, o.end, now, o.created, o.completed || '', o.origin, o.order || '']; });
      sh.getRange(sh.getLastRow() + 1, 1, copies.length, NCOL).setValues(cv); cv.forEach(function (v) { sbUp_(who, v); });
    }
    setMark();
    return { rows: copies, src: src };
  } finally { lock.releaseLock(); }
}
function copyOf_(r, id, d, status, col) {
  var keep = (status === 'done' || status === '⭕') && status === r.status; // 완료 상태 그대로 넘어가면 완료일도 그대로(하위 업무 포함)
  return { id: id, date: d, section: r.section, col: col || '', status: status || '', text: r.text, start: r.start, end: r.end, created: r.created || r.date, completed: keep ? (r.completed || r.date) : '', origin: r.origin || r.id, order: r.order || '' };
}
// 트리거 진입점: 평일(공휴일 제외) 00:05 KST 에 모든 사람의 그날 보고서 생성
function dailyGenerate() {
  var d = todayKst_();
  Object.keys(REPORT_SHEETS).forEach(function (who) { if (who !== '공통' && isWorkday_(d, who)) try { generateDay_(who, d, false); } catch (e) { console.error(who, e); } });
  try { trialSync_(d); } catch (e) { console.error('trialSync', e); } // 체험단·리얼모델 예약 → 미스타전 변동업무
  try { inventoryNewMonth(); } catch (e) { console.error('inventoryNewMonth', e); }
  try { stockDaily_(); } catch (e) { console.error('stockDaily', e); } // 재고 부족 → 간호팀 잔디(웹훅 있을 때만)
  try { xsNewYear_(); } catch (e) { console.error('xsNewYear', e); } // 12월 24일부터: 오프표·오버타임 다음 해 탭
}
// 간호·피부 재고조사표: 달이 바뀌면 지난달 파일 사본 → 기준 월 변경, 현재고를 전월 마감 재고로, 입고·출고 비움 (매일 돌지만 달마다 한 번만 만든다)
var INVENTORY_START_ID = '1VAUS3GAJ5Hf4muUlHtFRnoksRw54TOnyiJz40OrnsEM'; // 2026년 12월 파일
// 관리자 범위는 기존 직원 관리·연월차 관리자와 동일. 수정은 직원 명단의 간호·피부팀만.
function inventoryAccess_(me) {
  if (!me || revenueOnly_(me)) return { read: false, edit: false };
  var edit = staffList_().some(function (s) { return s.name === canon_(me) && /^(간호|피부)(팀)?$/.test(s.team); });
  return { read: edit || inList_(OFFBOARDERS, me), edit: edit };
}
function inventoryVersion_(values, formulas) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify([values, formulas]), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function inventoryRow_(row, values, display, formulas, layout) {
  if (!values[0] || formulas[2] || typeof values[5] !== 'number') return null; // 제목·합계행은 저장 대상으로 쓰지 않는다
  return { row: row, values: display, quantities: [values[3], values[4]], formulas: formulas.map(Boolean), version: inventoryVersion_(values, formulas),
    editable: [3, 4].map(function (c) { return layout && !formulas[c] && (values[c] === '' || typeof values[c] === 'number'); }) };
}
function inventoryLayout_(sh) {
  var h = sh.getRange(1, 1, 5, 6).getDisplayValues();
  return h.some(function (r) { return /입고/.test(r[3]); }) && h.some(function (r) { return /출고/.test(r[4]); });
}
function inventoryData_(ss, tab, access) {
  var tabs = ss.getSheets().map(function (sh) { return sh.getName(); }).filter(function (n) { return /^(간호|피부)_/.test(n); });
  if (!tabs.length) throw new Error('간호·피부 재고 탭을 찾지 못했습니다');
  if (tab && tabs.indexOf(tab) < 0) throw new Error('허용된 재고 분류가 아닙니다');
  var name = tab || tabs[0], sh = ss.getSheetByName(name), count = sh.getLastRow() - 5, rows = [], layout = inventoryLayout_(sh);
  if (count > 0) {
    var range = sh.getRange(6, 1, count, 6), v = range.getValues(), d = range.getDisplayValues(), f = range.getFormulas();
    v.forEach(function (r, i) { var row = inventoryRow_(i + 6, r, d[i], f[i], layout); if (row) rows.push(row); });
  }
  return { fileId: ss.getId(), period: ss.getSheetByName('통합 요약').getRange('B4').getDisplayValue(), tabs: tabs, tab: name,
    canEdit: access.edit, rows: rows, warning: layout ? '' : '입고·출고 열 구조를 확인할 수 없어 조회만 가능합니다. 원본 표를 확인해 주세요.' };
}
function inventory_(b, me, audit) {
  var access = inventoryAccess_(me);
  if (!access.read || audit) throw new Error('재고조사표 접근 권한이 없습니다');
  if (b.op !== 'read' && b.op !== 'save') throw new Error('지원하지 않는 재고 요청입니다');
  if (b.op === 'save' && !access.edit) throw new Error('입고·출고 수정은 간호·피부팀원만 가능합니다');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var id = PropertiesService.getScriptProperties().getProperty('INVENTORY_CUR') || INVENTORY_START_ID;
    var ss = SpreadsheetApp.openById(id);
    if (b.op === 'read') return inventoryData_(ss, String(b.tab || ''), access);
    if (b.fileId !== id || b.period !== ss.getSheetByName('통합 요약').getRange('B4').getDisplayValue()) throw new Error('기준 월이 변경됐습니다. 새로고침 후 다시 입력해 주세요');
    if (typeof b.tab !== 'string' || !/^(간호|피부)_/.test(b.tab)) throw new Error('허용된 재고 분류가 아닙니다');
    var sh = ss.getSheetByName(b.tab);
    if (!sh || !Number.isInteger(b.row) || b.row < 6 || b.row > sh.getLastRow()) throw new Error('올바른 재고 품목이 아닙니다');
    var range = sh.getRange(b.row, 1, 1, 6), v = range.getValues()[0], f = range.getFormulas()[0];
    var row = inventoryRow_(b.row, v, range.getDisplayValues()[0], f, inventoryLayout_(sh));
    if (!row || b.version !== row.version) throw new Error('다른 사람이 먼저 수정했거나 품목이 바뀌었습니다. 새로고침 후 확인해 주세요');
    var changes = b.changes;
    if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw new Error('입고·출고 값을 확인해 주세요');
    var keys = Object.keys(changes);
    if (!keys.length || keys.some(function (k) { return k !== 'incoming' && k !== 'outgoing'; })) throw new Error('입고·출고만 수정할 수 있습니다');
    // 모든 값을 확인한 뒤 한 번에 저장해 일부만 반영되는 일을 피한다. 수식·다른 열은 쓰지 않는다.
    keys.forEach(function (k) {
      var i = k === 'incoming' ? 0 : 1, value = changes[k];
      if (!row.editable[i]) throw new Error('수식 또는 보호된 재고 칸은 수정할 수 없습니다');
      if (value !== '' && (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1e12)) throw new Error('수량은 0 이상의 숫자로 입력해 주세요');
    });
    if (keys.length === 2) sh.getRange(b.row, 4, 1, 2).setValues([[changes.incoming, changes.outgoing]]);
    else { var key = keys[0]; sh.getRange(b.row, key === 'incoming' ? 4 : 5).setValue(changes[key]); }
    SpreadsheetApp.flush();
    return inventoryData_(ss, b.tab, access);
  } finally { lock.releaseLock(); }
}
function inventoryNewMonth() {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { return inventoryNewMonthLocked_(); } finally { lock.releaseLock(); }
}
function inventoryNewMonthLocked_() {
  var P = PropertiesService.getScriptProperties(), srcId = P.getProperty('INVENTORY_CUR') || INVENTORY_START_ID;
  var now = new Date(), y = +Utilities.formatDate(now, 'Asia/Seoul', 'yyyy'), m = +Utilities.formatDate(now, 'Asia/Seoul', 'M'), label = y + '년 ' + m + '월';
  var b4 = SpreadsheetApp.openById(srcId).getSheetByName('통합 요약').getRange('B4');
  if (b4.getDisplayValue().replace(/\s/g, '') === label.replace(/\s/g, '')) return srcId; // 이번 달 파일이 이미 있음
  var src = DriveApp.getFileById(srcId), parents = src.getParents(), name = label + ' 간호_피부 재고조사표', copy;
  try { copy = parents.hasNext() ? src.makeCopy(name, parents.next()) : src.makeCopy(name); } catch (e) { copy = src.makeCopy(name); } // 폴더 쓰기 권한이 없으면 내 드라이브에
  var ss = SpreadsheetApp.openById(copy.getId()), nb4 = ss.getSheetByName('통합 요약').getRange('B4');
  nb4.setValue(b4.getValue() instanceof Date ? new Date(y, m - 1, 1) : label);
  ss.getSheets().forEach(function (sh) {
    if (!/^(간호|피부)_/.test(sh.getName()) || sh.getLastRow() < 6) return;
    var r = sh.getRange(6, 1, sh.getLastRow() - 5, 6), v = r.getValues(), f = r.getFormulas();
    v.forEach(function (row, i) {
      if (!row[0] || typeof row[5] !== 'number' || f[i][2]) return; // 품목 줄만, 전월 칸이 수식이면 건드리지 않음
      var at = i + 6; sh.getRange(at, 3).setValue(row[5]);
      if (!f[i][3]) sh.getRange(at, 4).clearContent(); if (!f[i][4]) sh.getRange(at, 5).clearContent();
    });
  });
  P.setProperty('INVENTORY_CUR', copy.getId());
  return copy.getId();
}
/* ---------- 간호·피부 재고 · 부족 알림: 이번 달 재고조사표(INVENTORY_CUR)를 읽기만 한다. 부족 기준은 스크립트 속성 STOCK_MIN {키: 수량}
   보기 기본값(메뉴 권한 표에서 따로 켜면 다른 사람도) = 간호·피부 직원(연월차 명단 부서) + 이름에 간호·피부가 든 공용 계정 + 원장님 + 관리자. 기준 수정 = 간호 팀장(STOCK_LEAD, 관리자가 지정) + 관리자 ---------- */
function stockEligible_(me) {
  if (!me) return false; if (me === ADMIN || me === DIRECTOR || inList_(OFFBOARDERS, me) || /간호|피부/.test(me)) return true; // 관리자급(퇴사 처리 권한자)도 조회
  return (denyFor_.staff = denyFor_.staff || staffList_()).some(function (x) { return x.name === canon_(me) && /간호|피부/.test(x.team); });
}
function stockLead_() {
  var v = PropertiesService.getScriptProperties().getProperty('STOCK_LEAD'); if (v !== null) return v;
  var n = staffList_().filter(function (x) { return /간호/.test(x.team); }), h = n.filter(function (x) { return x.pos === '팀장'; }); if (h.length) n = h;
  return n.length === 1 ? n[0].name : ''; // 지정 전: 간호 부서의 팀장, 팀장이 없으면 한 명뿐일 때 그 사람
}
function stockMins_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('STOCK_MIN') || '{}'); } catch (e) { return {}; } }
function stockNum_(v) { var s = String(v == null ? '' : v).replace(/[,\s]/g, ''); return /^-?\d+(\.\d+)?$/.test(s) ? +s : null; }
// 분류 탭마다: 6행부터 품목(빈 줄까지), 일자별 표의 「계 (월말)」 줄에서 품목별 입고·출고·현재고(일자별 기록이 실제 재고). 없으면 위 요약 칸
function stockRead_(fresh) {
  var cache = CacheService.getScriptCache(), id = PropertiesService.getScriptProperties().getProperty('INVENTORY_CUR') || INVENTORY_START_ID, ck = 'stock:' + id;
  if (!fresh) { var hit = cache.get(ck); if (hit) return JSON.parse(hit); }
  var ss = SpreadsheetApp.openById(id), items = [], month = '';
  try { month = ss.getSheetByName('통합 요약').getRange('B4').getDisplayValue(); } catch (e) {}
  ss.getSheets().forEach(function (sh) {
    var m = sh.getName().match(/^(간호|피부)_(.+)$/); if (!m || sh.getLastRow() < 6) return;
    var v = sh.getDataRange().getDisplayValues(), hi = -1, si = -1;
    for (var i = 5; i < v.length; i++) { if (hi < 0 && String(v[i][0]).trim() === '날짜') hi = i; if (hi >= 0 && /^계/.test(String(v[i][0]).trim())) { si = i; break; } }
    for (var r = 5; r < v.length && String(v[r][0]).trim() && String(v[r][0]).trim() !== '일자별 입고 · 출고 · 현재고'; r++) {
      var name = String(v[r][0]).trim(), it = { key: m[1] + '|' + m[2] + '|' + name, team: m[1], cat: m[2], name: name, prev: stockNum_(v[r][2]), inQ: stockNum_(v[r][3]), outQ: stockNum_(v[r][4]), stock: stockNum_(v[r][5]) };
      if (hi >= 0 && si >= 0) { var c = v[hi].indexOf(name); if (c >= 0 && stockNum_(v[si][c + 2]) !== null) { it.stock = stockNum_(v[si][c + 2]); it.inQ = stockNum_(v[si][c]) || 0; it.outQ = stockNum_(v[si][c + 1]) || 0;
        it.log = {}; for (var q = hi + 1; q < si; q++) { var dd = stockDate_(v[q][0], month); if (dd && (String(v[q][c]).trim() || String(v[q][c + 1]).trim())) it.log[dd] = [String(v[q][c]).trim(), String(v[q][c + 1]).trim()]; } } }
      items.push(it);
    }
  });
  var out = { items: items, month: month, url: 'https://docs.google.com/spreadsheets/d/' + id + '/edit', at: new Date().toISOString() };
  try { cache.put(ck, JSON.stringify(out), 300); } catch (e) {}
  return out;
}
// 일자별 표의 「12월 4일」 → 2026-12-04 (연도는 기준 월에서)
function stockDate_(a, month) { var m = String(a).match(/^(\d{1,2})월\s*(\d{1,2})일/), y = (String(month).match(/(20\d\d)/) || [])[1]; return m && y ? y + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) : ''; }
// 입고·출고는 간호·피부팀원(+간호·피부 공용 계정)만 쓴다. 관리자·원장님은 보기만(사용자 결정 2026-12-04)
function stockCanLog_(me) { return !!me && me !== DIRECTOR && (/간호|피부/.test(me) || (denyFor_.staff = denyFor_.staff || staffList_()).some(function (x) { return x.name === canon_(me) && /간호|피부/.test(x.team); })); }
// 부족 = 현재고 ≤ 기준 수량, 품절 = 현재고 ≤ 0 (기준이 없어도 알림)
function stockShort_(d, mins) { return d.items.filter(function (x) { var mn = mins[x.key]; return x.stock !== null && (x.stock <= 0 || (typeof mn === 'number' && x.stock <= mn)); }); }
function stock_(b, me, audit) {
  if (!me || denyFor_(me).indexOf('stock') >= 0 && me !== ADMIN) throw new Error('재고 화면 권한이 없습니다');
  var op = b.op || 'list', P = PropertiesService.getScriptProperties(), lead = stockLead_(), canEdit = !audit && (me === ADMIN || (!!lead && canon_(me) === canon_(lead)));
  var pack = function (d) { var mins = stockMins_(); return { items: d.items, month: d.month, url: d.url, at: d.at, mins: mins, short: stockShort_(d, mins).length, lead: lead, canEdit: canEdit, canLog: !audit && stockCanLog_(me), admin: me === ADMIN && !audit, cands: me === ADMIN ? staffList_().filter(function (x) { return /간호|피부/.test(x.team); }).map(function (x) { return x.name; }) : undefined }; };
  if (op === 'list') return pack(stockRead_(!!b.fresh));
  if (op === 'count') { var d0 = stockRead_(false); return { short: stockShort_(d0, stockMins_()).length }; }
  if (audit) throw new Error('검수용 코드는 읽기 전용입니다');
  var lk = LockService.getScriptLock(); lk.waitLock(10000);
  try {
    if (op === 'lead') { if (me !== ADMIN) throw new Error('간호 팀장 지정은 관리자(미스타전)만 할 수 있습니다'); P.setProperty('STOCK_LEAD', String(b.name || '').slice(0, 30)); lead = stockLead_(); canEdit = true; return pack(stockRead_(false)); }
    if (op === 'log') { // 원본 시트 일자별 표의 그 날짜·품목 입고/출고 칸에 직접 쓴다(수식 칸은 건드리지 않음)
      if (!stockCanLog_(me)) throw new Error('입고·출고 입력은 간호·피부팀만 할 수 있습니다');
      var kp = String(b.key || '').split('|'); if (kp.length < 3) throw new Error('품목을 찾지 못했어요');
      var id = P.getProperty('INVENTORY_CUR') || INVENTORY_START_ID, ss = SpreadsheetApp.openById(id), sh = ss.getSheetByName(kp[0] + '_' + kp[1]); if (!sh || !/^(간호|피부)$/.test(kp[0])) throw new Error('재고 분류를 찾지 못했어요');
      var month = ss.getSheetByName('통합 요약').getRange('B4').getDisplayValue(), v = sh.getDataRange().getDisplayValues(), hi = -1, si = -1, row = -1;
      for (var i = 5; i < v.length; i++) { if (hi < 0 && String(v[i][0]).trim() === '날짜') hi = i; if (hi >= 0 && /^계/.test(String(v[i][0]).trim())) { si = i; break; } }
      var c = hi >= 0 ? v[hi].indexOf(kp.slice(2).join('|')) : -1; if (c < 0 || si < 0) throw new Error('원본 시트에서 이 품목의 일자별 칸을 찾지 못했어요');
      for (var q = hi + 1; q < si; q++) if (stockDate_(v[q][0], month) === String(b.date)) { row = q; break; }
      if (row < 0) throw new Error('이번 달 재고조사표에 없는 날짜예요 (' + month + ')');
      var rg = sh.getRange(row + 1, c + 1, 1, 2), f = rg.getFormulas()[0], cur = rg.getDisplayValues()[0];
      ['inQ', 'outQ'].forEach(function (k, j) {
        if (b[k] === undefined) return; if (f[j]) throw new Error('수식 칸이라 대시보드에서 바꿀 수 없어요');
        if (b.was && String(b.was[j] == null ? '' : b.was[j]).replace(/,/g, '') !== String(cur[j]).replace(/,/g, '').trim()) throw new Error('다른 사람이 먼저 바꿨어요. 새로고침 후 다시 입력해 주세요');
        var x = b[k]; if (x !== '' && !(typeof x === 'number' && x >= 0 && x < 1e6)) throw new Error('수량은 0 이상의 숫자로 넣어 주세요');
      });
      ['inQ', 'outQ'].forEach(function (k, j) { if (b[k] !== undefined) sh.getRange(row + 1, c + 1 + j).setValue(b[k]); });
      SpreadsheetApp.flush(); return pack(stockRead_(true));
    }
    if (op === 'min') {
      if (!canEdit) throw new Error('부족 기준은 간호 팀장과 관리자만 바꿀 수 있습니다');
      var mins = stockMins_(), set = b.mins || {}, n = 0;
      Object.keys(set).slice(0, 500).forEach(function (k) { var q = set[k]; k = String(k).slice(0, 120); if (q === null || q === '') delete mins[k]; else { q = Math.floor(+q); if (!(q >= 0 && q < 100000)) throw new Error('기준 수량은 0 이상의 숫자로 넣어 주세요'); mins[k] = q; } n++; });
      P.setProperty('STOCK_MIN', JSON.stringify(mins)); P.setProperty('STOCK_MIN_AT', JSON.stringify({ by: me, at: new Date().toISOString(), n: n }));
      return pack(stockRead_(false));
    }
    throw new Error('알 수 없는 요청입니다');
  } finally { lk.releaseLock(); }
}
// 매일 아침(dailyGenerate): 부족 품목이 있으면 잔디로 한 번. 간호팀 잔디 웹훅(스크립트 속성 STOCK_JANDI_WEBHOOK)이 있을 때만
function stockDaily_() {
  var url = String(PropertiesService.getScriptProperties().getProperty('STOCK_JANDI_WEBHOOK') || '').trim();
  if (!/^https:\/\/wh\.jandi\.com\/connect-api\/webhook\//.test(url)) return;
  var list = stockShort_(stockRead_(true), stockMins_()); if (!list.length) return;
  var mins = stockMins_(), lines = list.slice(0, 30).map(function (x) { return '· ' + x.name + ' (' + x.team + '·' + x.cat + ') 현재 ' + x.stock + (typeof mins[x.key] === 'number' ? ' / 기준 ' + mins[x.key] : '') + (x.stock <= 0 ? ' 품절' : ''); }).join('\n');
  UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { Accept: 'application/vnd.tosslab.jandi-v2+json' }, muteHttpExceptions: true,
    payload: JSON.stringify({ body: '📦 재고 부족 ' + list.length + '개 품목', connectColor: '#F04452', connectInfo: [{ title: '아르스킨 대시보드 → 간호·피부 재고', description: lines + (list.length > 30 ? '\n외 ' + (list.length - 30) + '개' : '') }] }) });
}
// 편집기에서 한 번만 실행: 기존 트리거를 지우고 매일 00:05(Asia/Seoul) 트리거를 다시 만든다
function setupDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dailyGenerate') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('dailyGenerate').timeBased().everyDays(1).atHour(0).nearMinute(5).inTimezone('Asia/Seoul').create();
  stopScheduledNag();
}
// 잔디 정기 재촉(13·15·18시)은 껐다. 남아 있던 트리거가 한 번 실행되면 메시지 없이 스스로 지운다.
function scheduledNag() { stopScheduledNag(); }
function stopScheduledNag() { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'scheduledNag') ScriptApp.deleteTrigger(t); }); }
// 잔디 수신 웹훅(스크립트 속성 JANDI_WEBHOOK)이 있으면 메시지를 보낸다. 결과(성공 여부·응답)를 돌려준다.
function jandiSend_(title, body) {
  var url = String(PropertiesService.getScriptProperties().getProperty('JANDI_WEBHOOK') || '').trim();
  if (!url) return { ok: false, reason: '스크립트 속성 JANDI_WEBHOOK 이 비어 있습니다' };
  if (!/^https:\/\/wh\.jandi\.com\/connect-api\/webhook\//.test(url)) return { ok: false, reason: '잔디 웹훅 주소 형식이 아닙니다 (https://wh.jandi.com/connect-api/webhook/... 이어야 함)' };
  try {
    var res = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { Accept: 'application/vnd.tosslab.jandi-v2+json' }, muteHttpExceptions: true,
      payload: JSON.stringify({ body: title, connectColor: '#F04452', connectInfo: [{ title: body || '아르스킨 대시보드', description: '아르스킨 대시보드에서 원장님 워크시트를 확인해 주세요.' }] }) });
    var code = res.getResponseCode();
    return { ok: code >= 200 && code < 300, code: code, reason: code >= 300 ? String(res.getContentText()).slice(0, 300) : '' };
  } catch (e) { return { ok: false, reason: String(e.message || e) }; } // 권한 미승인이면 여기서 'UrlFetchApp 권한' 오류
}
// 편집기에서 실행: 잔디로 시험 메시지를 보내고 결과를 실행 로그에 남긴다(처음 실행 때 외부 요청 권한 승인 창이 뜸)
function testJandi() { var r = jandiSend_('✅ 아르스킨 대시보드 잔디 연결 시험', '이 메시지가 보이면 연결 성공입니다.'); Logger.log(JSON.stringify(r)); return r; }

/* ---------- 원장님 숙제: 마케터가 원장님께 드리는 숙제. 마케터 모두 읽기·쓰기, 승인·거절은 원장님만 ---------- */
var DIRECTOR = '원장님';
var ADMIN = '전성환'; // 관리자(미스타전) 접속 코드: 설정(휴일 관리) 편집
var DIR_HEADER = ['id', '생성일', '작성자', '내용', '상태', '마감', '결정일', '완료일', '메모', '수정시각']; // 상태: pending|approved|rejected|done
var DIR_STATUS = ['pending', 'approved', 'rejected', 'done'];
function directorSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통'));
  var sh = ss.getSheetByName('director_tasks');
  if (!sh) { sh = ss.insertSheet('director_tasks'); sh.getRange('A:L').setNumberFormat('@'); sh.appendRow(DIR_HEADER); sh.setFrozenRows(1); }
  return sh;
}
function directorRows_(sh) { return sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, DIR_HEADER.length).getDisplayValues(); }
function directorList_() {
  return directorRows_(directorSheet_()).filter(function (r) { return r[0]; }).map(function (r) {
    return { id: r[0], created: r[1], author: r[2], text: r[3], status: r[4] || 'pending', due: r[5], decided: r[6], completed: r[7], memo: r[8], updated: r[9] };
  });
}
function directorEdit_(body, me) {
  if (!me) throw new Error('unauthorized');
  var t = body.task || {}, lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = directorSheet_(), rows = directorRows_(sh), idx = -1;
    for (var i = 0; i < rows.length; i++) if (t.id && rows[i][0] === String(t.id)) { idx = i; break; }
    var old = idx >= 0 ? rows[idx] : null, now = new Date().toISOString(), today = todayKst_();
    if (body.action === 'directorDelete') {
      if (!old) return directorList_();
      if (me !== DIRECTOR && me !== old[2]) throw new Error('작성자나 원장님만 지울 수 있습니다');
      sh.deleteRow(idx + 2);
      return directorList_();
    }
    var text = String(t.text == null ? (old ? old[3] : '') : t.text).trim().slice(0, 500);
    if (!text) throw new Error('내용을 입력하세요');
    var status = DIR_STATUS.indexOf(t.status) >= 0 ? t.status : (old ? old[4] : 'pending');
    var prevStatus = old ? old[4] : 'pending';
    if (status !== prevStatus && me !== DIRECTOR && !(prevStatus === 'approved' && status === 'done')) // 마케터는 승인된 숙제를 완료 처리만 가능
      throw new Error('승인·거절은 원장님만 할 수 있습니다');
    var decided = status === 'approved' || status === 'rejected' ? (status === prevStatus && old ? old[6] : today) : (status === 'done' && old ? old[6] : '');
    var row = [old ? old[0] : 'D' + Date.now().toString(36), old ? old[1] : today, old ? old[2] : me, text, status,
      String(t.due == null ? (old ? old[5] : '') : t.due).slice(0, 10), decided, status === 'done' ? (old && old[7] ? old[7] : today) : '',
      String(t.memo == null ? (old ? old[8] : '') : t.memo).slice(0, 500), now];
    if (old) sh.getRange(idx + 2, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
    return directorList_();
  } finally { lock.releaseLock(); }
}

/* ---------- 릴스업무 ↔ 영상 기획: 아직 촬영 안 한 기획을 가져오고, 촬영하면 기획 시트에 ⭕ 표시 ---------- */
// 기획 시트 열: J 타겟팅, K 방식, L 영상 리스트(제목), M 촬영 여부, N 업로드완료, O 레퍼런스, P 업로드 영상
function reelsPlan_() { // 기각 제외, 업로드 끝난 것은 최근 7일만(릴스 보드 「업로드」 칸, up). shot: 촬영 표시(⭕) 여부, type: 방식(숙제/내부촬영)
  try { var ch = CacheService.getScriptCache(); if (!ch.get('fill-links')) { ch.put('fill-links', '1', 600); fillUploadLinks_(); } } catch (e) {} // 10분에 한 번만(느려지지 않게)
  var ss = SpreadsheetApp.openById(CALENDAR_SS_ID), sh = contentPlanSheet(ss), n = sh.getLastRow() - 3;
  var qr = n > 0 ? sh.getRange(4, 17, n, 2).getDisplayValues() : []; // Q 편집 ⭕, R 단계일(릴스 보드 경과일)
  var from = shiftKst_(todayKst_(), -6), recent = function (x) { var m = x.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return !!m && [m[1], ('0' + m[2]).slice(-2), ('0' + m[3]).slice(-2)].join('-') >= from; };
  return contentPlanRead(ss).filter(function (r) {
    var v = r.v.map(function (x) { return String(x).trim(); });
    return /[\p{L}\p{N}]/u.test(v[2]) && v[1] !== '기각' && v[3] !== '기각' && (!v[4] || recent(v[4]));
  }).map(function (r) { var v = r.v.map(function (x) { return String(x).trim(); }), x = qr[r.row - 4] || ['', ''], up = !!v[4];
    return { row: r.row, title: v[2], kind: v[0], type: v[1], shot: up || v[3] === '⭕', edit: up || String(x[0]).trim() === '⭕', up: up, at: String(x[1]).trim(), ref: v[5] }; });
}
// 릴스 보드: 영상이 지금 단계에 들어온 날(R열). 촬영·편집·숙제 배치 등 단계가 바뀔 때마다 오늘로
function reelStageAt_(sh, row) {
  if (!String(sh.getRange(3, 18).getDisplayValue()).trim()) sh.getRange(3, 18).setValue('단계일');
  sh.getRange(row, 18).setNumberFormat('@').setValue(todayKst_());
}
function reelsShot_(row, mark) { // mark: '⭕'(촬영, 기본) 또는 '기각'
  row = Number(row);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = contentPlanSheet(SpreadsheetApp.openById(CALENDAR_SS_ID));
    if (!Number.isInteger(row) || row < 4 || row > sh.getLastRow()) throw new Error('기획 행 번호가 올바르지 않습니다');
    var cell = sh.getRange(row, 13);
    var cur = String(cell.getDisplayValue()).trim();
    if (mark === '') { if (cur !== '⭕') return false; cell.clearContent(); } // 촬영 취소: ⭕ 일 때만 지움
    else { if (cur && mark !== '기각') return false; cell.setValue(mark || '⭕'); }
    reelStageAt_(sh, row); SpreadsheetApp.flush(); contentDirty_(); // 촬영 표시 후 콘텐츠 캐시를 비워야 스튜디오에 바로 보임
    return true;
  } finally { lock.releaseLock(); }
}

/* ---------- 태그 설정: 공통 시트 tags 탭 (태그 | 표시명 | 색 | 설명). 업무 글의 "태그)" 는 그대로 둔다 ---------- */
var TAG_COLORS_ = ['grey', 'blue', 'green', 'red', 'orange', 'purple', 'pink', 'teal'];
function tagSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('tags');
  if (!sh) { sh = ss.insertSheet('tags'); sh.getRange('A:D').setNumberFormat('@'); sh.appendRow(['태그', '표시명', '색', '설명']); sh.setFrozenRows(1); }
  return sh;
}
function tagList_() {
  var sh = tagSheet_(); if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues().filter(function (r) { return r[0]; })
    .map(function (r) { return { tag: r[0], label: r[1], color: r[2], desc: r[3] }; });
}
function tagSave_(b) {
  var tag = String(b.tag || '').trim().slice(0, 20);
  if (!tag) throw new Error('태그 이름이 비어 있습니다');
  var row = [tag, String(b.label || '').slice(0, 20), TAG_COLORS_.indexOf(b.color) >= 0 ? b.color : '', String(b.desc || '').slice(0, 60)];
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = tagSheet_(), last = sh.getLastRow(), keys = last > 1 ? sh.getRange(2, 1, last - 1, 1).getDisplayValues() : [], idx = -1;
    for (var i = 0; i < keys.length; i++) if (keys[i][0] === tag) { idx = i + 2; break; }
    if (idx > 0) sh.getRange(idx, 1, 1, 4).setValues([row]); else sh.appendRow(row);
  } finally { lock.releaseLock(); }
  return tagList_();
}

/* ---------- 원장님 재촉: 마케터가 누르면 기록, 원장님 접속 코드로 연 창만 받아 간다 ---------- */
function nudgeSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('nudges');
  if (!sh) { sh = ss.insertSheet('nudges'); sh.getRange('A:B').setNumberFormat('@'); sh.appendRow(['시각', '보낸 사람', '확인 시각']); sh.setFrozenRows(1); }
  return sh;
}
// 원장님이 확인한 재촉(at 이전, 아직 미확인)에 확인 시각을 적는다
function nudgeAck_(at) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = nudgeSheet_(), last = sh.getLastRow(); if (last < 2) return 0;
    var from = Math.max(2, last - 49), vals = sh.getRange(from, 1, last - from + 1, 3).getDisplayValues(), now = new Date().toISOString(), n = 0;
    vals.forEach(function (r, i) { if (r[0] && r[0] <= String(at) && !r[2]) { sh.getRange(from + i, 3).setValue(now); n++; } });
    return n;
  } finally { lock.releaseLock(); }
}
function nudgeAcks_(me, since) { // 내가 보낸 재촉 중 since 이후에 확인된 것
  var sh = nudgeSheet_(), last = sh.getLastRow(); if (last < 2 || !me) return [];
  var from = Math.max(2, last - 49);
  return sh.getRange(from, 1, last - from + 1, 3).getDisplayValues().filter(function (r) { return r[1] === me && r[2] && (!since || r[2] > since); })
    .map(function (r) { return { at: r[0], ack: r[2] }; });
}
function nudgeList_(since) {
  var sh = nudgeSheet_(), last = sh.getLastRow(); if (last < 2) return [];
  var from = Math.max(2, last - 49); // 최근 50건만 본다
  return sh.getRange(from, 1, last - from + 1, 4).getDisplayValues().filter(function (r) { return r[0] && (!since || r[0] > since); })
    .map(function (r) { return { at: r[0], from: r[1], msg: r[3] }; });
}
// 재촉 버튼 문구: 마케터마다 따로(스크립트 속성 NUDGE_TEXT = {"이름":{label,msg}}). 비어 있으면 기본 문구
var NUDGE_DEFAULT = { label: '🔥 원장님 재촉하기', msg: '🔥 원장님!! 블로그 쓰셨어요? 숙제는요??  워크시트 확인해주세요!! 🔥' };
function isMarketer_(me) { return !!me && me !== DIRECTOR && me !== '공통' && Object.prototype.hasOwnProperty.call(REPORT_SHEETS, me); }
function nudgeTextAll_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('NUDGE_TEXT') || '{}'); } catch (e) { return {}; } }
function nudgeText_(me) { var t = nudgeTextAll_()[me] || {}; return { label: t.label || NUDGE_DEFAULT.label, msg: t.msg || NUDGE_DEFAULT.msg }; }
function nudgeTextSave_(me, b) {
  if (!isMarketer_(me)) throw new Error('재촉 문구는 마케터만 바꿀 수 있습니다');
  var all = nudgeTextAll_(), label = String(b.label || '').trim().slice(0, 40), msg = String(b.msg || '').trim().slice(0, 300);
  if (label || msg) all[me] = { label: label, msg: msg }; else delete all[me]; // 둘 다 비우면 기본 문구로
  PropertiesService.getScriptProperties().setProperty('NUDGE_TEXT', JSON.stringify(all));
  return nudgeText_(me);
}

/* ---------- 영상 기획: 삭제(휴지통 보관 후 행 비우기), 여러 개 한 번에 추가 ---------- */
var PLAN_TRASH = '영상기획';
function contentPlanDelete_(body) {
  var row = Number(body.row), before = contentClean(body.before);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.openById(CALENDAR_SS_ID), sh = contentPlanSheet(ss);
    if (!Number.isInteger(row) || row < 4 || row > sh.getLastRow()) throw new Error('행 번호가 올바르지 않습니다.');
    var now = sh.getRange(row, 10, 1, 7).getDisplayValues()[0];
    if (!now.every(function (x, i) { return String(x).trim() === before[i].trim(); })) throw new Error('다른 사람이 먼저 수정했어요. 새로고침 후 다시 시도해 주세요.');
    // 휴지통 행: id=plan-행, 날짜=오늘, 구분=영상기획, 내용=제목, 종료=전체 값(JSON)
    trashSheet_().appendRow([new Date().toISOString(), PLAN_TRASH, 'plan-' + row, todayKst_(), PLAN_TRASH, String(row), '', now[2], '', JSON.stringify(now), '', '', '', '', '']);
    sh.getRange(row, 10, 1, 7).clearContent(); // 행 번호가 바뀌지 않게 지우지 않고 비운다
    SpreadsheetApp.flush(); contentDirty_();
    return contentPlanRead(ss);
  } finally { lock.releaseLock(); }
}
function contentPlanAddMany_(rows, locked) { // locked: 이미 잠금을 잡은 호출(휴지통 복원)
  if (!Array.isArray(rows) || !rows.length || rows.length > 200) throw new Error('추가할 내용을 확인해 주세요 (최대 200개).');
  rows = rows.map(contentClean).filter(function (v) { return v.some(function (x) { return x.trim(); }); });
  var lock = locked ? null : LockService.getScriptLock(); if (lock) lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.openById(CALENDAR_SS_ID), sh = contentPlanSheet(ss);
    var last = Math.max(4, sh.getLastRow()), vals = sh.getRange(4, 10, last - 3, 7).getDisplayValues(), empty = [];
    for (var i = 0; i < vals.length; i++) if (vals[i].every(function (x) { return !String(x).trim(); })) empty.push(i + 4);
    var next = last + 1;
    rows.forEach(function (v) {
      var r = empty.length ? empty.shift() : next++;
      if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 1);
      sh.getRange(r, 10, 1, 7).setValues([v.map(function (x) { return /^=/.test(x) ? "'" + x : x; })]);
    });
    SpreadsheetApp.flush(); contentDirty_();
    return contentPlanRead(ss);
  } finally { if (lock) lock.releaseLock(); }
}

/* ---------- 연월차: 공통 시트 leaves 탭 [id | 날짜 | 이름 | 종류 | 메모 | 등록자 | 등록시각]. 종류: 연차(1일) / 오전 반차·오후 반차(0.5일) ---------- */
var LEAVE_KINDS = ['연차', '오전 반차', '오후 반차'];
function leaveSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('leaves');
  if (!sh) { sh = ss.insertSheet('leaves'); sh.getRange('A:G').setNumberFormat('@'); sh.appendRow(['id', '날짜', '이름', '종류', '메모', '등록자', '등록시각']); sh.setFrozenRows(1); }
  return sh;
}
function leaveList_() {
  var sh = leaveSheet_(), own = sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, 8).getDisplayValues().filter(function (r) { return r[0]; })
    .map(function (r) { return { id: r[0], date: r[1], who: r[2], kind: r[3], memo: r[4], by: r[5], linked: r[7] === 'off' }; });
  var linked = own.filter(function (l) { return l.linked; });
  own = own.filter(function (l) { return !l.linked; });
  var seen = {}; own.forEach(function (l) { seen[l.who + '|' + l.date] = 1; });
  var off = []; try { off = offLeaves_(); } catch (e) {}
  off.forEach(function (l) {
    var meta = linked.filter(function (m) { return m.date === l.date && leaveWho_(m.who) === leaveWho_(l.who) && offSameKind_(m.kind, l.kind); }).pop();
    if (meta) { l.kind = meta.kind; l.memo = meta.memo || l.memo; l.by = meta.by; }
  });
  return own.concat(off.filter(function (l) { return !seen[l.who + '|' + l.date]; })); // 같은 날 직접 등록한 게 있으면 그걸 우선
}
// 오프표 성명과 명단의 짧은 이름은 기존 화면과 같은 유일한 뒤쪽 이름 일치만 허용한다.
// 명단은 한 요청에서 한 번만 읽는다(명단을 고치면 CANON_ 이 새로 만들어져 같이 다시 읽음)
var LEAVE_STAFF_ = null;
function leaveStaff_() { canon_('-'); if (!LEAVE_STAFF_ || LEAVE_STAFF_.key !== CANON_) LEAVE_STAFF_ = { key: CANON_, list: staffList_() }; return LEAVE_STAFF_.list; }
function leaveWho_(who) {
  var raw = String(who || '').trim(), exact = canon_(raw), staff = leaveStaff_();
  if (exact !== raw || staff.some(function (p) { return p.name === raw; })) return exact;
  var hits = staff.filter(function (p) { return [p.name, p.alias].filter(Boolean).some(function (n) {
    n = String(n).trim(); return n.length >= 2 && (raw.slice(-n.length) === n || n.slice(-raw.length) === raw);
  }); });
  return hits.length === 1 ? hits[0].name : raw;
}
function leaveVisible_(me) {
  var list = leaveList_();
  if (leaveAdmin_(me)) return list;
  var names = namesOf_(me);
  return list.filter(function (l) { return names.indexOf(l.who) >= 0 || leaveWho_(l.who) === canon_(me); })
    .map(function (l) { return { id: l.id, date: l.date, who: canon_(me), kind: l.kind, memo: l.memo, src: l.src }; });
}
function offCalendarKind_(val) { return /^(off|오프|휴무)$/i.test(String(val || '').trim()) ? '오프' : offKind_(val); }
// 오프표(연차) ↔ 연월차 캘린더 쌍방 연동. 오프표의 「연차」·「Half/반차」 칸은 캘린더에 보이고, 캘린더에서 등록·취소하면 오프표 칸에도 쓰고 지운다. 오프표가 누적 원본
var OFF_LEAVE_RE = /연차|월차|반차|^half$/i;
function offKind_(val) { val = String(val || '').trim(); return /연차|월차/.test(val) ? '연차' : /^half$|반차/i.test(val) ? (/오후/.test(val) ? '오후 반차' : /오전/.test(val) ? '오전 반차' : '반차') : ''; }
// 캘린더 종류 k 와 오프표 칸 종류 off 가 같은 일정인지. 오프표 「Half」(= 반차)는 오전·오후 구분이 없어 둘 다와 같다
function offSameKind_(k, off) { return k === off || (off === '반차' && /반차/.test(k)) || (k === '반차' && /반차/.test(off)); }
// 오프표 한 탭의 월 블록 칸을 하나씩 넘겨준다: fn({ date, rr, c, name, val }) — rr·c 는 0부터
function offScan_(v, ty, fn) {
  var lr = v.length, lc = lr ? v[0].length : 0;
  for (var r = 0; r < lr; r++) {
    var dc = [], fc = -1;
    for (var c = 0; c < lc; c++) { var t = String(v[r][c]).trim(); if (/^\d{1,2}$/.test(t) && +t === dc.length + 1) { if (fc < 0) fc = c; dc.push(c); } }
    if (dc.length < 28) continue;
    var label = v[r].slice(0, fc).map(function (x) { return String(x).trim(); }).filter(String)[0] || '', mm = label.match(/(\d{1,2})\s*월/); if (!mm) continue;
    var yy = +((label.match(/20\d\d/) || [])[0] || ty), mo = +mm[1], dim = new Date(yy, mo, 0).getDate();
    for (var rr = r + 1; rr < lr; rr++) {
      // 이름 칸: 앞에 '구분' 칸(연차·Half 등)이 있어도 건너뛰고, '장혜린 연차'처럼 붙어 온 종류도 뗀다
      var lefts = v[rr].slice(0, fc).map(function (x) { return String(x).trim(); }).filter(function (x) { return x && !/^(연차|월차|반차|오전|오후|half|대휴|off)$/i.test(x); });
      var name = (lefts[0] || '').replace(/\s*(연차|월차|반차|휴가)$/, '').trim();
      if (!name) break; if (/^비고/.test(name)) continue;
      for (var i = 0; i < dc.length && i < dim; i++) fn({ date: yy + '-' + ('0' + mo).slice(-2) + '-' + ('0' + (i + 1)).slice(-2), rr: rr, c: dc[i], name: name, val: String(v[rr][dc[i]]).trim() });
    }
  }
}
function offTabs_(ss, fn) {
  var y = +todayKst_().slice(0, 4);
  ss.getSheets().forEach(function (sh) {
    var ty = +(sh.getName().match(/^(20\d\d)$/) || [])[1]; if (!ty || ty < y - 1 || ty > y + 1) return;
    var lr = Math.min(sh.getLastRow(), 800), lc = Math.min(sh.getLastColumn(), 80); if (lr < 2 || lc < 3) return;
    fn(sh, sh.getRange(1, 1, lr, lc).getDisplayValues(), ty);
  });
}
function offLeaves_() {
  var id = xsId_('offsheet'); if (!id) return [];
  var C = CacheService.getScriptCache(), hit = C.get('offLeaves'); if (hit) return JSON.parse(hit);
  var out = [], ros = { month: '', names: [] }; // ros: 이름이 있는 가장 최근 달의 오프표 명단(직원 필터용)
  offTabs_(SpreadsheetApp.openById(id), function (sh, v, ty) { offScan_(v, ty, function (x) { var ym = x.date.slice(0, 7); if (ym > ros.month) ros = { month: ym, names: [] }; if (ym === ros.month && ros.names.indexOf(x.name) < 0) ros.names.push(x.name); var k = offCalendarKind_(x.val); if (k) out.push({ id: 'X' + sh.getName() + '-' + x.date.replace(/-/g, '') + '-' + x.rr + '-' + x.c, date: x.date, who: x.name, kind: k, memo: '오프표', by: '', src: 'off' }); }); });
  OFF_ROSTER_ = ros;
  try { C.put('offRoster', JSON.stringify(ros), 120); C.put('offLeaves', JSON.stringify(out), 60); } catch (e) {}
  return out;
}
var OFF_ROSTER_ = null;
function offRoster_() { // leaveList_() 다음에 부르면 이미 읽은 값을 쓴다
  try {
    if (OFF_ROSTER_) return OFF_ROSTER_;
    var C = CacheService.getScriptCache(), hit = C.get('offRoster'); if (hit) return JSON.parse(hit);
    C.remove('offLeaves'); offLeaves_();
  } catch (e) {}
  return OFF_ROSTER_ || { month: '', names: [] };
}
// 캘린더 → 오프표 칸 쓰기. kind 가 '' 이면 지운다(연차·반차 글자일 때만). 결과: 'ok'|'same'|'nosheet'|'norow'|'busy:<현재 값>'
function offWrite_(who, date, kind, me, ssOpt) {
  var id = xsId_('offsheet'); if (!id) return 'nosheet';
  var ss = ssOpt || SpreadsheetApp.openById(id), sh = ss.getSheetByName(date.slice(0, 4)); if (!sh) return 'norow';
  var lr = Math.min(sh.getLastRow(), 800), lc = Math.min(sh.getLastColumn(), 80), v = sh.getRange(1, 1, lr, lc).getDisplayValues(), hit = null;
  var names = namesOf_(who); offScan_(v, +date.slice(0, 4), function (x) { if (!hit && x.date === date && (names.indexOf(x.name) >= 0 || names.indexOf(leaveWho_(x.name)) >= 0)) hit = x; }); // 본명·별칭 모두
  if (!hit) return 'norow';
  var target = kind ? (kind === '오프' ? 'OFF' : /반차/.test(kind) ? kind : '연차') : '';
  if (kind ? offSameKind_(kind, offCalendarKind_(hit.val)) : !hit.val) return 'same';
  if (kind && hit.val) return 'busy:' + hit.val;
  if (!kind && !offCalendarKind_(hit.val)) return 'busy:' + hit.val;
  var cell = sh.getRange(hit.rr + 1, hit.c + 1); if (cell.getFormula()) return 'busy:수식';
  cell.setValue(target);
  try { v[hit.rr][hit.c] = target; offTally_(ss, names, date, v); } catch (e) {}
  try { xsLogSheet_().appendRow([Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), 'offsheet', sh.getName(), cell.getA1Notation(), '캘린더 연동 · ' + +date.slice(5, 7) + '/' + +date.slice(8) + ' ' + who, hit.val, target, me]); } catch (e) {}
  try { CacheService.getScriptCache().remove('offLeaves'); } catch (e) {}
  return 'ok';
}
// 오프표 월 칸(연차 1·Half 0.5)을 세어 「YYYY연차」 탭의 그 사람 사용 줄(이름 줄 바로 아래 ━ 줄) M월 칸에 적는다. 캘린더 연동으로 바뀐 사람·달만
function offUsed_(v, names, date) {
  var n = 0; offScan_(v, +date.slice(0, 4), function (x) { if (x.date.slice(0, 7) === date.slice(0, 7) && (names.indexOf(x.name) >= 0 || names.indexOf(leaveWho_(x.name)) >= 0)) { var k = offKind_(x.val); n += k === '연차' ? 1 : k ? 0.5 : 0; } });
  return n;
}
// 오프표 날짜 칸을 고치면, 그 칸과 같은 일정인데 연결이 안 된 캘린더 기록(H열 빈 칸)을 연결한다 → 그 뒤로는 오프표만 따른다
// shortcut: 화면에서 한 칸씩 고칠 때(op set)만. Ctrl+D·구글 시트 직접 수정은 관리자 「맞추기」 뒤부터 연결됨
function offLink_(v, ty, r, c, was) {
  var hit = null, k = offCalendarKind_(was); if (!k) return;
  offScan_(v, ty, function (x) { if (x.rr === r - 1 && x.c === c - 1) hit = x; }); if (!hit) return;
  var sh = leaveSheet_(), n = sh.getLastRow() - 1; if (n < 1) return;
  sh.getRange(2, 1, n, 8).getDisplayValues().forEach(function (q, i) {
    if (q[0] && q[7] !== 'off' && q[1] === hit.date && leaveWho_(q[2]) === leaveWho_(hit.name) && offSameKind_(q[3], k)) sh.getRange(i + 2, 8).setValue('off');
  });
}
// 연차 탭의 「사용」 숫자를 날짜 칸 합계와 다르게 고쳤으면 알려 준다(캘린더는 날짜 칸을 센다). 같거나 사용 칸이 아니면 ''
function offUsedNote_(ss, y4, lv, r, c) {
  for (var mo = 1; mo <= 12; mo++) for (var nc = 0, up = lv[r - 2] || []; nc < c - 1; nc++) {
    var name = String(up[nc] || '').trim(), at = name && offTallyCell_(lv, [name], mo); if (!at || at[0] !== r - 1 || at[1] !== c - 1) continue;
    var sh = ss.getSheetByName(y4); if (!sh) return '';
    var n = offUsed_(sh.getRange(1, 1, Math.min(sh.getLastRow(), 800), Math.min(sh.getLastColumn(), 80)).getDisplayValues(), namesOf_(leaveWho_(name)).concat(name), y4 + '-' + ('0' + mo).slice(-2) + '-01');
    return n === (+lv[r - 1][c - 1] || 0) ? '' : name + '님 ' + mo + '월 날짜 칸은 ' + n + '일이에요. 캘린더는 날짜 칸을 따르니 ' + y4 + ' 탭의 ' + mo + '월 칸을 고쳐 주세요';
  }
  return '';
}
// 순수 계산: 연차 탭 값 lv 에서 쓸 [r, c](0부터). 왼쪽 「연차」 표만(첫 「이름」 머리 ~ 둘째 「이름」 앞)
function offTallyCell_(lv, names, mo) {
  for (var r = 0; r < lv.length; r++) {
    var row = lv[r].map(function (x) { return String(x).trim(); }), nc = row.indexOf('이름'); if (nc < 0) continue;
    var end = row.indexOf('이름', nc + 1); if (end < 0) end = row.length;
    var mc = row.indexOf(mo + '월', nc); if (mc < 0 || mc >= end) continue;
    for (var rr = r + 1; rr + 1 < lv.length; rr++) if (names.indexOf(String(lv[rr][nc]).trim()) >= 0 && !String(lv[rr + 1][nc]).trim()) return [rr + 1, mc];
    return null;
  }
  return null;
}
function offTally_(ss, names, date, v) {
  var sh = ss.getSheetByName(date.slice(0, 4) + '연차'); if (!sh) return;
  var lr = Math.min(sh.getLastRow(), 300), lc = Math.min(sh.getLastColumn(), 60); if (lr < 3) return;
  var at = offTallyCell_(sh.getRange(1, 1, lr, lc).getDisplayValues(), names, +date.slice(5, 7)); if (!at) return;
  var cell = sh.getRange(at[0] + 1, at[1] + 1); if (cell.getFormula()) return;
  var n = offUsed_(v, names, date), was = cell.getDisplayValue();
  if (String(n || '') === String(was).trim() || (!n && !String(was).trim())) return;
  cell.setValue(n || '');
  try { CacheService.getScriptCache().remove(xsStyleKey_(sh)); } catch (e) {}
}
var LEAVE_NOTE_ = '';
function offNote_(res, who, date) { var md = +date.slice(5, 7) + '/' + +date.slice(8); return res === 'norow' ? '오프표에 ' + who + '님 ' + md + ' 칸이 없어 캘린더에만 저장했어요' : /^busy:/.test(res) ? '오프표 ' + md + ' 칸에 「' + res.slice(5) + '」가 있어 오프표는 그대로 뒀어요' : ''; }
// 관리자: 캘린더에만 있는 연월차를 오프표에 채워 넣고, 못 넣은 것을 알려 준다
function leaveSync_(me) {
  if (!leaveAdmin_(me)) throw new Error('관리자만 할 수 있어요');
  var id = xsId_('offsheet'); if (!id) throw new Error('오프표 양식을 먼저 올려 주세요');
  var ss = SpreadsheetApp.openById(id), y = +todayKst_().slice(0, 4), sh = leaveSheet_(), res = { ok: 0, same: 0, miss: [] }, tal = {}, yv = {}, syncedIds = [];
  var own = sh.getLastRow() < 2 ? [] : sh.getRange(2, 1, sh.getLastRow() - 1, 8).getDisplayValues().filter(function (r) { return r[0] && r[7] !== 'off' && +r[1].slice(0, 4) >= y - 1; });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { own.forEach(function (r) { var x = offWrite_(r[2], r[1], r[3], me, ss); if (x === 'ok') { res.ok++; syncedIds.push(r[0]); } else if (x === 'same') { res.same++; syncedIds.push(r[0]); tal[r[2] + '|' + r[1].slice(0, 7)] = r[1]; } else res.miss.push({ who: r[2], date: r[1], kind: r[3], why: x === 'norow' ? '오프표에 그 사람·그 달 칸이 없음' : x === 'nosheet' ? '오프표 없음' : '오프표 칸에 「' + x.slice(5) + '」' }); });
    Object.keys(tal).forEach(function (key) { // 이미 오프표에 있던 연차도 연차 탭 사용 칸을 맞춘다
      var d = tal[key], y4 = d.slice(0, 4); try { if (!yv[y4]) { var o = ss.getSheetByName(y4); yv[y4] = o.getRange(1, 1, Math.min(o.getLastRow(), 800), Math.min(o.getLastColumn(), 80)).getDisplayValues(); } offTally_(ss, namesOf_(key.split('|')[0]), d, yv[y4]); } catch (e) {}
    });
    if (syncedIds.length) { var allRows = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues();
      for (var ri = allRows.length - 1; ri >= 0; ri--) if (syncedIds.indexOf(allRows[ri][0]) >= 0) sh.getRange(ri + 2, 8).setValue('off');
    } }
  finally { lock.releaseLock(); }
  return res;
}
// 연월차 관리자(전체 명단·지난 내역·기록 보기, 남의 연월차 등록·취소): 관리자·원장님·차가영·장혜린. 나머지는 본인 것만
function leaveAdmin_(me) { return inList_(OFFBOARDERS, me); }
// 연월차 권한 규칙(2026-12-08 결정). 편집 = 본인 일정 등록·취소, 보기 = 조회만, 없음 = 메뉴·조회 차단.
// 실장님(LEAVE_MANAGERS)은 마케팅팀이 아닌 직원의 일정과 연월차 권한도 관리한다. 권한 표 전체는 관리자만.
// 이 코드는 반드시 저장소에 둘 것: Apps Script 편집기에서만 고치면 다음 자동 배포 때 지워진다(12-10에 실제로 지워져 「unknown action」 발생).
var LEAVE_MANAGERS = ['차가영'];
function leaveManager_(me) { return inList_(LEAVE_MANAGERS, me); }
function leavePermManager_(me) { return me === ADMIN || (leaveManager_(me) && leaveCanEdit_(me)); }
function leaveCanEdit_(me) { return !!me && canEdit_(me, 'hospital') && !revenueOnly_(me); }
function leaveMarketing_(name) { var c = leaveWho_(name); return isMarketer_(c) || leaveStaff_().some(function (x) { return x.name === c && /마케팅/.test(x.team); }); }
function leaveTargets_(me) { return leaveManager_(me) && leaveCanEdit_(me) ? leaveStaff_().map(function (x) { return x.name; }).filter(function (n) { return n === canon_(me) || (n !== DIRECTOR && !leaveMarketing_(n)); }) : []; }
function leaveCanCancel_(me, who, targets) {
  var c = leaveWho_(who); if (c === canon_(me)) return true;
  return leaveManager_(me) ? (targets || leaveTargets_(me)).indexOf(c) >= 0 : leaveAdmin_(me);
}
function leavePerms_(me) {
  var all = permsAll_(), ro = roAll_();
  return memberNames_().map(function (n) {
    var mk = leaveMarketing_(n), deny = Object.prototype.hasOwnProperty.call(all, n) ? all[n] : denyBase_(n);
    // 매출표만 열린 계정(다른 메뉴가 모두 꺼짐)
    var revOnly = REVENUE_ONLY.indexOf(n) >= 0 || (deny.indexOf('revenue') < 0 && ['calendar', 'daily', 'director', 'team', 'trial', 'hospital'].every(function (k) { return deny.indexOf(k) >= 0; }));
    return { name: n, account: n, marketing: mk, mode: deny.indexOf('hospital') >= 0 ? 'none' : (ro[n] || []).indexOf('hospital') >= 0 ? 'view' : 'edit',
      locked: me !== ADMIN && (mk || n === DIRECTOR || canon_(n) === canon_(me) || revOnly) };
  });
}
function leavePermsSave_(changes, me) {
  if (!leavePermManager_(me)) throw new Error('연월차 권한을 바꿀 수 없는 계정이에요');
  if (!Array.isArray(changes) || !changes.length || changes.length > 200) throw new Error('바꿀 권한을 확인해 주세요');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var by = {}; leavePerms_(me).forEach(function (r) { by['#' + r.name] = r; });
    changes.forEach(function (x) { // 하나라도 잘못되면 아무것도 저장하지 않는다
      var row = by['#' + String(x && x.name)];
      if (!row) throw new Error('접속 계정이 없는 직원이에요: ' + String(x && x.name).slice(0, 20));
      if (row.locked) throw new Error(row.name + '님 권한은 관리자만 바꿀 수 있어요');
      if (['none', 'view', 'edit'].indexOf(x.mode) < 0) throw new Error('권한 값을 확인해 주세요');
    });
    var P = PropertiesService.getScriptProperties(), all = permsAll_(), ro = roAll_(), not = function (k) { return k !== 'hospital'; };
    changes.forEach(function (x) {
      all[x.name] = (Object.prototype.hasOwnProperty.call(all, x.name) ? all[x.name] : denyBase_(x.name)).filter(not).concat(x.mode === 'none' ? ['hospital'] : []);
      ro[x.name] = (ro[x.name] || []).filter(not).concat(x.mode === 'view' ? ['hospital'] : []);
    });
    P.setProperty('PERMS', JSON.stringify(all)); P.setProperty('PERMS_RO', JSON.stringify(ro));
  } finally { lock.releaseLock(); }
  return leavePerms_(me);
}
// 전 직원 일정: 날짜·이름·종류만. 메모는 본인·연월차 관리자에게만, id 는 취소할 수 있는 일정에만 싣는다
function hospitalLeaves_(me, audit) {
  if (!me || denyFor_(me).indexOf('hospital') >= 0 && me !== ADMIN || revenueOnly_(me)) throw new Error('연월차 캘린더 권한이 없습니다');
  var edit = !audit && leaveCanEdit_(me), adm = leaveAdmin_(me), self = canon_(me), memo = {}, list = leaveList_(), ros = offRoster_(), targets = edit ? leaveTargets_(me) : [];
  var info = function (raw) { var k = '#' + raw; if (!memo[k]) { var w = leaveWho_(raw); memo[k] = { who: w, cancel: edit && leaveCanCancel_(me, w, targets) }; } return memo[k]; };
  return { selfRegistration: edit, managerCancellation: edit && adm, registerTargets: targets, roster: ros.names, rosterMonth: ros.month,
    needsApproval: edit && !leaveDirect_(me), approver: !audit && leaveApprover_(me), requests: audit ? [] : leaveReqVisible_(me),
    leaves: list.map(function (l) {
      var i = info(l.who), o = { date: l.date, who: i.who, kind: l.kind };
      if (l.src) o.src = l.src; if (i.cancel) o.id = l.id; if (l.memo && (adm || i.who === self)) o.memo = l.memo;
      return o;
    }) };
}
function leaveLogSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('leaveLog');
  if (!sh) { sh = ss.insertSheet('leaveLog'); sh.getRange('A:H').setNumberFormat('@'); sh.appendRow(['시각', '작업', '대상', '날짜', '종류', '메모', '처리자', 'id']); sh.setFrozenRows(1); }
  return sh;
}
function leaveLog_(act, who, date, kind, memo, me, id) { try { leaveLogSheet_().appendRow([Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), act, who, date, kind, memo || '', me, id || '']); } catch (e) {} }
function leaveLogList_(me) {
  if (!leaveAdmin_(me)) throw new Error('관리자만 볼 수 있어요');
  var sh = leaveLogSheet_(), n = sh.getLastRow() - 1; if (n < 1) return [];
  var from = Math.max(2, sh.getLastRow() - 299);
  return sh.getRange(from, 1, sh.getLastRow() - from + 1, 8).getDisplayValues().map(function (r) { return { at: r[0], act: r[1], who: r[2], date: r[3], kind: r[4], memo: r[5], by: r[6] }; }).reverse();
}
/* ---------- 연반차 신청·승인(2026-12-24): 공통 시트 leaveReq 탭. 연차·반차는 신청 → 차가영 실장님 승인 → 그때 캘린더·오프표에 저장.
   실장님·원장님은 신청 없이 바로 등록. 오프(정기 휴무)는 승인 대상이 아니라 예전처럼 본인이 바로 등록 ---------- */
var LEAVE_ASKED_ = false;
var LEAVE_REQ_HEAD = ['id', '신청시각', '이름', '날짜', '종류', '메모', '신청 계정', '상태', '처리자', '처리시각', '반려 사유'];
function leaveDirect_(me) { return leaveManager_(me) || canon_(me) === DIRECTOR; }
function leaveApprover_(me) { return leaveManager_(me) && leaveCanEdit_(me); }
function leaveReqSheet_(create) { // 만들기는 잠금 안(신청할 때)에서만
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('leaveReq');
  if (!sh && create) { sh = ss.insertSheet('leaveReq'); sh.getRange('A:K').setNumberFormat('@'); sh.appendRow(LEAVE_REQ_HEAD); sh.setFrozenRows(1); }
  return sh;
}
function leaveReqRows_(sh) {
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, LEAVE_REQ_HEAD.length).getDisplayValues().map(function (r, i) {
    return { row: i + 2, id: r[0], at: r[1], who: r[2], date: r[3], kind: r[4], memo: r[5], by: r[6], state: r[7], decidedBy: r[8], decidedAt: r[9], reason: r[10] };
  }).filter(function (q) { return q.id; });
}
// 승인자는 대기 전부 + 최근 처리 30건, 나머지는 본인 신청 최근 20건만
function leaveReqVisible_(me) {
  var mgr = leaveApprover_(me), self = canon_(me), done = 0;
  return leaveReqRows_(leaveReqSheet_(false)).reverse().filter(function (q) {
    if (!mgr && leaveWho_(q.who) !== self) return false;
    return (mgr && q.state === '대기') || ++done <= (mgr ? 30 : 20);
  }).map(function (q) { return { id: q.id, at: q.at, who: leaveWho_(q.who), date: q.date, kind: q.kind, memo: q.memo, state: q.state, reason: q.reason }; });
}
// 메뉴 뱃지: 승인자에게만 대기 건수. 알림과 함께 30초마다 불리므로 승인자가 아니면 시트를 열지 않는다
function leaveWaitCount_(me) { return leaveApprover_(me) ? leaveReqRows_(leaveReqSheet_(false)).filter(function (q) { return q.state === '대기'; }).length : 0; }
function leaveNotify_(to, me, text) { // 종 알림. 실패해도 신청·승인은 그대로 둔다
  try { var sh = notifSheet_(), now = new Date().toISOString(); to.forEach(function (n, k) { sh.appendRow(['L' + Date.now().toString(36) + k, now, n, me, text, '', '', todayKst_(), 'leave']); }); } catch (e) {}
}
function leaveMd_(date) { return +date.slice(5, 7) + '/' + +date.slice(8); }
function leaveAsk_(who, date, kind, memo, me) {
  var sh = leaveReqSheet_(true);
  if (leaveReqRows_(sh).some(function (q) { return q.state === '대기' && q.date === date && leaveWho_(q.who) === who; })) throw new Error('그날 신청이 이미 승인을 기다리고 있어요');
  var has = leaveList_().filter(function (l) { return l.date === date && leaveWho_(l.who) === who; })[0];
  if (has) throw new Error('그날은 이미 「' + has.kind + '」로 등록돼 있어요');
  var id = 'Q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  sh.appendRow([id, new Date().toISOString(), who, date, kind, memo, me, '대기', '', '', '']);
  leaveLog_('신청', who, date, kind, memo, me, id);
  leaveNotify_(memberNames_().filter(leaveManager_), me, who + '님 ' + leaveMd_(date) + ' ' + kind + ' 신청 · 승인해 주세요');
  LEAVE_ASKED_ = true;
}
function leaveReqEdit_(b, me) {
  LEAVE_NOTE_ = '';
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = leaveReqSheet_(false), q = leaveReqRows_(sh).filter(function (x) { return x.id === String(b.id); })[0];
    if (!q) throw new Error('신청을 찾지 못했어요. 새로고침해 주세요');
    var state, reason = '';
    if (b.action === 'leaveWithdraw') {
      if (leaveWho_(q.who) !== canon_(me) || !leaveCanEdit_(me)) throw new Error('본인 신청만 취소할 수 있어요');
      state = '신청 취소';
    } else {
      if (!leaveApprover_(me)) throw new Error('승인·반려는 차가영 실장님만 할 수 있어요');
      if (typeof b.ok !== 'boolean') throw new Error('승인인지 반려인지 확인해 주세요');
      state = b.ok ? '승인' : '반려'; reason = b.ok ? '' : String(b.reason || '').trim().slice(0, 100);
    }
    if (q.state !== '대기') throw new Error('이미 처리된 신청이에요(' + q.state + '). 새로고침해 주세요');
    if (state === '승인') leaveWrite_(leaveWho_(q.who), q.date, q.kind, q.memo, me, '승인'); // 오프표 칸이 차 있으면 여기서 멈추고 대기로 남는다
    sh.getRange(q.row, 8, 1, 4).setValues([[state, me, new Date().toISOString(), reason]]);
    if (state !== '승인') leaveLog_(state, q.who, q.date, q.kind, reason || q.memo, me, q.id);
    if (b.action === 'leaveDecide') leaveNotify_([q.by], me, leaveMd_(q.date) + ' ' + q.kind + ' 신청이 ' + (state === '승인' ? '승인됐어요' : '반려됐어요' + (reason ? ' · ' + reason : '')));
  } finally { lock.releaseLock(); }
  return leaveVisible_(me);
}
// 캘린더·오프표에 실제로 저장(바로 등록과 승인이 함께 씀). 잠금 안에서 부를 것
function leaveWrite_(who, date, kind, memo, me, act) {
  var id = 'L' + Date.now().toString(36), synced = offWrite_(who, date, kind, me);
  if (/^busy:/.test(synced)) throw new Error('오프표 칸에 「' + synced.slice(5) + '」가 있어 ' + act + '하지 않았어요');
  // 오프표 저장 성공 시 그 칸을 유일한 원본으로 사용: 이후 시트 수정·삭제가 그대로 보인다.
  var linked = synced === 'ok' || synced === 'same';
  // H열은 연동 메모 표시용. 연결된 일정의 날짜·종류·존재 여부는 오프표만 따른다.
  leaveSheet_().appendRow([id, date, who, kind, memo, me, new Date().toISOString(), linked ? 'off' : '']);
  if (!linked) LEAVE_NOTE_ = '오프표에 해당 직원·날짜 칸이 없어 캘린더에만 저장했어요';
  leaveLog_(act, who, date, kind, memo, me, id);
}
function leaveEdit_(b, me) {
  if (!leaveCanEdit_(me)) throw new Error('연월차 편집 권한이 없어요');
  LEAVE_NOTE_ = ''; LEAVE_ASKED_ = false;
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = leaveSheet_();
    if (b.action === 'leaveDelete') {
      var last = sh.getLastRow(), rows = last > 1 ? sh.getRange(2, 1, last - 1, 5).getDisplayValues() : [];
      for (var i = rows.length - 1; i >= 0; i--) if (rows[i][0] === String(b.id)) {
        if (!leaveCanCancel_(me, rows[i][2])) throw new Error('본인 연월차만 취소할 수 있어요');
        var cleared = offWrite_(rows[i][2], rows[i][1], '', me);
        if (/^busy:/.test(cleared)) throw new Error('오프표 칸이 바뀌어 취소하지 않았어요. 새로고침해 주세요');
        sh.deleteRow(i + 2); leaveLog_('삭제', rows[i][2], rows[i][1], rows[i][3], rows[i][4], me, rows[i][0]);

      }
      var xm = String(b.id).match(/^X(20\d\d)-(\d{8})-(\d+)-(\d+)$/); // 오프표에서 온 연차 취소 → 오프표 칸을 지운다
      if (xm) {
        var osh = SpreadsheetApp.openById(xsId_('offsheet')).getSheetByName(xm[1]); if (!osh) throw new Error('오프표 탭을 찾지 못했어요');
        var ov = osh.getRange(1, 1, Math.min(osh.getLastRow(), 800), Math.min(osh.getLastColumn(), 80)).getDisplayValues(), od = xm[2].slice(0, 4) + '-' + xm[2].slice(4, 6) + '-' + xm[2].slice(6), found = null;
        offScan_(ov, +xm[1], function (x) { if (x.rr === +xm[3] && x.c === +xm[4] && x.date === od) found = x; });
        if (!found || !offCalendarKind_(found.val)) throw new Error('오프표 칸이 바뀌었어요. 새로고침해 주세요');
        if (!leaveCanCancel_(me, found.name)) throw new Error('본인 연월차만 취소할 수 있어요');
        var clearedOff = offWrite_(found.name, od, '', me);
        if (clearedOff !== 'ok' && clearedOff !== 'same') throw new Error('오프표 칸을 취소하지 못했어요. 새로고침해 주세요');
        leaveLog_('삭제', found.name, od, offCalendarKind_(found.val), '오프표', me, b.id);
      }
    } else {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.date))) throw new Error('날짜 형식이 올바르지 않습니다');
      if (LEAVE_KINDS.concat(['오프']).indexOf(b.kind) < 0) throw new Error('종류를 확인해 주세요');
      var who = leaveWho_(String(b.who || me).slice(0, 20)); if (who !== canon_(me) && leaveTargets_(me).indexOf(who) < 0) throw new Error('본인 연월차만 등록할 수 있어요');
      var memo = String(b.memo || '').slice(0, 60);
      if (b.kind !== '오프' && !leaveDirect_(me)) leaveAsk_(who, b.date, b.kind, memo, me); // 연차·반차는 승인 뒤에 저장
      else leaveWrite_(who, b.date, b.kind, memo, me, '등록');
    }
  } finally { lock.releaseLock(); }
  return leaveVisible_(me);
}

/* ---------- 릴스 단계 ↔ 영상 기획 시트: 촬영=M(⭕), 편집=Q(⭕, 새로 쓰는 열), 업로드=N(날짜) + P(콘텐츠 캘린더에서 같은 날 올린 영상 링크 자동) ---------- */
function planDate_(d) { return Utilities.formatDate(d || new Date(), 'Asia/Seoul', 'yyyy. M. d'); }
// 콘텐츠 캘린더(채널 시트)에서 그날 올린 게시물 링크 찾기: 영어 타겟은 글로벌 계정, 나머지는 홍크크 계정
function uploadLinkFor_(ss, dateText, kind) {
  var src = CONTENT_SOURCES.filter(function (x) { return x.ch === (kind === '영어' ? 'global' : 'hongzz'); })[0];
  var sh = ss.getSheetByName(src.sheet), n = sh.getLastRow() - 3; if (n < 1) return '';
  var rows = sh.getRange(4, src.col, n, src.width).getDisplayValues();
  for (var i = rows.length - 1; i >= 0; i--) if (String(rows[i][0]).trim() === dateText && /^https?:/.test(rows[i][2])) return rows[i][2];
  return '';
}
function reelsStep_(row, step, on) {
  row = Number(row);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.openById(CALENDAR_SS_ID), sh = contentPlanSheet(ss);
    if (!Number.isInteger(row) || row < 4 || row > sh.getLastRow()) throw new Error('기획 행 번호가 올바르지 않습니다');
    if (!String(sh.getRange(3, 17).getDisplayValue()).trim()) sh.getRange(3, 17).setValue('편집');
    var link = '';
    if (step === '촬영') sh.getRange(row, 13).setValue(on ? '⭕' : '');
    else if (step === '편집') sh.getRange(row, 17).setValue(on ? '⭕' : '');
    else if (step === '업로드') {
      if (!on) sh.getRange(row, 14).setValue('');
      else {
        var date = planDate_(), kind = String(sh.getRange(row, 10).getDisplayValue()).trim();
        sh.getRange(row, 14).setValue(date);
        link = String(sh.getRange(row, 16).getDisplayValue()).trim() || uploadLinkFor_(ss, date, kind);
        if (link) sh.getRange(row, 16).setValue(link);
      }
    } else throw new Error('단계를 확인해 주세요');
    reelStageAt_(sh, row);
    SpreadsheetApp.flush(); contentDirty_();
    return { ok: true, link: link };
  } finally { lock.releaseLock(); }
}
// 업로드 날짜는 있는데 영상 링크가 비어 있는 기획 행: 콘텐츠 캘린더에 그날 게시물이 생기면 채운다
function fillUploadLinks_() {
  var ss = SpreadsheetApp.openById(CALENDAR_SS_ID), sh = contentPlanSheet(ss), n = sh.getLastRow() - 3; if (n < 1) return 0;
  var v = sh.getRange(4, 10, n, 7).getDisplayValues(), filled = 0;
  v.forEach(function (r, i) { if (String(r[4]).trim() && !String(r[6]).trim()) { var l = uploadLinkFor_(ss, String(r[4]).trim(), String(r[0]).trim()); if (l) { sh.getRange(i + 4, 16).setValue(l); filled++; } } });
  return filled;
}
// 영상 제목 바꾸기(워크시트·릴스 업무 어디서든): 영상 기획 시트 제목 + 같은 기획(plan:행)에 연결된 원장님·릴스 담당자 행의 제목을 함께
function planRename_(row, title, owner) {
  row = Number(row); title = String(title || '').trim().slice(0, 200);
  if (!title) throw new Error('제목을 입력해 주세요');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var ss = SpreadsheetApp.openById(CALENDAR_SS_ID), sh = contentPlanSheet(ss);
    if (!Number.isInteger(row) || row < 4 || row > sh.getLastRow()) throw new Error('기획 행 번호가 올바르지 않습니다');
    sh.getRange(row, 12).setValue(/^=/.test(title) ? "'" + title : title); // L열 = 제목
    var key = 'plan:' + row, n = 0, today = todayKst_(), from = shiftKst_(today, -62);
    [DIRECTOR, String(owner || '')].filter(function (w, i, a) { return w && sheetIdFor(w) && a.indexOf(w) === i; }).forEach(function (who) {
      listRows(who, from, shiftKst_(today, 31)).forEach(function (r) {
        if ((r.col === key || r.start === key || r.end === key) && r.text !== title) { r.text = title; upsertRow(who, r); n++; }
      });
    });
    SpreadsheetApp.flush(); contentDirty_();
    return { ok: true, rows: n };
  } finally { lock.releaseLock(); }
}
// 릴스 업무에 직접 추가 → 영상 기획 시트 빈 행에 새 기획(방식: 내부촬영)으로 쓰고 행 번호를 돌려준다
function reelsAdd_(title, kind, type) { // type: '숙제'(원장님 숙제 리스트로) 또는 기본 '내부촬영'
  title = String(title || '').trim().slice(0, 200); if (!title) throw new Error('제목을 입력해 주세요');
  var plan = contentPlanAddMany_([[kind === '영어' ? '영어' : '국내', type === '숙제' ? '숙제' : '내부촬영', title, '', '', '', '']]);
  var hit = plan.filter(function (r) { return String(r.v[2]).trim() === title; }).pop();
  if (hit) try { reelStageAt_(contentPlanSheet(SpreadsheetApp.openById(CALENDAR_SS_ID)), hit.row); } catch (e) {}
  return { row: hit ? hit.row : 0, ref: '' };
}

/* ---------- 태그 휴지통(영구 보관): 지운 태그는 tags_trash 탭으로 옮겨 계속 남긴다. 복원하면 다시 tags 로 ---------- */
function tagTrashSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('tags_trash');
  if (!sh) { sh = ss.insertSheet('tags_trash'); sh.getRange('A:F').setNumberFormat('@'); sh.appendRow(['태그', '표시명', '색', '설명', '삭제시각', '삭제한 사람']); sh.setFrozenRows(1); }
  return sh;
}
function tagTrashList_() {
  var sh = tagTrashSheet_(); if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 6).getDisplayValues().filter(function (r) { return r[0]; })
    .map(function (r) { return { tag: r[0], label: r[1], color: r[2], desc: r[3], deletedAt: r[4], by: r[5] }; });
}
function tagTrash_(action, tag, me) {
  if (!me) throw new Error('unauthorized'); if (!tag) throw new Error('태그가 비어 있습니다');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var live = tagSheet_(), trash = tagTrashSheet_();
    var find = function (sh) { var n = sh.getLastRow(); if (n < 2) return -1; var v = sh.getRange(2, 1, n - 1, 1).getDisplayValues(); for (var i = 0; i < v.length; i++) if (v[i][0] === tag) return i + 2; return -1; };
    if (action === 'tagDelete') {
      var i = find(live), row = i > 0 ? live.getRange(i, 1, 1, 4).getDisplayValues()[0] : [tag, '', '', ''];
      if (find(trash) < 0) trash.appendRow(row.concat([new Date().toISOString(), me]));
      if (i > 0) live.deleteRow(i);
    } else {
      var j = find(trash); if (j < 0) return;
      var r = trash.getRange(j, 1, 1, 4).getDisplayValues()[0];
      if (find(live) < 0) live.appendRow(r);
      trash.deleteRow(j);
    }
  } finally { lock.releaseLock(); }
}


// 메뉴 권한: 관리자가 사람별로 숨길 메뉴를 고른다. 스크립트 속성 PERMS = {"이름":["revenue","team:check",...]}
// shortcut: 메뉴 표시만 막는다(화면 숨김). 매출은 별도 비밀번호, 남의 보고서 쓰기는 서버가 이미 막음. 데이터 자체 차단이 필요해지면 각 action 에서 permsAll_() 확인 추가
// 월간 매출표만 보는 계정(ACCESS_CODES 에 이 이름으로 코드를 넣으면 됨). 매출 비밀번호·업로드 토큰은 따로 필요
var REVENUE_ONLY = ['눈밑지수술한사람']; // 골져스차 = 차가영 실장님 계정(2026-12-05 확인) → 매출표 전용 아님
var SERVER_VERSION = '2027-01-08.leadsync1'; // 배포 확인용: 설정 화면 맨 아래에 표시
var PERM_KEYS = ['calendar', 'daily', 'director', 'team', 'team:check', 'hospital', 'revenue', 'trial', 'calls', 'stock', 'overtime', 'overtime:dl', 'offsheet', 'offsheet:dl'];
// 원내 공지('notice')는 일부러 이 목록에 없다: 전 직원이 늘 읽는 메뉴라 권한으로 숨기지 않는다(쓰기는 NOTICE_WRITERS 가 따로 막음).
// 여기에 'notice' 를 넣으면 새 계정 기본값(아래 staffSave 계열)이 공지까지 막아 버리니 넣지 말 것.
var OPTIN_KEYS = ['overtime:dl', 'offsheet:dl']; // 엑셀 내려받기·히스토리: 켜 준 사람만(PERMS_ON). 나머지 메뉴는 끈 사람만 막힘(PERMS) // hospital = 연월차 캘린더(연월차·조직도 포함)
// 사람별 숨김 메뉴: 설정에 저장된 값이 있으면 그대로, 없으면 매출 전용 계정은 매출표만
// 광고 콜 DB(고객 연락처): 마케터·고객케어팀(상담·코디)·원장님·관리자만. 그중에서도 메뉴 권한으로 끌 수 있음
function onAll_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('PERMS_ON') || 'null') || { '원장님': OPTIN_KEYS, '차가영': OPTIN_KEYS, '골져스차': OPTIN_KEYS }; } catch (e) { return {}; } }
function onFor_(me) { var a = onAll_(); return a[me] || a[canon_(me)] || []; }
function optinDeny_(me) { if (me === ADMIN) return []; var on = onFor_(me); return OPTIN_KEYS.filter(function (k) { return on.indexOf(k) < 0; }); }
// 팀에 따라 기본값이 정해지는 메뉴: 기본으로 막힌 사람도 관리자가 권한 표에서 켜면(PERMS_ON) 열린다
var TEAM_KEYS_ = ['stock', 'calls', 'overtime'];
function teamDefault_(me, k) {
  if (k === 'stock') return stockEligible_(me);
  if (k === 'overtime') return !isMarketingTeam_(me);
  return me === DIRECTOR || isMarketer_(me) || (denyFor_.staff = denyFor_.staff || staffList_()).some(function (x) { return x.name === canon_(me) && /상담|코디/.test(x.team); });
}
function denyFor_(me) {
  var d = denyBase_(me).filter(function (k) { return OPTIN_KEYS.indexOf(k) < 0; }).concat(optinDeny_(me)); if (me === ADMIN) return d;
  var on = onFor_(me); TEAM_KEYS_.forEach(function (k) { if (d.indexOf(k) < 0 && on.indexOf(k) < 0 && !teamDefault_(me, k)) d.push(k); });
  if (!leaveManager_(me)) OFF_ONLY_ADMIN_.forEach(function (k) { if (d.indexOf(k) < 0) d.push(k); }); return d;
}
var OFF_ONLY_ADMIN_ = ['offsheet', 'offsheet:dl']; // 오프표·연차표는 관리자(미스타전)만 보기(2026-12-11), 차가영 실장님은 메뉴 권한 표를 따름(2026-12-30). 연월차 캘린더↔오프표 연동은 서버에서 그대로 돎
function denyBase_(me) { var all = permsAll_(); if (Object.prototype.hasOwnProperty.call(all, me)) return all[me].slice(); return REVENUE_ONLY.indexOf(me) >= 0 ? PERM_KEYS.filter(function (k) { return k !== 'revenue'; }) : []; }
function revenueOnly_(me) { var d = denyFor_(me); return PERM_KEYS.every(function (k) { return k === 'revenue' || d.indexOf(k) >= 0; }); }
// 보기 전용: PERMS_RO = {이름: [메뉴키...]} 메뉴는 보이지만 저장·수정은 막는다(PERMS 는 아예 숨김)
function roAll_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('PERMS_RO') || '{}'); } catch (e) { return {}; } }
function roFor_(me) { if (me === ADMIN) return []; var r = roAll_()[me]; return Array.isArray(r) ? r.slice() : []; }
function canEdit_(me, key) { return me === ADMIN || (denyFor_(me).indexOf(key) < 0 && roFor_(me).indexOf(key) < 0); }
// 쓰기 요청에 필요한 메뉴 편집 권한(하나라도 있으면 통과). null = 따로 확인 안 함(각 기능이 자체 확인하거나 누구나 가능한 동작)
var REEL_KEYS_ = ['calendar', 'director', 'daily'];
var WRITE_KEYS_ = { contentPlanDelete: ['calendar'], contentPlanAddMany: ['calendar'], contentPlanSave: ['calendar'], contentPlanAdd: ['calendar'],
  directorSave: ['director'], directorDelete: ['director'], reelsStep: REEL_KEYS_, reelsAdd: REEL_KEYS_, planRename: REEL_KEYS_, reelsDelete: REEL_KEYS_,
  reelsTitle: REEL_KEYS_, reelsType: REEL_KEYS_, reelsReject: REEL_KEYS_, reelsShot: REEL_KEYS_, trialSync: ['daily'], trialApprove: ['daily'], trashRestore: ['daily', 'director', 'calendar'],
  tagSave: ['daily'], tagDelete: ['daily'], tagRestore: ['daily'], nudgeTextSave: ['daily'] };
function writeKeys_(b, me) {
  var a = b.action;
  if (WRITE_KEYS_[a]) return WRITE_KEYS_[a];
  if (a === 'upsert' || a === 'delete') return b.who === DIRECTOR ? ['director'] : b.who === '공통' ? ['daily'] : b.who === me ? null : ['daily'];
  if (a === 'generate') return b.who === me ? null : b.who === DIRECTOR ? ['director'] : 'admin';
  if (a === 'cardsSave') return b.who === DIR_HIDE_KEY_ ? ['director'] : b.who === me ? null : b.who === DIRECTOR ? ['director'] : 'admin';
  return null;
}
function writeAllowed_(b, me) {
  if (me === ADMIN) return true;
  var k = writeKeys_(b, me); if (k === null) return true; if (k === 'admin') return false;
  return k.some(function (x) { return canEdit_(me, x); });
}
// 권한 표에는 실제로 적용되는 값을 보여 준다(팀 기본값으로 막힌 메뉴도 「없음」)
var PERMS_V = 3; // 위 형식의 표를 받은 화면만 팀 기본값을 넘는 권한을 켤 수 있다. 예전 화면의 표는 막힌 메뉴도 「편집」으로 보여, 그대로 저장하면 전 직원에게 열린다
function permsView_() { var out = {}; memberNames_().forEach(function (n) { out[n] = denyFor_(n); }); return out; }
// 이름이 바뀌거나(to) 계정이 지워질 때 보기 전용·따로 켠 메뉴도 같이 옮기거나 지운다
function permsMove_(was, to) {
  var P = PropertiesService.getScriptProperties();
  [['PERMS_RO', roAll_()], ['PERMS_ON', onAll_()]].forEach(function (x) { var m = x[1]; if (!Object.prototype.hasOwnProperty.call(m, was)) return; if (to) m[to] = m[was]; delete m[was]; P.setProperty(x[0], JSON.stringify(m)); });
}
function permsAll_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('PERMS') || '{}'); } catch (e) { return {}; } }
function memberNames_() {
  var map = {}; try { map = JSON.parse(PropertiesService.getScriptProperties().getProperty('ACCESS_CODES') || '{}'); } catch (e) {}
  var seen = {}; return Object.keys(map).map(function (k) { return String(map[k]); }).filter(function (n) { if (n === ADMIN || seen[n]) return false; seen[n] = 1; return true; }).concat(Object.keys(map).some(function (k) { return String(map[k]) === DIRECTOR; }) ? [] : [DIRECTOR]).filter(function (n, i, a) { return a.indexOf(n) === i; }); // 코드는 내보내지 않고 이름만, 원장님은 항상 포함
}
function permsSave_(perms, ro, v) {
  var names = memberNames_(), out = {}, outRo = {}, P = PropertiesService.getScriptProperties(), oldRo = roAll_(), on = onAll_();
  names.forEach(function (n) {
    var d = ((perms || {})[n] || []).filter(function (k) { return PERM_KEYS.indexOf(k) >= 0; });
    if ((perms || {})[n]) {
      var had = on[n] || [], extra = TEAM_KEYS_.filter(function (k) { return d.indexOf(k) < 0 && (v === PERMS_V ? !teamDefault_(n, k) : had.indexOf(k) >= 0); }); // 팀 기본값은 막힘인데 따로 켠 메뉴
      on[n] = OPTIN_KEYS.filter(function (k) { return d.indexOf(k) < 0; }).concat(extra); // 켜 둔(보기·편집) 엑셀·히스토리
      if (v === PERMS_V) d = d.filter(function (k) { return TEAM_KEYS_.indexOf(k) < 0 || teamDefault_(n, k); }); // 팀 기본값으로 막힌 것은 따로 적지 않는다(팀을 옮기면 새 팀 기본값을 따름)
    }
    out[n] = d.filter(function (k) { return OPTIN_KEYS.indexOf(k) < 0; }); // 모든 사람을 명시 저장(빈 배열 = 전부 허용)
    var r = ro ? (ro[n] || []) : (oldRo[n] || []); // ro 를 안 보내면(예전 화면) 보기 전용은 그대로 둔다
    outRo[n] = r.filter(function (k) { return PERM_KEYS.indexOf(k) >= 0 && out[n].indexOf(k) < 0 && !(OPTIN_KEYS.indexOf(k) >= 0 && (on[n] || []).indexOf(k) < 0); }); // 엑셀·히스토리: 보기 = 내려받기·기록, 편집 = 양식 올리기까지
  });
  P.setProperty('PERMS', JSON.stringify(out)); P.setProperty('PERMS_RO', JSON.stringify(outRo)); P.setProperty('PERMS_ON', JSON.stringify(on));
  return out;
}

// 병원 전 직원 명단(연월차·아르스킨 캘린더용): 공통 시트 'staff' 탭 [이름, 부서, 색, 별칭]. 마케터도 색·별칭을 덮어쓸 수 있게 같은 이름으로 저장
function staffSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('staff');
  if (!sh) { sh = ss.insertSheet('staff'); sh.getRange('A:F').setNumberFormat('@'); sh.appendRow(['이름', '부서', '색', '별칭', '입사일', '생일']); sh.setFrozenRows(1); }
  if (sh.getRange(1, 6).getValue() !== '생일') { sh.getRange(1, 4, 1, 3).setValues([['별칭', '입사일', '생일']]); sh.getRange('E:F').setNumberFormat('@'); }
  if (sh.getRange(1, 7).getValue() !== '직책') { sh.getRange(1, 7).setValue('직책'); sh.getRange('G:G').setNumberFormat('@'); }
  if (sh.getRange(1, 8).getValue() !== '이월 연차') { sh.getRange('H:I').setNumberFormat('@'); sh.getRange(1, 8, 1, 2).setValues([['이월 연차', '이월 적용 시작일']]); } // 이월은 적용 시작일(입사 기념일)이 지금 연차 기간과 같을 때만 더한다
  return sh;
}
// 접속 계정 이름이 직원 명단의 별칭(예: 골져스차)이면 본명(차가영)으로 본다. 이름 목록 권한(관리자급·공지 작성 등)과 오프표 이름 맞추기에 쓴다
var CANON_ = null;
function canon_(n) { n = String(n || '').trim(); if (!CANON_) { CANON_ = {}; try { staffList_().forEach(function (x) { CANON_[x.name] = x.name; if (x.alias) CANON_[String(x.alias).trim()] = x.name; }); } catch (e) {} } return CANON_[n] || n; }
function namesOf_(n) { var c = canon_(n), out = [String(n || '').trim(), c]; try { staffList_().forEach(function (x) { if (x.name === c && x.alias) out.push(String(x.alias).trim()); }); } catch (e) {} return out.filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }
function inList_(list, me) { return !!me && (list.indexOf(me) >= 0 || list.indexOf(canon_(me)) >= 0); }
function staffList_() { var sh = staffSheet_(); if (sh.getLastRow() < 2) return []; return sh.getRange(2, 1, sh.getLastRow() - 1, 9).getDisplayValues().filter(function (r) { return r[0]; }).map(function (r) { return { name: r[0], team: r[1], color: r[2], alias: r[3], hired: r[4], birth: r[5], pos: r[6], carry: r[7], carryFrom: r[8] }; }); }
function staffSave_(list) {
  var clean = (list || []).filter(function (x) { return x && String(x.name || '').trim(); }).slice(0, 200);
  clean.forEach(function (x) { var w = String(x.was || ''); if (w && w !== String(x.name).trim() && (w === ADMIN || w === DIRECTOR || OFFBOARDERS.indexOf(w) >= 0 || isMarketer_(w))) throw new Error(w + '님은 다른 기능과 이름이 묶여 있어 본명을 바꿀 수 없어요. 별칭을 써 주세요'); });
  var old = {}; staffList_().forEach(function (y) { old[y.name] = y; }); // 직책·이월을 안 보낸 화면은 기존 값 유지
  var rows = clean.map(function (x) { var o = old[x.was || x.name] || {}, cs = x.carry != null ? x : o, cn = Number(cs.carry), cok = cn > 0 && cn <= 99 && cn * 2 % 1 === 0 && /^\d{4}-\d{2}-\d{2}$/.test(String(cs.carryFrom || '')); return [String(x.name).trim().slice(0, 20), String(x.team || '').slice(0, 20), String(x.color || '').slice(0, 10), String(x.alias || '').trim().slice(0, 20), /^\d{4}-\d{2}-\d{2}$/.test(String(x.hired || '')) ? String(x.hired) : '', /^\d{4}-\d{2}-\d{2}$/.test(String(x.birth || '')) ? String(x.birth) : '', String(x.pos != null ? x.pos : (o.pos || '')).trim().slice(0, 20), cok ? String(cn) : '', cok ? String(cs.carryFrom) : '']; });
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = staffSheet_(); if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 9).clearContent(); if (rows.length) sh.getRange(2, 1, rows.length, 9).setValues(rows);
    // 이름을 바꾼 사람은 지난 연월차 기록의 이름도 함께 바꾼다
    var ren = clean.filter(function (x) { return x.was && String(x.was) !== String(x.name).trim(); });
    if (ren.length) { var ls = leaveSheet_(), n = ls.getLastRow(); if (n > 1) { var who = ls.getRange(2, 3, n - 1, 1).getValues(); who.forEach(function (w) { ren.forEach(function (x) { if (String(w[0]) === String(x.was)) w[0] = String(x.name).trim().slice(0, 20); }); }); ls.getRange(2, 3, n - 1, 1).setValues(who); } }
    ren.forEach(function (x) { renameMember_(String(x.was), String(x.name).trim().slice(0, 20)); }); // 로그인(구글·접속 코드)은 그대로, 계정에 붙은 이름만 직원 DB 본명으로
  } finally { lock.releaseLock(); }
  return staffList_();
}
// 직원 DB 본명이 바뀌면 로그인 계정(접속 코드·구글)에 연결된 이름, 메뉴 권한, 개인 설정도 같은 이름으로 옮긴다. 구글 계정 이름과는 무관
function renameMember_(was, name) {
  if (!was || !name || was === name) return;
  var P = PropertiesService.getScriptProperties(), j = function (k, d) { try { return JSON.parse(P.getProperty(k) || d); } catch (e) { return JSON.parse(d); } };
  var codes = j('ACCESS_CODES', '{}'), ga = j('GACCOUNTS', '{}'), perms = j('PERMS', '{}'), hit = false;
  Object.keys(codes).forEach(function (c) { if (String(codes[c]) === was) { codes[c] = name; hit = true; } });
  Object.keys(ga).forEach(function (e) { if (ga[e] && ga[e].name === was) { ga[e].name = name; hit = true; } });
  if (Object.prototype.hasOwnProperty.call(perms, was)) { perms[name] = perms[was]; delete perms[was]; hit = true; }
  permsMove_(was, name); if (P.getProperty('STOCK_LEAD') === was) P.setProperty('STOCK_LEAD', name);
  if (hit) { P.setProperty('ACCESS_CODES', JSON.stringify(codes)); P.setProperty('GACCOUNTS', JSON.stringify(ga)); P.setProperty('PERMS', JSON.stringify(perms)); }
  var ps = prefsSheet_(), n = ps.getLastRow(); if (n > 1) { var v = ps.getRange(2, 1, n - 1, 1).getValues(); var ch = false; v.forEach(function (r) { if (String(r[0]) === was) { r[0] = name; ch = true; } }); if (ch) ps.getRange(2, 1, n - 1, 1).setValues(v); }
  MEMBER_MEMO_ = {};
}

// 체험단 일정(위아컴즈 시트) → 그날 예약을 미스타전 변동업무에 '진행 중'으로. 예: "체험단) 위아컴즈 1300 설보라 입술필러"
// A열이 '리얼모델'이면 "리얼모델)". 같은 예약은 원본id(trial-날짜-행)로 한 번만 넣는다.
var TRIAL_SS_ID = '12L-XwfqVdRkCTGfTjWtFyRWnILTucaA2E8H-3K2_9q4', TRIAL_TAB = '체험단일정', TRIAL_OWNER = '전성환', TRIAL_AGENCY = '위아컴즈';
var FILLER_PARTS = ['입술', '팔자', '애교', '관자', '눈밑', '이마', '옆볼', '앞볼', '턱', '코', '어깨', '골반'];
function trialItems_(d) {
  var v = SpreadsheetApp.openById(TRIAL_SS_ID).getSheetByName(TRIAL_TAB).getDataRange().getDisplayValues(), out = [];
  for (var i = 3; i < v.length; i++) {
    var r = v[i], name = String(r[1] || '').trim(), m = String(r[6] || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); if (!name || !m) continue;
    var date = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2); if (date !== d) continue;
    var t = String(r[7] || '').replace(/[^0-9]/g, ''), time = t.length >= 3 ? ('0' + t).slice(-4) : '';
    var proc = String(r[2] || '').trim().replace(/\s*\(필러\)\s*/g, '필러').replace(/\s+/g, ' ');
    if (FILLER_PARTS.indexOf(proc) >= 0) proc += '필러'; // 부위만 적힌 칸은 '입술필러'처럼
    out.push({ origin: 'trial-' + d + '-' + (i + 1), text: trialKind_(r[0]) + ') ' + [TRIAL_AGENCY, time, name, proc].filter(String).join(' ') });
  }
  return out;
}
function trialKind_(s) { s = String(s || ''); return /인플/.test(s) ? '인플루언서' : /모델/.test(s) ? '리얼모델' : '체험단'; } // '인플+모델' 은 인플루언서
// 나머지 대행사(레드그레이·메디힌트 등 체험단 목록의 시트): 체험단 캘린더와 같은 방문 일정에서 그날 것만
var TRIAL_NOT_VISIT = ['1WJGW3nXHpYcEGKEyZShkk_cfzLFwwGjZTHBT49NW4eA']; // 방문 예약 시트가 아님
function trialOthers_(d) {
  return trialEvents_(trialSheets_()).filter(function (e) { return e.date === d && e.sheet !== TRIAL_SS_ID && TRIAL_NOT_VISIT.indexOf(e.sheet) < 0; }).map(function (e) {
    return { origin: 'trial-' + d + '-' + e.sheet.slice(0, 8) + '-' + e.tab + '-' + e.r, name: e.name,
      text: trialKind_(e.kind) + ') ' + [e.agency, e.time.replace(':', ''), e.name, e.proc].filter(String).join(' ').replace(/\s+/g, ' ') };
  });
}
function trialSync_(d) {
  d = String(d || todayKst_()); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('날짜 형식이 올바르지 않습니다');
  var items = []; // 한 시트가 안 열려도 다른 대행사 예약은 넣는다
  [trialItems_, trialOthers_].forEach(function (f) { try { items = items.concat(f(d)); } catch (e) { console.error('trialSync', e); } });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var cur = listRows(TRIAL_OWNER, d, d), have = cur.map(function (r) { return r.origin; });
    var tr = trashSheet_(), tn = tr.getLastRow(); // 사용자가 지운 것(휴지통)은 다시 넣지 않는다
    if (tn > 1) tr.getRange(2, 2, tn - 1, 13).getDisplayValues().forEach(function (r) { if (r[0] === TRIAL_OWNER && r[12]) have.push(r[12]); });
    var add = items.filter(function (x) { return have.indexOf(x.origin) < 0
      && !(x.name && cur.some(function (r) { return r.section === '변동업무' && r.created === d && String(r.text).indexOf(x.name) >= 0; })); }); // 오늘 손으로 적어 둔 같은 이름은 또 넣지 않는다
    var rows = add.map(function (x, k) { return { id: newId_(d, 900 + k), date: d, section: '변동업무', col: 'L', status: 'doing', text: x.text, start: '', end: '', created: d, completed: '', origin: x.origin, order: '' }; });
    // 체험단)·리얼모델) 업무에 "1600" 같은 시각이 있으면 타임라인에 1시간 블록으로 (원본id tl-업무id로 한 번만)
    cur.filter(function (r) { return r.section === '변동업무' && r.created === d; }).concat(rows).forEach(function (r, k) {
      var m = /^(체험단|리얼모델|인플루언서)\)/.test(r.text) && String(r.text).match(/(?:^|\s)(\d{1,2})(\d{2})(?=\s|$)/), h = m && +m[1], mi = m && +m[2];
      if (!m || h > 22 || mi > 59 || have.indexOf('tl-' + r.id) >= 0) return;
      var p2 = function (n) { return ('0' + n).slice(-2); };
      rows.push({ id: newId_(d, 950 + k), date: d, section: '타임라인', col: '', status: '', text: r.text, start: p2(h) + ':' + p2(mi), end: p2(h + 1) + ':' + p2(mi), created: d, completed: '', origin: 'tl-' + r.id, order: '' });
    });
    if (!rows.length) { trialNotify_(d, items, cur); return { added: [] }; }
    var sh = monthSheet(TRIAL_OWNER, d, true), now = new Date().toISOString();
    var tv = rows.map(function (o) { return [o.id, o.date, o.section, o.col, o.status, o.text, o.start, o.end, now, o.created, '', o.origin, '']; });
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, NCOL).setValues(tv); tv.forEach(function (v) { sbUp_(TRIAL_OWNER, v); });
    trialNotify_(d, items, cur.concat(rows));
    return { added: rows };
  } finally { lock.releaseLock(); }
}
// 자동으로 들어온 체험단 업무마다 승인 알림 1개('연결 업무' 칸 = 업무 원본id). 이미 선순위거나 끝난 업무, 알림을 만든 업무는 건너뜀
function trialNotify_(d, items, rows) {
  var mine = items.map(function (x) { return x.origin; });
  var wait = rows.filter(function (r) { return r.section === '변동업무' && mine.indexOf(r.origin) >= 0 && r.col !== '선순위' && r.status !== 'done' && r.status !== '⭕'; });
  if (!wait.length) return;
  var sh = notifSheet_(), n = sh.getLastRow(), had = n > 1 ? sh.getRange(2, 7, n - 1, 1).getDisplayValues().map(function (r) { return r[0]; }) : [], now = new Date().toISOString();
  wait.filter(function (r) { return had.indexOf(r.origin) < 0; }).forEach(function (r, k) { sh.appendRow(['T' + Date.now().toString(36) + k, now, TRIAL_OWNER, '체험단', r.text, '', r.origin, d, 'trial']); });
}
// 알림에서 승인: 가장 최근 날짜의 그 업무(이월된 사본 포함)를 변동업무 선순위 맨 위로. keep 이면 자리는 그대로 두고 알림만 정리. 읽은 시각 = 처리한 시각
function trialApprove_(me, b) {
  if (!me) throw new Error('unauthorized');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = notifSheet_(), n = sh.getLastRow(), v = n > 1 ? sh.getRange(2, 1, n - 1, 9).getDisplayValues() : [], i = -1;
    v.forEach(function (r, k) { if (r[0] === String(b.id) && r[2] === me && r[8] === 'trial') i = k; });
    if (i < 0) throw new Error('알림을 찾지 못했어요');
    var moved = false;
    if (!v[i][5] && b.keep !== true) {
      var today = todayKst_(), rows = listRows(me, v[i][7], today > v[i][7] ? today : v[i][7]).filter(function (r) { return r.section === '변동업무'; });
      var hit = rows.filter(function (r) { return r.origin === v[i][6]; }).sort(function (x, y) { return x.date < y.date ? 1 : -1; })[0];
      if (hit && hit.status !== 'done' && hit.status !== '⭕') {
        var min = Math.min.apply(null, rows.filter(function (r) { return r.date === hit.date && r.col === '선순위' && Number(r.order); }).map(function (r) { return Number(r.order); }).concat(1));
        hit.col = '선순위'; hit.order = String(min - 1 || -1); // 화면은 순서 0 을 '없음'으로 본다
        upsertRow(me, hit); moved = true;
      }
    }
    if (!v[i][5]) sh.getRange(i + 2, 6).setValue(new Date().toISOString());
  } finally { lock.releaseLock(); }
  var out = notifList_(me); out.moved = moved; return out;
}

/* ---------- 개인 메모장 ----------
 * 접속코드의 이름별 Drive 폴더(「아르스킨 메모 (개인별)/이름」)에 notes.json 과 사진을 둔다.
 * 요청의 who 는 보지 않고 접속코드의 주인(memberFor_)만 쓴다 → 다른 사람 메모는 읽을 수도 쓸 수도 없다.
 * 처음 열 때 예전 일일보고 '메모·회의록' 칸을 「이전 일일 메모」 폴더로 복사한다(원본은 그대로). */
var MEMO_TRASH_DAYS = 30, MEMO_COLORS = ['#3182f6', '#1baf7a', '#eda100', '#eb6834', '#e5484d', '#e87ba4', '#6250d6', '#8b95a1'];
function authorizeMemo() { DriveApp.getRootFolder(); } // 배포 전에 편집기에서 한 번 실행해 Drive 권한을 승인
function memoDir_(me) {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('MEMO_ROOT'), root = null;
  try { root = id ? DriveApp.getFolderById(id) : null; if (root && root.isTrashed()) root = null; } catch (e) { root = null; }
  if (!root) { root = DriveApp.createFolder('아르스킨 메모 (개인별)'); P.setProperty('MEMO_ROOT', root.getId()); }
  var it = root.getFoldersByName(me); return it.hasNext() ? it.next() : root.createFolder(me);
}
// 읽기 전용 메모 조회: 폴더·notes.json 이 없으면 만들지 않고 빈 메모를 돌려준다
function memoPeek_(me) {
  var empty = { folders: [], notes: [], trash: [] }, id = PropertiesService.getScriptProperties().getProperty('MEMO_ROOT'); if (!id || !me) return empty;
  try { var root = DriveApp.getFolderById(id), it = root.getFoldersByName(me); if (!it.hasNext()) return empty;
    var f = it.next().getFilesByName('notes.json'); return f.hasNext() ? JSON.parse(f.next().getBlob().getDataAsString() || '{}') : empty; } catch (e) { return empty; }
}
function memoSub_(dir, name) { var it = dir.getFoldersByName(name); return it.hasNext() ? it.next() : dir.createFolder(name); }
function memoLoad_(me) {
  var dir = memoDir_(me), it = dir.getFilesByName('notes.json');
  if (it.hasNext()) { var f = it.next(); return { dir: dir, file: f, data: JSON.parse(f.getBlob().getDataAsString() || '{}') }; }
  var data = { folders: [], notes: [], trash: [] }, old = memoOldDaily_(me);
  if (old.length) { data.folders.push({ id: 'f-old', name: '이전 일일 메모', color: '#8b95a1' }); data.notes = old; }
  return { dir: dir, file: dir.createFile('notes.json', JSON.stringify(data), 'application/json'), data: data };
}
function memoOldDaily_(me) {
  if (!sheetIdFor(me)) return [];
  var by = {};
  SpreadsheetApp.openById(sheetIdFor(me)).getSheets().forEach(function (sh) {
    if (!/^\d{4}-\d{2}$/.test(sh.getName()) || sh.getLastRow() < 2) return;
    sh.getRange(2, 1, sh.getLastRow() - 1, NCOL).getDisplayValues().forEach(function (r) { if (r[2] === '메모' && String(r[5]).trim()) by[r[1]] = (by[r[1]] ? by[r[1]] + '\n\n' : '') + r[5]; });
  });
  return Object.keys(by).sort().map(function (d) { return { id: 'old-' + d, title: d + ' 메모·회의록', folder: 'f-old', text: by[d], created: d + 'T09:00:00.000Z', updated: d + 'T09:00:00.000Z' }; });
}
// 순수 데이터 변경(테스트 가능): data 를 고치고 응답 객체를 돌려준다
function memoApply_(data, b, now) {
  data.folders = data.folders || []; data.notes = data.notes || []; data.trash = data.trash || [];
  var cut = new Date(Date.parse(now) - MEMO_TRASH_DAYS * 864e5).toISOString();
  data.trash = data.trash.filter(function (n) { return n.deletedAt >= cut; });
  var str = function (v, n) { return String(v == null ? '' : v).slice(0, n); }, okId = function (v) { return /^[\w-]{1,40}$/.test(String(v || '')); };
  var hasFolder = function (id) { return data.folders.some(function (f) { return f.id === id; }); };
  var find = function (arr, id) { for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return i; return -1; };
  if (b.op === 'save') {
    var n = b.note || {}; if (!okId(n.id)) throw new Error('메모 id 가 올바르지 않습니다');
    var i = find(data.notes, n.id), old = i >= 0 ? data.notes[i] : { id: n.id, created: now };
    var o = { id: n.id, title: str(n.title, 200), folder: hasFolder(n.folder) ? n.folder : '', text: str(n.text, 300000), created: old.created, updated: now };
    if (i >= 0) data.notes[i] = o; else data.notes.push(o);
    return { note: o };
  }
  if (b.op === 'delete' || b.op === 'restore' || b.op === 'purge') {
    var from = b.op === 'delete' ? data.notes : data.trash, k = find(from, b.id); if (k < 0) return { data: data };
    var x = from.splice(k, 1)[0];
    if (b.op === 'delete') { x.deletedAt = now; data.trash.push(x); }
    if (b.op === 'restore') { delete x.deletedAt; if (!hasFolder(x.folder)) x.folder = ''; data.notes.push(x); }
    return { data: data };
  }
  if (b.op === 'folders') {
    var seen = {};
    data.folders = (b.folders || []).filter(function (f) { return f && okId(f.id) && !seen[f.id] && (seen[f.id] = 1); }).slice(0, 100)
      .map(function (f) { return { id: f.id, name: str(f.name, 40).trim() || '새 폴더', color: MEMO_COLORS.indexOf(f.color) >= 0 ? f.color : MEMO_COLORS[0] }; });
    data.notes.forEach(function (n) { if (n.folder && !hasFolder(n.folder)) n.folder = ''; });
    return { data: data };
  }
  return { data: data }; // load
}
function memo_(b, me) {
  if (!me) throw new Error('unauthorized');
  if (b.op === 'imgGet') {
    var f = DriveApp.getFileById(String(b.id || '')), imgs = memoSub_(memoDir_(me), 'images'), mine = false, ps = f.getParents();
    while (ps.hasNext()) if (ps.next().getId() === imgs.getId()) mine = true;
    if (!mine) throw new Error('이 사진을 볼 수 없습니다');
    var bl = f.getBlob(); return { mime: bl.getContentType(), data: Utilities.base64Encode(bl.getBytes()) };
  }
  if (b.op === 'imgPut') {
    var mime = String(b.mime || ''); if (!/^image\/(jpeg|png|gif|webp)$/.test(mime)) throw new Error('사진 파일(jpg·png·gif·webp)만 올릴 수 있습니다');
    var bytes = Utilities.base64Decode(String(b.data || '')); if (bytes.length > 8 * 1024 * 1024) throw new Error('사진이 너무 큽니다 (8MB 이하)');
    var file = memoSub_(memoDir_(me), 'images').createFile(Utilities.newBlob(bytes, mime, str_(b.name, 80) || 'photo'));
    return { id: file.getId() };
  }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var m = memoLoad_(me), res = memoApply_(m.data, b, new Date().toISOString());
    if (b.op !== 'load') m.file.setContent(JSON.stringify(m.data));
    if (b.op !== 'load' && me === ADMIN) { var PP = PropertiesService.getScriptProperties(); if (PP.getProperty('GITHUB_VAULT_TOKEN') && !PP.getProperty('MEMO_VAULT_TRIG')) try { installMemoVaultSync(); } catch (e) {} }
    return res;
  } finally { lock.releaseLock(); }
}
function str_(v, n) { return String(v == null ? '' : v).slice(0, n); }

/* ---------- 메모 → 옵시디언 볼트: 미스타전(ADMIN) 메모를 볼트 「대시보드 메모/폴더/제목.md」로 한 방향 복사(10분마다)
 * 스크립트 속성 GITHUB_VAULT_TOKEN(볼트 저장소 Contents 읽기·쓰기 토큰)이 있으면 켜진다. 이 폴더는 대시보드 것: 대시보드에 없는 파일은 지운다 ---------- */
var VAULT_REPO = 'bab-works/obsidian-vault', VAULT_DIR = '대시보드 메모';
function memoVaultFiles_(data) { // 순수: 메모 → { 경로: 내용 }
  var clean = function (s) { return String(s || '').replace(/[\\/:*?"<>|#^\[\]\r\n\t]/g, ' ').replace(/\s+/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 80); };
  var fname = {}, out = {}; (data.folders || []).forEach(function (f) { fname[f.id] = clean(f.name); });
  (data.notes || []).slice().sort(function (a, b) { return String(a.created).localeCompare(String(b.created)) || String(a.id).localeCompare(String(b.id)); }).forEach(function (n) {
    var dir = VAULT_DIR + (fname[n.folder] ? '/' + fname[n.folder] : ''), base = clean(n.title) || '제목 없음', p = dir + '/' + base + '.md', k = 2;
    while (out[p] != null) p = dir + '/' + base + ' (' + k++ + ').md';
    out[p] = '---\nsource: 대시보드 메모\ncreated: ' + (n.created || '') + '\nupdated: ' + (n.updated || '') + '\n---\n' + String(n.text || '').replace(/!\[([^\]]*)\]\(memo:[^)]+\)/g, '(사진 $1: 대시보드 메모장에서 보기)') + '\n';
  });
  return out;
}
function gitSha_(text) { // git 이 파일 내용으로 매기는 id(blob sha1)
  var b = Utilities.newBlob(text).getBytes(), h = Utilities.newBlob('blob ' + b.length + '\u0000').getBytes();
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, h.concat(b)).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join('');
}
function memoVaultSync() {
  var P = PropertiesService.getScriptProperties(), tok = P.getProperty('GITHUB_VAULT_TOKEN'); if (!tok) return 'GITHUB_VAULT_TOKEN 없음';
  var data = memoPeek_(ADMIN), files = memoVaultFiles_(data), mark = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(files), Utilities.Charset.UTF_8));
  if (P.getProperty('MEMO_VAULT_MARK') === mark) return '변경 없음';
  var gh = function (m, path, body) {
    var r = UrlFetchApp.fetch('https://api.github.com/repos/' + VAULT_REPO + path, { method: m, contentType: 'application/json', headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' }, payload: body ? JSON.stringify(body) : null, muteHttpExceptions: true });
    if (r.getResponseCode() >= 300) throw new Error('GitHub ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200)); return JSON.parse(r.getContentText());
  };
  var ref = gh('get', '/git/ref/heads/main'), head = gh('get', '/git/commits/' + ref.object.sha), have = {}, tree = [];
  gh('get', '/git/trees/' + head.tree.sha + '?recursive=1').tree.forEach(function (e) { if (e.type === 'blob' && e.path.indexOf(VAULT_DIR + '/') === 0) have[e.path] = e.sha; });
  Object.keys(files).forEach(function (p) { if (have[p] !== gitSha_(files[p])) tree.push({ path: p, mode: '100644', type: 'blob', content: files[p] }); });
  Object.keys(have).forEach(function (p) { if (files[p] == null) tree.push({ path: p, mode: '100644', type: 'blob', sha: null }); });
  if (tree.length) {
    var t = gh('post', '/git/trees', { base_tree: head.tree.sha, tree: tree }), c = gh('post', '/git/commits', { message: '대시보드 메모 자동 저장 (' + tree.length + '개)', tree: t.sha, parents: [ref.object.sha] });
    gh('patch', '/git/refs/heads/main', { sha: c.sha }); // force 아님: 그사이 누가 올렸으면 실패 → 다음 차례에 다시
  }
  P.setProperty('MEMO_VAULT_MARK', mark); return tree.length + '개 반영';
}
// 토큰이 있으면 미스타전이 메모를 처음 저장할 때 10분 트리거를 한 번 설치(편집기에서 직접 실행해도 됨)
function installMemoVaultSync() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'memoVaultSync') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('memoVaultSync').timeBased().everyMinutes(10).create(); PropertiesService.getScriptProperties().setProperty('MEMO_VAULT_TRIG', '1');
}

/* ---------- 건의·제보: 공통 시트 'feedback' 탭. 누구나 보내고 자기 것만 본다. 관리자(ADMIN)는 전부 보고 상태·답변을 단다 ---------- */
var FB_KINDS = ['건의', '오류 제보', '질문'], FB_STATUS = ['접수', '확인 중', '처리됨'];
function feedbackSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('feedback');
  if (!sh) { sh = ss.insertSheet('feedback'); sh.getRange('A:G').setNumberFormat('@'); sh.appendRow(['id', '시각', '이름', '종류', '내용', '상태', '답변']); sh.setFrozenRows(1); }
  return sh;
}
function feedback_(b, me) {
  if (!me) throw new Error('unauthorized');
  var admin = me === ADMIN, sh = feedbackSheet_(), now = new Date().toISOString();
  if (b.op === 'add') {
    var kind = FB_KINDS.indexOf(b.kind) >= 0 ? b.kind : '건의', text = String(b.text || '').trim().slice(0, 2000);
    if (!text) throw new Error('내용을 적어 주세요');
    sh.appendRow(['F' + Date.now().toString(36), now, me, kind, text, '접수', '']);
  } else if (b.op === 'reply') {
    if (!admin) throw new Error('답변은 관리자만 달 수 있습니다');
    var n = sh.getLastRow(), ids = n > 1 ? sh.getRange(2, 1, n - 1, 1).getDisplayValues() : [];
    for (var i = 0; i < ids.length; i++) if (ids[i][0] === String(b.id)) {
      if (FB_STATUS.indexOf(b.status) >= 0) sh.getRange(i + 2, 6).setValue(b.status);
      if (b.reply != null) sh.getRange(i + 2, 7).setValue(String(b.reply).slice(0, 1000));
    }
  }
  var last = sh.getLastRow(), rows = last > 1 ? sh.getRange(2, 1, last - 1, 7).getDisplayValues() : [];
  return { admin: admin, items: rows.filter(function (r) { return admin || r[2] === me; }).reverse()
    .map(function (r) { return { id: r[0], at: r[1], who: r[2], kind: r[3], text: r[4], status: r[5] || '접수', reply: r[6] }; }) };
}

/* ---------- 직접 만든 카드: 시트 주인별 목록(스크립트 속성 CUSTOM_CARDS = {"이름":[{id,name}]}). 업무 행의 구분은 '카드:id' ---------- */
function cardsAll_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('CUSTOM_CARDS') || '{}'); } catch (e) { return {}; } }
var DIR_HIDE_KEY_ = '원장님숨김';
function cardsSave_(me, who, cards) {
  who = String(who || ''); var hide = who === DIR_HIDE_KEY_; // 원장님에게 숨길 카드 목록(원장님 본인은 바꾸지 못함)
  if (hide && (!me || me === DIRECTOR || !canEdit_(me, 'director'))) throw new Error('원장님에게 숨길 카드를 바꿀 권한이 없습니다');
  if (!hide && (!me || !sheetIdFor(who) || who === '공통')) throw new Error('카드를 만들 시트가 올바르지 않습니다');
  if (!hide && who !== me && who !== DIRECTOR) throw new Error('다른 사람의 보고서에는 카드를 만들 수 없습니다');
  var seen = {}, list = (cards || []).filter(function (c) { return c && /^[a-z0-9]{3,16}$/.test(String(c.id)) && !seen[c.id] && (seen[c.id] = 1); }).slice(0, 20)
    .map(function (c) { return { id: String(c.id), name: String(c.name || '').trim().slice(0, 30) || '새 카드' }; });
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try { var all = cardsAll_(); if (list.length) all[who] = list; else delete all[who]; PropertiesService.getScriptProperties().setProperty('CUSTOM_CARDS', JSON.stringify(all)); return all; }
  finally { lock.releaseLock(); }
}

/* ---------- 자사블 복사용: 블로그 글 하단 해시태그(병원 블로그 주소만, 6시간 캐시) ---------- */
function blogTags_(url) {
  var m = String(url || '').match(/^https:\/\/(?:m\.)?blog\.naver\.com\/(arskin_hongdae|drhongadrian)\/(\d{6,20})/);
  if (!m) throw new Error('병원 블로그 글 주소가 아닙니다');
  var key = 'tags-' + m[2], ch = CacheService.getScriptCache(), hit = ch.get(key); if (hit) return JSON.parse(hit);
  var tags = [], opt = { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0', Referer: 'https://blog.naver.com/' + m[1] } };
  try { // 1) 태그 목록 API: {"taglist":[{"logno":"…","tagName":"%ED%99%8D…,…"}]}
    var r = UrlFetchApp.fetch('https://blog.naver.com/BlogTagListInfo.naver?blogId=' + m[1] + '&logNoList=' + m[2] + '&logType=mylog', opt);
    var j = JSON.parse(r.getContentText() || '{}'); (j.taglist || []).forEach(function (t) { String(t.tagName || '').split(',').forEach(function (x) { x = decodeURIComponent(x).trim(); if (x) tags.push(x); }); });
  } catch (e) {}
  if (!tags.length) try { // 2) 모바일 글 화면에서 태그 찾기
    var html = UrlFetchApp.fetch('https://m.blog.naver.com/' + m[1] + '/' + m[2], opt).getContentText(), seen = {}, re = /class="[^"]*(?:tag_name|item_tag|ell)[^"]*"[^>]*>\s*#?([^<#]{1,40})</g, x;
    while ((x = re.exec(html))) { var t = x[1].trim(); if (t && !seen[t]) { seen[t] = 1; tags.push(t); } }
  } catch (e) {}
  tags = tags.map(function (t) { return t.replace(/^#/, '').replace(/\s+/g, ''); }).filter(Boolean).slice(0, 10);
  if (tags.length) ch.put(key, JSON.stringify(tags), 21600);
  return tags;
}

/* ---------- 화면 개인 설정: 접속 계정별로 서버에 보관(윈도우·맥 등 기기를 오가도 같은 설정). 공통 시트 '설정' 탭 ---------- */
function prefsSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('설정');
  if (!sh) { sh = ss.insertSheet('설정'); sh.getRange('A:D').setNumberFormat('@'); sh.appendRow(['계정', '설정(JSON)', '저장 시각', '기기']); sh.setFrozenRows(1); }
  return sh;
}
function prefsGet_(me) {
  if (!me) return null; var sh = prefsSheet_(), n = sh.getLastRow(); if (n < 2) return null;
  var v = sh.getRange(2, 1, n - 1, 4).getDisplayValues(); for (var i = 0; i < v.length; i++) if (v[i][0] === me) { try { return { data: JSON.parse(v[i][1] || '{}'), at: v[i][2], device: v[i][3] }; } catch (e) { return null; } }
  return null;
}
function prefsSave_(me, b) {
  if (!me) throw new Error('unauthorized');
  var data = b.data && typeof b.data === 'object' ? b.data : {}, txt = JSON.stringify(data); if (txt.length > 45000) throw new Error('설정이 너무 큽니다');
  var at = String(b.at || new Date().toISOString()).slice(0, 30), dev = String(b.device || '').slice(0, 40);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = prefsSheet_(), n = sh.getLastRow(), names = n > 1 ? sh.getRange(2, 1, n - 1, 1).getDisplayValues() : [];
    for (var i = 0; i < names.length; i++) if (names[i][0] === me) { sh.getRange(i + 2, 2, 1, 3).setValues([[txt, at, dev]]); return { at: at }; }
    sh.appendRow([me, txt, at, dev]); return { at: at };
  } finally { lock.releaseLock(); }
}

/* ---------- 업무 요청 알림: @태그로 요청하면 받는 사람 알림 + 그 사람 '업무 배치 예정'(원장님은 '추가 업무')에 자동 입력. 공통 시트 '알림' 탭 ---------- */
function notifSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('알림');
  if (!sh) { sh = ss.insertSheet('알림'); sh.getRange('A:H').setNumberFormat('@'); sh.appendRow(['id', '시각', '받는 사람', '보낸 사람', '내용', '읽은 시각', '연결 업무', '날짜', '종류']); sh.setFrozenRows(1); }
  else if (!sh.getRange(1, 9).getDisplayValue()) sh.getRange(1, 9).setValue('종류'); // 예전에 만든 탭에 '종류' 머리글 추가
  return sh;
}
function notify_(me, b) {
  if (!me) throw new Error('unauthorized');
  var text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 300), from = String(b.fromLabel || me).replace(/[()\s]/g, '').slice(0, 10) || me;
  if (!text) throw new Error('요청 내용을 적어 주세요');
  if (b.kind === 'done') { // 업무 완료 소식: 나를 뺀 모두에게(업무 행은 만들지 않음)
    var all = Object.keys(REPORT_SHEETS).filter(function (n) { return n !== '공통' && n !== me; }), now0 = new Date().toISOString(), sh0 = notifSheet_(), d0 = todayKst_();
    all.forEach(function (who, k) { sh0.appendRow(['D' + Date.now().toString(36) + k, now0, who, me, text, '', '', d0, 'done']); });
    return { sent: all.length };
  }
  var to = (b.to || []).map(String).filter(function (n, i, a) { return a.indexOf(n) === i && n !== me && n !== '공통' && sheetIdFor(n); });
  if (!to.length) throw new Error('받는 사람을 골라 주세요');
  var d = todayKst_(), now = new Date().toISOString(), sh = notifSheet_(), out = [];
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    to.forEach(function (who, k) {
      var nid = 'N' + Date.now().toString(36) + k, rid = newId_(d, 800 + k);
      upsertRow(who, { id: rid, date: d, section: who === DIRECTOR ? '원장님리스트' : '배치예정', col: who === DIRECTOR ? '그외' : '', status: 'todo', text: '요청·' + from + ') ' + text, start: '', end: '', created: d, origin: 'req-' + nid, order: '' });
      sh.appendRow([nid, now, who, me, text, '', rid, d, 'req']); out.push({ id: nid, to: who, row: rid });
    });
  } finally { lock.releaseLock(); }
  return { sent: out };
}
function notifList_(me) {
  if (!me) throw new Error('unauthorized');
  var sh = notifSheet_(), n = sh.getLastRow(); if (n < 2) return { items: [], sent: [] };
  var from = Math.max(2, n - 499), v = sh.getRange(from, 1, n - from + 1, 9).getDisplayValues(), obj = function (r) { return { id: r[0], at: r[1], to: r[2], from: r[3], text: r[4], read: r[5], row: r[6], date: r[7], kind: r[8] || 'req' }; };
  return { items: v.filter(function (r) { return r[2] === me; }).map(obj).reverse().slice(0, 80), sent: v.filter(function (r) { return r[3] === me && r[8] !== 'done'; }).map(obj).reverse().slice(0, 30) };
}
function notifRead_(me, b) {
  if (!me) throw new Error('unauthorized');
  var ids = (b.ids || []).map(String), all = b.all === true, sh = notifSheet_(), n = sh.getLastRow(); if (n < 2) return notifList_(me);
  var v = sh.getRange(2, 1, n - 1, 9).getDisplayValues(), now = new Date().toISOString();
  v.forEach(function (r, i) { if (r[2] === me && !r[5] && r[8] !== 'trial' && (all || ids.indexOf(r[0]) >= 0)) sh.getRange(i + 2, 6).setValue(now); });
  return notifList_(me);
}

/* ---------- 자동화 루틴용: 고정 업무 아래 하위 업무 추가 ----------
 * POST {action:'subtaskAdd', key, who, date?, section?, parent?, items:[...], replace?, dryRun?}
 * 인증: 스크립트 속성 AUTOMATION_KEYS = {"키":"전성환"} (키마다 쓸 수 있는 사람 1명, 이 동작만 허용)
 *       또는 그 사람 본인의 접속 코드(code)
 * date 기본 오늘(KST), section 기본 '주간고정', parent 는 상위 업무 내용에 들어간 글자(기본 '주제 선정')
 * 같은 내용의 하위 업무가 이미 있으면 건너뜀. replace:true 면 끝나지 않은 기존 하위 업무를 휴지통으로 보낸 뒤 추가 */
function automationWho_(key) {
  var raw = PropertiesService.getScriptProperties().getProperty('AUTOMATION_KEYS');
  if (!raw || !key) return '';
  try { var map = JSON.parse(raw); return Object.prototype.hasOwnProperty.call(map, key) ? String(map[key]) : ''; } catch (e) { return ''; }
}
// 순수 계산(시트 접근 없음): 그날 행들에서 상위 업무를 찾고 추가·삭제할 하위 업무를 정한다
function subtaskPlan_(rows, o) {
  var norm = function (t) { return String(t || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase(); };
  var section = o.section || '주간고정', key = norm(o.parent || '주제 선정');
  var parents = rows.filter(function (r) { return r.section === section && norm(r.text).indexOf(key) >= 0; });
  if (!parents.length) throw new Error(o.date + ' ' + section + '에서 「' + (o.parent || '주제 선정') + '」 업무를 찾지 못했습니다. 있는 업무: ' + rows.filter(function (r) { return r.section === section; }).map(function (r) { return r.text; }).join(' / '));
  if (parents.length > 1) throw new Error('「' + (o.parent || '주제 선정') + '」에 맞는 업무가 ' + parents.length + '개입니다: ' + parents.map(function (r) { return r.text; }).join(' / ') + ' — parent 를 더 길게 적어 주세요');
  var p = parents[0], done = function (r) { return r.status === 'done' || r.status === '⭕'; };
  var kids = rows.filter(function (r) { return r.section === '하위업무' && r.col === p.id; });
  var remove = o.replace ? kids.filter(function (r) { return !done(r); }) : [];
  var keep = kids.filter(function (r) { return remove.indexOf(r) < 0; }), seen = {};
  keep.forEach(function (r) { seen[norm(r.text)] = 1; });
  var items = (o.items || []).map(function (t) { return String(t == null ? '' : t).trim().slice(0, 500); }).filter(Boolean);
  if (!items.length) throw new Error('items 에 넣을 내용이 없습니다');
  if (items.length > 20) throw new Error('한 번에 20개까지 넣을 수 있습니다');
  var add = [], skipped = [];
  items.forEach(function (t) { if (seen[norm(t)]) skipped.push(t); else { seen[norm(t)] = 1; add.push(t); } });
  var maxOrder = keep.reduce(function (m, r) { return Math.max(m, Number(r.order) || 0); }, 0) || keep.length;
  return { parent: p, kids: kids, add: add, skipped: skipped, remove: remove, startOrder: maxOrder + 1 };
}
function subtaskAdd_(b) {
  var who = String(b.who || ''), viaKey = automationWho_(b.key);
  if (!(viaKey && viaKey === who) && !(memberFor_(b.code) && memberFor_(b.code) === who)) throw new Error('unauthorized');
  if (!sheetIdFor(who) || who === '공통') throw new Error('no sheet for ' + who);
  var d = String(b.date || todayKst_());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('date 는 YYYY-MM-DD 형식이어야 합니다');
  if (!listRows(who, d, d).length) generateDay_(who, d, false); // 그날 보고서가 아직 없으면 먼저 만든다(이미 만든 날은 그대로)
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var plan = subtaskPlan_(listRows(who, d, d), { date: d, section: b.section, parent: b.parent, items: b.items, replace: b.replace === true });
    var out = { ok: true, dryRun: b.dryRun === true, who: who, date: d, parent: { id: plan.parent.id, text: plan.parent.text }, existing: plan.kids.map(function (r) { return { id: r.id, text: r.text, status: r.status }; }), removed: plan.remove.map(function (r) { return r.text; }), skipped: plan.skipped, added: [] };
    if (b.dryRun === true) { out.added = plan.add.map(function (t) { return { text: t }; }); return out; }
    plan.remove.forEach(function (r) { deleteRow(who, d + '|' + r.id); });
    plan.add.forEach(function (t, i) {
      var row = { id: newId_(d, i), date: d, section: '하위업무', col: plan.parent.id, status: 'todo', text: t, start: '', end: '', order: String(plan.startOrder + i) };
      upsertRow(who, row); out.added.push({ id: row.id, text: t });
    });
    return out;
  } finally { lock.releaseLock(); }
}

/* ---------- 자동화 루틴용: 릴스 레퍼런스 링크를 영상 기획 시트에 추가 ----------
 * POST {action:'reelsRefAdd', key, items:[{link, title?, kind?:'국내'|'영어', type?:'미배치'(기본)|'내부촬영'|'숙제'}], dryRun?}
 * 미배치: 원장님 워크시트 「미배치 레퍼런스」 카드에 모였다가 사람이 숙제·릴스 촬영 리스트·미스타전 촬영으로 배치
 * 인증: 스크립트 속성 AUTOMATION_KEYS 에 등록된 키(어느 사람 키든)
 * 같은 링크(주소 뒤 ?·# 이후는 무시)가 O열(레퍼런스)에 이미 있거나 이번 요청 안에서 겹치면 건너뜀 */
function refKey_(u) {
  var m = String(u || '').trim().match(/^https?:\/\/([^\/?#]+)([^?#]*)/i);
  return m ? m[1].toLowerCase().replace(/^www\./, '') + m[2].replace(/\/+$/, '') : '';
}
// 순수 계산: 기존 기획 행(J~P 값)과 요청 항목으로 추가할 행·건너뛸 항목을 정한다
function reelsRefPlan_(planRows, items, today) {
  if (!Array.isArray(items) || !items.length) throw new Error('items 에 넣을 링크가 없습니다');
  if (items.length > 50) throw new Error('한 번에 50개까지 넣을 수 있습니다');
  var seen = {}; planRows.forEach(function (r) { var k = refKey_(r.v[5]); if (k) seen[k] = r.row; });
  var add = [], skipped = [], invalid = [];
  items.forEach(function (it) {
    it = typeof it === 'string' ? { link: it } : (it || {});
    var link = String(it.link || '').trim(), k = refKey_(link);
    if (!k) { invalid.push(link); return; }
    if (seen[k]) { skipped.push({ link: link, row: seen[k] === true ? 0 : seen[k] }); return; }
    seen[k] = true;
    var title = String(it.title || '').trim().slice(0, 200) || '단톡방 레퍼런스 ' + today.slice(5).replace('-', '/');
    add.push([it.kind === '영어' ? '영어' : '국내', it.type === '숙제' || it.type === '내부촬영' ? it.type : '미배치', title, '', '', link.slice(0, 2000), '']);
  });
  return { add: add, skipped: skipped, invalid: invalid };
}
function reelsRefAdd_(b) {
  if (!automationWho_(b.key)) throw new Error('unauthorized');
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var plan = reelsRefPlan_(contentPlanRead(SpreadsheetApp.openById(CALENDAR_SS_ID)), b.items, todayKst_());
    var out = { ok: true, dryRun: b.dryRun === true, added: plan.add.map(function (v) { return { title: v[2], link: v[5], kind: v[0], type: v[1] }; }), skipped: plan.skipped, invalid: plan.invalid };
    if (!out.dryRun && plan.add.length) contentPlanAddMany_(plan.add, true);
    return out;
  } finally { lock.releaseLock(); }
}

// 영상 기획 행의 방식(K열)과, kind 를 주면 타겟팅(J열, 국내/영어)도 바꾼다. 단계일은 방식이 바뀔 때만 새로 적는다: 미배치 레퍼런스를 숙제/내부촬영/릴스촬영(원장님 릴스 촬영 리스트로 옮김)으로 배치
var REEL_TYPES_ = ['미배치', '숙제', '내부촬영', '릴스촬영'];
function reelsType_(row, type, kind) {
  row = Number(row); if (REEL_TYPES_.indexOf(type) < 0) throw new Error('방식을 확인해 주세요');
  if (kind && kind !== '국내' && kind !== '영어') throw new Error('타겟팅을 확인해 주세요');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = contentPlanSheet(SpreadsheetApp.openById(CALENDAR_SS_ID));
    if (!Number.isInteger(row) || row < 4 || row > sh.getLastRow()) throw new Error('기획 행 번호가 올바르지 않습니다');
    if (kind) sh.getRange(row, 10).setValue(kind);
    if (String(sh.getRange(row, 11).getDisplayValue()).trim() !== type) { sh.getRange(row, 11).setValue(type); reelStageAt_(sh, row); }
    SpreadsheetApp.flush(); contentDirty_();
    return { ok: true };
  } finally { lock.releaseLock(); }
}

// 영상 기획 행의 제목(L열, 영상 리스트)만 바꾼다: 미배치 레퍼런스 별명 붙이기
function reelsTitle_(row, title) {
  row = Number(row); title = String(title || '').trim().slice(0, 200); if (!title) throw new Error('이름을 입력해 주세요');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = contentPlanSheet(SpreadsheetApp.openById(CALENDAR_SS_ID));
    if (!Number.isInteger(row) || row < 4 || row > sh.getLastRow()) throw new Error('기획 행 번호가 올바르지 않습니다');
    sh.getRange(row, 12).setValue(/^=/.test(title) ? "'" + title : title); SpreadsheetApp.flush(); contentDirty_();
    return { ok: true };
  } finally { lock.releaseLock(); }
}

// 영상 기획 행 삭제(기각과 별개): 휴지통에 보관하고 행을 비운다(콘텐츠 스튜디오 삭제와 같은 방식, 휴지통에서 복원 가능)
function reelsDelete_(row) {
  row = Number(row);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = contentPlanSheet(SpreadsheetApp.openById(CALENDAR_SS_ID));
    if (!Number.isInteger(row) || row < 4 || row > sh.getLastRow()) throw new Error('기획 행 번호가 올바르지 않습니다');
    var now = sh.getRange(row, 10, 1, 7).getDisplayValues()[0];
    trashSheet_().appendRow([new Date().toISOString(), PLAN_TRASH, 'plan-' + row, todayKst_(), PLAN_TRASH, String(row), '', now[2], '', JSON.stringify(now), '', '', '', '', '']);
    sh.getRange(row, 10, 1, 7).clearContent(); SpreadsheetApp.flush(); contentDirty_();
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ---------- 밥즈 작업 요청: 대시보드 새로고침 버튼이 남기고, 밥즈가 주기 확인으로 발견한다 ----------
 * 저장소: 콘텐츠 시트(CALENDAR_SS_ID)의 「밥즈작업요청」 탭 [id, 요청시각(KST), 종류, 상태, 요청자, 처리시각(KST), 메모]
 * 같은 종류의 대기 요청이 있으면 새로 쌓지 않고 요청시각만 갱신한다. 기록 실패는 새로고침을 막지 않는다.
 * 밥즈 확인법: 이 탭에서 상태='대기' 행을 읽고, 처리 후 상태='처리됨'·처리시각을 채운다(시트 직접 편집 또는 아래 API).
 * API: POST {action:'babzRequests', key(AUTOMATION_KEYS), op:'list'|'done', id?, note?} */
var BABZ_REQ_TAB_ = '밥즈작업요청';
function babzReqSheet_(ss) {
  var sh = ss.getSheetByName(BABZ_REQ_TAB_);
  if (!sh) { sh = ss.insertSheet(BABZ_REQ_TAB_); sh.appendRow(['id', '요청시각(KST)', '종류', '상태', '요청자', '처리시각(KST)', '메모']); sh.setFrozenRows(1); try { sh.hideSheet(); } catch (e) {} }
  return sh;
}
function babzNow_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'); }
function babzRequest_(kind, who) {
  try {
    var lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) return null;
    try {
      var sh = babzReqSheet_(SpreadsheetApp.openById(CALENDAR_SS_ID)), n = sh.getLastRow();
      var rows = n > 1 ? sh.getRange(2, 1, n - 1, 7).getDisplayValues() : [];
      for (var i = 0; i < rows.length; i++) if (rows[i][2] === kind && rows[i][3] === '대기') {
        sh.getRange(i + 2, 2).setValue(babzNow_()); if (who) sh.getRange(i + 2, 5).setValue(String(who).slice(0, 30));
        return { id: rows[i][0], kind: kind, status: '대기', renewed: true };
      }
      var id = 'B' + Date.now().toString(36) + Utilities.getUuid().slice(0, 4);
      sh.appendRow([id, babzNow_(), kind, '대기', String(who || '').slice(0, 30), '', '']);
      return { id: id, kind: kind, status: '대기', renewed: false };
    } finally { lock.releaseLock(); }
  } catch (e) { console.warn('밥즈 작업 요청 기록 실패: ' + e.message); return null; }
}
function babzRequests_(b) {
  if (!automationWho_(b.key)) throw new Error('unauthorized');
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = babzReqSheet_(SpreadsheetApp.openById(CALENDAR_SS_ID)), n = sh.getLastRow();
    var rows = n > 1 ? sh.getRange(2, 1, n - 1, 7).getDisplayValues() : [];
    if (b.op === 'done') {
      for (var i = 0; i < rows.length; i++) if (rows[i][0] === String(b.id || '')) {
        if (rows[i][3] !== '대기') return { ok: true, id: rows[i][0], status: rows[i][3], already: true };
        sh.getRange(i + 2, 4).setValue('처리됨'); sh.getRange(i + 2, 6).setValue(babzNow_());
        if (b.note) sh.getRange(i + 2, 7).setValue(String(b.note).slice(0, 300));
        return { ok: true, id: rows[i][0], status: '처리됨' };
      }
      throw new Error('요청을 찾지 못했습니다: ' + String(b.id || ''));
    }
    return { ok: true, requests: rows.filter(function (r) { return r[3] === '대기'; }).map(function (r) { return { id: r[0], requestedAt: r[1], kind: r[2], status: r[3], who: r[4] }; }) };
  } finally { lock.releaseLock(); }
}

// 자동화 루틴이 끝났다는 소식: 키 주인(예: 전성환)의 🔔 알림 「완료 소식」 탭에 한 줄. POST {action:'autoNotify', key, text}
function autoNotify_(b) {
  var who = automationWho_(b.key); if (!who) throw new Error('unauthorized');
  var text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 300); if (!text) throw new Error('text 가 비어 있습니다');
  notifSheet_().appendRow(['A' + Date.now().toString(36) + Utilities.getUuid().slice(0, 4), new Date().toISOString(), who, '자동수집', text, '', '', todayKst_(), 'done']);
  return { ok: true };
}

/* ---------- 체험단: 대행사별 구글 시트를 웹에서 보고 바로 고친다. 목록은 스크립트 속성 TRIAL_SHEETS(JSON), 관리자만 추가·삭제 ---------- */
var TRIAL_DEFAULT = [
  { agency: '위아컴즈', id: '12L-XwfqVdRkCTGfTjWtFyRWnILTucaA2E8H-3K2_9q4', title: '아르스킨의원 - 위아컴즈' },
  { agency: '레드그레이', id: '1vauNZMvPOHnREMirmvbj_DPUb_-EZFYdzScAkHXNAMk', title: '체험단 업로드 현황' },
  { agency: '레드그레이', id: '1WJGW3nXHpYcEGKEyZShkk_cfzLFwwGjZTHBT49NW4eA', title: '중화권 환자유치 (링코스튜디오)' },
  { agency: '메디힌트', id: '1gXDOKHt_M4yXDdEsw2-UiCKHWDJN3mcmy_XckTFHK5s', title: '메디힌트 체험단 (파트너스 사이트 옮김)' }
];
function trialSheets_() { try { var v = JSON.parse(PropertiesService.getScriptProperties().getProperty('TRIAL_SHEETS') || 'null'); if (Array.isArray(v)) return v; } catch (e) {} return TRIAL_DEFAULT; }
function trial_(b, me, audit) {
  if (denyFor_(me).indexOf('trial') >= 0 && me !== ADMIN) throw new Error('체험단 권한이 없습니다');
  var list = trialSheets_(), op = b.op || 'list';
  if (op === 'list') return { sheets: list, admin: me === ADMIN && !audit };
  if (op === 'events') return trialFeed_(list, b.fresh);
  if (audit) throw new Error('검수용 코드는 읽기 전용입니다');
  if (op === 'sheetAdd' || op === 'sheetRemove') {
    if (me !== ADMIN) throw new Error('시트 추가·삭제는 관리자(미스타전)만 할 수 있습니다');
    if (op === 'sheetRemove') list = list.filter(function (x) { return x.id !== b.id; });
    else {
      var id = (String(b.url || '').match(/[-\w]{25,}/) || [])[0], agency = String(b.agency || '').trim().slice(0, 30);
      if (!id || !agency) throw new Error('시트 주소와 대행사 이름을 넣어 주세요');
      var title = SpreadsheetApp.openById(id).getName(); // 열리지 않으면 여기서 오류(권한 없음)
      list = list.filter(function (x) { return x.id !== id; }).concat([{ agency: agency, id: id, title: title }]);
    }
    PropertiesService.getScriptProperties().setProperty('TRIAL_SHEETS', JSON.stringify(list));
    return { sheets: list, admin: true };
  }
  if (!list.some(function (x) { return x.id === b.id; })) throw new Error('목록에 없는 시트입니다');
  var ss = SpreadsheetApp.openById(b.id), tabs = ss.getSheets().filter(function (t) { return !t.isSheetHidden(); }).map(function (t) { return t.getName(); });
  var sh = ss.getSheetByName(b.tab) || ss.getSheetByName(tabs[0]);
  if (op === 'cell') { // 한 칸 저장. r·c 는 1부터. 수식 칸은 덮어쓰지 않는다
    var cells = b.cells || [{ r: b.r, c: b.c, v: b.v }], out = []; // 여러 칸 한 번에(카드·캘린더 편집)
    cells.forEach(function (x) {
      var r = Math.floor(+x.r), c = Math.floor(+x.c); if (!(r >= 1 && c >= 1 && r <= sh.getMaxRows() + 1 && c <= sh.getMaxColumns())) throw new Error('잘못된 칸입니다');
      var cell = sh.getRange(r, c); if (cell.getFormula()) throw new Error('자동 계산 칸이라 시트에서만 고칠 수 있어요');
      cell.setValue(String(x.v == null ? '' : x.v).slice(0, 2000)); out.push(cell);
    });
    SpreadsheetApp.flush(); CacheService.getScriptCache().remove('trialEv'); CacheService.getScriptCache().remove('trialFeed');
    return { ok: true, v: out[0].getDisplayValue(), vs: out.map(function (c) { return c.getDisplayValue(); }) };
  }
  var lr = sh.getLastRow(), lc = Math.min(sh.getLastColumn(), 40), rows = lr && lc ? sh.getRange(1, 1, Math.min(lr, 1500), lc).getDisplayValues() : [];
  return { tabs: tabs, tab: sh.getName(), rows: rows, url: ss.getUrl() + '#gid=' + sh.getSheetId() };
}

/* ---------- 원내 공지: 공통 시트 'notices' 탭 [id, 작성시각, 작성자, 제목, 내용, 고정, 기간 시작, 기간 끝, 국가, 이벤트, 상시, 보관시각]. 모두 보고, 작성은 NOTICE_WRITERS 만 ---------- */
var NOTICE_WRITERS = ['전성환', '박선희', '양욱정', '원장님', '차가영', '장혜린'];
function noticeSheet_() { var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('notices'); if (!sh) { sh = ss.insertSheet('notices'); sh.appendRow(['id', 'at', 'by', 'title', 'body', 'pin']); } return sh; }
var NOTICE_ARCHIVE_COL_ = 12;
function noticeList_(archived) {
  var sh = noticeSheet_(), end = sh.getLastRow(); if (end < 2) return [];
  var rows = sh.getRange(1, 1, end, Math.min(NOTICE_ARCHIVE_COL_, sh.getMaxColumns())).getDisplayValues();
  var archiveEnabled = rows.shift()[11] === 'archivedAt';
  return rows.filter(function (r) { return r[0] && (archived == null || ((archiveEnabled && !!r[11]) === archived)); })
    .map(function (r) { return { id: r[0], at: r[1], by: r[2], title: r[3], body: r[4], pin: r[5] === '1', from: r[6] || '', to: r[7] || r[6] || '', country: r[8] || '', event: r[9] === '1', always: r[10] === '1', archivedAt: (archiveEnabled && r[11]) || '' }; })
    .sort(function (a, b) { return (b.pin - a.pin) || (b.at > a.at ? 1 : -1); });
}
function notice_(b, me, audit) {
  if (!me) throw new Error('unauthorized');
  var can = inList_(NOTICE_WRITERS, me) && !audit;
  if ((b.op || 'list') === 'list') return noticeResponse_(can);
  if (b.op === 'imgGet') { // 공지 사진: 로그인한 직원 누구나, 공지 사진 폴더 안의 파일만
    var nf = DriveApp.getFileById(String(b.id || '')), nps = nf.getParents(), ok = false, dirId = noticeImgDir_().getId();
    while (nps.hasNext()) if (nps.next().getId() === dirId) ok = true;
    if (!ok) throw new Error('이 사진을 볼 수 없습니다');
    var nb = nf.getBlob(); return { mime: nb.getContentType(), data: Utilities.base64Encode(nb.getBytes()) };
  }
  if (!can) throw new Error('공지 작성 권한이 없습니다');
  if (b.op === 'imgPut') {
    var mime = String(b.mime || ''); if (!/^image\/(jpeg|png|gif|webp)$/.test(mime)) throw new Error('사진 파일(jpg·png·gif·webp)만 올릴 수 있습니다');
    var bytes = Utilities.base64Decode(String(b.data || '')); if (bytes.length > 8 * 1024 * 1024) throw new Error('사진이 너무 큽니다 (8MB 이하)');
    return { id: noticeImgDir_().createFile(Utilities.newBlob(bytes, mime, str_(b.name, 80) || 'photo')).getId() };
  }
  if (['add', 'edit', 'delete', 'pin', 'meta', 'period', 'archive', 'restore'].indexOf(b.op) < 0) throw new Error('지원하지 않는 공지 작업입니다');
  var sh = noticeSheet_(), lk = LockService.getScriptLock(); lk.waitLock(10000);
  try {
    if (b.op === 'add') {
      var title = String(b.title || '').trim().slice(0, 80), body = String(b.body || '').trim().slice(0, 3000); if (!title) throw new Error('제목을 넣어 주세요');
      var dt = function (v) { v = String(v || ''); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? "'" + v : ''; }, f = dt(b.from), t = dt(b.to) || f;
      sh.appendRow(['n' + Utilities.getUuid().slice(0, 8), "'" + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), me, "'" + title, "'" + body, b.pin ? '1' : '', f, t, String(b.country || '').slice(0, 10), b.event ? '1' : '', b.always ? '1' : '']);
      var added = title;
    } else {
      var ids = sh.getRange(1, 1, sh.getLastRow(), 1).getDisplayValues().map(function (r) { return r[0]; }), i = ids.indexOf(String(b.id));
      if (i < 1) throw new Error('없는 공지입니다');
      var archiveOp = b.op === 'archive' || b.op === 'restore';
      var hasCol = sh.getMaxColumns() >= NOTICE_ARCHIVE_COL_;
      var headValue = hasCol ? sh.getRange(1, NOTICE_ARCHIVE_COL_).getDisplayValue() : '';
      var stamp = headValue === 'archivedAt' ? sh.getRange(i + 1, NOTICE_ARCHIVE_COL_).getDisplayValue() : '';
      if (archiveOp) {
        if (b.op === 'archive' && !stamp) {
          if (!hasCol) sh.insertColumnsAfter(sh.getMaxColumns(), NOTICE_ARCHIVE_COL_ - sh.getMaxColumns());
          if (headValue && headValue !== 'archivedAt') throw new Error('보관 열을 확인해 주세요');
          if (!headValue) {
            var marks = sh.getRange(2, NOTICE_ARCHIVE_COL_, sh.getLastRow() - 1, 1).getDisplayValues();
            if (marks.some(function (r) { return r[0]; })) throw new Error('보관 열을 확인해 주세요');
            sh.getRange(1, NOTICE_ARCHIVE_COL_).setValue('archivedAt');
          }
          sh.getRange(i + 1, NOTICE_ARCHIVE_COL_).setValue("'" + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'));
        } else if (b.op === 'restore' && stamp) {
          sh.getRange(i + 1, NOTICE_ARCHIVE_COL_).clearContent();
        }
        SpreadsheetApp.flush();
      } else if (stamp) {
        throw new Error('보관된 공지는 먼저 복원해 주세요');
      } else if (b.op === 'delete') sh.deleteRow(i + 1); else if (b.op === 'pin') sh.getRange(i + 1, 6).setValue(b.pin ? '1' : '');
      else if (b.op === 'edit') { var et = String(b.title || '').trim().slice(0, 80); if (!et) throw new Error('제목을 넣어 주세요'); sh.getRange(i + 1, 4, 1, 2).setValues([["'" + et, "'" + String(b.body || '').trim().slice(0, 3000)]]); }
      else if (b.op === 'meta') sh.getRange(i + 1, 9, 1, 3).setValues([[String(b.country || '').slice(0, 10), b.event ? '1' : '', b.always ? '1' : '']]);
      else if (b.op === 'period') { var ok = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')); }; sh.getRange(i + 1, 7, 1, 2).setValues([[ok(b.from) ? "'" + b.from : '', ok(b.to) ? "'" + b.to : (ok(b.from) ? "'" + b.from : '')]]); }
    }
  } finally { lk.releaseLock(); }
  if (added) noticeJandi_(added, me); // 새 글만(수정·고정·삭제는 안 보냄)
  return noticeResponse_(true);
}
function noticeImgDir_() { // 공지 사진 폴더(비공개, 스크립트 계정 Drive). ID 는 스크립트 속성 NOTICE_IMG_ROOT
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('NOTICE_IMG_ROOT'), dir = null;
  try { dir = id ? DriveApp.getFolderById(id) : null; if (dir && dir.isTrashed()) dir = null; } catch (e) { dir = null; }
  if (!dir) { dir = DriveApp.createFolder('아르스킨 공지 사진'); P.setProperty('NOTICE_IMG_ROOT', dir.getId()); }
  return dir;
}
function noticeResponse_(can) {
  var all = noticeList_();
  var res = { notices: all.filter(function (n) { return !n.archivedAt; }), can: can };
  if (can) res.archived = all.filter(function (n) { return n.archivedAt; }); // 보관함은 편집 권한 보유자만. 이전 서버는 이 키를 보내지 않음.
  return res;
}
// 새 공지 → 잔디 전체공지방. 웹훅 주소는 스크립트 속성 NOTICE_JANDI_WEBHOOK(공개 저장소라 코드에 두지 않음). 실패해도 공지 저장은 그대로
var DASHBOARD_URL = 'https://bab-works.github.io/arskin-work/';
function noticeJandi_(title, me) {
  try {
    var url = String(PropertiesService.getScriptProperties().getProperty('NOTICE_JANDI_WEBHOOK') || '').trim();
    if (!/^https:\/\/wh\.jandi\.com\/connect-api\/webhook\//.test(url)) return false;
    UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers: { Accept: 'application/vnd.tosslab.jandi-v2+json' }, muteHttpExceptions: true,
      payload: JSON.stringify({ body: '원내공지가 올라왔습니다. 확인해주시면 감사하겠습니다!\n[원내 공지 보러 가기](' + DASHBOARD_URL + '#notice)', connectColor: '#F04452', connectInfo: [{ title: title, description: (me ? me + ' · ' : '') + DASHBOARD_URL + '#notice' }] }) });
    return true;
  } catch (e) { console.error('noticeJandi', e); return false; }
}

/* ---------- 수가표: 시트 '수가표(수정-병원용)'의 '수가'·'수가(중국어)' 탭(같은 셀 배치)을 읽기만. 수정은 시트에서 PRICE_EDITORS 만(대시보드엔 링크만) ---------- */
var PRICE_SS_ID = '1g0_ti1Ov7LZIFXyN793oZqqRoYizalRaGJesmAsXuls', PRICE_EDITORS = ['차가영', ADMIN, DIRECTOR];
// B2:U 값 → 분류 카드. 왼쪽 블록 B~J, 오른쪽 블록 M~U(같은 모양: 분류·항목·옵션·정가 전/후·_·할인가 전/후·후관리). 병합 셀이라 빈칸은 위 값 이어받기, 가격 없는 행은 분류 메모
function priceParse_(ko, zh) {
  var cats = [], t = function (a, i) { return String((a || [])[i] || '').trim(); };
  [0, 11].forEach(function (o) {
    var cat = null, item = '', itemZh = '', care = '', careZh = '';
    for (var r = 1; r < ko.length; r++) {
      var k = ko[r].slice(o, o + 9), z = (zh[r] || []).slice(o, o + 9);
      if (t(k, 0)) { cat = { name: t(k, 0), zh: t(z, 0), rows: [] }; cats.push(cat); item = itemZh = care = careZh = ''; }
      if (!cat) continue;
      if (![3, 4, 6, 7].some(function (i) { return /^[\d.,]+$/.test(t(k, i)); })) { var ni = [1, 2, 3, 4, 6, 7].filter(function (i) { return t(k, i); })[0]; if (ni) cat.rows.push({ note: t(k, ni), zh: t(z, ni) }); continue; } // 가격 칸에 쓴 메모(예: 수입필러 변경 +20M)도 메모
      if (t(k, 1)) { item = t(k, 1); itemZh = t(z, 1); }
      if (t(k, 8)) { care = t(k, 8); careZh = t(z, 8); }
      cat.rows.push({ item: item, opt: t(k, 2), list: [t(k, 3), t(k, 4)], sale: [t(k, 6), t(k, 7)], care: care, zh: { item: itemZh, opt: t(z, 2), care: careZh } });
    }
  });
  return cats.filter(function (c) { return c.rows.length; });
}
// 한국어 → en/ja. 줄 단위로 묶어 번역하고 6시간 캐시. 줄 수가 어긋난 묶음만 한 줄씩
function priceTr_(src, lang) {
  var c = CacheService.getScriptCache(), key = 'ptr-' + lang + '-' + Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, src.join('\u0001'), Utilities.Charset.UTF_8)), hit = c.get(key);
  if (hit) return JSON.parse(hit);
  var out = {}, flat = src.map(function (s) { return s.replace(/\s*\n\s*/g, ' / '); }), i = 0;
  while (i < flat.length) {
    var j = i, len = 0; while (j < flat.length && len + flat[j].length < 3000) len += flat[j++].length + 1; if (j === i) j++;
    var part = flat.slice(i, j), res = LanguageApp.translate(part.join('\n'), 'ko', lang).split('\n');
    if (res.length !== part.length) res = part.map(function (s) { return LanguageApp.translate(s, 'ko', lang); });
    part.forEach(function (_, x) { out[src[i + x]] = String(res[x] || '').trim(); }); i = j;
  }
  try { c.put(key, JSON.stringify(out), 21600); } catch (e) {}
  return out;
}
function price_(b, me) {
  if (!me) throw new Error('unauthorized');
  var c = CacheService.getScriptCache(), hit = c.get('price-v1'), d;
  if (hit) d = JSON.parse(hit);
  else {
    var ss; try { ss = SpreadsheetApp.openById(PRICE_SS_ID); } catch (e) { throw new Error('수가표 시트를 열 수 없어요(서버 계정에 시트 보기 공유가 필요해요)'); }
    var rd = function (n) { var sh = ss.getSheetByName(n); return sh ? sh.getRange('B2:U' + Math.max(3, Math.min(sh.getLastRow(), 400))).getDisplayValues() : []; };
    d = { cats: priceParse_(rd('수가'), rd('수가(중국어)')), at: Utilities.formatDate(new Date(), 'Asia/Seoul', 'MM/dd HH:mm'), url: ss.getUrl() };
    try { c.put('price-v1', JSON.stringify(d), 300); } catch (e) {}
  }
  var res = { cats: d.cats, at: d.at, url: inList_(PRICE_EDITORS, me) ? d.url : '' };
  if (b.lang === 'en' || b.lang === 'ja') {
    var src = {}; d.cats.forEach(function (x) { src[x.name] = 1; x.rows.forEach(function (r) { [r.note, r.item, r.opt, r.care].forEach(function (s) { if (s && /[\uAC00-\uD7A3]/.test(s)) src[s] = 1; }); }); });
    res.tr = priceTr_(Object.keys(src), b.lang);
  }
  return res;
}

/* ---------- 직원 계정: 스크립트 속성 ACCESS_CODES {코드: 이름}. 관리자만. 새 사람은 연월차 캘린더만 켠 채로 시작(설정 → 메뉴 권한에서 조정) ---------- */
function accounts_(b, me, audit) {
  if (me !== ADMIN || audit) throw new Error('직원 계정은 관리자(미스타전)만 관리할 수 있습니다');
  var P = PropertiesService.getScriptProperties(), map = {}; try { map = JSON.parse(P.getProperty('ACCESS_CODES') || '{}'); } catch (e) {}
  var list = function () { var gn = {}, ga = gAccounts_(); Object.keys(ga).forEach(function (e) { if (ga[e]) gn[String(ga[e].name)] = 1; }); return Object.keys(map).map(function (c) { return { code: c, name: String(map[c]), g: !!gn[String(map[c])] }; }); }; // g: 구글 로그인 연결된 사람
  if ((b.op || 'list') === 'list') return { accounts: list() };
  var rem = ''; // removePerson 에서 지울 이름
  var lk = LockService.getScriptLock(); lk.waitLock(10000);
  try {
    if (b.op === 'save') {
      var name = String(b.name || '').trim(), code = String(b.newCode || '').trim(), was = String(b.was || '');
      if (!name || name.length > 20) throw new Error('이름을 1~20자로 넣어 주세요');
      if (code.length < 4 || code.length > 40 || /\s/.test(code)) throw new Error('접속 코드는 공백 없이 4~40자로 넣어 주세요');
      if (map[code] !== undefined && code !== was) throw new Error('이미 쓰는 접속 코드예요');
      if (code === AUDIT_.hash) throw new Error('쓸 수 없는 코드예요');
      var isNew = !list().some(function (a) { return a.name === name; });
      if (was && map[was] !== undefined) { if (String(map[was]) !== name) throw new Error('이름은 바꿀 수 없어요(기록이 이름에 묶여 있음)'); delete map[was]; }
      map[code] = name;
      if (isNew && !isMarketer_(name) && name !== DIRECTOR) { var all = permsAll_(); all[name] = PERM_KEYS.filter(function (k) { return k !== 'hospital' && k !== 'overtime' && k !== 'offsheet' && !(k === 'stock' && /간호|피부/.test(name)); }); P.setProperty('PERMS', JSON.stringify(all)); }
    } else if (b.op === 'delete') {
      var c = String(b.was || ''); if (map[c] === undefined) throw new Error('없는 계정입니다');
      if (String(map[c]) === ADMIN && list().filter(function (a) { return a.name === ADMIN; }).length < 2) throw new Error('관리자의 마지막 접속 코드는 지울 수 없어요');
      delete map[c];
    } else if (b.op === 'removePerson') {
      // 접속 코드가 없거나 더 이상 쓰지 않는 직원을 계정·권한·명단에서 지운다(지난 연월차 기록은 남긴다)
      rem = String(b.name || '').trim();
      if (!rem || rem.length > 20) throw new Error('지울 이름을 넣어 주세요');
      if (rem === ADMIN || rem === DIRECTOR) throw new Error('관리자·원장님 계정은 지울 수 없어요');
      Object.keys(map).forEach(function (c) { if (String(map[c]) === rem) delete map[c]; }); // 이 사람 접속 코드 전부
      var ga = gAccounts_(), gaDel = false;
      Object.keys(ga).forEach(function (e) { if (ga[e] && String(ga[e].name) === rem) { delete ga[e]; gaDel = true; } }); // 구글 로그인 연결
      if (gaDel) P.setProperty('GACCOUNTS', JSON.stringify(ga));
      var pall = permsAll_(); if (Object.prototype.hasOwnProperty.call(pall, rem)) { delete pall[rem]; P.setProperty('PERMS', JSON.stringify(pall)); } permsMove_(rem);
    }
    P.setProperty('ACCESS_CODES', JSON.stringify(map));
  } finally { lk.releaseLock(); }
  if (b.op === 'save' && name !== ADMIN && name !== DIRECTOR) { // 계정이 생긴 사람은 연월차 명단·조직도에도 올린다(staffSave_ 가 자체 잠금을 잡아 잠금 밖에서)
    var sl = staffList_();
    if (!sl.some(function (y) { return y.name === name; })) { sl.push({ name: name, team: isMarketer_(name) ? '마케팅' : '', color: '', alias: '', hired: '', birth: '' }); staffSave_(sl); }
  }
  if (b.op === 'removePerson') staffSave_(staffList_().filter(function (y) { return String(y.name) !== rem; })); // 연월차 명단에서도 빼기(staffSave_ 가 자체 잠금을 잡아 잠금 밖에서, 지난 기록은 남음)
  denyFor_.staff = null; CANON_ = null; // 방금 바뀐 명단으로 다시 계산
  return { permsV: PERMS_V, accounts: list(), perms: permsView_(), staff: staffList_() };
}

/* 체험단 일정 모으기: 시트·탭마다 머리글에서 날짜·이름·시술 칸을 찾아 방문 일정으로 (공용 캘린더·체험단 캘린더·카드 목록이 같이 씀) */
var TRIAL_COLS = { date: /예약\s*(?:예정)?\s*일|방문\s*(?:예정)?\s*일|진료\s*일|预约日期|일자|날짜/, time: /시간|时间/, name: /이름|성함|성명|신청자|참여자|姓名/, proc: /시술|항목|项目|프로그램/, status: /상태|업로드|여부/, contact: /연락처|전화/, sns: /sns|인스타|플랫폼|채널|昵称|링크/i, memo: /비고|메모/, kind: /^체험단$|구분|身份/ };
function trialCols_(head) {
  var m = {}; head.forEach(function (h, i) { h = String(h); Object.keys(TRIAL_COLS).forEach(function (k) { if (m[k] == null && TRIAL_COLS[k].test(h) && !(k === 'proc' && /금액|수수료|총액/.test(h))) m[k] = i; }); });
  return m;
}
function trialDate_(s, y) {
  s = String(s || '').trim(); var m = s.match(/(20\d\d)\D+(\d{1,2})\D+(\d{1,2})/);
  if (!m) { var n = s.match(/^(\d{1,2})\s*[\/.월]\s*(\d{1,2})/); if (n) m = [0, y, n[1], n[2]]; }
  return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
}
function trialTime_(s) { s = String(s || ''); var m = s.match(/(\d{1,2}):(\d{2})/) || s.match(/^\s*(\d{1,2})(\d{2})\s*$/); return m && +m[1] < 24 ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }
function trialHeader_(rows) {
  var h = -1, best = -1;
  rows.slice(0, 12).forEach(function (r, i) { var col = trialCols_(r), score = Object.keys(col).length;
    if (col.name != null && score > best) { h = i; best = score; }
  });
  return h;
}
function trialEvents_(list, fresh) { return trialFeed_(list, fresh).events; }
function trialFeed_(list, fresh) {
  var cache = CacheService.getScriptCache(), hit = !fresh && cache.get('trialFeed'); if (hit) return JSON.parse(hit);
  var out = { events: [], intake: [], sources: [] }, thisY = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy');
  list.forEach(function (x) {
    var source = { agency: x.agency, sheet: x.id, title: x.title, status: 'empty', scheduled: 0, pending: 0 };
    out.sources.push(source);
    try {
      var recognized = false;
      SpreadsheetApp.openById(x.id).getSheets().forEach(function (sh) {
        if (sh.getType && String(sh.getType()) !== 'GRID') return; // 차트·보드 탭은 칸이 없어 읽으면 오류
        if (sh.isSheetHidden() || sh.getLastRow() < 2) return;
        var v = sh.getRange(1, 1, Math.min(sh.getLastRow(), 1500), Math.min(sh.getLastColumn(), 40)).getDisplayValues(), h = trialHeader_(v);
        if (h < 0) return;
        recognized = true;
        var col = trialCols_(v[h]), y = (sh.getName().match(/20\d\d/) || [thisY])[0], cols = {};
        Object.keys(col).forEach(function (k) { cols[k] = col[k] + 1; });
        for (var i = h + 1; i < v.length; i++) {
          var r = v[i], g = function (k) { return col[k] == null ? '' : String(r[col[k]] || '').trim(); };
          if (!g('name') || /^(이름|성함|姓名|합계|총계)$/.test(g('name'))) continue;
          var d = trialDate_(g('date'), y), item = { agency: x.agency, sheet: x.id, tab: sh.getName(), r: i + 1, date: d,
            rawDate: g('date'), time: trialTime_(g('time')), rawTime: g('time'), name: g('name'), proc: g('proc'),
            status: g('status'), contact: g('contact'), sns: g('sns'), memo: g('memo'), kind: g('kind'), cols: cols };
          if (d) { out.events.push(item); source.scheduled++; } else { out.intake.push(item); source.pending++; }
        }
      });
      source.status = recognized ? 'ready' : 'format';
    } catch (e) { source.status = 'unavailable'; } // 권한·파일 문제를 빈 일정처럼 숨기지 않는다. 상세 오류·계정 정보는 응답하지 않는다.
  });
  try { cache.put('trialFeed', JSON.stringify(out), 120); } catch (e) {}
  return out;
}


/* ---------- 광고 콜 DB: 광고 리드폼 시트(이벤트 DB 관리 탭 + 라이프캐치)를 한 목록으로. 상담 입력 칸만 고칠 수 있음 ---------- */
var CALL_DEFAULT = [
  { id: '1UOXc_xxBkdzIBjjRy2yRsj5tiIB7sc49bH5EKm740cw', name: '이벤트 리드폼', kind: 'db' },
  { id: '1hLxHGxww7qc4lS94LMLdX6pnHRo_D-UG8lxsoqlNHrM', name: '라이프캐치', kind: 'lc' }
];
var CALL_EDIT = { db: ['proc', 's1', 'm1', 's2', 'm2', 'resv', 'conv'], lc: ['m1'] };
function callSources_() { try { var v = PropertiesService.getScriptProperties().getProperty('CALL_SHEETS'); if (v) return JSON.parse(v); } catch (e) {} return CALL_DEFAULT; }
function callCols_(head) {
  var map = { no: /^no$|lead_id/i, at: /문의일시|접수일시/, name: /^이름$/, phone: /연락처/, when: /희망\s*시기|연락희망/, check: /^확인$/, proc: /희망\s*시술|^상품$/, s1: /1차\s*상태/, m1: /1차\s*비고/, s2: /2차\s*상태/, m2: /2차\s*비고/, resv: /예약\s*일정/, conv: /^전환$/, stage: /진행\s*상태/, step: /^단계$/, ask: /문의내용/, lcState: /^상태$/, via: /유입지면/, lid: /^접수\s*id$/i, ev: /^이벤트$/ }, col = {};
  head.forEach(function (h, i) { h = String(h).trim(); Object.keys(map).forEach(function (k) { if (!col[k] && h && map[k].test(h)) col[k] = i + 1; }); });
  return col;
}
/* 메타 리드폼 원본 탭(N월_…) → 같은 달 "DB 관리" 탭(접수 id 칸이 있는 탭만).
   접수 id 가 없는 줄만 마지막으로 쓴 줄 아래에 덧붙이고, 이미 있는 줄과 손으로 적은 칸은 건드리지 않는다 */
function callSync_(ss) {
  var all = ss.getSheets(), jobs = all.filter(function (t) { return !t.isSheetHidden() && /^\d{1,2}월\s*DB\s*관리/.test(t.getName()); });
  if (!jobs.length) return 0;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return 0; // 다른 저장과 겹치면 다음 확인 때
  var total = 0;
  try {
    jobs.forEach(function (sh) {
      var m = sh.getName().match(/^(\d{1,2}월)\s*DB\s*관리\s*[·\-:]?\s*(.*)$/);
      var events = m[2].split('·').map(function (e) { return e.replace(/[\d\s]+$/, '').trim(); }).filter(String);
      var raws = all.filter(function (t) { return t.getName().indexOf(m[1] + '_') === 0; });
      var lr = sh.getLastRow(), lc = Math.min(sh.getLastColumn(), 30); if (!events.length || !raws.length || !lr) return;
      var v = sh.getRange(1, 1, lr, lc).getDisplayValues(), h = -1, col;
      for (var i = 0; i < Math.min(v.length, 20); i++) { var c = callCols_(v[i]); if (c.lid && c.phone) { h = i; col = c; break; } }
      if (h < 0) return;
      var have = {}, last = h; // 체크박스(전환)·수식 칸은 빈 줄에도 값이 있어 '쓴 줄' 판단에서 뺀다
      for (var r = h + 1; r < v.length; r++) {
        if (['lid', 'ev', 'at', 'name', 'phone', 'when', 'proc', 's1', 'm1', 's2', 'm2', 'resv'].some(function (k) { return col[k] && String(v[r][col[k] - 1]).trim(); })) last = r;
        var id = String(v[r][col.lid - 1]).trim(); if (id) have[id] = 1;
      }
      var add = [];
      raws.forEach(function (raw) {
        var d = raw.getDataRange().getValues(), head = (d[0] || []).map(function (x) { return String(x).trim(); });
        var iId = head.indexOf('id'), iAt = head.indexOf('created_time'), iName = head.indexOf('full_name'), iTel = head.indexOf('phone_number'), iForm = head.indexOf('form_name'), iWhen = -1;
        head.forEach(function (x, k) { if (iWhen < 0 && /희망/.test(x)) iWhen = k; });
        if (iId < 0 || iName < 0 || iTel < 0) return;
        d.slice(1).forEach(function (row) {
          var id = String(row[iId]).trim(); if (!id || have[id]) return;
          var form = (iForm < 0 ? '' : String(row[iForm])) + ' ' + raw.getName(), ev = events.filter(function (e) { return form.indexOf(e) >= 0; })[0];
          if (!ev) return;
          have[id] = 1;
          add.push({ lid: id, ev: ev, at: callAt_(row[iAt]), name: String(row[iName]).trim(), phone: callTel_(row[iTel]), when: iWhen < 0 ? '' : String(row[iWhen]).replace(/_/g, ' ').trim() });
        });
      });
      if (!add.length) return;
      add.sort(function (a, b) { return a.at.localeCompare(b.at); });
      var start = last + 2, over = start + add.length - 1 - sh.getMaxRows(); if (over > 0) sh.insertRowsAfter(sh.getMaxRows(), over);
      ['ev', 'at', 'name', 'phone', 'when', 'lid'].forEach(function (k) { // 접수 id 는 마지막에: 중간에 실패한 줄이 '이미 옮긴 줄'로 남지 않게
        if (col[k]) sh.getRange(start, col[k], add.length, 1).setNumberFormat('@').setValues(add.map(function (x) { return [x[k]]; }));
      });
      total += add.length;
    });
    if (total) SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return total;
}
function callAt_(v) {
  var d = v instanceof Date ? v : new Date(String(v || ''));
  return isNaN(d.getTime()) ? String(v || '') : Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
}
function callTel_(v) {
  var s = String(v || '').replace(/^\s*p:/, '').trim(), n = s.replace(/[^\d+]/g, '').replace(/^\+82(?:0)?/, '0');
  return /^01\d{8,9}$/.test(n) ? n.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3') : s;
}
function callRead_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('callDb'); if (hit) return JSON.parse(hit);
  var leads = [], camps = [];
  callSources_().forEach(function (src) {
    var ss; try { ss = SpreadsheetApp.openById(src.id); } catch (e) { return; }
    if (src.kind === 'db') try { callSync_(ss); } catch (e) { console.error('callSync', e); } // 옮기기에 실패해도 목록은 보여준다
    var tabs = ss.getSheets().filter(function (t) { return !t.isSheetHidden() && (src.kind !== 'db' || /DB\s*관리/.test(t.getName())); });
    tabs.forEach(function (sh) {
      var lr = sh.getLastRow(), lc = Math.min(sh.getLastColumn(), 30); if (lr < 2 || !lc) return;
      var rows = sh.getRange(1, 1, Math.min(lr, 3000), lc).getDisplayValues(), h = -1;
      for (var i = 0; i < Math.min(rows.length, 20); i++) { var c0 = callCols_(rows[i]); if (c0.name && c0.phone) { h = i; break; } }
      if (h < 0) return;
      var col = callCols_(rows[h]), camp = src.kind === 'db' ? sh.getName().replace(/^.*DB\s*관리\s*[·\-:]?\s*/, '') || sh.getName() : src.name;
      if (src.kind === 'lc' && !col.m1) { for (var j = lc; j > 0; j--) if (rows.slice(h + 1).some(function (r) { return String(r[j - 1]).trim(); }) && !rows[h][j - 1]) { col.m1 = j; break; } }
      var month = (sh.getName().match(/(\d{1,2})월/) || [])[1] || '';
      camps.push({ src: src.id, tab: sh.getName(), name: camp, kind: src.kind, month: month });
      var g = function (r, k) { return col[k] ? String(r[col[k] - 1] || '').trim() : ''; };
      for (var r = h + 1; r < rows.length; r++) {
        var row = rows[r]; if (!g(row, 'name') && !g(row, 'phone')) continue;
        leads.push({ src: src.id, kind: src.kind, tab: sh.getName(), camp: camp, r: r + 1, no: g(row, 'no'), lid: g(row, 'lid'), ev: g(row, 'ev'), at: g(row, 'at'), name: g(row, 'name'), phone: g(row, 'phone'), when: g(row, 'when'), check: g(row, 'check'), proc: g(row, 'proc'),
          s1: g(row, 's1'), m1: g(row, 'm1'), s2: g(row, 's2'), m2: g(row, 'm2'), resv: g(row, 'resv'), conv: /^(true|1|o|y)$/i.test(g(row, 'conv')), stage: g(row, 'stage'), step: g(row, 'step'), ask: g(row, 'ask'), lcState: g(row, 'lcState'), via: g(row, 'via'), cols: col });
      }
    });
  });
  var out = { leads: leads, camps: camps, edit: CALL_EDIT, at: new Date().toISOString() };
  try { cache.put('callDb', JSON.stringify(out), 120); } catch (e) {}
  return out;
}
// 신규 DB → 데스크 종 알림. 광고 시트는 외부에서 채워져 저장 신호가 없으므로 5분마다 확인한다.
// 알린 DB는 공통 시트 callSeen 탭에 해시로만 남긴다(연락처를 옮겨 적지 않음). 처음 보는 시트의 기존 DB는 알리지 않고 기록만 한다
var CALL_DESK = ['장혜린', '이미영', '문다솜', '차가영'];
function callWatchOn_() { // 알림을 확인하는 화면이 처음 열릴 때 한 번만 트리거 설치. 실패해도 알림 조회는 그대로
  var P = PropertiesService.getScriptProperties(); if (P.getProperty('CALL_WATCH') === '1') return;
  try {
    P.setProperty('CALL_WATCH', '1'); // 동시에 열린 다른 화면이 또 만들지 않게 먼저 표시
    ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'callWatch') ScriptApp.deleteTrigger(t); });
    ScriptApp.newTrigger('callWatch').timeBased().everyMinutes(5).create();
  } catch (e) { P.deleteProperty('CALL_WATCH'); console.error('callWatchOn', e); }
}
function callSeenSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('callSeen');
  if (!sh) { sh = ss.insertSheet('callSeen'); sh.getRange('A:A').setNumberFormat('@'); sh.appendRow(['알린 DB(자동 기록 · 지우지 마세요)']); sh.hideSheet(); }
  return sh;
}
function callKey_(l, tel) { return 'k:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, l.src + '|' + tel + '|' + l.at)).slice(0, 22); } // 탭·행 번호는 옮겨질 수 있어 넣지 않음
function callWatch() {
  CacheService.getScriptCache().remove('callDb');
  var d = callRead_(), sh = callSeenSheet_(), n = sh.getLastRow(), had = {}, known = {}, add = [], fresh = [];
  if (n) sh.getRange(1, 1, n, 1).getDisplayValues().forEach(function (r) { had[r[0]] = 1; });
  d.camps.forEach(function (c) { var k = 'src:' + c.src; if (known[c.src] === undefined) { known[c.src] = !!had[k]; if (!had[k]) add.push(k); } });
  d.leads.forEach(function (l) {
    var tel = l.phone.replace(/\D/g, ''); if (tel.length < 8) return; // 아직 적는 중인 줄은 다음에
    var k = callKey_(l, tel); if (had[k]) return;
    had[k] = 1; add.push(k); if (known[l.src]) fresh.push(l);
  });
  if (fresh.length) callNotify_(fresh); // 기록보다 먼저: 중간에 실패하면 빠뜨리지 않고 다시 알린다
  if (add.length) {
    var over = n + add.length - sh.getMaxRows(); if (over > 0) sh.insertRowsAfter(sh.getMaxRows(), over);
    sh.getRange(n + 1, 1, add.length, 1).setValues(add.map(function (k) { return [k]; }));
  }
  return fresh.length;
}
function callNotify_(leads) { // 데스크 화면에 뜨므로 고객 이름·연락처는 넣지 않는다
  var by = {}, now = new Date().toISOString(), sh = notifSheet_(); leads.forEach(function (l) { by[l.camp] = (by[l.camp] || 0) + 1; });
  var text = '신규 DB ' + leads.length + '건 · ' + Object.keys(by).map(function (c) { return c + ' ' + by[c] + '건'; }).join(', ');
  memberNames_().filter(function (n) { return inList_(CALL_DESK, n); }).forEach(function (n, k) { sh.appendRow(['C' + Date.now().toString(36) + k, now, n, '광고 콜 DB', text, '', '', todayKst_(), 'calls']); });
  try { rtSend_({ a: 'callsNew' }); } catch (e) { console.error('callNotify', e); } // 열린 화면이 바로 확인하게
}
function callRow_(sh, r, lid) {
  var head = sh.getRange(1, 1, Math.min(sh.getLastRow(), 20), Math.min(sh.getLastColumn(), 30)).getDisplayValues(), c = 0;
  for (var i = 0; i < head.length && !c; i++) c = callCols_(head[i]).lid || 0;
  if (!c || sh.getRange(r, c).getDisplayValue().trim() === lid) return r;
  var ids = sh.getRange(1, c, sh.getLastRow(), 1).getDisplayValues();
  for (var j = 0; j < ids.length; j++) if (ids[j][0].trim() === lid) return j + 1;
  throw new Error('시트에서 이 고객 줄을 찾지 못했어요. 새로고침해 주세요');
}
function calls_(b, me, audit) {
  if (denyFor_(me).indexOf('calls') >= 0 && me !== ADMIN) throw new Error('광고 콜 DB 권한이 없습니다');
  var op = b.op || 'list';
  if (op === 'list') { if (b.fresh) CacheService.getScriptCache().remove('callDb'); return callRead_(); }
  if (audit) throw new Error('검수용 코드는 읽기 전용입니다');
  if (op === 'cell') {
    var src = callSources_().filter(function (x) { return x.id === b.src; })[0]; if (!src) throw new Error('목록에 없는 시트입니다');
    var sh = SpreadsheetApp.openById(src.id).getSheetByName(b.tab); if (!sh) throw new Error('탭을 찾을 수 없어요');
    var r = Math.floor(+b.r), c = Math.floor(+b.c), key = String(b.k || ''); if (!(r >= 2 && c >= 1 && c <= sh.getMaxColumns())) throw new Error('잘못된 칸입니다');
    if ((CALL_EDIT[src.kind] || []).indexOf(key) < 0) throw new Error('자동으로 채워지는 칸이라 고칠 수 없어요');
    if (b.lid) r = callRow_(sh, r, String(b.lid)); // 시트에서 줄이 옮겨졌어도 같은 접수 id 줄에 저장
    var cell = sh.getRange(r, c); if (cell.getFormula()) throw new Error('자동 계산 칸이라 시트에서만 고칠 수 있어요');
    var v = b.v; if (key === 'conv') v = !!v; else v = String(v == null ? '' : v).slice(0, 1000);
    if (key === 'resv' && v) { var m = String(v).match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?$/); if (m) v = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)); }
    cell.setValue(v); SpreadsheetApp.flush(); CacheService.getScriptCache().remove('callDb');
    var lastCol = Math.min(sh.getLastColumn(), 30), row = sh.getRange(r, 1, 1, lastCol).getDisplayValues()[0]; // 자동 집계(진행 상태·단계)도 다시 읽어 돌려줌
    return { ok: true, row: row, by: me };
  }
  throw new Error('알 수 없는 요청');
}


/* ---------- 구글 로그인 + 가입 신청 → 관리자 승인 ----------
   스크립트 속성 GOOGLE_CLIENT_ID(설정 화면에서 관리자가 넣음), GACCOUNTS = {"이메일": {"name":"이름","code":"접속코드"}}
   구글 ID 토큰을 Google tokeninfo 로 확인 → 승인된 사람이면 그 사람의 접속 코드를 돌려줘 기존 방식 그대로 쓴다 */
function gClientId_() { return PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID') || ''; }
function gAccounts_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('GACCOUNTS') || '{}'); } catch (e) { return {}; } }
function gVerify_(tok) {
  var cid = gClientId_(); if (!cid) throw new Error('구글 로그인이 아직 설정되지 않았어요');
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(String(tok || '')), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('구글 로그인을 확인하지 못했어요. 다시 시도해 주세요');
  var t = JSON.parse(r.getContentText());
  if (t.aud !== cid || String(t.email_verified) !== 'true' || !t.email || +t.exp * 1000 < Date.now()) throw new Error('구글 로그인을 확인하지 못했어요');
  return { email: String(t.email).toLowerCase(), name: String(t.name || '') };
}
function signupSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('signups');
  if (!sh) { sh = ss.insertSheet('signups'); sh.getRange('A:L').setNumberFormat('@'); sh.appendRow(['id', '신청시각', '이메일', '이름', '연락처', '생년월일', '팀', '상태', '처리자', '처리시각', '입사일', '별칭']); sh.setFrozenRows(1); }
  return sh;
}
function signupRows_() { var sh = signupSheet_(); if (sh.getLastRow() < 2) return []; return sh.getRange(2, 1, sh.getLastRow() - 1, 12).getDisplayValues().map(function (r, i) { return { row: i + 2, alias: r[11], id: r[0], at: r[1], email: r[2], name: r[3], phone: r[4], birth: r[5], team: r[6], status: r[7], hired: r[10] }; }).filter(function (x) { return x.id; }); }
var SIGNUP_TEAMS = ['상담', '코디', '간호', '피부', '마케팅', '기타'];
function gauth_(b) {
  if (b.op === 'config') return { clientId: gClientId_(), teams: SIGNUP_TEAMS };
  if (b.op === 'unlink') { var u = memberFor_(b.code); if (!u || isAudit_(b.code)) throw new Error('unauthorized'); var ga0 = gAccounts_(), em = String(b.email || '').toLowerCase(); if (!ga0[em] || ga0[em].name !== u) throw new Error('연결된 구글 계정이 아니에요'); delete ga0[em]; PropertiesService.getScriptProperties().setProperty('GACCOUNTS', JSON.stringify(ga0)); b.op = 'mine'; }
  if (b.op === 'mine') { var who = memberFor_(b.code); if (!who) throw new Error('unauthorized'); var all = gAccounts_(); return { emails: Object.keys(all).filter(function (e) { return all[e].name === who; }), clientId: gClientId_() }; }
  var g = gVerify_(b.idToken), acc = gAccounts_()[g.email];
  if (gBlocked_().indexOf(g.email) >= 0) return { status: 'blocked' }; // 퇴사 처리된 구글 계정
  if (b.op === 'link') { // 기존 접속 코드 계정에 구글 계정 붙이기
    var me = memberFor_(b.code); if (!me || isAudit_(b.code)) throw new Error('접속 코드가 맞지 않아요');
    var P = PropertiesService.getScriptProperties(), ga = gAccounts_();
    if (acc && acc.name !== me && memberFor_(acc.code)) throw new Error('이 구글 계정은 이미 ' + acc.name + ' 계정에 연결돼 있어요');
    ga[g.email] = { name: me, code: String(b.code) }; P.setProperty('GACCOUNTS', JSON.stringify(ga));
    return { status: 'linked', email: g.email, name: me, code: String(b.code) };
  }
  if (acc && memberFor_(acc.code)) return { status: 'ok', code: acc.code, name: acc.name };
  var mine = signupRows_().filter(function (x) { return x.email === g.email; }).pop();
  if (b.op === 'signup') {
    if (mine && mine.status === '대기') return { status: 'pending' };
    var name = String(b.name || '').trim().slice(0, 20), phone = String(b.phone || '').replace(/[^\d-]/g, '').slice(0, 20), birth = String(b.birth || ''), hired = String(b.hired || ''), alias = String(b.alias || '').trim().slice(0, 20), team = String(b.team || '');
    name = name.replace(/\s/g, ''); if (!/^[가-힣]{2,10}$/.test(name)) throw new Error('본명을 한글로 넣어 주세요 (예: 홍길동)');
    if (!/^01\d-?\d{3,4}-?\d{4}$/.test(phone)) throw new Error('연락처를 010-0000-0000 형식으로 넣어 주세요');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birth)) throw new Error('생년월일을 골라 주세요');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(hired)) throw new Error('입사일을 골라 주세요');
    if (SIGNUP_TEAMS.indexOf(team) < 0) throw new Error('팀을 골라 주세요');
    signupSheet_().appendRow(['s' + Utilities.getUuid().slice(0, 8), Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'), g.email, name, phone, birth, team, '대기', '', '', hired, alias]);
    return { status: 'pending' };
  }
  if (mine && mine.status === '대기') return { status: 'pending' };
  return { status: mine && mine.status === '거절' ? 'rejected' : 'new', email: g.email, name: g.name };
}
function signups_(b, me, audit) {
  if (me !== ADMIN) throw new Error('가입 승인은 관리자(미스타전)만 할 수 있습니다');
  var op = b.op || 'list', P = PropertiesService.getScriptProperties();
  if (op === 'list') return { signups: audit ? [] : signupRows_().filter(function (x) { return x.status === '대기'; }), clientId: gClientId_() }; // 검수 코드에는 연락처·생년월일이 든 신청 목록을 주지 않음
  if (audit) throw new Error('검수용 코드는 읽기 전용입니다');
  if (op === 'clientId') { var cid = String(b.clientId || '').trim(); if (cid && !/^[\w-]+\.apps\.googleusercontent\.com$/.test(cid)) throw new Error('클라이언트 ID 형식이 아니에요 (…apps.googleusercontent.com)'); P.setProperty('GOOGLE_CLIENT_ID', cid); return { clientId: cid }; }
  var lk = LockService.getScriptLock(); lk.waitLock(10000);
  try {
    var x = signupRows_().filter(function (y) { return y.id === String(b.id); })[0]; if (!x || x.status !== '대기') throw new Error('이미 처리된 신청이에요');
    var sh = signupSheet_(), now = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
    if (op === 'reject') { sh.getRange(x.row, 8, 1, 3).setValues([['거절', me, now]]); return signups_({ op: 'list' }, me); }
    if (op !== 'approve') throw new Error('알 수 없는 요청');
    var name = String(b.name || x.name).trim().slice(0, 20), alias = String(b.alias != null ? b.alias : x.alias || '').trim().slice(0, 20), team = SIGNUP_TEAMS.indexOf(b.team) >= 0 ? b.team : x.team;
    var map = {}; try { map = JSON.parse(P.getProperty('ACCESS_CODES') || '{}'); } catch (e) {}
    var existing = Object.keys(map).some(function (c) { return String(map[c]) === name; });
    var code = 'g-' + Utilities.getUuid().replace(/-/g, '').slice(0, 20); map[code] = name; P.setProperty('ACCESS_CODES', JSON.stringify(map));
    var ga = gAccounts_(); ga[x.email] = { name: name, code: code }; P.setProperty('GACCOUNTS', JSON.stringify(ga));
    if (!existing && !isMarketer_(name) && name !== DIRECTOR) { // 새 직원: 연월차 캘린더(+고객케어팀은 체험단·광고 콜 DB)만 켜고 시작
      var allow = (/상담|코디/.test(team) ? ['hospital', 'trial', 'calls'] : /간호|피부/.test(team) ? ['hospital', 'stock'] : ['hospital']).concat(['overtime', 'offsheet']), all = permsAll_();
      all[name] = PERM_KEYS.filter(function (k) { return allow.indexOf(k) < 0; }); P.setProperty('PERMS', JSON.stringify(all));
    }
    sh.getRange(x.row, 8, 1, 3).setValues([['승인', me, now]]);
  } finally { lk.releaseLock(); }
  var staff = staffList_(); if (!staff.some(function (y) { return y.name === name; })) { staff.push({ name: name, team: team === '기타' ? '' : team, color: '', alias: alias, hired: x.hired, birth: x.birth }); staffSave_(staff); } // 연월차 캘린더 명단에도(잠금 밖에서)
  return signups_({ op: 'list' }, me);
}

// 별칭: 본명은 관리자만, 화면에 보이는 별칭은 본인이 직접 정한다(연월차 캘린더 명단의 별칭 칸)
function myAlias_(me, alias, audit) {
  if (audit) throw new Error('검수용 코드는 읽기 전용입니다');
  alias = String(alias || '').trim().slice(0, 20); if (/[<>]/.test(alias)) throw new Error('별칭에 쓸 수 없는 글자가 있어요');
  var staff = staffList_(), hit = staff.filter(function (y) { return y.name === canon_(me); })[0];
  if (hit) hit.alias = alias; else staff.push({ name: me, team: isMarketer_(me) ? '마케팅' : '', color: '', alias: alias, hired: '', birth: '' });
  staffSave_(staff); return staffList_();
}

/* ---------- 퇴사 처리: 접속 코드 전부 삭제 + 구글 계정 차단 + 연월차 명단에서 빼기. 미스타전·원장님·차가영 실장·장혜린 팀장 ---------- */
var OFFBOARDERS = [ADMIN, DIRECTOR, '차가영', '장혜린'];
function gBlocked_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('GBLOCKED') || '[]'); } catch (e) { return []; } }
function offboard_(b, me, audit) {
  if (!inList_(OFFBOARDERS, me)) throw new Error('퇴사 처리 권한이 없습니다');
  var P = PropertiesService.getScriptProperties(), op = b.op || 'list', map = {}; try { map = JSON.parse(P.getProperty('ACCESS_CODES') || '{}'); } catch (e) {}
  var ga = gAccounts_(), staff = staffList_();
  var view = function () {
    var names = {}; Object.keys(map).forEach(function (c) { names[String(map[c])] = 1; });
    return { members: Object.keys(names).filter(function (n) { return n !== ADMIN && n !== DIRECTOR; }).map(function (n) { var st = staff.filter(function (y) { return y.name === n; })[0] || {}; return { name: n, alias: st.alias || '', team: st.team || (isMarketer_(n) ? '마케팅' : ''), emails: Object.keys(ga).filter(function (e) { return ga[e].name === n; }) }; }),
      blocked: gBlocked_(), can: true };
  };
  if (audit) throw new Error('검수용 코드로는 볼 수 없어요'); // 직원 명단·차단 이메일 노출 방지
  if (op === 'list') return view();
  var name = String(b.name || '');
  if (op === 'unblock') { P.setProperty('GBLOCKED', JSON.stringify(gBlocked_().filter(function (e) { return e !== String(b.email || ''); }))); return view(); }
  if (op !== 'remove') throw new Error('알 수 없는 요청');
  if (!name || name === ADMIN || name === DIRECTOR || name === me) throw new Error('이 계정은 퇴사 처리할 수 없어요');
  var lk = LockService.getScriptLock(); lk.waitLock(10000);
  try {
    Object.keys(map).forEach(function (c) { if (String(map[c]) === name) delete map[c]; }); P.setProperty('ACCESS_CODES', JSON.stringify(map));
    var bl = gBlocked_(); Object.keys(ga).forEach(function (e) { if (ga[e].name === name) { if (bl.indexOf(e) < 0) bl.push(e); delete ga[e]; } });
    P.setProperty('GACCOUNTS', JSON.stringify(ga)); P.setProperty('GBLOCKED', JSON.stringify(bl));
    var all = permsAll_(); delete all[name]; P.setProperty('PERMS', JSON.stringify(all)); permsMove_(name);
  } finally { lk.releaseLock(); }
  if (b.dropStaff !== false) { staff = staff.filter(function (y) { return y.name !== name; }); staffSave_(staff); } // 연월차 명단에서도 빼기(지난 연월차 기록은 남음)
  return view();
}

/* ---------- 오버타임·오프표(연차): 엑셀 양식을 구글 시트로 옮겨 원래 틀 그대로 보기·입력·내려받기 ----------
   시트 ID 는 스크립트 속성(XS_OVERTIME / XS_OFFSHEET)에만 둔다(직원 이름·입사일이 있어 저장소에 남기지 않음).
   처음 한 번 관리자가 화면에서 엑셀 파일을 올리면 Drive 가 구글 시트로 변환해 만든다.
   오버타임: 마케팅팀 외 전 직원 보기, 수정은 차가영 실장만. 오프표: 전 직원 입력, 입력·수정 기록은 관리자(차가영 실장·미스타전)만 */
var XSHEETS = { overtime: { prop: 'XS_OVERTIME', title: '오버타임' }, offsheet: { prop: 'XS_OFFSHEET', title: '오프표(연차)' } };
// 권한은 설정 → 메뉴 권한 표: 오버타임/오프표 = 보기·편집, 「엑셀·히스토리」 = 내려받기·기록 보기(편집이면 양식 올리기도)
// 처음 한 번(XS_PERM_MIG): 예전 규칙 그대로 옮김 — 오버타임 수정은 차가영 실장님만(나머지는 보기), 엑셀·히스토리는 실장님·원장님
// 잠겨 있던 동안 권한 표를 저장하면 실장님 오프표도 「없음」으로 적혔다: 처음 한 번만 지운다. 그 뒤로는 표에서 정한 값 그대로
function offManagerMigrate_(P) {
  if (P.getProperty('OFF_MGR_MIG')) return;
  var perms = permsAll_(); Object.keys(perms).filter(leaveManager_).forEach(function (n) { perms[n] = perms[n].filter(function (k) { return k !== 'offsheet'; }); });
  P.setProperty('PERMS', JSON.stringify(perms)); P.setProperty('OFF_MGR_MIG', '1');
}
function xsPermMigrate_() {
  var P = PropertiesService.getScriptProperties(); offManagerMigrate_(P); if (P.getProperty('XS_PERM_MIG')) return;
  var lk = LockService.getScriptLock(); lk.waitLock(10000);
  try {
    if (P.getProperty('XS_PERM_MIG')) return;
    var perms = permsAll_(), ro = roAll_(), isCha = function (n) { return canon_(n) === '차가영'; };
    if (!perms['골져스차']) perms['골져스차'] = ['calendar', 'daily', 'director', 'team', 'team:check']; // 매출표 전용이던 실장님 계정: 병원 메뉴는 열기
    memberNames_().forEach(function (n) { if (n === ADMIN || isCha(n)) return; var d = perms[n] || []; if (d.indexOf('overtime') < 0) { ro[n] = (ro[n] || []).filter(function (k) { return k !== 'overtime'; }).concat(['overtime']); } });
    var on = {}; memberNames_().concat([DIRECTOR]).forEach(function (n) { if (n === DIRECTOR || isCha(n)) on[n] = OPTIN_KEYS.slice(); });
    P.setProperty('PERMS', JSON.stringify(perms)); P.setProperty('PERMS_RO', JSON.stringify(ro)); P.setProperty('PERMS_ON', JSON.stringify(on)); P.setProperty('XS_PERM_MIG', '1');
  } finally { lk.releaseLock(); }
}
function isMarketingTeam_(me) { return isMarketer_(me) || (denyFor_.staff = denyFor_.staff || staffList_()).some(function (x) { return x.name === canon_(me) && /마케팅/.test(x.team); }); }
function xsAccess_(kind, me, audit) {
  if (!me || !XSHEETS[kind] || revenueOnly_(me)) return { read: false };
  xsPermMigrate_();
  var read = me === ADMIN || denyFor_(me).indexOf(kind) < 0, mgr = read && !audit && (me === ADMIN || denyFor_(me).indexOf(kind + ':dl') < 0);
  return { read: read, edit: read && !audit && canEdit_(me, kind), mgr: mgr, up: mgr && canEdit_(me, kind + ':dl') };
}
// OT 1.5배 급여 대상: 관리자가 저장한 명단, 없으면 오프표 연차 탭에서 「1.5배」가 적힌 줄의 이름(예: 대휴x / 1.5배 급여)
function xsPay15_() {
  var v = PropertiesService.getScriptProperties().getProperty('XS_PAY15'); if (v) return JSON.parse(v);
  var id = xsId_('offsheet'), out = []; if (!id) return out;
  var cache = CacheService.getScriptCache(), hit = cache.get('xsPay15'); if (hit) return JSON.parse(hit);
  var ss = SpreadsheetApp.openById(id), y = todayKst_().slice(0, 4), tabs = ss.getSheets().filter(function (sh) { return /연차/.test(sh.getName()); }).sort(function (a, b) { return (b.getName().indexOf(y) >= 0) - (a.getName().indexOf(y) >= 0); });
  if (!tabs.length) return out;
  var sh = tabs[0], vals = sh.getRange(1, 1, Math.min(sh.getLastRow(), 200), Math.min(sh.getLastColumn(), 60)).getDisplayValues();
  vals.forEach(function (row) { if (!row.some(function (x) { return /1\.5\s*배/.test(x); })) return; var n = row.map(function (x) { return String(x).trim(); }).filter(function (x) { return /^[가-힣]{2,4}$/.test(x) && !/이름|연차|대휴|이월|급여/.test(x); })[0]; if (n && out.indexOf(n) < 0) out.push(n); });
  cache.put('xsPay15', JSON.stringify(out), 21600);
  return out;
}
function xsId_(kind) { return PropertiesService.getScriptProperties().getProperty(XSHEETS[kind].prop) || ''; }
function xsLogSheet_() {
  var ss = SpreadsheetApp.openById(sheetIdFor('공통')), sh = ss.getSheetByName('xsLog');
  if (!sh) { sh = ss.insertSheet('xsLog'); sh.getRange('A:H').setNumberFormat('@'); sh.appendRow(['시각', '표', '탭', '셀', '위치', '이전', '이후', '처리자']); sh.setFrozenRows(1); }
  return sh;
}
// 색·굵기·정렬·합친 칸·너비·수식 위치는 잘 안 바뀌어서 30분 캐시(읽기가 느린 부분). 값·메모는 매번 새로
function xsGrid_(sh) {
  var lr = Math.min(sh.getLastRow(), 800), lc = Math.min(sh.getLastColumn(), 80), out = { name: sh.getName(), rows: lr, cols: lc, v: [], f: [], s: {}, m: [], w: [], n: {} };
  if (lr < 1 || lc < 1) return out;
  var rg = sh.getRange(1, 1, lr, lc), ck = xsStyleKey_(sh), cache = CacheService.getScriptCache(), st = null;
  out.v = rg.getDisplayValues();
  rg.getNotes().forEach(function (row, r) { row.forEach(function (x, c) { if (x) out.n[r + ',' + c] = x; }); });
  try { st = JSON.parse(cache.get(ck) || 'null'); } catch (e) {}
  if (!st || st.rows !== lr || st.cols !== lc) {
    st = { rows: lr, cols: lc, f: [], s: {}, m: [], w: [] };
    var fo = rg.getFormulas();
    if (xsHealSums_(sh, out.v, fo)) { out.v = rg.getDisplayValues(); fo = rg.getFormulas(); } // 빠진 합계 수식(예: 26년 12월) 채우고 다시 읽기
    var bg = rg.getBackgrounds(), fc = rg.getFontColors(), fw = rg.getFontWeights(), ha = rg.getHorizontalAlignments();
    for (var r = 0; r < lr; r++) for (var c = 0; c < lc; c++) {
      if (fo[r][c]) st.f.push(r + ',' + c);
      var b = String(bg[r][c] || '').toLowerCase(), col = String(fc[r][c] || '').toLowerCase(), bold = fw[r][c] === 'bold', al = String(ha[r][c] || '').replace('general-', '').replace('general', '');
      if ((b && b !== '#ffffff') || (col && col !== '#000000') || bold || al) st.s[r + ',' + c] = [b === '#ffffff' ? '' : b, col === '#000000' ? '' : col, bold ? 1 : 0, al];
    }
    rg.getMergedRanges().forEach(function (m) { st.m.push([m.getRow() - 1, m.getColumn() - 1, m.getNumRows(), m.getNumColumns()]); });
    for (var i = 1; i <= lc; i++) st.w.push(sh.getColumnWidth(i));
    try { cache.put(ck, JSON.stringify(st), 1800); } catch (e) {} // 100KB 넘으면 캐시 없이
  }
  out.f = st.f; out.s = st.s; out.m = st.m; out.w = st.w;
  return out;
}
// 합계 칸 채우기(순수 계산): 'M/D'·'합계' 머리줄 아래 사람 줄에서, 같은 블록 다른 줄엔 합계 수식이 있는데 이 줄 합계 칸만 비어 있으면 =SUM(첫날:끝날) 을 넣을 [r,c,수식].
// 값이 들어 있는 칸(직접 적은 합계)은 건드리지 않는다
function xsSumPlan_(v, f) {
  var out = [], A1 = function (c) { var s = ''; c++; while (c) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = (c - m - 1) / 26; } return s; };
  for (var r = 0; r < v.length; r++) {
    var row = v[r], dc = [], sc = -1;
    for (var c = 0; c < row.length; c++) { var t = String(row[c]).trim(); if (/^\d{1,2}\/\d{1,2}$/.test(t)) dc.push(c); else if (t === '합계') sc = c; }
    if (dc.length < 28 || sc < 0) continue;
    var ppl = [];
    for (var rr = r + 1; rr < v.length; rr++) { var nm = (v[rr] || []).slice(0, dc[0]).map(function (x) { return String(x).trim(); }).filter(String)[0] || ''; if (!nm || /^비고/.test(nm)) break; ppl.push(rr); }
    if (!ppl.some(function (rr) { return /^=SUM\(/i.test((f[rr] || [])[sc] || ''); })) continue; // 원래 수식을 쓰는 블록만
    ppl.forEach(function (rr) { if (!(f[rr] || [])[sc] && String((v[rr] || [])[sc] == null ? '' : v[rr][sc]).trim() === '') out.push([rr, sc, '=SUM(' + A1(dc[0]) + (rr + 1) + ':' + A1(dc[dc.length - 1]) + (rr + 1) + ')']); });
  }
  return out;
}
function xsHealSums_(sh, v, f) {
  var plan = xsSumPlan_(v, f); if (!plan.length) return 0;
  plan.forEach(function (x) { sh.getRange(x[0] + 1, x[1] + 1).setFormula(x[2]); });
  try { xsLogSheet_().appendRow([Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), 'overtime', sh.getName(), plan.map(function (x) { return sh.getRange(x[0] + 1, x[1] + 1).getA1Notation(); }).join(' ').slice(0, 200), '빠진 합계 수식 자동 채움', '', plan.length + '칸', '자동']); } catch (e) {}
  SpreadsheetApp.flush(); return plan.length;
}
// 칸에 넣는 수식: '=' 로 시작하고, 바깥 주소·다른 파일을 부르는 함수(IMPORT…·IMAGE 등)는 막음
function xsFormulaOk_(v) { v = String(v || '').trim(); return /^=/.test(v) && v.length > 1 && !/(IMPORT\w*|IMAGE|WEBSERVICE|GOOGLEFINANCE|GOOGLETRANSLATE|DETECTLANGUAGE)\s*\(/i.test(v); }
// 이번 달 블록만 빠르게: A~D열로 이번 달 머리줄(오프표 'YYYY.M월', 오버타임 'M/1')을 찾아 그 블록 줄만 읽음. 다른 줄은 빈 값. 못 찾으면 null(전체)
function xsMonthRows_(head, mo) {
  var r0 = -1; for (var r = 0; r < head.length && r0 < 0; r++) if (head[r].some(function (x) { x = String(x).trim(); return new RegExp('(^|\\.|\\s)' + mo + '\\s*월$').test(x) || x === mo + '/1'; })) r0 = r;
  if (r0 < 0) return null; var r1 = r0 + 1; while (r1 < head.length && head[r1].some(function (x) { return String(x).trim() !== ''; })) r1++;
  return [Math.max(0, r0 - 1), r1 - 1];
}
function xsGridMonth_(sh) {
  var lr = Math.min(sh.getLastRow(), 800), lc = Math.min(sh.getLastColumn(), 80); if (lr < 1 || lc < 1) return null;
  var span = xsMonthRows_(sh.getRange(1, 1, lr, Math.min(lc, 4)).getDisplayValues(), +todayKst_().slice(5, 7)); if (!span) return null;
  var a = span[0], n = span[1] - a + 1, rg = sh.getRange(a + 1, 1, n, lc), vals = rg.getDisplayValues(), empty = []; for (var c = 0; c < lc; c++) empty.push('');
  var out = { name: sh.getName(), rows: lr, cols: lc, v: [], f: [], s: {}, m: [], w: [], n: {}, part: true };
  for (var r = 0; r < lr; r++) out.v.push(r >= a && r < a + n ? vals[r - a] : empty.slice());
  rg.getNotes().forEach(function (row, i) { row.forEach(function (x, c) { if (x) out.n[(a + i) + ',' + c] = x; }); });
  var st = null; try { st = JSON.parse(CacheService.getScriptCache().get(xsStyleKey_(sh)) || 'null'); } catch (e) {}
  if (st && st.rows === lr && st.cols === lc) { out.f = st.f; out.s = st.s; out.m = st.m; out.w = st.w; return out; }
  var fo = rg.getFormulas(), bgc = rg.getBackgrounds(), fc = rg.getFontColors();
  for (var i = 0; i < n; i++) for (var c2 = 0; c2 < lc; c2++) { var k = (a + i) + ',' + c2; if (fo[i][c2]) out.f.push(k); var b = String(bgc[i][c2] || '').toLowerCase(), col = String(fc[i][c2] || '').toLowerCase(); if ((b && b !== '#ffffff') || (col && col !== '#000000')) out.s[k] = [b === '#ffffff' ? '' : b, col === '#000000' ? '' : col, 0, '']; }
  for (var w = 0; w < lc; w++) out.w.push(100);
  return out;
}
function xsStyleKey_(sh) { return 'xsst-' + sh.getParent().getId().slice(-12) + '-' + sh.getSheetId(); }
function xsDefaultTab_(ss) {
  var y = todayKst_().slice(0, 4), names = ss.getSheets().map(function (s) { return s.getName(); });
  return names.indexOf(y) >= 0 ? y : names[0];
}
function xsImport_(kind, b) {
  var bytes = Utilities.base64Decode(String(b.b64 || '')); if (!bytes.length || bytes.length > 15e6) throw new Error('엑셀 파일을 확인해 주세요');
  var name = '아르스킨 ' + XSHEETS[kind].title, bd = 'xs' + Date.now(), id = '';
  var head = Utilities.newBlob('--' + bd + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: name, mimeType: 'application/vnd.google-apps.spreadsheet' }) + '\r\n--' + bd + '\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n').getBytes();
  var tail = Utilities.newBlob('\r\n--' + bd + '--').getBytes();
  var res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'post', contentType: 'multipart/related; boundary=' + bd, payload: head.concat(bytes).concat(tail), headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  if (res.getResponseCode() < 300) id = JSON.parse(res.getContentText()).id;
  else if (typeof Drive !== 'undefined') { // Drive 고급 서비스가 켜져 있으면 그걸로
    var blob = Utilities.newBlob(bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', name + '.xlsx');
    id = Drive.Files.create ? Drive.Files.create({ name: name, mimeType: 'application/vnd.google-apps.spreadsheet' }, blob).id : Drive.Files.insert({ title: name, mimeType: 'application/vnd.google-apps.spreadsheet' }, blob, { convert: true }).id;
  } else throw new Error('구글 시트로 변환하지 못했어요 (' + res.getResponseCode() + ')');
  SpreadsheetApp.openById(id); // 열리는지 확인
  PropertiesService.getScriptProperties().setProperty(XSHEETS[kind].prop, id);
  return id;
}
function xsheet_(b, me, audit) {
  var kind = String(b.kind || ''), acc = xsAccess_(kind, me, audit);
  if (!acc.read) throw new Error('이 화면 권한이 없습니다');
  var op = b.op || 'load', id = xsId_(kind), base = { kind: kind, canEdit: acc.edit, mgr: acc.mgr, up: acc.up, ready: !!id };
  if (op === 'import') {
    if (!acc.up) throw new Error('양식 올리기는 「엑셀·히스토리」 편집 권한이 있는 사람만 할 수 있어요');
    var lk0 = LockService.getScriptLock(); lk0.waitLock(20000); try { id = xsImport_(kind, b); } finally { lk0.releaseLock(); }
    try { CacheService.getScriptCache().remove('offLeaves'); } catch (e) {}
    base.ready = true; op = 'load';
  }
  if (!id) return base;
  var ss = SpreadsheetApp.openById(id);
  if (op === 'load') {
    var tab = ss.getSheetByName(String(b.tab || '')) ? String(b.tab) : xsDefaultTab_(ss);
    base.tabs = ss.getSheets().map(function (s) { return s.getName(); }); var tsh = ss.getSheetByName(tab);
    if (b.fresh) try { CacheService.getScriptCache().remove(xsStyleKey_(tsh)); } catch (e) {}
    base.grid = (b.part === 'month' && xsGridMonth_(tsh)) || xsGrid_(tsh); // 이번 달 먼저(나머지는 화면이 이어서 전체 요청)
    if (acc.mgr) base.url = ss.getUrl();
    if (kind === 'offsheet' || acc.mgr) try { base.pay15 = xsPay15_(); } catch (e) { base.pay15 = []; }
    return base;
  }
  if (op === 'pay15') { // 관리자: OT 1.5배 급여(대휴 대신) 대상 명단 저장
    if (!acc.mgr || kind !== 'overtime') throw new Error('관리자만 바꿀 수 있어요');
    var names = (b.names || []).map(function (n) { return String(n).trim().slice(0, 20); }).filter(String).filter(function (n, i, a) { return a.indexOf(n) === i; }).slice(0, 100);
    PropertiesService.getScriptProperties().setProperty('XS_PAY15', JSON.stringify(names)); return { pay15: names };
  }
  if (op === 'download') {
    if (!acc.mgr) throw new Error('엑셀 내려받기 권한이 없어요. 관리자에게 「엑셀·히스토리」 권한을 요청하세요');
    var res = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + id + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (res.getResponseCode() >= 300) throw new Error('내려받기를 만들지 못했어요 (' + res.getResponseCode() + ')');
    return { b64: Utilities.base64Encode(res.getBlob().getBytes()), name: XSHEETS[kind].title + '_' + todayKst_() + '.xlsx' };
  }
  if (op === 'log') {
    if (!acc.mgr) throw new Error('관리자만 볼 수 있어요');
    var lsh = xsLogSheet_(), last = lsh.getLastRow(); if (last < 2) return { log: [] };
    var from = Math.max(2, last - 999);
    return { log: lsh.getRange(from, 1, last - from + 1, 8).getDisplayValues().filter(function (r) { return r[1] === kind; }).map(function (r) { return { at: r[0], tab: r[2], a1: r[3], label: r[4], was: r[5], v: r[6], by: r[7] }; }).reverse().slice(0, 300) };
  }
  if (op === 'width') { // 칸 너비(픽셀). 원본 시트에 저장 → 엑셀 내려받기에도 같은 너비
    if (!acc.edit) throw new Error('이 표는 보기 권한만 있어 칸 너비를 바꿀 수 없어요');
    var wsh = ss.getSheetByName(String(b.tab || '')); if (!wsh) throw new Error('탭을 찾지 못했어요');
    var wc = +b.c, ww = Math.round(+b.w); if (!(wc >= 1 && wc <= wsh.getMaxColumns() && ww >= 10 && ww <= 1000)) throw new Error('칸 너비를 확인해 주세요');
    wsh.setColumnWidth(wc, ww); try { CacheService.getScriptCache().remove(xsStyleKey_(wsh)); } catch (e) {}
    return { ok: true };
  }
  if (op === 'filldown' || op === 'merge') { // 엑셀 Ctrl+D·Ctrl+R(위/왼쪽 칸을 수식·서식째 복사), 셀 합치기·풀기
    if (!acc.edit) throw new Error('이 표는 보기 권한만 있어 바꿀 수 없어요');
    var xsh = ss.getSheetByName(String(b.tab || '')); if (!xsh) throw new Error('탭을 찾지 못했어요');
    var r1 = +b.r1, c1 = +b.c1, r2 = +b.r2, c2 = +b.c2;
    if (!(r1 >= 1 && c1 >= 1 && r2 >= r1 && c2 >= c1 && r2 <= xsh.getMaxRows() && c2 <= xsh.getMaxColumns() && (r2 - r1 + 1) * (c2 - c1 + 1) <= 2000)) throw new Error('칸 범위를 확인해 주세요');
    var xl = LockService.getScriptLock(); xl.waitLock(25000); var what = '';
    try {
      var all = xsh.getRange(r1, c1, r2 - r1 + 1, c2 - c1 + 1), fo = all.getFormulas(), dv = all.getDisplayValues();
      if (op === 'merge') {
        if (b.on === false) { all.breakApart(); what = '합치기 풀기'; }
        else {
          var lost = dv.some(function (row, i) { return row.some(function (x, j) { return (i || j) && String(x).trim() !== ''; }); });
          if (lost && !b.force) return { confirm: true, msg: '합치면 왼쪽 위 칸 값만 남고 나머지 칸 값은 지워져요' };
          all.merge(); what = '셀 합치기';
        }
      } else {
        var down = b.dir !== 'right', n = 0;
        if (down ? r2 === r1 : c2 === c1) throw new Error(down ? '아래로 채우려면 두 줄 이상 골라 주세요' : '오른쪽으로 채우려면 두 칸 이상 골라 주세요');
        for (var k = 0; k <= (down ? c2 - c1 : r2 - r1); k++) { // 줄(열)마다: 받을 칸에 합계 같은 수식이 있는데 원본이 수식이 아니면 건너뜀
          var src = down ? xsh.getRange(r1, c1 + k) : xsh.getRange(r1 + k, c1), dst = down ? xsh.getRange(r1 + 1, c1 + k, r2 - r1, 1) : xsh.getRange(r1 + k, c1 + 1, 1, c2 - c1);
          var srcF = !!(down ? fo[0][k] : fo[k][0]), dstF = down ? fo.slice(1).some(function (row) { return row[k]; }) : fo[k].slice(1).some(String);
          if (dstF && !srcF) continue; src.copyTo(dst); n++;
        }
        what = (down ? '아래로 채우기(Ctrl+D)' : '오른쪽으로 채우기(Ctrl+R)') + (n ? '' : ' — 수식 칸이라 건너뜀');
      }
      SpreadsheetApp.flush();
      try { CacheService.getScriptCache().remove(xsStyleKey_(xsh)); if (kind === 'offsheet') CacheService.getScriptCache().remove('offLeaves'); } catch (e) {}
      try { xsLogSheet_().appendRow([Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), kind, xsh.getName(), all.getA1Notation(), what, '', '', me]); } catch (e) {}
    } finally { xl.releaseLock(); }
    return { ok: true, what: what, grid: xsGrid_(xsh) };
  }
  if (op === 'fill') { // 칸 색: 초록(빨리 출근 등)·빨강(지각 등)·지우기. 엑셀 기본 「좋음/나쁨」 색이라 내려받아도 같은 색
    if (!acc.edit) throw new Error('이 표는 보기 권한만 있어 색을 바꿀 수 없어요');
    var fsh = ss.getSheetByName(String(b.tab || '')); if (!fsh) throw new Error('탭을 찾지 못했어요');
    var FILL = { g: ['#c6efce', '#006100'], r: ['#ffc7ce', '#9c0006'], y: ['#ffe598', '#000000'], '': [null, '#000000'] }, fc = FILL[String(b.color || '')]; if (!fc) throw new Error('색을 확인해 주세요');
    var a1s = (b.cells || []).slice(0, 500).filter(function (x) { return +x[0] >= 1 && +x[1] >= 1 && +x[0] <= fsh.getMaxRows() && +x[1] <= fsh.getMaxColumns(); }).map(function (x) { return fsh.getRange(+x[0], +x[1]).getA1Notation(); });
    if (!a1s.length) throw new Error('칸을 먼저 골라 주세요');
    var rl = fsh.getRangeList(a1s); rl.setBackground(fc[0]); rl.setFontColor(fc[1]);
    try { CacheService.getScriptCache().remove(xsStyleKey_(fsh)); } catch (e) {}
    try { xsLogSheet_().appendRow([Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), kind, fsh.getName(), a1s.join(' ').slice(0, 200), ('색 ' + ({ g: '초록', r: '빨강', y: '노랑', '': '지움' })[String(b.color || '')] + ' ' + String(b.label || '')).slice(0, 80), '', a1s.length + '칸', me]); } catch (e) {}
    return { ok: true, bg: fc[0] || '', fc: fc[1] === '#000000' ? '' : fc[1] };
  }
  if (op === 'note') { // 칸 메모(엑셀 '메모'). 구글 시트 메모로 저장돼 엑셀로 내려받아도 남음
    if (!acc.edit) throw new Error('이 표는 보기 권한만 있어 메모를 넣을 수 없어요');
    var nsh = ss.getSheetByName(String(b.tab || '')); if (!nsh) throw new Error('탭을 찾지 못했어요');
    var nr = +b.r, nc = +b.c; if (!(nr >= 1 && nc >= 1 && nr <= nsh.getMaxRows() && nc <= nsh.getMaxColumns())) throw new Error('칸 위치를 확인해 주세요');
    var note = String(b.note == null ? '' : b.note).slice(0, 1000), ncell = nsh.getRange(nr, nc), nwas = ncell.getNote();
    if (nwas !== note) {
      ncell.setNote(note);
      try { xsLogSheet_().appendRow([Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), kind, nsh.getName(), ncell.getA1Notation(), ('메모 ' + String(b.label || '')).slice(0, 80), nwas, note || '', me]); } catch (e) {}
    }
    return { ok: true, note: note };
  }
  if (op === 'set') {
    if (!acc.edit) throw new Error('이 표는 보기 권한만 있어 수정할 수 없어요. 관리자에게 편집 권한을 요청하세요');
    var sh = ss.getSheetByName(String(b.tab || '')); if (!sh) throw new Error('탭을 찾지 못했어요');
    var r = +b.r, c = +b.c; if (!(r >= 1 && c >= 1 && r <= sh.getMaxRows() && c <= sh.getMaxColumns() && r <= sh.getLastRow() + 50)) throw new Error('칸 위치를 확인해 주세요');
    var healed = 0, isF = false, v = String(b.v == null ? '' : b.v).replace(/[\r\n]+/g, ' ').slice(0, 100), lk = LockService.getScriptLock(); lk.waitLock(25000);
    try {
      var cell = sh.getRange(r, c);
      if (cell.isPartOfMerge() && cell.getMergedRanges()[0].getCell(1, 1).getA1Notation() !== cell.getA1Notation()) throw new Error('합쳐진 칸은 첫 칸에만 넣을 수 있어요');
      if (cell.getFormula()) throw new Error('수식 칸(합계 등)은 자동 계산이라 바꿀 수 없어요');
      var was = cell.getDisplayValue();
      if (b.was != null && String(b.was) !== was) return { conflict: true, was: was, msg: '다른 사람이 먼저 바꿨어요. 새 값을 확인해 주세요' };
      if (was !== v) {
        if (xsFormulaOk_(v)) { cell.setFormula(v.trim()); isF = true; } // 엑셀처럼 =SUM(…) 입력. 바깥 주소를 부르는 함수는 막음
        else cell.setValue(/^-?\d+(\.\d+)?$/.test(v.trim()) ? Number(v.trim()) : /^[=+\-@]|^\d+\s*[\/.\-]\s*\d+/.test(v) ? "'" + v : v);
        SpreadsheetApp.flush();
        if (kind === 'offsheet') try { CacheService.getScriptCache().remove('offLeaves'); } catch (e) {}
        if (kind === 'offsheet' && offCalendarKind_(was) && /^20\d\d$/.test(sh.getName())) try { offLink_(sh.getRange(1, 1, Math.min(sh.getLastRow(), 800), Math.min(sh.getLastColumn(), 80)).getDisplayValues(), +sh.getName(), r, c, was); } catch (e) { console.warn('캘린더 기록 연결 실패: ' + e.message); }
        if (c <= 3) try { var hr = sh.getRange(1, 1, Math.min(sh.getLastRow(), 800), Math.min(sh.getLastColumn(), 80)); if ((healed = xsHealSums_(sh, hr.getDisplayValues(), hr.getFormulas()))) CacheService.getScriptCache().remove(xsStyleKey_(sh)); } catch (e) {} // 새 이름 줄 → 합계 수식
        try { xsLogSheet_().appendRow([Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), kind, sh.getName(), cell.getA1Notation(), String(b.label || '').slice(0, 80), was, cell.getDisplayValue(), me]); } catch (e) {}
      }
    } finally { lk.releaseLock(); }
    var lr = Math.min(sh.getLastRow(), 800), lc = Math.min(sh.getLastColumn(), 80);
    var nv = sh.getRange(1, 1, lr, lc).getDisplayValues(), ot = kind === 'offsheet' && was !== v && sh.getName().match(/^(20\d\d)(연차)?$/), nt = '';
    try { if (ot && ot[2]) nt = offUsedNote_(ss, ot[1], nv, r, c); } catch (e) {}
    return { ok: true, healed: healed, f: isF, note: nt, v: nv }; // 값만(합계 수식 다시 계산된 값 포함). 색·합친 칸·너비는 그대로라 다시 읽지 않음
  }
  throw new Error('알 수 없는 요청');
}

/* ---------- 새 해 탭: 12월 24일부터(또는 1월에 아직 없으면) 오프표 'YYYY'·'YYYY연차', 오버타임 'YYYY' 탭을 복사해 다음 해 탭을 만든다 ----------
   이름·칸·색·합계 수식은 그대로, 입력 값(OFF·분·월별 발생/사용)만 비운다. 오프표는 월 제목 연도와 주차 숫자를, 연차 탭은 「이월」에 지난해 「남은」 값을 넣는다. */
function xsNewYear_(force) {
  var t = todayKst_(), y = +t.slice(0, 4), m = +t.slice(5, 7), d = +t.slice(8, 10);
  var ny = m === 12 && (d >= 24 || force) ? y + 1 : m === 1 ? y : 0; if (!ny) return [];
  var done = [];
  ['offsheet', 'overtime'].forEach(function (kind) {
    var id = xsId_(kind); if (!id) return; var ss = SpreadsheetApp.openById(id);
    [String(ny - 1), kind === 'offsheet' ? (ny - 1) + '연차' : ''].filter(String).forEach(function (src) {
      var dst = src.replace(String(ny - 1), String(ny)), from = ss.getSheetByName(src); if (!from || ss.getSheetByName(dst)) return;
      var lk = LockService.getScriptLock(); lk.waitLock(20000);
      try {
        if (ss.getSheetByName(dst)) return;
        var sh = from.copyTo(ss).setName(dst); ss.setActiveSheet(sh); ss.moveActiveSheet(1); // 새 해 탭을 맨 앞에
        var lr = Math.min(sh.getLastRow(), 800), lc = Math.min(sh.getLastColumn(), 80), rg = sh.getRange(1, 1, lr, lc);
        var plan = xsResetPlan_(/연차/.test(dst) ? 'leave' : kind, rg.getDisplayValues(), rg.getFormulas(), ny);
        for (var i = 0; i < plan.clear.length; i += 400) sh.getRangeList(plan.clear.slice(i, i + 400).map(function (x) { return sh.getRange(x[0] + 1, x[1] + 1).getA1Notation(); })).clearContent();
        plan.set.forEach(function (x) { sh.getRange(x[0] + 1, x[1] + 1).setValue(x[2]); });
        try { xsLogSheet_().appendRow([Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss'), kind, dst, '', '새 해 탭 자동 생성(' + src + ' 복사)', '', '', '자동']); } catch (e) {}
        done.push(kind + ':' + dst);
      } finally { lk.releaseLock(); }
    });
  });
  try { CacheService.getScriptCache().remove('offLeaves'); } catch (e) {}
  return done;
}
// 편집기에서 바로 만들어 보기(12월이면 날짜와 상관없이 다음 해 탭)
function xsNewYearNow() { console.log(xsNewYear_(true)); }
// 순수 계산(시트 접근 없음): 지난해 탭 값(v)·수식(f) → 비울 칸 [r,c] 와 새로 넣을 값 [r,c,값]
function xsResetPlan_(kind, v, f, ny) {
  var clear = [], set = [], lr = v.length, lc = v.reduce(function (m, r) { return Math.max(m, r.length); }, 0), cell = function (r, c) { return String((v[r] || [])[c] == null ? '' : v[r][c]).trim(); };
  var wipe = function (r, c) { if (!(f[r] || [])[c] && cell(r, c) !== '') clear.push([r, c]); };
  if (kind === 'leave') {
    for (var r = 0; r < lr; r++) for (var c = 0; c < lc; c++) { var t = cell(r, c); if (/20\d\d년/.test(t) && !(f[r] || [])[c]) set.push([r, c, t.replace(/20\d\d년/, ny + '년')]); }
    var hr = -1; for (var r2 = 0; r2 < lr && hr < 0; r2++) if (v[r2].some(function (x) { return String(x).trim() === '이름'; }) && v[r2].some(function (x) { return /남은/.test(x); })) hr = r2;
    if (hr < 0) return { clear: clear, set: set };
    var row = v[hr], ncs = []; row.forEach(function (x, c) { if (String(x).trim() === '이름') ncs.push(c); });
    ncs.forEach(function (nc, i) {
      var lim = i + 1 < ncs.length ? ncs[i + 1] : lc, h = {}; for (var c = nc; c < lim; c++) { var t = String(row[c]).trim(); if (t) h[t] = c; }
      var months = []; for (var mo = 1; mo <= 12; mo++) if (h[mo + '월'] != null) months.push(h[mo + '월']);
      var carry = h['이월'], left = Object.keys(h).filter(function (k) { return /남은/.test(k); }).map(function (k) { return h[k]; })[0];
      for (var r = hr + 1; r < lr; r++) {
        var nm = cell(r, nc); if (!nm) continue; if (/^[*※]/.test(nm) || /미만|근로/.test(nm)) break;
        [r, r + 1].forEach(function (rr) { months.forEach(function (c) { wipe(rr, c); }); if (carry != null) wipe(rr, carry); });
        if (carry != null && left != null && !(f[r] || [])[carry]) { var lv = cell(r, left).replace(/,/g, ''); if (lv !== '' && isFinite(+lv) && +lv !== 0) set.push([r, carry, +lv]); }
      }
    });
    return { clear: clear, set: set };
  }
  for (var r = 0; r < lr; r++) {
    var dc = [], days = 0;
    for (var c = 0; c < lc; c++) { var t = cell(r, c), m; if ((m = t.match(/^(\d{1,2})\/(\d{1,2})$/)) && +m[2] === dc.length + 1) { dc.push(c); days = +m[1]; } else if (/^\d{1,2}$/.test(t) && +t === dc.length + 1) dc.push(c); }
    if (dc.length < 28) continue;
    var label = v[r].slice(0, dc[0]).map(function (x) { return String(x).trim(); }).filter(String)[0] || '', mm = label.match(/(\d{1,2})\s*월/), mo = mm ? +mm[1] : days;
    if (!mo) continue;
    if (mm) for (var c2 = 0; c2 < dc[0]; c2++) { var lt = cell(r, c2); if (/20\d\d/.test(lt)) set.push([r, c2, lt.replace(/20\d\d/, String(ny))]); }
    if (kind === 'offsheet' && r > 0) { // 위 줄 주차 숫자: 그 달 일요일마다 1, 2, 3…
      var dim = new Date(ny, mo, 0).getDate(), k = 0; dc.forEach(function (c, i) { if (cell(r - 1, c) && !(f[r - 1] || [])[c]) clear.push([r - 1, c]); if (i < dim && new Date(ny, mo - 1, i + 1).getDay() === 0) set.push([r - 1, c, ++k]); });
    }
    for (var rr = r + 1; rr < lr; rr++) {
      var name = v[rr].slice(0, dc[0]).map(function (x) { return String(x).trim(); }).filter(String)[0] || '';
      if (!name) break;
      if (/^비고/.test(name)) { for (var c3 = 0; c3 < lc; c3++) if (/^비고/.test(cell(rr, c3)) && !(f[rr] || [])[c3]) set.push([rr, c3, '비고:']); continue; }
      dc.forEach(function (c) { wipe(rr, c); });
    }
  }
  return { clear: clear, set: set };
}

/* ---------- Meta 광고 자동 수집: 게재 중(ACTIVE) 광고의 소재 이미지를 Drive에 보관하고 원내 공지로 자동 등록한다.
   토큰·계정 ID는 스크립트 속성에만 둔다: META_ADS_TOKEN(시스템 사용자 토큰, ads_read), META_AD_ACCOUNT_ID(숫자만 넣어도 됨).
   선택: META_GRAPH_VERSION(기본 v24.0). 상태는 META_ADS_STATE(JSON), 이미지 폴더 ID는 META_ADS_FOLDER 에 저장한다.
   공지는 notice_() 의 권한·잔디 경로를 거치지 않고 notices 탭을 직접 고친다(트리거 전용). 설치·설정은 META-ADS-SETUP.md 참고.
   공지는 캠페인 단위로 1개만 만든다: 제목은 캠페인 이름, 본문에는 그 캠페인의 소재 이미지를 소재 키 기준으로 중복 없이 한 장씩 나열한다. 같은 소재가 두 캠페인에 걸치면 각 캠페인 공지에 모두 들어간다.
   공지의 국가 열은 캠페인 내 광고들의 타겟 국가를 합쳐 채운다: metaAdsCountry_() 가 app.js 의 NT_COUNTRIES 와 같은 표기로 바꾸고, 하나로 정해지지 않으면 비워 둔다.
   국가가 타겟으로 정해지지 않으면(반경 타겟 등) 캠페인 내 광고 문구의 언어로 보조 판정한다: metaAdsCopyCountry_() 가 가나→일본, 한글→한국, 한자만→중화권, 라틴 문자 위주→영어권으로 바꾸고, 문구 자체는 상태·공지 어디에도 남기지 않는다.
   공지의 기간 열은 캠페인 내 광고 일정(광고 세트 우선, 없으면 캠페인 일정)을 합쳐 가장 이른 시작 ~ 가장 늦은 종료로 채운다: 기존 공지와 같은 'YYYY-MM-DD' 텍스트 형식, 종료가 없으면 상시 열을 세운다.
   상태는 v2(캠페인 키 + 소재 파일 등록부) 구조다. 예전 소재 단위 상태(v 없음)는 첫 수집에서 캠페인 단위로 재편한다: 예전 공지는 전부 내리고, 소재 파일은 등록부로 이어받아 재다운로드하지 않는다. 캠페인 공지 ID는 캠페인 키로 정해져 있어(결정적) 재편이 겹쳐도 중복 공지가 생기지 않는다 ---------- */
function metaAdsProps_() { return PropertiesService.getScriptProperties(); }
function metaAdsAccountId_() { return String(metaAdsProps_().getProperty('META_AD_ACCOUNT_ID') || '').replace(/^act_/i, '').replace(/\D/g, ''); }
function metaAdsState_() {
  var s = {};
  try { s = JSON.parse(metaAdsProps_().getProperty('META_ADS_STATE') || '{}') || {}; } catch (e) { s = {}; }
  if (!s.ads || typeof s.ads !== 'object') s.ads = {}; // 예전(v1) 소재 단위 상태: 마이그레이션 때만 읽는다
  if (!s.camps || typeof s.camps !== 'object') s.camps = {};
  if (!s.creatives || typeof s.creatives !== 'object') s.creatives = {};
  return s;
}
function metaAdsFolder_() {
  var P = metaAdsProps_(), id = P.getProperty('META_ADS_FOLDER'), root = null;
  try { root = id ? DriveApp.getFolderById(id) : null; if (root && root.isTrashed()) root = null; } catch (e) { root = null; }
  if (!root) { root = DriveApp.createFolder('아르스킨 광고 소재'); P.setProperty('META_ADS_FOLDER', root.getId()); }
  return root;
}
function metaAdsRequest_(url, token) {
  var response = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  var data;
  try { data = JSON.parse(response.getContentText()); } catch (err) { throw new Error('Meta 응답을 읽지 못했습니다.'); }
  if (response.getResponseCode() >= 400 || data.error) {
    var code = data.error && data.error.code;
    throw new Error(code === 190 ? 'Meta 토큰이 만료되었거나 유효하지 않습니다.' : 'Meta 연결 실패' + (code ? ' (코드 ' + code + ')' : ''));
  }
  return data;
}
// notices 탭 직접 반영(트리거 전용): 같은 noticeId 행이 있으면 제자리에서 고치고, 없으면 새 행을 붙인다. 잔디 알림은 보내지 않는다.
function metaAdsNoticeUpsert_(noticeId, title, body, country, period) {
  var sh = noticeSheet_(), at = "'" + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm');
  var from = period && period.from ? "'" + period.from : '', to = period && period.to ? "'" + period.to : '', always = period && period.to ? '' : '1'; // 기간은 기존 공지와 같은 'YYYY-MM-DD' 텍스트, 종료가 없으면 상시
  var ids = sh.getRange(1, 1, sh.getLastRow(), 1).getDisplayValues().map(function (r) { return r[0]; }), i = ids.indexOf(noticeId);
  if (i >= 1) { sh.getRange(i + 1, 2).setValue(at); sh.getRange(i + 1, 4, 1, 2).setValues([["'" + title, "'" + body]]); sh.getRange(i + 1, 7, 1, 3).setValues([[from, to, country || '']]); sh.getRange(i + 1, 11).setValue(always); return noticeId; }
  sh.appendRow([noticeId, at, '광고 자동수집', "'" + title, "'" + body, '', from, to, country || '', '1', always]);
  return noticeId;
}
// 기간·국가·상시만 제자리에서 고친다(제목·본문이 그대로인 캠페인의 기간·국가 채우기/바로잡기 전용: 시각·제목·본문은 건드리지 않는다)
function metaAdsNoticeMeta_(noticeId, country, from, to) {
  if (!noticeId) return;
  var sh = noticeSheet_(); if (sh.getLastRow() < 2) return;
  var ids = sh.getRange(1, 1, sh.getLastRow(), 1).getDisplayValues().map(function (r) { return r[0]; }), i = ids.indexOf(noticeId);
  if (i >= 1) { sh.getRange(i + 1, 7, 1, 3).setValues([[from ? "'" + from : '', to ? "'" + to : '', country || '']]); sh.getRange(i + 1, 11).setValue(to ? '' : '1'); }
}
// 광고 세트 타겟 국가 코드 → 공지 국가 표기. 표기는 프런트(app.js)의 NT_COUNTRIES = ['한국', '일본', '중화권', '영어권', '기타'] 와 같은 값을 쓴다(필터가 문자열 일치로 비교).
// 타겟이 한 표기로만 모이면 그 표기, 여러 표기가 섞이거나 표기로 바꿀 수 없는 나라가 있으면 ''(비움 = 기존 동작)
var META_ADS_COUNTRY_ = { JP: '일본', KR: '한국', CN: '중화권', TW: '중화권', HK: '중화권', MO: '중화권', US: '영어권', GB: '영어권', AU: '영어권', CA: '영어권', NZ: '영어권', IE: '영어권' };
function metaAdsCountry_(ad) {
  var geo = ad && ad.adset && ad.adset.targeting && ad.adset.targeting.geo_locations;
  var codes = (geo && geo.countries) || [];
  if (!codes.length) return '';
  var cats = {};
  for (var i = 0; i < codes.length; i++) {
    var cat = META_ADS_COUNTRY_[String(codes[i]).toUpperCase()];
    if (!cat) return '';
    cats[cat] = true;
  }
  var keys = Object.keys(cats);
  return keys.length === 1 ? keys[0] : '';
}
// 광고 문구의 본문만 뽑는다: object_story_spec 의 link_data.message / video_data.message / photo_data.caption 중 있는 필드
function metaAdsCopyText_(creative) {
  var spec = (creative && creative.object_story_spec) || {};
  var ld = spec.link_data || {}, vd = spec.video_data || {}, pd = spec.photo_data || {};
  var parts = [];
  [ld.message, vd.message, pd.caption].forEach(function (t) { if (t) parts.push(String(t)); });
  return parts.join('\n');
}
// 광고 문구 언어 → 공지 국가 표기. 순서가 중요하다: 가나가 하나라도 있으면 일본(한자가 섞여 있어도), 한글이 있으면 한국, 한자만 있으면 중화권, 라틴 문자 위주면 영어권
function metaAdsLangCountry_(text) {
  var t = String(text || '');
  if (!t) return '';
  if (/[\u3040-\u30FF]/.test(t)) return '일본';
  if (/[\uAC00-\uD7A3]/.test(t)) return '한국';
  if (/[\u4E00-\u9FFF]/.test(t)) return '중화권';
  if (/[A-Za-z]/.test(t)) return '영어권';
  return '';
}
// 타겟으로 국가를 못 정한 그룹 전용 보조 판정: 그룹 광고들의 문구(object_story_spec)를 먼저 보고, 문구가 전혀 없을 때만 게시물 ID(effective_object_story_id)로 원본 게시물 문구를 그룹당 1회 조회한다. 판별에 쓴 문구는 어디에도 저장하지 않는다
function metaAdsCopyCountry_(group, token, version) {
  var storyId = '', hasCopy = false;
  for (var i = 0; i < group.ads.length; i++) {
    var creative = group.ads[i].creative || {};
    var text = metaAdsCopyText_(creative);
    if (text) { hasCopy = true; var c = metaAdsLangCountry_(text); if (c) return c; }
    if (!storyId && creative.effective_object_story_id) storyId = String(creative.effective_object_story_id);
  }
  if (hasCopy || !storyId) return '';
  try {
    var data = metaAdsRequest_('https://graph.facebook.com/' + version + '/' + encodeURIComponent(storyId) + '?fields=message', token);
    return metaAdsLangCountry_(String((data && data.message) || ''));
  } catch (e) { return ''; }
}
// 중복 판정 키: 크리에이티브 단위. creative id가 있으면 그 값, 없으면 원본 이미지 URL을 쓴다
function metaAdsKey_(creative, imageUrl) {
  return creative && creative.id ? 'c' + String(creative.id) : 'u' + String(imageUrl || '');
}
// 캠페인 ID가 없을 때 이름으로 안정적인 키를 만들기 위한 짧은 해시
function metaAdsHash_(s) {
  var h = 0; s = String(s || '');
  for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
  return String(Math.abs(h));
}
// Meta 일정(ISO 문자열) → 공지 기간 표기 'YYYY-MM-DD'(Asia/Seoul). 기존 공지의 period 처리와 같은 형식이다
function metaAdsDate_(iso) {
  if (!iso) return '';
  var d = new Date(iso);
  if (!isNaN(d.getTime())) return Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd');
  var m = String(iso).match(/^\d{4}-\d{2}-\d{2}/);
  return m ? m[0] : '';
}
// 광고 1건의 기간: 광고 세트 일정을 우선하고, 없으면 캠페인 일정을 쓴다
function metaAdsPeriodOf_(ad) {
  var a = (ad && ad.adset) || {}, c = (ad && ad.campaign) || {};
  return { from: metaAdsDate_(a.start_time || c.start_time), to: metaAdsDate_(a.end_time || c.stop_time) };
}
// 게재 중 광고를 캠페인 단위로 묶는다. 캠페인 안에서는 소재 키 기준으로 중복을 없애고, 대표 이미지가 없는 광고(동영상 등)는 지금처럼 건너뛴다
function metaAdsCampaignGroup_(ads) {
  var groups = {}, order = [], skipped = [];
  (ads || []).forEach(function (ad) {
    if (!ad || !ad.id) return;
    var creative = ad.creative || {}, imageUrl = String(creative.image_url || '');
    if (!imageUrl) { skipped.push(String(ad.name || '(이름 없는 광고)')); return; }
    var camp = ad.campaign || {}, cname = String(camp.name || '');
    var gkey = camp.id ? 'p' + String(camp.id) : 'n' + metaAdsHash_(cname);
    if (!groups[gkey]) { groups[gkey] = { key: gkey, name: cname, ads: [], creatives: {}, corder: [] }; order.push(gkey); }
    var g = groups[gkey];
    g.ads.push(ad);
    var ckey = metaAdsKey_(creative, imageUrl);
    if (!g.creatives[ckey]) { g.creatives[ckey] = { key: ckey, u: imageUrl }; g.corder.push(ckey); }
  });
  return { groups: groups, order: order, skipped: skipped };
}
// 캠페인 그룹의 공지 메타: 국가는 캠페인 내 광고들의 타겟이 한 표기로 모일 때만, 기간은 가장 이른 시작 ~ 가장 늦은 종료(종료 없는 광고가 하나라도 있으면 상시)
function metaAdsCampaignMeta_(group) {
  var countries = {}, from = '', to = '', openEnd = false;
  group.ads.forEach(function (ad) {
    var c = metaAdsCountry_(ad); if (c) countries[c] = true;
    var per = metaAdsPeriodOf_(ad);
    if (per.from && (!from || per.from < from)) from = per.from;
    if (!per.to) openEnd = true; else if (!to || per.to > to) to = per.to;
  });
  var ckeys = Object.keys(countries);
  return { country: ckeys.length === 1 ? ckeys[0] : '', csrc: ckeys.length === 1 ? 't' : '', from: from, to: openEnd ? '' : to }; // csrc: 국가 결정 출처 표식('t'=타겟팅, 'x'=문구 판별). 상태에만 짧게 남긴다
}
// 캠페인 공지 본문: 소재 이미지를 한 장씩 이미지 줄로 나열하고(첫 이미지가 이벤트 카드 썸네일이 된다), 아래에 게재 중 안내 줄을 붙인다
function metaAdsCampaignBody_(imgs) {
  var lines = (imgs || []).map(function (im) { return '![광고 소재](https://drive.google.com/thumbnail?id=' + im.f + '&sz=w1200)'; });
  lines.push('현재 게재 중인 캠페인입니다.');
  return lines.join('\n');
}
// 예전 소재 단위 상태(v1)를 마이그레이션용으로 색인한다: 내릴 공지 ID 전부(중복 제거)와, 재다운로드 없이 이어 쓸 소재 파일(소재 키 → 파일 ID·원본 URL)
function metaAdsLegacyIndex_(adsState) {
  var notices = [], seen = {}, reuse = {};
  Object.keys(adsState || {}).forEach(function (k) {
    var r = adsState[k]; if (!r) return;
    if (r.n && !seen[r.n]) { seen[r.n] = true; notices.push(String(r.n)); }
    if (r.f && r.u) { var ck = r.k || ('u' + String(r.u)); if (!reuse[ck]) reuse[ck] = { f: String(r.f), u: String(r.u) }; }
  });
  return { notices: notices, reuse: reuse };
}
function metaAdsNoticeDelete_(noticeId) {
  var sh = noticeSheet_(); if (sh.getLastRow() < 2) return;
  var ids = sh.getRange(1, 1, sh.getLastRow(), 1).getDisplayValues().map(function (r) { return r[0]; }), i = ids.indexOf(noticeId);
  if (i >= 1) sh.deleteRow(i + 1);
}
function metaAdsTrashFile_(fileId) { if (!fileId) return; try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e) {} }
function metaAdsStatus_() { // GET action=metaAds 용 읽기 전용 상태. 토큰·계정 ID 값은 돌려주지 않는다.
  var state = metaAdsState_();
  return { configured: !!(metaAdsProps_().getProperty('META_ADS_TOKEN') && metaAdsAccountId_()), campaigns: Object.keys(state.camps || {}).length, lastRun: state.lastRun || '', summary: state.summary || '' };
}
function metaAdsSync_() {
  var props = metaAdsProps_(), state = metaAdsState_();
  var finish = function (configured, summary) {
    state.lastRun = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
    state.summary = summary;
    // 스크립트 속성 1개 값 크기 제한(약 9KB)에 걸리지 않게 오래된 캠페인부터 덜어낸다. 공지 ID가 캠페인 키로 정해져 있어 기록을 덜어내도 다음 수집에서 같은 공지를 제자리 갱신할 뿐 중복이 생기지 않는다
    if (JSON.stringify(state).length > 8500) {
      var cks = Object.keys(state.camps || {});
      if (cks.length > 45) {
        cks.sort(function (a, b) { return (state.camps[b].s || 0) - (state.camps[a].s || 0); });
        var keepC = {}, usedCr = {};
        cks.slice(0, 45).forEach(function (k) { keepC[k] = state.camps[k]; (keepC[k].imgs || []).forEach(function (im) { usedCr[im.k] = true; }); });
        state.camps = keepC;
        var keepR = {}; Object.keys(state.creatives || {}).forEach(function (k) { if (usedCr[k]) keepR[k] = state.creatives[k]; });
        state.creatives = keepR;
      }
    }
    try { props.setProperty('META_ADS_STATE', JSON.stringify(state)); } catch (e) { console.error('metaAdsState', e); }
    return { configured: configured, summary: summary };
  };
  var token = String(props.getProperty('META_ADS_TOKEN') || '').trim(), acct = metaAdsAccountId_();
  if (!token || !acct) return finish(false, '설정 필요: 스크립트 속성에 META_ADS_TOKEN 과 META_AD_ACCOUNT_ID 를 넣어 주세요.');
  var version = String(props.getProperty('META_GRAPH_VERSION') || 'v24.0');
  if (!/^v\d+\.\d+$/.test(version)) return finish(true, '설정 오류: META_GRAPH_VERSION 형식을 확인해 주세요. (예: v24.0)');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { configured: true, summary: '다른 수집이 진행 중이라 이번 차례는 건너뜁니다.' };
  try {
    var fields = 'id,name,effective_status,campaign{id,name,start_time,stop_time},adset{id,targeting,start_time,end_time},creative{id,image_url,thumbnail_url,object_story_spec,effective_object_story_id}';
    var url = 'https://graph.facebook.com/' + version + '/act_' + acct + '/ads?fields=' + encodeURIComponent(fields) + '&effective_status=' + encodeURIComponent('["ACTIVE"]') + '&limit=100';
    var ads = [], pages = 0;
    while (url && pages < 3) { var batch = metaAdsRequest_(url, token); ads = ads.concat(batch.data || []); url = (batch.paging && batch.paging.next) || ''; pages++; }
    var grouped = metaAdsCampaignGroup_(ads), nowMs = Date.now();
    // 상태 버전이 다르면 예전 소재 단위 상태를 색인해 캠페인 단위로 재편한다(예전 공지는 아래에서 전부 내리고, 소재 파일은 등록부로 이어받는다)
    var migrating = state.v !== 2;
    var legacy = migrating ? metaAdsLegacyIndex_(state.ads) : { notices: [], reuse: {} };
    var prevCamps = migrating ? {} : (state.camps || {});
    var registry = migrating ? legacy.reuse : (state.creatives || {});
    // 이번 수집에서 쓸 소재 파일을 먼저 확정한다: 등록부에 같은 원본 URL이 있으면 재사용하고, 바뀐 소재만 새로 받는다
    var wanted = {}; // 소재 키 → { u: 원본 이미지 URL, name: 대표 광고 이름 }
    grouped.order.forEach(function (gk) {
      var g = grouped.groups[gk];
      g.corder.forEach(function (ck) { if (!wanted[ck]) wanted[ck] = { u: g.creatives[ck].u, name: String((g.ads[0] && g.ads[0].name) || '(이름 없는 광고)') }; });
    });
    var newRegistry = {}, keptFiles = {}, skipped = grouped.skipped.slice();
    // 보관 처리한 자동수집 공지는 덮어쓰거나 지우지 않고, 그 이미지도 유지한다.
    var archivedIds = Object.create(null);
    noticeList_(true).forEach(function (x) {
      if (x.by !== '광고 자동수집') return;
      archivedIds[x.id] = true;
      var re = /https:\/\/drive\.google\.com\/thumbnail\?id=([\w-]+)/g, match;
      while ((match = re.exec(x.body || ''))) keptFiles[match[1]] = true;
    });
    Object.keys(wanted).forEach(function (ck) {
      var u = wanted[ck].u, reg = registry[ck];
      if (reg && reg.f && reg.u === u) { newRegistry[ck] = { f: reg.f, u: u, s: nowMs }; keptFiles[reg.f] = true; return; }
      var res = UrlFetchApp.fetch(u, { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) {
        skipped.push(wanted[ck].name + ' (이미지 받기 실패 ' + res.getResponseCode() + ')');
        if (reg && reg.f) { newRegistry[ck] = { f: reg.f, u: reg.u, s: reg.s || nowMs }; keptFiles[reg.f] = true; } // 예전 파일이라도 있으면 일단 유지하고 다음 수집에서 다시 받는다
        return;
      }
      var blob = res.getBlob(), ct = String(blob.getContentType() || '');
      var ext = /png/i.test(ct) ? '.png' : /webp/i.test(ct) ? '.webp' : /gif/i.test(ct) ? '.gif' : '.jpg';
      blob.setName('ad_' + (ck.charAt(0) === 'c' ? ck.slice(1) : 'h' + metaAdsHash_(ck)) + ext);
      var file = metaAdsFolder_().createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      newRegistry[ck] = { f: file.getId(), u: u, s: nowMs };
      keptFiles[file.getId()] = true;
    });
    // 캠페인별로 공지 1개를 반영한다
    var newCamps = {}, created = 0, changed = 0, metaFixed = 0;
    grouped.order.forEach(function (gk) {
      var g = grouped.groups[gk], meta = metaAdsCampaignMeta_(g);
      if (!meta.country) { var cc = metaAdsCopyCountry_(g, token, version); if (cc) { meta.country = cc; meta.csrc = 'x'; } } // 타겟으로 못 정한 캠페인만 문구 언어로 보조 판정
      var imgs = [];
      g.corder.forEach(function (ck) { var r = newRegistry[ck]; if (r && r.f) imgs.push({ k: ck, f: r.f }); });
      var prev = prevCamps[gk] || null;
      if (!imgs.length) { // 쓸 수 있는 소재 이미지가 하나도 없으면 공지를 만들지 않는다. 기존 공지가 있으면 그대로 둔다
        if (prev) { prev.s = nowMs; newCamps[gk] = prev; (prev.imgs || []).forEach(function (im) { keptFiles[im.f] = true; }); }
        else skipped.push((g.name || '(이름 없는 캠페인)') + ' (소재 이미지 없음)');
        return;
      }
      var title = String(g.name || '(이름 없는 캠페인)').slice(0, 80);
      var noticeId = 'm' + gk; // 캠페인 키로 정해지는 ID: 재실행·재편이 겹쳐도 같은 행을 제자리 갱신한다
      var rec = { n: noticeId, t: title, c: meta.country, cs: meta.csrc || '', b: meta.from, e: meta.to, imgs: imgs, s: nowMs };
      if (archivedIds[noticeId]) return; // 복원하기 전에는 기존 공지와 소재를 그대로 둔다
      if (!prev) { metaAdsNoticeUpsert_(noticeId, title, metaAdsCampaignBody_(imgs), meta.country, { from: meta.from, to: meta.to }); created++; }
      else if (prev.t !== title || JSON.stringify(prev.imgs || []) !== JSON.stringify(imgs)) { metaAdsNoticeUpsert_(noticeId, title, metaAdsCampaignBody_(imgs), meta.country, { from: meta.from, to: meta.to }); changed++; }
      else if ((prev.c || '') !== meta.country || (prev.b || '') !== meta.from || (prev.e || '') !== meta.to) { metaAdsNoticeMeta_(noticeId, meta.country, meta.from, meta.to); metaFixed++; }
      newCamps[gk] = rec;
    });
    // 더 이상 게재 중이 아닌 캠페인은 공지를 정리한다
    var removed = 0;
    Object.keys(prevCamps).forEach(function (gk) {
      if (newCamps[gk]) return;
      var pv = prevCamps[gk];
      if (pv && pv.n && !archivedIds[pv.n]) metaAdsNoticeDelete_(pv.n);
      removed++;
    });
    // 마이그레이션: 예전 소재 단위 공지는 캠페인 공지와 ID 체계가 달라 전부 내려야 중복이 남지 않는다
    var migrated = 0;
    if (migrating) legacy.notices.forEach(function (nid) { if (!archivedIds[nid]) { metaAdsNoticeDelete_(nid); migrated++; } });
    // 이번 수집에서 쓰지 않는 예전 소재 파일은 휴지통으로(캠페인 공지가 참조하는 파일은 keptFiles 로 보호한다)
    Object.keys(registry).forEach(function (ck) { var r = registry[ck]; if (r && r.f && !keptFiles[r.f]) metaAdsTrashFile_(r.f); });
    state.v = 2;
    state.camps = newCamps;
    state.creatives = newRegistry;
    delete state.ads;
    SpreadsheetApp.flush();
    return finish(true, '게재 중 캠페인 ' + grouped.order.length + '개(광고 ' + ads.length + '건) 중 신규 ' + created + '건, 변경 ' + changed + '건 반영, 종료 ' + removed + '건 정리' + (migrated ? ', 기존 소재 공지 ' + migrated + '건을 캠페인 단위로 재편' : '') + (metaFixed ? ', 기간·국가 갱신 ' + metaFixed + '건' : '') + (skipped.length ? ', 건너뜀: ' + skipped.join(' / ') : ''));
  } catch (err) { return finish(true, '오류: ' + err.message); }
  finally { lock.releaseLock(); }
}
function metaAdsSyncNow() { return metaAdsSync_(); }
// Apps Script에서 한 번 직접 실행: 권한 승인 + 30분 간격 자동 수집 트리거 설치.
function installMetaAdsSync() {
  var result = metaAdsSync_();
  if (!result.configured) throw new Error('프로젝트 설정 → 스크립트 속성에 META_ADS_TOKEN 과 META_AD_ACCOUNT_ID 를 먼저 입력해 주세요.');
  ScriptApp.getProjectTriggers().forEach(function (trigger) { if (trigger.getHandlerFunction() === 'metaAdsSyncNow') ScriptApp.deleteTrigger(trigger); });
  ScriptApp.newTrigger('metaAdsSyncNow').timeBased().everyMinutes(30).create();
  return result;
}
