// Apps Script 웹앱 URL. 접근은 사람별 접속 코드로만 확인한다(코드는 저장소에 두지 않음).
window.CONFIG = {
  // Supabase 실시간 신호(공개 키만, 비밀 키는 Apps Script 스크립트 속성에). 비워 두면 실시간 없이 기존처럼 1분마다 갱신
  SUPABASE_URL: 'https://igzwswoudjtqpseyfzda.supabase.co',
  SUPABASE_ANON: 'sb_publishable_y2oYsRGe-zUhpDttDy0D2Q_r9QoODe8', // publishable(공개) 키
  API_URL: 'https://script.google.com/macros/s/AKfycbyqCKoqdbT29femqUvt7jdXy1HFBHsjOheofcmslu17-kAmPp7NTCo4silq0uzLG567XA/exec',
  // 일간보고서 하위 메뉴 순서. sheet 가 비어 있으면 "시트 연결 대기"로 표시.
  // 시트 ID 는 apps-script/Code.gs 의 REPORT_SHEETS 에도 같은 이름으로 넣어야 한다.
  // name 은 시트·접속코드와 연결된 내부 이름(바꾸지 않음), label 은 화면에 보이는 이름, color 는 인쇄 제목줄 색(흰 글자)
  PEOPLE: [
    { name: '박선희', label: '써니', color: '#191f28', sheet: '1uQzBVCdV0h840CFLDAbAXP2riNBSM7iuw0MjmdGgrtQ' },
    { name: '전성환', label: '미스타전', color: '#1b64da', sheet: '1wx4ttcTh2Wro7xjFLIss6wcEqkAWouM1FYYnuiGIltw' },
    { name: '양욱정', label: '쩡이', color: '#0a7a4a', sheet: '1h4kk5Q8EIOrm8T9Gfsb5dSa-xuw6o7usf_K0vLKR1SQ' },
    { name: '원장님', label: '원장님 워크시트', color: '#5b3cc4', sheet: '1P3QPPH6vb7ZuEfiZ0F2UeZxppuGFnlkAZoLWlTpvdnM', director: true }, // 월~토
  ],
  DEFAULT_PERSON: '전성환',
  REELS_OWNER: '전성환',
  JANDI_URL: 'https://www.jandi.com/', // 사이드바 '잔디' 버튼 주소. 팀 주소(예: https://팀이름.jandi.com)로 바꾸면 바로 팀으로 열림 // 릴스 업무 담당(원장님 숙제 촬영 완료가 이 사람 릴스 행에 반영)
  DAYS: 5,            // 당일 기준 보여줄 근무일 수
  TIMELINE: [7, 22],  // 타임라인 시작/끝 시각
};
