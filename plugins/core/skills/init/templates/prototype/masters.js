/*
 * 마스터: 여러 페이지가 공유하는 영역(Axure의 Master). 페이지에서 <div data-master="이름"></div>로 사용한다.
 * 마스터의 위젯 키는 페이지 위젯 키(E1…)와 겹치지 않게 접두사를 붙인다(예: HDR1).
 */
Proto.master('app-header', {
  html: `
    <nav class="wf-nav">
      <strong>LOGO</strong>
      <span class="wf-spacer"></span>
      <span data-if="vars.role === 'guest'"><a data-name="HDR1">로그인</a></span>
      <span data-if="vars.role !== 'guest'"><span data-text="vars.role + ' 님'"></span> · <a data-name="HDR2">로그아웃</a></span>
    </nav>`,
  elements: {
    HDR1: { name: '로그인 링크', notes: '프로토타입에서는 역할을 user로 바꾼다.' },
    HDR2: { name: '로그아웃 링크' }
  },
  interactions: {
    HDR1: { onClick: [['setVar', 'role', 'user'], ['toast', '[[vars.role]] 역할로 로그인했습니다']] },
    HDR2: { onClick: [['setVar', 'role', 'guest'], ['toast', '로그아웃되었습니다']] }
  }
});
