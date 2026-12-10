# 홈페이지 유지보수 가이드

작업 전 [AGENTS.md](../AGENTS.md)와 [기술 제약](../CLAUDE.md)을 먼저 확인한다.

화면·이미지·모션·UI/사용자 동선 변경은 아래 영역별 검사에 더해 [브라우저 검증 기준](browser-verification.md)의 Chromium·실제 WebKit PC/모바일 검사를 필수로 수행한다. 스테이징 후보와 운영 반영 뒤 실제 URL에서 확인한다. WebKit 미설치·실행 실패·검사 실패는 통과가 아니며 필수 결과가 없으면 해당 운영 반영을 보류한다. Android Chrome·iPhone Safari 실기기 여부는 각각 별도로 기록한다.

| 변경 영역 | 영향 범위와 기존 검사 | 원복 단위 |
| --- | --- | --- |
| 공통 메뉴·예약·스크롤 | 공통 모듈을 실제로 사용하는 페이지와 사용하지 않는 예외를 확인한다. `node scripts/check-site-quality.mjs`, `node scripts/test-floating-cta-focus.mjs`, `node scripts/test-floating-cta-submit.mjs`와 영향 페이지의 모달 열기·닫기·포커스·스크롤 복귀를 확인한다. | 공통 자산과 이를 선택하는 코드 설정의 이전 조합 |
| 공통 CSS·Webflow 디자인 | 영향을 받는 클래스, 컴포넌트, 사용 페이지와 breakpoint 양쪽의 반응형을 확인한다. 페이지 공통 규칙을 수정한 경우 공통 사용자 동선도 확인한다. | 수정한 클래스·속성·breakpoint와 컴포넌트 또는 인스턴스의 이전 값 |
| 로더·Hero·측정 | 페이지 Head, Site Head와 Footer가 선택하는 고정 자산을 대조한다. `node scripts/test-performance-loader-requests.mjs`, `node scripts/test-measurement-coverage.mjs` 및 영향 페이지의 기존 브라우저 검사로 중복 실행과 지연·실패 시 핵심 UI의 동작을 확인한다. | 변경된 Page Head·Site Head·Footer 원문과 그 조합의 이전 고정 자산 |
| 콘텐츠·이미지 교체 | 수정한 부분과 인접 영역을 비교한다. 대표 데스크톱·모바일에서 대체문구, 크기, 가로 넘침과 기존 CTA를 확인한다. | 이전 콘텐츠, 이미지·영상 참조와 요소 설정 |
| 신규 진료과·지점 페이지 | 기존 호환 페이지의 템플릿과 고유 경로, 제목, 공통 기능 연결을 확인한다. 직접 이동·새로고침·다른 페이지 이동·대표 반응형을 검사한다. 의료진 템플릿이 관련되면 `node scripts/test-doctor-pages.mjs`를 실행한다. | 변경된 페이지·참조 및 연결 설정 |
| CMS·폼·기타 사이트 설정 | 실제 게시 범위의 변경 내역을 확인한다. 예약 관련 기능은 합성 입력과 모의 응답으로 검증한다. | 실제로 변경된 설정의 이전 값 또는 검증된 복구 지점 |

## 게시 전후 기록

Site Quality Checks는 PR과 브랜치 push에서 로더 요청·중복 초기화 검사와 Chromium·WebKit PC/모바일 검사를 실행한다. 브라우저 검사는 현재 저장소의 공통 메뉴와 예약창을 격리된 테스트 문서에서 실행한다. 실제 게시 페이지의 화면과 동선은 변경 범위에 맞춰 따로 검증한다.

CDN 작업은 같은 입력 커밋의 품질 검사 통과를 기다린다. 목록에 지정된 자산의 캐시 퍼지나 예열 요청이 재시도 후에도 실패하면 해당 작업이 실패한다. 생성 파일이 자동 커밋되면 예열은 생성 후 커밋을 대상으로 실행한다. GitHub에서 검사 실패 시 PR 병합을 제한하려면 두 브랜치에 `JavaScript and accessibility contracts`, `Browser smoke (chromium)`, `Browser smoke (webkit)`을 필수 검사로 지정한다.

1. 게시 대상과 현재 실제 자산, 배포 후보, 변경 범위 및 원복 자료의 대응을 확인한다.
2. 새 파일과 디렉터리가 로더 목록과 배포 워크플로의 경로 필터에 포함되는지 확인한다. CDN의 실제 고정 URL 응답과 자산 해시를 [Site Quality Checks](../.github/workflows/site-quality.yml) 및 영향 기능의 기존 검사 결과와 대조한다.
3. 게시 범위와 원복 가능성을 수동으로 검토한다. GitHub 검사와 별개로 Webflow 게시 승인 범위를 확인한다.
4. 승인된 대상만 게시한 뒤 공개 HTML, 실제 응답·로더, 영향받는 동작을 확인한다. 화면·UI 영향 변경은 Chromium과 실제 WebKit으로 운영 재확인하고 엔진·버전, PC/모바일 크기, 캡처·로그를 남긴다. Android Chrome·iPhone Safari 실기기는 각각 기기·OS·브라우저 버전 또는 미검증 사유를 기록한다.
5. 원복은 변경 범위에 맞춰 승인된 항목과 묶인 조합만 되돌린다. 이전 자산과 동작을 게시 직후 확인한다.
