/*
 * 프로토타입 설정과 기능 목록. prototyper가 관리한다.
 * - roles / vars: docs/harness/project.md의 "사용자 역할"과 일치시킨다.
 * - views: 적응형 뷰(첫 번째가 기본 뷰). 화면에서 data-if="view === 'phone'" 처럼 분기할 수 있다.
 * - load: features/<ID>.js 파일 목록. 기능을 추가하면 이 배열에 한 줄을 Edit으로 추가한다.
 */
Proto.config({
  title: '{{PROJECT}}',
  home: null,                 // 첫 페이지 ID. null이면 첫 번째로 정의된 페이지
  align: 'center',            // 페이지 정렬: 'center' | 'left'
  fidelity: 'design',         // 기본 보기: 'design'(design.css 적용) | 'wire'(회색조 와이어프레임)
  roles: ['guest', 'user', 'admin'],
  roleVar: 'role',
  vars: { role: 'guest' },
  views: [
    { id: 'base', name: '기본', width: 1280 },
    { id: 'tablet', name: '태블릿', width: 768 },
    { id: 'phone', name: '모바일', width: 375 }
  ]
});

Proto.load([
  '_example'                  // 첫 기능을 추가할 때 이 줄과 features/_example.js를 삭제한다
]);
