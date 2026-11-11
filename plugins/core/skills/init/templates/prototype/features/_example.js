/*
 * 예시 기능. 플레이어 기능(페이지 패널, 노트·푸트노트, 이벤트 → 케이스 → 액션, 동적 패널과 애니메이션,
 * 변수와 [[식]], 적응형 뷰, 라이트박스, 마스터, 권한 리다이렉트)을 보여준다.
 * 첫 실제 기능을 추가할 때 삭제하고 manifest.js의 '_example'도 지운다.
 */
Proto.feature('F-000', '예시: 게시판', function (P) {
  const posts = [
    { id: 1, title: '첫 번째 글', author: 'user1', date: '2026-11-01' },
    { id: 2, title: '두 번째 글', author: 'user2', date: '2026-11-02' },
    { id: 3, title: '세 번째 글', author: 'admin', date: '2026-11-03' }
  ];

  P.page({
    id: 'F-000-S1',
    title: '게시글 목록',
    path: '/posts',
    menu: ['게시판'],
    notes: {
      '설명': '게시글을 최신순으로 보여준다. 글쓰기는 F-000-S2.',
      '규칙': '- 검색어는 2자 이상 (**F-000-BR1**)\n- 글쓰기는 로그인 사용자만 (**F-000-BR2**)'
    },
    elements: {
      E1: { name: '검색어 입력', notes: '2자 미만이면 F-000-M1 표시 (F-000-BR1)' },
      E2: { name: '검색 버튼', notes: '"없음"을 입력하면 빈 목록 상태를 보여준다' },
      E3: { name: '목록 패널', notes: { '상태': 'filled / empty / loading', '비고': '콘솔 탭에서 상태를 직접 바꿀 수 있다' } },
      E4: { name: '글쓰기 버튼', notes: 'role이 guest가 아니면 표시 (F-000-BR2)' },
      E5: { name: '제목 링크' }
    },
    html: () => `
      <div data-master="app-header"></div>
      <div class="wf-row between">
        <h1>게시글</h1>
        <button class="wf-btn primary" data-note="E4" data-if="vars.role !== 'guest'"><i class="wf-icon" data-icon="edit"></i>글쓰기</button>
      </div>
      <div class="wf-row" style="margin-bottom:12px">
        <div class="wf-field" style="margin:0"><input data-note="E1" placeholder="검색어"><div class="wf-err" hidden></div></div>
        <button class="wf-btn" data-note="E2"><i class="wf-icon" data-icon="search"></i>검색</button>
      </div>
      <div data-panel="list" data-default="filled" data-note="E3">
        <div data-state="filled">
          <table class="wf-table">
            <tr><th>번호</th><th>제목</th><th data-if="view !== 'phone'">작성자</th><th>작성일</th></tr>
            ${posts.map((p) => `<tr><td>${p.id}</td><td><a data-note="E5" data-id="${p.id}">${p.title}</a></td><td data-if="view !== 'phone'">${p.author}</td><td>${p.date}</td></tr>`).join('')}
          </table>
          <div class="wf-pagination"><span class="on">1</span><span>2</span></div>
        </div>
        <div data-state="empty"><div class="wf-box wf-muted" style="text-align:center">게시글이 없습니다.</div></div>
        <div data-state="loading"><div class="wf-skeleton"></div><div class="wf-skeleton"></div><div class="wf-skeleton"></div></div>
      </div>`,
    interactions: {
      E2: {
        onClick: [
          { case: '검색어 2자 미만', if: "len(trim(value('E1'))) < 2", do: [['error', 'E1', '검색어는 2자 이상 입력하세요. (F-000-M1)']] },
          { case: '결과 없음', if: "trim(value('E1')) === '없음'", do: [['clearErrors'], ['setState', 'list', 'loading'], ['wait', 400], ['setState', 'list', 'empty', { anim: 'fade' }]] },
          { case: '결과 있음', do: [['clearErrors'], ['setState', 'list', 'loading'], ['wait', 400], ['setState', 'list', 'filled', { anim: 'fade' }]] }
        ]
      },
      E4: { onClick: [['go', 'F-000-S2']] },
      E5: { onClick: [['go', 'F-000-S3', { id: '[[el.dataset.id]]' }]] }
    }
  });

  P.page({
    id: 'F-000-S2',
    title: '게시글 작성',
    path: '/posts/new',
    menu: ['게시판'],
    roles: ['user', 'admin'],
    deny: 'F-000-S1',
    notes: '로그인 사용자만 접근한다. guest로 열면 F-000-S1로 이동한다.',
    elements: {
      E1: { name: '제목', notes: '필수, 100자 이하' },
      E2: { name: '본문', notes: '필수' },
      E3: { name: '등록 버튼', notes: '검증 통과 → 완료 라이트박스 → 목록' },
      E4: { name: '취소 버튼' },
      E5: { name: '완료 확인 버튼' }
    },
    html: `
      <div data-master="app-header"></div>
      <h1>게시글 작성</h1>
      <div class="wf-field"><label class="req">제목</label><input data-note="E1" maxlength="100"><div class="wf-err" hidden></div></div>
      <div class="wf-field"><label class="req">본문</label><textarea data-note="E2"></textarea><div class="wf-err" hidden></div></div>
      <div class="wf-row end"><button class="wf-btn" data-note="E4">취소</button><button class="wf-btn primary" data-note="E3">등록</button></div>
      <div class="wf-modal" id="done"><div class="wf-dialog"><h3>등록되었습니다</h3><div class="wf-row end"><button class="wf-btn primary" data-note="E5">확인</button></div></div></div>`,
    interactions: {
      E3: {
        onClick: [
          { case: '필수 입력 누락', if: "!trim(value('E1')) || !trim(value('E2'))", do: [['clearErrors'], ['call', 'validate']] },
          { case: '등록', do: [['clearErrors'], ['open', 'done', { anim: 'slide-down' }]] }
        ]
      },
      E4: { onClick: [['back']] },
      E5: { onClick: [['close'], ['go', 'F-000-S1']] }
    },
    actions: {
      validate(ctx) {
        if (!ctx.value('E1').trim()) ctx.fieldError('E1', '제목을 입력하세요.');
        if (!ctx.value('E2').trim()) ctx.fieldError('E2', '본문을 입력하세요.');
      }
    }
  });

  P.page({
    id: 'F-000-S3',
    title: '게시글 상세',
    path: '/posts/{id}',
    menu: false,
    notes: 'URL 파라미터 id로 게시글을 표시한다. 없는 id면 오류 상태.',
    elements: { E1: { name: '목록 버튼' } },
    html: (ctx) => {
      const p = posts.find((x) => String(x.id) === String(ctx.params.id));
      return `<div data-master="app-header"></div>` + (p
        ? `<h1>${p.title}</h1><p class="wf-muted">${p.author} · ${p.date}</p><div class="wf-img r-16x9" data-alt="본문 대표 이미지 16:9"></div><p>본문 영역</p><p></p>`
        : `<div class="wf-alert error">게시글을 찾을 수 없습니다.</div>`) +
        `<button class="wf-btn" data-note="E1">목록</button>`;
    },
    interactions: { E1: { onClick: [['go', 'F-000-S1']] } }
  });
});
