/* ===========================================================
   나의 여가 — 계획하GO! (나의 여가 계획하기)
   한 화면에 한 가지 질문만 보여 주고, 활동·사람·장소를 **세 개씩** 보여 줍니다.
   =========================================================== */
(function () {
  var App = window.App, React = window.React, html = App.html, C = App.C;
  var useState = React.useState, useEffect = React.useEffect;

  var PAGE_SIZE = App.PAGE_SIZE;   /* 공용 규칙 — common.js (2026-08-26) */

  /* 쪽 넘김은 **공용**입니다 — common.js 의 App.arrowPager.
     ⛔ 여기에 다시 만들지 마세요. 일기와 모양이 어긋납니다. */
  function arrowPager(page, count, go, what) {
    return App.arrowPager(page, count, go, what);
  }

  /* 시간대 선택지 — `아침 · 낮 · 저녁`.
     ★ 예전에는 `오전 · 오후` 였습니다. '오전' 은 학생에게 추상적이어서,
       해가 어디 있는지로 알 수 있는 말로 바꿨습니다.
       `id` 는 저장되는 값이고 `name` 은 화면에 보이는 말이며,
       그림 파일 이름도 `name` 을 그대로 씁니다 (`images/시간/낮.png`).
     ※ 예전 기록의 `am` · `pm` 은 `App.timeWord` 가 아침 · 낮으로 읽어 줍니다. */
  var TIMES = [
    { id: 'morning', name: '아침', icon: 'sun' },
    { id: 'day',     name: '낮',   icon: 'sun' },
    { id: 'evening', name: '저녁', icon: 'clock' }
  ];

  /* ★ 계획 그림 줄 — **계획표와 학습지가 같은 것을 씁니다** (2026-09-01).
       계획표 윗줄(sheet-pics)과 1단계 오려 붙이기 학습지가 **같은 그림 · 같은
       차례**라야, 학생이 위를 보고 아래에 붙일 수 있습니다.
     ⛔ 두 곳에 따로 만들지 마세요 — 언젠가 그림이나 차례가 어긋납니다.
     차례 : 언제 → (시간대) → 누구와 → 어디에서 → 무엇을
     ⚠ 날짜 그림은 `8월 20일` 이 아니라 **`오늘`·`내일`** 로 찾아야 합니다.
       images/시간/ 의 파일 이름이 그렇습니다. 날짜로 찾으면 그림이 없어
       달력 아이콘으로 떨어지는데, 학생은 방금 `내일` 그림을 골랐으므로
       계획표에서 그림이 바뀐 것처럼 보입니다.
     ▸ App.dayWord 는 문장(App.whenPhrase)이 쓰는 것과 **같은 함수**라,
       그림과 문장이 늘 같은 말을 씁니다. */
  function planPics(plan, student) {
    var out = [];
    if (!plan) return out;
    var a = App.act(plan.activityId);
    var whoIds = (plan.partnerIds && plan.partnerIds.length)
      ? plan.partnerIds : (plan.partnerId ? [plan.partnerId] : []);
    /* ⚠ 딱지 이름은 **칸마다 달라야** 합니다. 날짜와 시간대를 둘 다 「언제」로
         적었더니 빈 칸 두 개에 같은 말이 나란히 붙어 어느 칸에 무엇을 붙일지
         알 수 없었습니다 (2026-09-01 첫 판). 「날짜 · 시간」으로 가릅니다.
       ▸ 계획표 표(무엇을 · 누구와 · 언제 · 어디에서)는 그대로 둡니다 —
         거기는 읽는 표이고, 여기는 **붙일 자리를 가리키는 단서**입니다. */
    if (plan.date) {
      var dayW = App.dayWord(plan.date);
      out.push({ key: 'date', kind: '날짜', label: dayW || App.fmtDateShort(plan.date),
        art: dayW
          ? html`<${C.PickArt} kind="when" word=${dayW} iconKey="calendar" />`
          : html`<${C.PickArt} kind="when" word="날짜 고르기" iconKey="calendar" />` });
    }
    if (App.timeWord(plan.time)) out.push({ key: 'time', kind: '시간', label: App.timeWord(plan.time),
      art: html`<${C.PickArt} kind="when" word=${App.timeWord(plan.time)} iconKey="clock" />` });
    whoIds.map(App.partner).filter(Boolean).forEach(function (pt) {
      out.push({ key: 'who-' + pt.id, kind: '누구와', label: pt.name,
        art: html`<${C.PartnerArt} partner=${pt} student=${student} />` });
    });
    if (plan.place) out.push({ key: 'place', kind: '어디에서', label: plan.place,
      art: html`<${C.PickArt} kind="place" word=${plan.place} iconKey="map" />` });
    if (a) out.push({ key: 'act', kind: '무엇을', label: a.name,
      art: html`<${C.ActivityArt} activity=${a} />` });
    return out;
  }

  /* ------------------------- 그림 중심 계획표 ------------------------- */
  C.PlanSheet = function (p) {
    var plan = p.plan;
    var a = App.act(plan.activityId);
    /* 함께하는 사람은 **여러 명**일 수 있습니다 (`partnerIds`).
       예전 기록은 `partnerId` 하나뿐이라 그것도 함께 읽습니다. */
    var whoIds = (plan.partnerIds && plan.partnerIds.length)
      ? plan.partnerIds : (plan.partnerId ? [plan.partnerId] : []);
    var whoList = whoIds.map(App.partner).filter(Boolean);
    var student = p.student;
    /* ★ 짜임새를 바꿨습니다.
         예전에는 활동 그림이 **제목 옆 오른쪽 위에 조그맣게** 붙어 있었습니다.
         제목을 가리고, 그림이 너무 작아서 무슨 활동인지 알아보기 어려웠습니다.
         이제는 제목 → 문장(가운데) → 아래를 **표(왼쪽) + 큰 그림(오른쪽)** 으로
         나눕니다. 표 오른쪽이 비어 있던 자리에 그림이 큼직하게 들어갑니다. */
    var rows = html`<div class="rows">
      <div class="row"><span class="k">무엇을</span><b>${a ? a.name : '-'}</b></div>
      <div class="row"><span class="k">누구와</span><b>${
        whoList.length ? whoList.map(function (x) { return x.name; }).join(', ') : '-'}</b></div>
      <div class="row"><span class="k">언제</span><b>${App.fmtDateLong(plan.date)}${
        App.timeWord(plan.time) ? ' ' + App.timeWord(plan.time) : ''}</b></div>
      ${plan.place ? html`<div class="row"><span class="k">어디에서</span><b>${plan.place}</b></div>` : null}
      <!-- ★ 준비물 줄은 **자세한 계획일 때만** 나옵니다 (2026-08-30 · 선생님 말씀 —
             「1단계 학생인데 준비물 선택 안 했는데도 준비물 줄이 뜨면서 준비물이
              없다고 나와 … 음악 듣는데 준비물이 없다는 건 말이 안 됨」).
           ⛔ **묻지 않은 것을 답한 것처럼 적지 않습니다.** 쉬운 계획은 준비물을
              아예 묻지 않는데(무엇 → 누구와 → 언제 → 어디에서 → 확인),
              계획표에는 늘 준비물 줄이 나와 「준비물이 없어요」로 단정했습니다.
              학생은 고른 적이 없고, 물어봤다면 무언가 골랐을 것입니다.
           ▸ 쉬운 계획의 뜻이 본래 **시간 · 준비물 · 메모를 빼는 것**이므로
             (선생님 설정 4번), 줄을 감추는 편이 그 뜻과도 맞습니다.
           ⚠ 예전 기록에는 level 값이 없을 수 있어 그때는 **보여 줍니다** —
             이미 골라 둔 준비물이 소리 없이 사라지면 더 놀랍니다. -->
      ${plan.level !== 'easy'
        ? ((plan.supplies && plan.supplies.length)
            ? html`<div class="row"><span class="k">준비물</span>
                <span class="wrap">${plan.supplies.map(function (s, i) {
                  return html`<span key=${i} class="chip">${s}</span>`; })}</span></div>`
            : html`<div class="row"><span class="k">준비물</span><b>준비물이 없어요</b></div>`)
        : null}
      ${plan.memo ? html`<div class="row"><span class="k">메모</span><b>${plan.memo}</b></div>` : null}
    </div>`;

    /* ★ 1단계는 **그림과 문장을 함께** 냅니다 (인쇄해도 그대로).
         아직 글을 읽기 어려운 학생은 그림 차례만 보고도 계획을 읽습니다.
         2·3단계는 문장만 냅니다 — 글로 읽을 수 있으니까요. */
    var lv = (student && student.diaryLevel) || 1;
    var pics = (lv === 1) ? planPics(plan, student) : [];

    /* ★ 1단계 계획표에는 `sheet-l1` 을 붙입니다 (2026-09-04 · 선생님 말씀 —
         「2단계는 노란 바탕의 문장 글자가 조금 크게 보였는데 1단계는 작게
          보인다 … 1단계에서도 크게 나올 수 있을 만큼은 크게」).
       까닭 : 1단계에는 위에 **그림 줄**이 한 줄 더 들어갑니다. 계획표 전체가
       남는 높이에 맞춰 한꺼번에 줄어드는데(C.GrowToFit), 그림 줄이 높이를
       먹은 만큼 **문장까지 함께** 작아졌습니다. 2단계는 그림 줄이 없어서
       같은 글자가 커 보였던 것입니다.
     ▸ 그래서 1단계에서만 문장 글자를 한 단 키우고, 좌우 여백을 줄여
       (14% → 10%) 늘어난 글자가 들어갈 자리를 냅니다. css 의 `.sheet-l1` 을
       보세요. */
    return html`<div class=${'sheet' + (pics.length ? ' sheet-l1' : '')}>
      <div class="sheet-title">오늘의 여가 계획표</div>
      ${pics.length ? html`<div class="sheet-pics"
        aria-label=${'계획 그림 : ' + pics.map(function (x) { return x.label; }).join(', ')}>
        ${pics.map(function (it, i) {
          return html`<${React.Fragment} key=${it.key}>
            ${i > 0 && html`<span class="sheet-pics-sep" aria-hidden="true">›</span>`}
            <span class="sheet-pics-item" role="img" aria-label=${it.label}>${it.art}</span>
          <//>`;
        })}
      </div>` : null}
      <!-- ★ 문장을 **구(句)마다 묶어** 놓습니다 (2026-08-28 · 선생님 말씀 —
             「이렇게 깔끔하게 구와 어절이 끊어지게 표시되게 나오면 좋겠어」).
             그냥 한 덩어리로 두면 자리가 모자랄 때 아무 데서나 끊겨,
             「친구와 / 함께」 나 「할 / 거예요.」 처럼 한 구가 두 줄로
             갈라졌습니다.
           ▸ 묶음 하나가 통째로 다음 줄로 넘어가므로 **구 사이에서만** 끊깁니다.
           ⛔ 글자에 줄바꿈 없는 빈칸을 끼워 넣는 식으로 하지 마세요 —
              읽어주기·원고지·검색이 모두 그 글자에 걸립니다.
           ⛔ 이 주석 안에 백틱 금지 (인수인계 2-3). -->
      <div class="sentence sentence-center" style=${{ marginTop: '.6rem' }}>
        ${App.sentences.planParts(plan).map(function (t, i) {
          return html`<${React.Fragment} key=${i}>${i > 0 && ' '}<span class="ph">${t}</span><//>`;
        })}</div>
      <!-- ★ 오른쪽 활동 그림은 **위 그림 줄이 있을 때 빼 둡니다**
             (2026-08-26 · 선생님 말씀 — 「이제 그림이 커져서 아래에
              활동그림이 안들어가도 될 것 같아」).
             위 「sheet-pics」 에 같은 활동 그림이 이미 크게 나와 있어서,
             아래에 또 두면 한 장에 같은 그림이 두 번 나옵니다.
           ⚠ 2·3단계는 위 그림 줄이 **없습니다**(그림은 1단계에만 냅니다).
             그래서 그때는 오른쪽 그림을 그대로 둡니다 — 아예 없애면
             2·3단계 계획표에 그림이 한 장도 없게 됩니다. -->
      <div class="sheet-body">
        ${rows}
        ${!pics.length && html`<div class="sheet-art"><${C.ActivityArt} activity=${a} /></div>`}
      </div>
    </div>`;
  };

  /* ==================== 계획표 학습지 (인쇄할 때만) ====================
     ★ 선생님 말씀 (2026-08-26) : 「인쇄하면 계획표 아래에 쓰기 칸을 두어
       학습자료로도 쓸 수 있게」. 계획표를 뽑으면 **그 아래 반쪽**이 늘
       비어 있었는데, 그 자리를 쓰기 칸으로 씁니다.

     단계마다 하는 일이 다릅니다 — 일기의 인쇄 모양과 같은 결입니다.
       1단계  여가 계획표 따라 쓰기        흐린 글자를 따라 씁니다
       2단계  여가 계획표 빠진 낱말 찾아 쓰기  시간·장소·활동만 빈칸
       3단계  여가 계획표 다시 스스로 쓰기   빈 줄에 스스로 씁니다

     ▸ 화면에는 안 나옵니다 — 인쇄할 것만 담는 `#print-root` 안에 들어가고,
       그 칸은 화면에서 `display:none` 입니다 (app.css 1488줄).
       ⛔ 화면 어딘가에 이 학습지를 또 그리지 마세요. 계획을 다 세운 학생에게
          같은 문장을 두 번 보여 주면 무엇을 하라는 것인지 흐려집니다.
     ⛔ 빈칸은 **시간 · 장소 · 활동** 셋만입니다. 「누구와」는 뒤에 오는
        조사가 `와/과` 로 갈려서, 빈칸으로 두면 학생이 무엇을 쓰든 조사가
        틀리게 됩니다 (선생님 말씀 — 「조사의 영향을 받지 않음」). */
  C.PlanWorksheet = function (p) {
    var plan = p.plan;
    if (!plan) return null;
    var lv = (p.student && p.student.diaryLevel) || 1;
    var a = App.act(plan.activityId);
    var say = App.sentences.plan(plan);

    /* 제목은 짧게 (2026-08-26 · 선생님 말씀 — 「여가 계획표 따라쓰기 → 따라 쓰기」).
       바로 위에 「오늘의 여가 계획표」가 이미 적혀 있어서, 다시 붙이면
       같은 말이 두 번입니다. **하는 일만** 적습니다. */
    /* ★★ **1단계는 「그림 오려 붙이기」입니다** (2026-09-01 · 선생님 말씀 —
         「1단계 친구와 여가 계획표를 작성하니 글을 잘 쓰기 어려운 친구들에게도
          이건 어려운 버전이더라구. 그냥 위의 그림을 순서대로 붙일 수 있게
          아래 칸에 붙일 공간을 주고 오려서 그 공간에 그림 순서대로 계획을
          나열해 보는 걸 만들어 보는 건 어때?」).
       예전에는 1단계도 **따라 쓰기**(흐린 글자 덧쓰기)였습니다. 그런데
       1단계는 아직 글씨를 쓰기 어려운 학생이라, 덧쓰기 자체가 벽이었습니다.
       ▸ 이제 아래 반쪽은 **빈 칸에 그림을 오려 붙이는 판**입니다.
         손으로 붙이는 일이라 글씨를 못 써도 계획을 제 손으로 한 번 더 세웁니다.
       ▸ **위 계획표의 그림 줄이 곧 답지**입니다 — 보고 맞춰 붙입니다.
         「너무 쉬워지지 않을까」가 아니라, 단서는 빼지 않고 주는 것이
         이 앱의 방식입니다.
       ⛔ 오리는 그림을 위 계획표에서 오리게 하지 마세요 — 계획표가 못 쓰게
          됩니다. 아래 「오리는 곳」에 **같은 그림을 한 벌 더** 냅니다. */
    /* ★ **두 가지 가운데 골라 뽑습니다** (2026-09-01 · 선생님 말씀 —
         「예전에 있던 따라 쓰기도 계획표 인쇄하기를 두 개로 갈라서 하나는
          따라 쓰기 하나는 그림 나열하기로 두 개로 해 줘, 선택하게」).
         `mode` 가 `cut` 이면 **그림 오려 붙이기**, 아니면 그 단계의 쓰기 학습지
         (1단계 따라 쓰기 · 2단계 빠진 낱말 · 3단계 나만의 문장)입니다.
       ▸ 그림 나열은 **어느 단계에서나** 뽑을 수 있습니다 — 글씨가 힘든 날에는
         2·3단계 학생도 그림으로 계획을 세워 볼 수 있어야 합니다. */
    var cut = (p.mode === 'cut');
    var TITLE = { 1: '따라 쓰기',
                  2: '빠진 낱말 찾아 쓰기',
                  /* 「다시 스스로 쓰기」는 말이 어색해서 바꿨습니다
                     (2026-08-26 · 선생님 말씀). 3단계는 틀 없이 제 말로
                     쓰는 단계이므로 그 뜻을 그대로 적습니다. */
                  3: '나만의 문장으로 다시 쓰기' };
    var CUT_TITLE = '그림을 오려 순서대로 붙여요';

    /* 2단계 — 문장을 토막으로 나누고 셋만 빈칸으로 둡니다.
       ⛔ 글자를 잘라 내지 말고 **토막을 이어 붙여** 만듭니다. 잘라 내면
          조사가 함께 사라져 문장이 어그러집니다. */
    function blanks() {
      var when = App.whenPhrase(plan.date, plan.time);         // 오늘 낮에
      var pp = App.partnerPhrase(plan.partnerId, plan.partnerIds);
      /* ⛔ `a.planText`(슬라임 놀이를 할 거예요)를 통째로 빈칸에 넣지 마세요 —
            빈칸이 한 줄을 다 먹고, 학생이 서술어까지 옮겨 적어야 합니다.
         ▸ `App.frameWord` 는 **낱말만**(슬라임 놀이) 돌려줍니다.
           조사와 「할 거예요」는 빈칸 **밖에** 찍습니다 (계획하기 2단계
           문장 틀 planBlankLine 과 같은 방식). */
      var actWord = a ? App.frameWord(a) : '여가활동';
      var parts = [];
      parts.push({ t: '나는' });
      if (when) parts.push({ t: when, blank: true });           // 시간
      if (pp) parts.push({ t: pp });                            // 누구와 — 조사 때문에 그대로
      /* `tight` = 앞엣것에 **붙여** 찍습니다. 조사는 띄면 안 됩니다
         (「빈칸 에서」가 아니라 「빈칸에서」). */
      if (plan.place) { parts.push({ t: plan.place, blank: true }); parts.push({ t: '에서', tight: true }); }
      parts.push({ t: actWord, blank: true });                  // 활동
      /* App.josa 는 「낱말+조사」를 함께 돌려주므로, 낱말 길이만큼 잘라
         **조사만** 남깁니다 (빈칸 뒤에 붙일 것이라서입니다). */
      var jo2 = App.josa(actWord, '을/를').slice(actWord.length);
      parts.push({ t: jo2 + ' 할 거예요.', tight: true });
      return parts;
    }

    return html`<div class=${'ws' + (cut ? ' ws-cutpaste' : '')}>
      <div class="ws-title">${cut ? CUT_TITLE : (TITLE[lv] || TITLE[1])}</div>
      ${cut
        /* 그림 나열 — 붙일 빈 칸 줄 + 그 아래 오리는 그림 줄.
           ▸ 빈 칸에는 **무엇을 붙일 자리인지**(언제 · 누구와 · 어디에서 ·
             무엇을)를 작게 적어 둡니다. 그림만으로 헤매지 않게 하는 단서입니다.
           ▸ 오리는 그림은 **차례를 섞어** 냅니다 — 그대로 두면 오려서
             옮겨 붙이기만 하면 되어 「차례를 생각하는」 일이 사라집니다.
             섞는 방법은 늘 같습니다(가운데부터 하나씩) — 같은 계획을 다시
             뽑아도 같은 종이가 나와야 하기 때문입니다. */
        ? (function () {
            var ps = planPics(plan, p.student);
            /* 가운데부터 하나씩 빼내어 섞습니다 (늘 같은 차례) */
            var rest = ps.slice(), mixed = [];
            while (rest.length) mixed.push(rest.splice(Math.floor(rest.length / 2), 1)[0]);
            /* ★ 칸 크기는 **개수에 따라** 줄입니다 (2026-09-01 첫 판에서
                 다섯 칸이 A4 폭을 넘어 한 칸만 아랫줄로 떨어졌습니다).
                 붙일 칸과 오릴 그림은 **같은 값**을 씁니다 — 다르면 안 맞습니다.
               ★★ **칸을 크게 키웠습니다** (2026-09-04 · 선생님 말씀 —
                 「오려붙이기에서 네모칸을 최대로 크게 할 수 있는 만큼 크게」).
                 20·24·28mm → **24·30·36mm**. A4 한 장(가로 186mm · 세로 273mm)
                 안에서 재어 보고 잡은 값입니다 — 다섯 칸이면
                 30×5 = 150mm 에 화살표와 사이가 28mm 라 186mm 에 들어갑니다.
               ⛔ 더 키우지 마세요 — 다섯 칸이 두 줄로 갈라지거나, 계획표와
                  학습지가 **한 장을 넘어갑니다**(선생님 : 「한 장으로」). */
            var sz = ps.length >= 6 ? '24mm' : (ps.length === 5 ? '30mm' : '36mm');
            return html`<${React.Fragment}>
              <div class="ws-slots" style=${{ '--slotw': sz }}>
                ${ps.map(function (it, i) {
                  return html`<${React.Fragment} key=${it.key}>
                    ${i > 0 && html`<span class="ws-slot-sep" aria-hidden="true">›</span>`}
                    <!-- 딱지는 칸 **아래**에 둡니다 — 칸 안에 두면 그림을 붙이는
                         순간 덮여서, 붙이고 나면 무엇을 붙였는지 알려 주는 말이
                         사라집니다. -->
                    <span class="ws-slotcol">
                      <span class="ws-slot"></span>
                      <i class="ws-slot-lab">${it.kind}</i>
                    </span>
                  <//>`;
                })}
              </div>
              <div class="ws-cutline"><span>✂ 여기 아래 그림을 오려서 위 칸에 붙여요</span></div>
              <div class="ws-cuts" style=${{ '--slotw': sz }}>
                ${mixed.map(function (it) {
                  return html`<span key=${'c-' + it.key} class="ws-cut" role="img"
                    aria-label=${it.label}>${it.art}</span>`;
                })}
              </div>
            <//>`;
          })()
        : (lv === 1
          /* ★ 1단계 따라 쓰기 — 위 노란 점선 바를 그대로 한 번 더 내고 글자만
               연하게 (2026-08-26 · 선생님 말씀 — 「위의 점선 노란색 그대로를
               제공하되 글자 진하기가 연하게 제공되어서 그 위에 덧쓰기를」).
             ⛔ 줄글 밑줄로 바꾸지 마세요. 위 계획표와 **같은 모양**이라야
                학생이 「저 문장을 그대로 덧쓴다」는 것을 바로 압니다. */
          ? html`<div class="sentence sentence-center ws-trace">
              ${App.sentences.planParts(plan).map(function (t, i) {
                return html`<${React.Fragment} key=${i}>${i > 0 && ' '}<span class="ph">${t}</span><//>`;
              })}</div>`
        : (lv === 2
          /* ⛔ 낱말 사이에 **띄어쓰기를 직접 넣습니다.** inline 으로 흐르게 두면
                태그 사이의 줄바꿈이 공백으로 안 남아 「나는친구와」로 붙습니다.
             ★ 밑줄 길이는 **들어갈 낱말 길이에 맞춥니다** (2026-08-26 ·
               선생님 말씀 — 「밑줄의 길이가 들어갈 낱말 상자의 비율과
               동일하게」). 「내일」과 「놀이 기구 타기」가 같은 폭이면
               긴 낱말은 칸이 모자라고 짧은 낱말은 허전합니다.
             ▸ 한글 한 글자가 대략 1em 이므로 **글자 수 + 1** em 으로 잡고,
               아주 짧은 낱말도 쓸 자리는 되게 4em 을 바닥으로 둡니다.
             ★ 거기에 **1.2배** (2026-08-28 · 선생님 말씀 — 「지금보다 각각
               20%정도 더 밑줄을 연장하거나, 할 거예요.가 아래에 위치하도록
               … 원래보다는 조금씩만 더 길게」).
               학생 글씨는 인쇄 글자보다 크고 고르지 않아, 딱 맞게 잡으면
               쓸 자리가 모자랍니다. 길어진 만큼 「할 거예요.」가 아래로
               내려가 문장 끝이 한 덩어리로 보이기도 합니다.
             ⚠ `em` 이라 **글자 크기를 키우면 밑줄도 같이 늘어납니다** —
               따로 맞출 것이 없습니다. */
          ? html`<div class="ws-fill">
              <!-- ★ 토막을 **구(句)마다 묶어** 그립니다 (2026-08-28 · 선생님 말씀 —
                     「빠진낱말 찾아쓰기에서도 구어절 끊기하면 좋겠다」).
                     그냥 늘어놓으면 자리가 모자랄 때 「…를 할 / 거예요.」 처럼
                     한 구가 두 줄로 갈라졌습니다.
                   ▸ 한 묶음 = **빈칸(또는 낱말) + 뒤에 붙는 조사들**(tight).
                     묶음이 통째로 넘어가므로 구 사이에서만 끊깁니다.
                   ▸ 위 계획표 문장(.sentence .ph)과 **같은 규칙**입니다.
                   ⛔ 이 주석 안에 백틱 금지 (인수인계 2-3). -->
              ${(function () {
                /* 붙는 토막(tight)을 앞엣것에 모아 **구 묶음**을 만듭니다 */
                var 묶음 = [];
                blanks().forEach(function (x) {
                  if (x.tight && 묶음.length) 묶음[묶음.length - 1].push(x);
                  else 묶음.push([x]);
                });
                return 묶음.map(function (grp, gi) {
                  return html`<${React.Fragment} key=${gi}>
                    ${gi > 0 && ' '}
                    <span class="ws-ph">
                      ${grp.map(function (x, i) {
                        return x.blank
                          ? html`<span key=${i} class="ws-blank"
                              style=${{ minWidth:
                                (Math.round(Math.max(4, x.t.length + 1) * 1.2 * 10) / 10) + 'em' }}></span>`
                          : html`<span key=${i} class="ws-word">${x.t}</span>`;
                      })}
                    </span>
                  <//>`;
                });
              })()}
            </div>`
          : html`<div class="ws-lines">
              <i></i><i></i><i></i>
            </div>`))}
      ${!cut && lv === 2 && html`<div class="ws-hint">
        <b>낱말 상자</b>
        ${[App.whenPhrase(plan.date, plan.time), plan.place, a ? App.frameWord(a) : '']
          .filter(Boolean).map(function (w, i) {
            return html`<span key=${i} class="ws-chip">${w}</span>`;
          })}
      </div>`}
    </div>`;
  };

  /* ------------------------- 계획 만들기 ------------------------- */
  C.PlanScreen = function (p) {
    App.useStore();
    var student = App.store.current();
    var editingId = p.params && p.params.planId;
    var existing = editingId ? App.store.plan(editingId) : null;

    /* 홈의 '오늘의 도전' 에서 활동을 안고 들어올 수 있습니다 */
    var fromChallenge = (!existing && p.params && p.params.activityId)
      ? App.act(p.params.activityId) : null;

    var fresh = {
      /* ⚠ 값이 없을 때의 기본은 **쉬운 계획**입니다.
           store.js 의 새 학생 기본값(newStudent)과 **같아야** 합니다 —
           한쪽만 고치면 설정 화면과 실제 화면이 어긋납니다. */
      level: (student && student.planLevel) || 'easy',
      area: fromChallenge ? fromChallenge.area : null,
      cardId: fromChallenge ? App.cardIdOf(fromChallenge.id) : null,
      activityId: fromChallenge ? fromChallenge.id : null,
      partnerId: null,
      date: App.todayKey(), time: '',
      /* ⛔ 오늘의 도전으로 들어와도 **장소는 비워 둡니다** — 위 chooseCard 와
           같은 까닭입니다 (장소 미리 정하기 없앰 · 2026-08-28). */
      place: '',
      supplies: fromChallenge ? (fromChallenge.defaultSupplies || []).slice() : [],
      memo: ''
    };
    /* ---------- 쓰다 만 계획 (이어서 하기) ----------
       나가면서 「여기까지 저장」을 눌렀으면 여기 담겨 있습니다.
       ▸ 고치기(existing)·오늘의 도전(fromChallenge)으로 들어온 때는 쓰지 않습니다 —
         들어온 뜻이 분명한데 쓰다 만 것을 끼워 넣으면 헷갈립니다. */
    var stored = (!existing && !fromChallenge && student)
      ? App.store.draftOf(student.id, 'plan') : null;
    var init = existing || (stored && stored.draft) || fresh;
    var dr = useState(Object.assign({}, init));
    var draft = dr[0], setDraft = dr[1];
    var extraS = useState(false);      // '여기 없는 준비물' 팝업
    var memoS = useState(false);       // '메모' 팝업
    /* 도전 활동을 안고 왔으면 '누구와' 부터 물어봅니다 (실내·실외와 활동은 이미 정해졌어요) */
    var stepS = useState(fromChallenge ? 2 : (stored ? (stored.step || 0) : 0));
    var step = stepS[0], setStep = stepS[1];

    /* 쓰다 만 계획을 안고 켜졌으면 — 이어서 할지 물어봅니다.
       화면으로 이미 옮겨 왔으므로 보관함은 비웁니다 (다시 나가면 또 물어봅니다). */
    useEffect(function () {
      if (!stored) return;
      App.store.clearDraft(student.id, 'plan');
      App.ui.confirm({
        title: '쓰다 만 계획이 있어요',
        body: '이어서 할까요, 처음부터 새로 할까요?',
        okText: '이어서 하기', cancelText: '새로 하기'
      }).then(function (ok) {
        if (ok) return;
        setDraft(Object.assign({}, fresh));
        setStep(0);
      });
    }, []);
    var pageS = useState(0);
    var whoPageS = useState(0);        // 「누구와 할까요?」 가 보고 있는 쪽
    var placePageS = useState(0);      // 장소는 19곳이라 쪽을 나눕니다
    var savedS = useState(null);

    function patch(o) { setDraft(Object.assign({}, draft, o)); }

    var detail = draft.level === 'detail';
    /* ★ 쉬운 계획에도 **어디에서**를 묻습니다.
         예전에는 쉬운 계획에 장소가 아예 없어서, 계획에는 장소가 없는데
         일기에서는 장소를 물어 **같은 활동을 두 번 다르게** 적게 됐습니다.
       ▸ 일기에서 이미 같은 문제를 고쳤습니다 — **묻는 내용은 수준이 같고,
         다른 것은 `얼마나 자세히 적는가`(시간 · 준비물 · 메모)** 뿐입니다.
       ▸ 자리는 자세한 계획과 **같은 차례**(언제 다음)에 둡니다. 두 수준을
         오가도 묻는 차례가 같아야 학생이 헷갈리지 않습니다. */
    var KEYS = detail
      ? ['area', 'what', 'who', 'when', 'time', 'place', 'supplies', 'confirm']
      : ['area', 'what', 'who', 'when', 'place', 'confirm'];
    var key = KEYS[step];

    /* ★ 예전에는 고르면 0.45초 뒤에 **저절로 다음 질문으로 넘어갔습니다.**
         고른 것을 확인할 틈이 없고, 잘못 고르면 이미 다음 화면이라 당황합니다.
         이제는 **고르기와 넘어가기를 나눕니다** — 골라서 확인하고,
         아래 `다음` 을 눌렀을 때에만 넘어갑니다.
         모든 질문이 똑같은 방식이라 학생이 규칙을 하나만 익히면 됩니다. */
    function pick(fn) { fn(); }

    /* 하위 활동 선택 화면 */
    var subS = useState(null);
    var subCard = subS[0];
    /* 학급 특성에 맞는 활동을 그 자리에서 바로 더합니다
       (선생님 설정 → 학생 화면에 도구 보이기 에서 끌 수 있습니다) */
    var addS = useState(false);
    var canAdd = !student || student.addTools !== false;

    /* ★ 계획하기는 **한 쪽에 셋**입니다 (2026-08-26 · 선생님 말씀).
       ▸ 이 화면의 주인공은 위쪽 **문장**입니다. 문장이 2/3 를 쓰므로 고르는
         칸에는 1/3 만 남습니다. 그 자리에 여섯을 넣어 보니 카드가 409×94 로
         눌리고 그림이 63px 이 되었으며, 어차피 셋씩 끊겨 보였습니다
         (재어 확인 2026-08-26). 그럴 바에는 **셋을 크게** 놓습니다.
       ⛔ App.PAGE_SIZE(여섯)를 여기에 쓰지 마세요 — 이 화면만 다릅니다.
          일기·지도의 여섯은 그대로입니다. */
    var PLAN_PER = 3;
    var cards = App.visibleCards(student, draft.area);
    /* ⛔⛔ 「＋ 활동 더하기」 카드도 **한 칸을 차지합니다** (2026-09-09 · 선생님 말씀 —
         「활동을 추가하니 두줄로 행이 생기는 현상」).
         예전에는 활동만 세어 쪽을 나누고, 마지막 쪽에 더하기 카드를 **덤으로**
         얹었습니다. 마지막 쪽이 꽉 찬 세 장이면 네 번째가 되어 **둘째 줄**이
         생기고, 카드가 그만큼 눌립니다.
       ▸ 이제 더하기 카드까지 세어서 쪽을 나눕니다 — 한 줄은 늘 셋입니다. */
    var slotCount = cards.length + (canAdd ? 1 : 0);
    var pageCount = Math.max(1, Math.ceil(slotCount / PLAN_PER));
    var page = Math.min(pageS[0], pageCount - 1);
    var pageCards = cards.slice(page * PLAN_PER, page * PLAN_PER + PLAN_PER);
    /* 더하기 카드는 **맨 끝 칸**에만 나옵니다 (마지막 쪽의 마지막 자리) */
    var showAdd = canAdd && page === pageCount - 1;
    /* 고치기 창 — 우리 반 활동을 그 자리에서 고치거나 지웁니다 */
    var editS = useState(null);

    /* ⛔⛔ **장소를 미리 채우지 않습니다** (2026-08-28 · 선생님 말씀 —
         「장소 미리 정하기 기능 삭제」).
         예전에는 활동을 고르는 순간 그 활동의 `defaultPlace` 가 장소 칸에
         **저절로 들어갔습니다.** 그러면 「어느 곳에서 할까요?」 는 이미
         답이 정해진 채로 열려, 학생이 고르는 것이 아니라 **지우고 다시
         고르는** 화면이 됩니다. 집에서 책을 읽는 날, 부엌에서 요리하지
         않는 날마다 그렇습니다.
       ▸ 장소는 학생이 **직접** 고릅니다. 준비물은 그대로 채워 줍니다 —
         준비물은 여러 개를 더하고 빼는 칸이라 밑그림이 있는 편이 낫습니다.
       ⚠ `defaultPlace` 자체는 남겨 둡니다. 이제는 **장소 칸에서 그곳을
         맨 앞에 놓아 주는** 일만 합니다 (고르기 쉽게 하는 단서). */
    /* ⚠ 기본 준비물은 **자세한 계획일 때만** 채웁니다 (2026-08-30).
         쉬운 계획은 준비물을 묻지 않으므로, 채워 넣어 봐야 학생은 그것을
         **한 번도 보지 못한 채** 계획표에 적히게 됩니다. 요리하기를 고르면
         고른 적 없는 `앞치마 · 재료` 가 제 계획표에 들어 있는 셈입니다.
       ▸ 자세한 계획에서는 예전 그대로 채웁니다 — 준비물은 여러 개를 더하고
         빼는 칸이라 밑그림이 있는 편이 낫습니다. */
    function fillSupplies(card) {
      if (draft.supplies.length) return draft.supplies;
      return detail ? card.defaultSupplies.slice() : [];
    }

    function chooseCard(card) {
      var kids = App.visibleChildren(student, card);
      /* ⚠ 쪽 번호를 **0 으로 되돌립니다** — 대표 활동과 하위 활동이 같은
           pageS 를 쓰므로, 3쪽에서 들어가면 하위 활동이 빈 쪽부터 보입니다. */
      if (kids.length) { subS[1](card); pageS[1](0); App.speakFor(student, card.speechName); return; }
      pick(function () {
        patch({ cardId: card.id, activityId: card.id,
                supplies: fillSupplies(card) });
        App.speakFor(student, card.speechName);
      });
    }
    /* ★★ 하위 활동을 고르면 **그 자리에 머무릅니다** (2026-09-02 · 선생님 말씀 —
         「하위활동을 선택하자마자 무섭게 바로 상위활동으로 돌아와버리거든.
          특수아이들에겐 「내가 누른 게 없어졌어요」가 되어버리더라구」).
       예전에는 고르는 순간 `subS` 를 비워 **상위 활동 목록으로 튕겨** 나갔습니다.
       학생 눈에는 방금 누른 그림이 사라지고 다른 화면이 나타난 것입니다.
     ▸ 이제 고른 카드가 그 화면에 **✓ 와 파란 테두리**로 남고, 이름을 읽어 줍니다.
       넘어가는 것은 학생이 아래 「다음」을 눌러 **스스로** 합니다
       (이 앱의 규칙 — 고르고 나서 아래 단추를 눌러야 넘어갑니다).
     ⛔ 여기서 subS 를 비우지 마세요. 되돌리면 같은 일이 그대로 돌아옵니다. */
    function chooseChild(card, child) {
      pick(function () {
        patch({ cardId: card.id, activityId: child.id,
                supplies: fillSupplies(child) });
        App.speakFor(student, child.speechName);
      });
    }

    /* ---------- 함께하는 사람 : **여러 명**을 고를 수 있습니다 ----------
       한 사람만 고르게 할 이유가 없습니다 — 엄마와 아빠와 함께 갈 수도 있으니까요.
       `partnerIds` 에 모두 담고, 예전 기록과 맞추려고 `partnerId` 에는 첫 사람을 둡니다.
       `혼자` 는 뜻이 어긋나므로 다른 사람과 함께 고를 수 없게 합니다. */
    function who() {
      if (draft.partnerIds && draft.partnerIds.length) return draft.partnerIds;
      return draft.partnerId ? [draft.partnerId] : [];
    }
    function toggleWho(pt) {
      var cur = who().slice();
      var i = cur.indexOf(pt.id);
      if (i >= 0) cur.splice(i, 1);
      else if (pt.id === 'alone') cur = ['alone'];              // 혼자를 고르면 혼자만
      else cur = cur.filter(function (x) { return x !== 'alone'; }).concat([pt.id]);
      patch({ partnerIds: cur, partnerId: cur[0] || null });
      /* ★ 낱말 하나(`엄마`)가 아니라 짧은 문장(`엄마와 함께 할 거예요`)으로 읽습니다.
           까닭은 korean.js 의 App.partnerSpeech 주석을 보세요 — 윈도우 한국어
           목소리가 두 글자 낱말을 이상한 가락으로 읽습니다. */
      if (i < 0) App.speakFor(student, App.partnerSpeech(pt));
    }

    /* ---------- 지금까지 만들어진 한 문장 ----------
       ★ `누구와 할까요?` 를 고르다 보면 '앗, 내가 뭐 하기로 했지?' 하고
         앞에서 고른 것을 잊어버립니다. 그래서 **고를 때마다 한 문장이
         자라나는 것**을 맨 위에 보여 줍니다.
         (예전에는 활동 화면에만 `고른 활동 : 곤충 키우기` 줄이 있었는데,
          그 화면에서만 보이고 글자도 커서 자리를 많이 먹었습니다.)
       ▸ **답한 것만** 넣습니다. 아직 안 물어본 것은 넣지 않습니다 —
         날짜는 오늘로 미리 채워져 있어서, 묻기 전에 넣으면
         고르지도 않은 '오늘' 이 문장에 나옵니다.
       ▸ 활동을 고르기 전에는 빈 문자열이라 바가 아예 안 나옵니다. */
    function passed(k) { return KEYS.indexOf(k) >= 0 && step > KEYS.indexOf(k); }
    function sentenceSoFar() {
      var a = App.act(draft.activityId);
      if (!a) return '';
      var bits = ['나는'];
      if (passed('when')) {
        var w = App.whenPhrase(draft.date, passed('time') ? draft.time : '');
        if (w) bits.push(w);
      }
      if (passed('who')) {
        var pp = App.partnerPhrase(draft.partnerId, who());
        if (pp) bits.push(pp);
      }
      if (passed('place') && draft.place) bits.push(draft.place + '에서');
      /* ⛔ 조사 「을」 을 박아 두지 마세요 — 선생님이 더한 「우리 반 활동」 의
           이름에 받침이 없으면 「블록놀이을 할 거예요」 가 됩니다. */
      bits.push(a.planText || (App.eulReul(a.name) + ' 할 거예요'));
      return bits.join(' ') + (key === 'confirm' ? '.' : ' …');
    }

    /* ══════════ 흰 칸 맨 위 노란 바 — **단계에 맞게** ══════════
       ★ 일기와 **같은 단계**를 씁니다 (student.diaryLevel).
         학생에게 `나는 2단계` 가 하나뿐이어야 헷갈리지 않고,
         선생님도 한 번만 정하면 됩니다.
       ※ `간단히 / 자세히`(draft.level)는 **묻는 항목 수**라서 다른 축입니다.
         둘은 겹치지 않으므로 그대로 함께 씁니다.

         1단계 : 고른 그림이 차례로 + 아래 문장 한 줄
         2단계 : 문장이 만들어지되 고른 낱말은 **빨강 + 굵게**,
                 아직 안 고른 것은 **빈 흰 칸**
         3단계 : 문장만 (지금까지 해 오던 것)

       ▸ 빨강은 **눈에 띄게 하려는 것**이지 뜻을 나르지 않습니다.
         고른 것과 안 고른 것은 '글자가 있나 없나' 로 갈리므로,
         색을 못 가려도 흑백으로 인쇄해도 뜻이 그대로입니다. */
    var lv = (student && student.diaryLevel) || 1;
    function jo(w, pair) {
      if (!w) return pair.split('/')[1] || pair.split('/')[0];
      return App.josa(w, pair).slice(String(w).length);
    }
    function dateWord() {
      var t = App.todayKey();
      if (!draft.date) return '';
      if (draft.date === t) return '오늘';
      if (draft.date === App.addDays(t, 1)) return '내일';
      return App.fmtDateShort(draft.date);
    }
    function whoWord() {
      return who().map(function (id) {
        var q = App.partner(id); return q ? q.name : '';
      }).filter(Boolean).join(', ');
    }

    /* 1단계 그림 띠 — 문장 차례대로 (언제 · 누구와 · 어디에서 · 무엇을) */
    function planPics() {
      var out = [];
      /* ⚠ 그림을 찾는 말과 글로 보여 주는 말은 다릅니다.
           글은 `8월 20일` 이어도 되지만, 그림은 images/시간/ 에 있는
           `오늘 · 내일 · 날짜 고르기` 가운데 하나로 찾아야 합니다. */
      if (passed('when') && draft.date) {
        var dayW = App.dayWord(draft.date);
        out.push({ key: 'date', label: dateWord(),
          art: html`<${C.PickArt} kind="when" word=${dayW || '날짜 고르기'} iconKey="calendar" />` });
      }
      if (passed('time') && App.timeWord(draft.time)) {
        var tw = App.timeWord(draft.time);
        out.push({ key: 'time', label: tw,
          art: html`<${C.PickArt} kind="when" word=${tw} iconKey="clock" />` });
      }
      if (passed('who')) who().forEach(function (id) {
        var pt = App.partner(id); if (!pt) return;
        out.push({ key: 'who-' + id, label: pt.name,
          art: html`<${C.PartnerArt} partner=${pt} student=${student} />` });
      });
      if (passed('place') && draft.place) out.push({ key: 'place', label: draft.place,
        art: html`<${C.PickArt} kind="place" word=${draft.place} iconKey="map" />` });
      if (passed('what') && draft.activityId) {
        var a2 = App.act(draft.activityId);
        if (a2) out.push({ key: 'act', label: a2.name,
          art: html`<${C.ActivityArt} activity=${a2} />` });
      }
      return out;
    }

    /* 2단계 빈칸 — 고른 것은 빨강, 아직 안 고른 것은 빈 칸 */
    function slot(v) {
      var on = !!(v && String(v).trim());
      return html`<span class=${'blank' + (on ? ' on hi' : '')}>${on ? v : '　　　'}</span>`;
    }
    function planBlankLine() {
      var a2 = App.act(draft.activityId);
      var w1 = passed('when') ? dateWord() : '';
      var wT = passed('time') ? (App.timeWord(draft.time) || '') : '';
      var w2 = passed('who') ? whoWord() : '';
      var w3 = passed('place') ? (draft.place || '') : '';
      var w4 = (passed('what') && a2) ? App.frameWord(a2) : '';
      var alone = who().length === 1 && who()[0] === 'alone';
      var hasTime = KEYS.indexOf('time') >= 0, hasPlace = KEYS.indexOf('place') >= 0;
      /* ⛔⛔ **조사는 빈칸에 붙여 씁니다** (2026-08-28 · 선생님이 여러 번
           말씀하신 곳). 이 줄은 flex 라 칸마다 gap 이 들어가서, 그냥 나란히
           두면 「[　　　] 과 함께」 처럼 조사가 떨어져 딴 낱말로 읽힙니다.
         ▸ `.tie` 로 빈칸과 조사를 **한 칸에** 담습니다 (일기와 같은 규칙).
         ⛔ gap 을 0 으로 만들지 마세요 — 「나는오늘」 이 됩니다. */
      function tie(a, b) { return b ? html`<span class="tie">${a}${b}</span>` : a; }
      return html`<div class="frame-line">
        <b>나는</b> ${slot(w1)}
        ${hasTime && slot(wT)}
        ${tie(slot(w2), alone ? null : html`<b>${jo(w2, '과/와') + ' 함께'}</b>`)}
        ${hasPlace && tie(slot(w3), html`<b>에서</b>`)}
        ${tie(slot(w4), html`<b>${jo(w4, '을/를') + ' 할 거예요.'}</b>`)}
      </div>`;
    }

    function canNext() {
      if (key === 'area') return !!draft.area;
      if (key === 'what') return !!draft.activityId;
      if (key === 'who') return who().length > 0;
      if (key === 'when') return !!draft.date;
      return true;
    }
    /* ★★ 「다음」은 **하위 활동 화면에서도 진짜로 넘어갑니다** (2026-09-04 ·
         선생님이 잡아 주심 — 「하위활동을 고르고 다음을 누르면 누구와
         할까요?가 나와야 하는데 안 나오고, 다른 활동 고르기를 눌러야
         누구와 할까요?로 가더라」).
       까닭은 이랬습니다 : `next()` 가 `step` 만 하나 올렸는데, 화면을 고르는
       `body()` 는 `if (subCard)` 를 **맨 앞에서** 봅니다. 그래서 step 은 이미
       `who` 로 갔는데 눈에는 하위 활동 화면이 그대로 남고, 나중에 `다른 활동
       고르기`로 subCard 를 비우는 순간 `누구와 할까요?` 가 튀어나온 것입니다.
       ▸ 넘어갈 때 subCard 를 **함께 비웁니다**. 그래야 적힌 대로 움직입니다 —
         「다음」은 다음 질문으로, 「다른 활동 고르기」는 앞의 `무엇을 할까요?` 로.
       ⛔ 여기서 subCard 비우는 줄을 지우지 마세요 — 같은 일이 그대로 돌아옵니다. */
    function next() {
      if (subCard) { subS[1](null); pageS[1](0); }
      if (step < KEYS.length - 1) setStep(step + 1);
    }

    /* ---------- 나가기 전 「여기까지 저장할까요?」 ----------
       ▸ 하나라도 고른 뒤에만 묻습니다. 아무것도 안 골랐으면 그냥 나갑니다.
       ▸ 고치기(existing)는 이미 저장된 계획이 있으므로 묻지 않습니다.
       ▸ Esc·바깥 누르기 = 「계속 할래요」 — 실수로 닫아도 잃는 것이 없습니다. */
    function leave(go) {
      var started = !existing && !savedS[0]
        && (step > 0 || !!draft.area || !!draft.activityId);
      if (!started) { go(); return; }
      App.ui.confirm({
        title: '여기까지 저장할까요?',
        body: '저장해 두면 다음에 이어서 할 수 있어요.',
        okText: '여기까지 저장', altText: '저장 안 해요', cancelText: '계속 할래요',
        icon: 'save'
      }).then(function (r) {
        if (r === false) return;
        if (r === true) App.store.setDraft(student.id, 'plan', { draft: draft, step: step });
        else App.store.clearDraft(student.id, 'plan');
        go();
      });
    }
    function goHome() { leave(function () { p.nav('home'); }); }
    /* 공용 맨 위 줄(홈·나의 여가·설정·학생 바꾸기)이 이 확인을 거쳐 가도록 겁니다. */
    App.leaveGuard = leave;
    useEffect(function () { return function () { App.leaveGuard = null; }; }, []);

    function back() {
      if (subCard) { subS[1](null); return; }
      if (step > 0) setStep(step - 1); else goHome();
    }

    function save() {
      /* ★ 연타 잠금 (2026-08-26) : 저장 뒤 화면이 바뀌기 전에 두 번째 탭이
           떨어지면 계획이 두 개 생깁니다. 이미 저장했으면 그냥 돌아갑니다. */
      if (savedS[0]) return;
      var payload = {
        studentId: student.id, level: draft.level, area: draft.area,
        activityId: draft.activityId, cardId: draft.cardId,
        partnerId: draft.partnerId, partnerIds: who(), date: draft.date, time: draft.time,
        place: draft.place, supplies: draft.supplies, memo: draft.memo
      };
      var id;
      if (existing) { App.store.updatePlan(existing.id, payload); id = existing.id; }
      else { id = App.store.addPlan(payload); }
      App.store.clearDraft(student.id, 'plan');   /* 끝까지 저장했으니 쓰다 만 것은 비웁니다 */
      savedS[1](id);
      App.ui.toast('계획을 저장했어요.');
      App.speakFor(student, '계획을 저장했어요. ' + App.sentences.plan(payload));
    }

    var previewPlan = Object.assign({}, draft, { studentId: student && student.id });

    /* --------------------- 각 단계 화면 --------------------- */
    function body() {
      if (savedS[0]) {
        var saved = App.store.plan(savedS[0]) || previewPlan;
        return html`<${React.Fragment}>
          <!-- ★ '계획을 잘 저장했어요' 알림 바를 없앴습니다.
                 저장을 누르면 화면 위에 같은 말이 알림으로 떴다 사라지고,
                 소리로도 읽어 줍니다. 그 아래 계획표까지 이미 보이는데
                 바를 하나 더 두면 **같은 말을 세 번** 하는 셈입니다
                 (규칙 7 — 중복 금지). 그만큼 계획표가 커집니다. -->
          <!-- ★ 계획표는 이 화면의 **주인공**이라 남는 높이를 다 씁니다
                 (2026-09-01 · C.GrowToFit — 그림 · 노란 바 · 표가 같은 비로 커집니다). -->
          <${C.GrowToFit}><${C.PlanSheet} plan=${saved} student=${student} /><//>
          <!-- 「나의 여가로 돌아가기」는 없앴습니다 (2026-08-26) —
               홈 가는 길은 맨 위 줄의 「나의 여가」와 홈 단추 둘로 충분합니다. -->
        <//>`;
      }

      if (subCard) {
        var kids = App.visibleChildren(student, subCard);
        /* 앞 질문과 똑같은 말이면 되돌아간 것처럼 느껴집니다 — 이어지는 질문으로 씁니다. */
        /* ⛔ 조사 「을」 을 글자에 박아 두지 마세요 (2026-08-28 · 선생님이 잡아 주심).
             받침이 없는 이름에는 **를** 이 붙어야 합니다.
               블록놀이 + 을  → 「어떤 블록놀이을 할까요?」  ✗
               블록놀이 + 를  → 「어떤 블록놀이를 할까요?」  ○
             `App.eulReul(w)` 는 받침을 보고 낱말까지 함께 돌려줍니다. */
        var subQ = '어떤 ' + App.eulReul(App.shortName(subCard)) + ' 할까요?';
        if (subCard.id === 'cook') subQ = '어떤 요리를 할까요?';
        else if (subCard.id === 'make') subQ = '무엇을 만들까요?';
        else if (subCard.id === 'collect') subQ = '무엇을 모을까요?';
        else if (subCard.id === 'toy') subQ = '어떤 놀잇감으로 놀까요?';
        /* ★ 2026-09-09 — 이 셋도 자동으로 만들면 말이 어긋납니다.
             `어떤 놀이터에서 놀기를 할까요?` · `어떤 동물 구경하기를 할까요?` */
        else if (subCard.id === 'playground') subQ = '놀이터에서 무엇을 할까요?';
        else if (subCard.id === 'amusement') subQ = '어떤 놀이 기구를 탈까요?';
        else if (subCard.id === 'zoo') subQ = '어떤 동물을 볼까요?';
        /* ★ 하위 활동도 **한 쪽에 셋**입니다 (2026-08-28 · 선생님 말씀 —
             「6개가 나오네? 이것도 3개씩 나오게」). 블록놀이처럼 여섯 가지가
             있으면 두 줄로 늘어서서 카드가 눌립니다.
             대표 활동 고르기(PLAN_PER)와 **같은 수**를 씁니다. */
        var kPages = Math.max(1, Math.ceil(kids.length / PLAN_PER));
        var kPage = Math.min(pageS[0], kPages - 1);
        return html`<${React.Fragment}>
          <${C.Question} bar=${true} speakText=${subQ}>${subQ}<//>
          <${C.PickGrid} cols=${3} label="세부 활동">
            ${kids.slice(kPage * PLAN_PER, kPage * PLAN_PER + PLAN_PER).map(function (ch) {
              return html`<${C.ActivityPick} key=${ch.id} activity=${ch}
                selected=${draft.activityId === ch.id}
                onClick=${function () { pageS[1](0); chooseChild(subCard, ch); }} />`;
            })}
          <//>
          ${arrowPager(kPage, kPages, function (n) { pageS[1](n); }, '활동')}
          <div class="wrap" style=${{ marginTop: '.7rem' }}>
            <${C.Btn} icon="back"
              onClick=${function () { subS[1](null); pageS[1](0); }}>다른 활동 고르기<//>
          </div>
        <//>`;
      }

      if (key === 'area') {
        return html`<${React.Fragment}>
          <${C.Question} bar=${true} speakText="어디에서 할까요?">어디에서 할까요?<//>
          <${C.PickGrid} cols=${2} bigSpeak=${true} label="장소 종류">
            <${C.Pick} selected=${draft.area === 'indoor'} label="실내에서 해요" speakText="실내에서 해요"
              bare=${true}
              onClick=${function () { pick(function () {
                patch({ area: 'indoor' }); pageS[1](0); App.speakFor(student, '실내에서 해요'); }); }}
              art=${html`<${C.Art} src=${App.uiImage('indoor')} iconKey="door" />`} />
            <${C.Pick} selected=${draft.area === 'outdoor'} label="실외에서 해요" speakText="실외에서 해요"
              bare=${true}
              onClick=${function () { pick(function () {
                patch({ area: 'outdoor' }); pageS[1](0); App.speakFor(student, '실외에서 해요'); }); }}
              art=${html`<${C.Art} src=${App.uiImage('outdoor')} iconKey="tree" />`} />
          <//>
        <//>`;
      }

      if (key === 'what') {
        return html`<${React.Fragment}>
          <${C.Question} bar=${true} speakText="무엇을 할까요?">무엇을 할까요?<//>
          <${C.PickGrid} cols=${3} label="활동 목록">
            ${pageCards.map(function (c) {
              var kids = App.visibleChildren(student, c);
              return html`<${C.ActivityPick} key=${c.id} activity=${c} childCount=${kids.length}
                selected=${draft.cardId === c.id}
                onEdit=${canAdd && c.custom ? function (a) { editS[1](a); } : null}
                onClick=${function () { chooseCard(c); }} />`;
            })}
            ${showAdd &&
              html`<${C.AddActivityCard} onClick=${function () { addS[1](true); }} />`}
          <//>
          ${addS[0] && html`<${C.AddActivityModal} area=${draft.area}
            onClose=${function () { addS[1](false); }}
            onAdded=${function () { pageS[1](Math.floor(cards.length / PLAN_PER)); }} />`}
          ${editS[0] && html`<${C.AddActivityModal} activity=${editS[0]}
            onClose=${function () { editS[1](null); }} />`}
          <!-- ★ 쪽 넘기는 단추에서 '다음' 이라는 말을 뺐습니다.
                 아래 넘어가는 단추도 '다음' 이라, 한 화면에 '다음' 이 둘이 되어
                 학생이 어느 것을 눌러야 하는지 헷갈렸습니다.
                 여기는 '활동을 더 본다', 아래는 '이 활동으로 정하고 넘어간다' 입니다.
                 ※ 이 주석은 html 템플릿 안이라 홑따옴표만 씁니다 (백틱 금지). -->
          ${arrowPager(page, pageCount, function (n) { pageS[1](n); }, '활동')}
        <//>`;
      }

      if (key === 'who') {
        /* ★ **한 쪽에 3칸 × 2줄(여섯 명)** 입니다 (2026-08-24 · 선생님 말씀).
             사람이 열여섯으로 늘면서 한 화면에 다 놓으니 카드가 손톱만 해지고
             오른쪽이 잘렸습니다. 여섯이면 그림이 큼직하고 한눈에 담깁니다.
           ▸ 넘기는 단추 말은 활동 고르기와 **같은 규칙**입니다 —
             아래 「다음」과 헷갈리지 않게 '사람' 이라고 붙입니다. */
        var partners = App.partnersFor(student);
        var WHO_SIZE = PLAN_PER;      /* 계획하기는 셋 — 위 PLAN_PER 주석 */
        var whoPages = Math.max(1, Math.ceil(partners.length / WHO_SIZE));
        var wp = Math.min(whoPageS[0], whoPages - 1);
        var whoShow = partners.slice(wp * WHO_SIZE, wp * WHO_SIZE + WHO_SIZE);
        return html`<${React.Fragment}>
          <${C.Question} bar=${true}
            speakText="누구와 할까요? 여러 명을 골라도 돼요.">누구와 할까요?<//>
          <${C.PickGrid} cols=${3} label="함께하는 사람">
            ${whoShow.map(function (pt) {
              var on = who().indexOf(pt.id) >= 0;
              return html`<${C.Pick} key=${pt.id} selected=${on}
                label=${pt.name} speakText=${App.partnerSpeech(pt)} portrait=${true}
                onClick=${function () { toggleWho(pt); }}
                art=${html`<${C.PartnerArt} partner=${pt} student=${student} />`} />`;
            })}
          <//>
          ${arrowPager(wp, whoPages, function (n) { whoPageS[1](n); }, '사람')}
        <//>`;
      }

      if (key === 'when') {
        var t = App.todayKey();
        return html`<${React.Fragment}>
          <${C.Question} bar=${true} speakText="언제 할까요?">언제 할까요?<//>
          <${C.PickGrid} cols=${3} bigSpeak=${true} label="날짜">
            <${C.Pick} selected=${draft.date === t} label="오늘" speakText="오늘"
              onClick=${function () { pick(function () { patch({ date: t }); App.speakFor(student, '오늘'); }); }}
              art=${html`<${C.PickArt} kind="when" word="오늘" iconKey="sun" />`} />
            <${C.Pick} selected=${draft.date === App.addDays(t, 1)} label="내일" speakText="내일"
              onClick=${function () { pick(function () { patch({ date: App.addDays(t, 1) }); App.speakFor(student, '내일'); }); }}
              art=${html`<${C.PickArt} kind="when" word="내일" iconKey="calendar" />`} />
            <div class="pick" style=${{ cursor: 'default' }}>
              <span class="thumb"><${C.PickArt} kind="when" word="날짜 고르기" iconKey="pencil" /></span>
              <span class="label">날짜 고르기</span>
              <input class="field" type="date" value=${draft.date}
                onChange=${function (e) { patch({ date: e.target.value || t }); }} />
              <${C.Btn} size="small" onClick=${next}>이 날짜로<//>
            </div>
          <//>
        <//>`;
      }

      if (key === 'time') {
        /* ★ `오전 / 오후` 에서 **`아침 / 낮 / 저녁`** 으로 바꿨습니다.
             '오전' 은 학생에게 추상적입니다. 해가 어디 있는지로 알 수 있는 말이
             훨씬 구체적이고, 그림으로도 분명하게 그려집니다.
             예전 기록의 `am` · `pm` 은 `App.timeWord` 가 알아서 읽어 줍니다. */
        return html`<${React.Fragment}>
          <${C.Question} bar=${true} speakText="언제쯤 할까요?">언제쯤 할까요?<//>
          <${C.PickGrid} cols=${4} scene=${true} bigSpeak=${true} label="시간">
            ${TIMES.map(function (tm) {
              return html`<${C.Pick} key=${tm.id} selected=${draft.time === tm.id}
                label=${tm.name} speakText=${tm.name}
                onClick=${function () { pick(function () { patch({ time: tm.id }); App.speakFor(student, tm.name); }); }}
                art=${html`<${C.PickArt} kind="time" word=${tm.name} iconKey=${tm.icon} />`} />`;
            })}
            <${C.Pick} selected=${draft.time === ''} label="정하지 않아요" speakText="시간을 정하지 않아요"
              onClick=${function () { pick(function () { patch({ time: '' }); }); }}
              art=${html`<${C.PickArt} kind="time" word="정하지 않아요" iconKey="dash" />`} />
          <//>
        <//>`;
      }

      if (key === 'place') {
        /* ★ 예전에는 `교실 · 집 · 학교 · 공원 · 운동장` **다섯 곳만** 나왔습니다.
             `images/장소/` 에 그림이 19장 있는데도 14장이 화면에 못 나오고
             있었습니다. 이제 `App.DATA.places` 를 모두 씁니다.
           ▸ 그 활동에 어울리는 곳(`defaultPlace`)을 **맨 앞**에 둡니다.
           ▸ 한 쪽에 10곳씩(5칸 × 2줄) 보여 주고, 활동 고르기와 같은 방식으로
             쪽을 넘깁니다. 한꺼번에 19곳을 놓으면 흰 칸을 넘겨 갈라집니다.
           ▸ `직접 쓰기` 는 **맨 마지막 쪽**에만 붙입니다 (늘 있으면 자리를 먹습니다). */
        var act = App.act(draft.activityId);
        var places = (App.DATA.places || []).slice();
        if (act && act.defaultPlace) {
          places = [act.defaultPlace].concat(places.filter(function (s) { return s !== act.defaultPlace; }));
        }
        /* ★ 한 쪽에 **6곳**입니다 (예전 10곳).
             10곳은 한눈에 훑기에 너무 많았습니다. 6곳이면
             `무엇을 할까요?` 와 **같은 개수**라, 학생이 '한 화면에 여섯,
             더 있으면 넘긴다' 는 규칙을 하나만 익히면 됩니다.
             19곳 → 4쪽 (4곳씩이면 5쪽이라 넘기는 횟수가 늘어납니다). */
        var PLACE_PER = PLAN_PER;     /* 계획하기는 셋 — 위 PLAN_PER 주석 */
        var plPages = Math.max(1, Math.ceil(places.length / PLACE_PER));
        var plPage = Math.min(placePageS[0], plPages - 1);
        var plShown = places.slice(plPage * PLACE_PER, plPage * PLACE_PER + PLACE_PER);
        var lastPage = plPage === plPages - 1;
        return html`<${React.Fragment}>
          <${C.Question} bar=${true} speakText="어느 곳에서 할까요?">어느 곳에서 할까요?<//>
          <${C.PickGrid} cols=${3} big=${true} label="장소">
            <!-- 고르면 낱말 하나가 아니라 짧은 문장으로 읽습니다 — '집' 처럼
                 한 글자면 목소리가 이상하게 들립니다
                 (korean.js 의 App.partnerSpeech 주석을 보세요). -->
            ${plShown.map(function (s) {
              var say = s + '에서 할 거예요';
              return html`<${C.Pick} key=${s} selected=${draft.place === s} label=${s} speakText=${say}
                onClick=${function () { patch({ place: s }); App.speakFor(student, say); }}
                art=${html`<${C.PickArt} kind="place" word=${s} iconKey="map" />`} />`;
            })}
            ${lastPage && html`<div class="pick" style=${{ cursor: 'default' }}>
              <!-- 일기의 '직접 쓰기' 와 **같은 그림**을 씁니다.
                   뜻이 같은데 그림이 다르면 학생이 다른 것으로 봅니다. -->
              <span class="thumb">
                <${C.Art} src=${App.pickImage('title', '직접 쓰기')} iconKey="pencil" /></span>
              <span class="label">직접 쓰기</span>
              <input class="field" value=${draft.place || ''} placeholder="예) 우리 집 거실"
                onChange=${function (e) { patch({ place: e.target.value }); }} />
            </div>`}
          <//>
          ${arrowPager(plPage, plPages, function (n) { placePageS[1](n); }, '장소')}
        <//>`;
      }

      if (key === 'supplies') {
        var chosen = draft.supplies || [];
        /* ★ 여기도 고르면 아무 소리가 나지 않았습니다.
             넣을 때와 뺄 때를 **다르게** 읽어 줍니다 — 같은 단추를 두 번 눌러
             빼는 화면이라, 넣은 것인지 뺀 것인지 소리로 알 수 있어야 합니다.
             `App.eulReul(w)` 는 낱말까지 함께 돌려줍니다 (`자석` → `자석을`). */
        function toggle(name) {
          var has = chosen.indexOf(name) >= 0;
          patch({ supplies: has ? chosen.filter(function (x) { return x !== name; }) : chosen.concat([name]) });
          App.speakFor(student, App.eulReul(name) + (has ? ' 뺐어요' : ' 챙길 거예요'));
        }
        var actS = App.act(draft.activityId);
        var base = App.DATA.supplies.slice();
        (actS ? actS.defaultSupplies : []).forEach(function (n) {
          if (!base.some(function (b) { return b.name === n; })) base.unshift({ id: 'x-' + n, name: n, icon: 'bag' });
        });
        return html`<${React.Fragment}>
          <${C.Question} bar=${true} hint="여러 개 고를 수 있어요" speakText="필요한 준비물이 있나요?">필요한 준비물이 있나요?<//>
          <!-- ★ cols-8 은 낮은 화면에서 한 줄 8칸, 950px 이상 높은 화면에서
               두 줄 4칸(카드가 커집니다)이 됩니다 — 사람·기분과 같은 방식입니다.
               예전 cols-4 는 낮은 화면에서도 두 줄(400px)이라 3쪽으로 갈라졌습니다. -->
          <${C.PickGrid} cols=${8} label="준비물">
            ${base.slice(0, 8).map(function (s) {
              return html`<${C.Pick} key=${s.id} selected=${chosen.indexOf(s.name) >= 0}
                label=${s.name} speakText=${App.eulReul(s.name) + ' 챙길 거예요'}
                onClick=${function () { toggle(s.name); }}
                art=${html`<${C.PickArt} kind="supply" word=${s.name} iconKey=${s.icon} />`} />`;
            })}
          <//>
          <!-- 단추와 '고른 준비물' 을 **한 줄 묶음**으로 둡니다.
               따로 두면 그 한 줄(85px)이 넘쳐서 2쪽이 생기고,
               2쪽에 그것만 남아 빈 쪽처럼 보였습니다. -->
          <div class="wrap" style=${{ marginTop: '.7rem' }}>
            <${C.Btn} kind=${chosen.length === 0 ? 'ok' : ''} icon="check"
              onClick=${function () { patch({ supplies: [] });
                App.speakFor(student, '준비물이 없어요'); }}>준비물이 없어요<//>
            <${C.Btn} size="small" icon="plus" className="pastel-blue"
              onClick=${function () { extraS[1](true); }}>여기 없는 준비물<//>
            <${C.Btn} size="small" icon="pencil" className="pastel-blue"
              onClick=${function () { memoS[1](true); }}>
              ${draft.memo ? '메모 고치기' : '메모 쓰기'}<//>
            ${chosen.map(function (c, i) {
              return html`<button key=${'c' + i} type="button" class="chip"
                onClick=${function () { toggle(c); }}
                aria-label=${c + ' 빼기'} title="누르면 빼요">${c} ✕</button>`;
            })}
          </div>

          <!-- ★ 직접 쓰기와 메모는 **팝업**으로 뺐습니다.
               예전에는 이 한 화면에 준비물 8칸 + 직접 쓰기 + 칩 + 메모가 다 있어서
               낮은 화면에서 2쪽으로 갈라졌고, 2쪽이 거의 빈 것처럼 보였습니다.
               (규칙 1 : 한 화면에 주요 질문 하나 · 규칙 10-1 : 선택지는 한 쪽에) -->
          ${extraS[0] && html`<${C.Modal} title="여기 없는 준비물을 적어요"
            onClose=${function () { extraS[1](false); }}
            actions=${html`<${React.Fragment}>
              <${C.Btn} kind="ok" icon="plus" onClick=${function () {
                var v = (draft._extra || '').trim();
                if (v && chosen.indexOf(v) < 0) patch({ supplies: chosen.concat([v]), _extra: '' });
                else patch({ _extra: '' });
                extraS[1](false);
              }}>준비물 넣기<//>
              <${C.Btn} onClick=${function () { extraS[1](false); }}>그만두기<//>
            <//>`}>
            <${C.Field} label="준비물 이름" value=${draft._extra || ''} placeholder="예) 색연필"
              onChange=${function (v) { patch({ _extra: v }); }} />
          <//>`}

          ${memoS[0] && html`<${C.Modal} title="활동 순서나 메모를 적어요"
            onClose=${function () { memoS[1](false); }}
            actions=${html`<${C.Btn} kind="ok" icon="check"
              onClick=${function () { memoS[1](false); }}>다 적었어요<//>`}>
            <${C.Area} label="활동 순서 또는 간단한 메모" rows=${5} value=${draft.memo}
              placeholder="예) 1. 재료 꺼내기  2. 만들기  3. 정리하기"
              onChange=${function (v) { patch({ memo: v }); }} />
          <//>`}
        <//>`;
      }

      /* 확인 */
      return html`<${React.Fragment}>
        <${C.Question} bar=${true} speakText=${'계획을 확인해요. ' + App.sentences.plan(previewPlan)}>
          계획을 확인해요
        <//>
        <!-- ★ 확인 화면도 마찬가지로 계획표가 주인공입니다 (2026-09-01). -->
        <${C.GrowToFit}><${C.PlanSheet} plan=${previewPlan} student=${student} /><//>
      <//>`;
    }

    /* --------------------- 화면 --------------------- */
    var saved = savedS[0];

    /* 흰 칸 맨 아래에 '지금 할 일' 하나만 큼직하게 놓습니다. */
    var action = null;
    if (saved) {
      /* ★ 계획을 세운 뒤에 **일기를 쓰러 가지 않습니다.**
           아직 하지도 않은 일을 일기로 쓰는 것은 앞뒤가 맞지 않습니다.
           계획표를 인쇄해서 들고 가고, 홈으로 돌아갑니다.
           활동을 마친 뒤에는 **홈의 '오늘의 여가 계획' 카드**에서
           `활동을 했어요` 를 눌러 일기로 갑니다. */
      /* ★★ **인쇄를 둘로 갈랐습니다** (2026-09-01 · 선생님 말씀 —
           「계획표 인쇄하기를 두 개로 갈라서 하나는 따라 쓰기 하나는
            그림 나열하기로, 선택하게」).
         둘 다 **계획표 한 장 + 그 아래 학습지**이고, 아래 반쪽만 다릅니다.
           쓰기 판   그 단계의 쓰기 학습지 (1 따라 쓰기 · 2 빠진 낱말 · 3 스스로)
           그림 나열 그림을 오려 빈 칸에 순서대로 붙이기 (글씨가 힘든 학생)
       ⛔ 두 장으로 뽑지 마세요 — 한 번에 한 가지만 나갑니다. 종이 한 장이
          그날 들고 다닐 학습지입니다.
       ★★ **그림 나열은 1단계에만** 둡니다 (2026-09-02 · 선생님 말씀 —
           「그림 나열이 2,3단계도 다 있구나~~ 1단계에만 넣어 주고 2,3단계는
            빼 줘」). 오려 붙이기는 **글씨를 아직 쓰기 어려운 학생**을 위한
           길입니다. 2·3단계는 낱말을 채우고 제 말로 쓰는 단계라, 단추가 둘이면
           오히려 쉬운 쪽으로 내려가게 됩니다.
         ▸ 그래서 2·3단계는 예전처럼 **단추 하나**(계획표 인쇄하기)입니다.
         ⛔ 이 갈래는 네 곳이 함께 지킵니다 — 계획하기(여기) · 계획 모음 ·
            계획표 낱장 창 · 포트폴리오 책자. 한 곳만 고치면 어긋납니다. */
      var lvNow = (student && student.diaryLevel) || 1;
      var wsName = { 1: '따라 쓰기', 2: '빠진 낱말', 3: '스스로 쓰기' }[lvNow] || '따라 쓰기';
      var printPlan = function (mode) {
        var pl = App.store.plan(saved) || previewPlan;
        App.printNode(html`<${React.Fragment}>
          <${C.PlanSheet} plan=${pl} student=${student} />
          <${C.PlanWorksheet} plan=${pl} student=${student} mode=${mode} />
        <//>`);
      };
      action = (lvNow === 1)
        ? html`<div class="two-acts">
            <${C.Btn} kind="primary" icon="print"
              onClick=${function () { printPlan('write'); }}>계획표 · ${wsName}<//>
            <${C.Btn} icon="print" className="pastel-blue"
              onClick=${function () { printPlan('cut'); }}>계획표 · 그림 나열<//>
          </div>`
        : html`<${C.Btn} kind="primary" icon="print"
            onClick=${function () { printPlan('write'); }}>계획표 인쇄하기<//>`;
    } else if (key === 'confirm') {
      action = html`<${C.Btn} icon="save" onClick=${save}>계획 저장하기<//>`;
    } else if (key === 'supplies') {
      action = html`<${C.Btn} icon="next" onClick=${next}>다 골랐어요<//>`;
    } else if (key === 'who') {
      /* ★ **여러 개 고르는 화면**은 `다 골랐어요`, 한 개 고르는 화면은 `다음`.
           한 명 고르고 바로 `다음` 을 누르면 '더 고를 수 있다' 는 것을 모르고
           지나갑니다. 단추 글씨가 그것을 알려 줍니다. */
      action = html`<${C.Btn} kind="primary" icon="next" disabled=${!canNext()}
        onClick=${next}>다 골랐어요<//>`;
    } else if (key === 'when' || key === 'time') {
      /* 날짜·시간대는 한 개만 고르므로 그냥 `다음` */
      action = html`<${C.Btn} kind="primary" icon="next" disabled=${!canNext()}
        onClick=${next}>다음<//>`;
    } else if (key === 'place') {
      action = html`<${C.Btn} icon="next" disabled=${!canNext()} onClick=${next}>다음<//>`;
    } else if (key === 'area' || key === 'what') {
      /* ★ 새로 넣었습니다. 예전에는 이 두 질문에만 넘어가는 단추가 없어서
           고르면 저절로 넘어갔습니다. 이제 모든 질문이 같습니다 —
           고르고 아래 단추를 눌러야 넘어갑니다.
         ★ 글씨는 둘 다 `다음` 입니다. 한 화면에 `다음` 이 하나만 있도록
           쪽 넘기는 단추는 `활동 더 보기` 로 바꿨습니다 (위를 보세요).
           하위 활동을 고르는 화면(`subCard`)에서는 내보내지 않습니다:
           그 화면은 활동을 아직 고르는 중이라 넘어갈 수 없습니다. */
      /* ★ 하위 활동 화면에도 **「다음」을 둡니다** (2026-09-02).
           예전에는 「그 화면은 아직 고르는 중」이라며 내보내지 않았는데,
           이제는 고르고 나서도 그 화면에 머무르므로 **넘어갈 길**이 있어야 합니다.
         ▸ 아직 아무것도 안 골랐으면 흐리게(disabled) 있습니다 — 무엇을 해야
           하는지는 그대로 보입니다. */
      action = html`<${C.Btn} kind="primary" icon="next" disabled=${!canNext()}
            onClick=${next}>다음<//>`;
    }

    /* '다시 고르기' 는 흰 칸 안 맨 위에 둡니다.
       홈 단추 옆에 있으면 '홈으로 나가기' 와 헷갈립니다 — 하는 일이 다릅니다.
       첫 질문에서는 돌아갈 앞 질문이 없어 아예 내보내지 않습니다
       (예전에는 '그만두기' 가 나왔는데, 홈 단추와 똑같이 홈으로 가서 없앴습니다). */
    /* 흰 칸 맨 위 한 줄 : 왼쪽 `앞 질문으로` · 오른쪽 **지금까지 만든 한 문장**.
       문장은 고를 때마다 자라나므로, 학생이 앞에서 무엇을 골랐는지
       화면을 되돌아가지 않아도 알 수 있습니다. */
    /* 계획을 확인해요 화면에는 두지 않습니다 — 바로 아래 계획표에
       똑같은 문장이 이미 크게 나와서 같은 말을 두 번 하게 됩니다. */
    var soFar = (!saved && !subCard && key !== 'confirm') ? sentenceSoFar() : '';
    /* 흰 칸 맨 위에는 **문장만** 둡니다.
       ★ 앞으로 가는 화살표가 맨 위 줄(제목 앞)로 올라갔으므로,
         흰 칸 안에 또 두면 화살표가 둘이 되어 어느 것을 눌러야 할지
         헷갈립니다 (규칙 7 — 중복 금지).
       ※ 하위 활동 화면에서 `다른 활동 고르기` 도 맨 위 화살표가 합니다
         (`p.onBack` 이 `back()` 을 부르도록 아래에서 이어 두었습니다). */
    var backBtn = soFar
      ? html`<div class="plan-top" aria-live="polite">
          ${lv === 1
            /* 1단계 : 그림 띠 + 그 아래 문장 한 줄 */
            ? html`<div class="plan-l1">
                <span class="pic-sofar"
                  aria-label=${'지금까지 고른 것 : ' + planPics().map(function (it) { return it.label; }).join(', ')}>
                  ${planPics().map(function (it, i) {
                    return html`<${React.Fragment} key=${it.key}>
                      ${i > 0 && html`<span class="pic-sofar-sep" aria-hidden="true">›</span>`}
                      <span class="pic-sofar-item" role="img" aria-label=${it.label}>${it.art}</span>
                    <//>`;
                  })}
                </span>
                <span class="plan-l1-say">${soFar}</span>
              </div>`
            : (lv === 2
              /* 2단계 : 빈칸이 채워지는 문장 (고른 낱말은 빨강) */
              ? planBlankLine()
              /* 3단계 : 문장만 */
              : html`<span class="plan-sofar">${soFar}</span>`)}
        </div>` : null;

    return html`<div class="app" data-corner="plan">
      <${C.TopBar} title="여가 계획하기"
        onBack=${back}
        backLabel=${subCard ? '다른 활동 고르기' : (step > 0 ? '앞 질문으로' : '나의 여가로')}
        onTitle=${goHome}>
        ${!saved && html`<${C.Dots} total=${KEYS.length} current=${step} />`}
      <//>

      <!-- ★ tall — 흰 칸을 가득 씁니다 (2026-08-26 · 일기 화면과 같은 까닭).
             85% 만 쓰면 그 15% 가 그대로 고르는 카드에서 빠집니다. -->
      <!-- ★★★ **계획하기는 좌우 쪽으로 나누지 않습니다** (2026-09-04 · 선생님이
             교실 전자칠판에서 찍어 보내 주신 사진 — 5 / 8 「언제쯤 할까요?」
             화면에 고를 카드가 **한 장도 없고** 아래에 1 / 2 만 있었습니다).
           까닭 : 흰 칸은 내용이 넘치면 좌우 쪽(다단)으로 나눕니다. 그런데
           다단은 **줄이기(zoom)를 하기 전 높이**로 쪽을 가릅니다. 그래서 눈에는
           자리가 넉넉해 보이는데도 카드 묶음이 통째로 2쪽으로 밀려나고,
           1쪽에는 질문만 남아 **텅 빈 화면**이 됩니다. 이 고장은 이미
           common.js 의 onePage 주석에 적혀 있던 것입니다.
         ▸ 계획하기는 카드를 **제 손으로** 세 장씩 넘깁니다(arrowPager).
           흰 칸까지 또 나눌 까닭이 없습니다 — 넘치면 줄여서 한 쪽에 담습니다.
         ⛔ onePage 를 빼지 마세요. 빼면 전자칠판에서 빈 화면이 그대로 돌아옵니다.
         ⚠ 여가 일기도 같은 얼개입니다 — 거기서도 빈 화면이 보이면 같은 것을
           걸어 주세요 (지금은 완성 화면에만 걸려 있습니다).
         ⛔⛔ 이 주석 안에 **백틱 금지** — 백틱을 넣는 순간 html 템플릿이 거기서
             끊겨 화면이 통째로 죽습니다. 실제로 겪었습니다 (2026-09-04). -->
      <${C.Stage} top=${backBtn} action=${action} onePage=${true} tall=${true}>${body()}<//>
    </div>`;
  };
})();
