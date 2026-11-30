# 내과 섹션·진료 영역 행동 계측

`/internal-medicine`은 `internal-medicine/bootstrap.js`가 실제 섹션 ID를 연결한 뒤 같은 고정 버전의 `global/section-reach.js`를 불러온다. 계측은 GSAP과 독립적이다. 운영자·스테이징 제외와 기존 페이지·스크롤·페이지 체류·지점 CTA 이벤트를 유지한다.

## 섹션

| key | DOM / 콘텐츠 ID | 화면 내용 |
| --- | --- | --- |
| hero | hx-im-hero | 첫화면 |
| intro | hx-im-intro | 진료 방향 |
| insight | hx-im-insight | 심도 있는 통찰 |
| partnership | hx-im-partnership | 러닝 메이트 |
| process | hx-im-process | 진료 프로세스 |
| areas | hx-im-areas | 진료 영역 |
| outro | hx-im-outro | 지점 선택 |

- 도달: `internal_medicine_sec_<key>`, `item_type=section_reach`. 화면의 위 75% 영역에 보이는 섹션이 교차하면 페이지 진입당 섹션별 1회 기록한다.
- 체류: `internal_medicine_dwell_<key>`, `item_type=section_dwell`, `dwell_sec`. 도달한 섹션이 화면의 40% 또는 자기 높이의 50% 이상 보이는 활성 시간을 누적한다. 누적 1초 미만은 전송하지 않는다. 숨긴 탭·60초 무조작·모바일 상세창 뒤의 본문은 제외한다.
- 체류는 숨김·이탈 때 아직 보내지 않은 증가분만 보낸다. 도달 이벤트 수와 체류 이벤트 수를 나누어 방문 체류율을 계산하면 안 된다.
- `content_type=section`, `content_id=위 ID`, `content_view_id=im-…`를 함께 보낸다. 같은 페이지 진입의 도달·체류·직접 열기는 같은 `content_view_id`를 쓴다. 이 값은 사람 또는 GA4 세션을 뜻하지 않는다.
- 새 이벤트의 `device`는 해당 페이지 진입 시 767px 이하/초과로 정하고 반응형 전환 중 유지한다. PC·모바일 콘텐츠 ID는 같다. DOM 교체·왕복 스크롤·크기 전환은 도달을 다시 만들지 않는다.

## 진료 영역 직접 열기

| 콘텐츠 ID | 진료 영역 |
| --- | --- |
| hx-im-area-respiratory-cardiology | 호흡기 & 순환기 |
| hx-im-area-kidney-urinary | 신장 & 비뇨기 |
| hx-im-area-digestive-hepatobiliary | 소화기 & 간담도 |
| hx-im-area-neurology-immunology | 신경 & 면역 |
| hx-im-area-endocrinology | 내분비 |
| hx-im-area-oncology | 종양 |

`internal_medicine_area_detail_open`은 신뢰된 사용자 클릭·키보드 입력으로 모바일 상세창이 실제 열린 뒤에만 보낸다. `item_type=care_area_detail_open`, `content_type=care_area`, `content_id`, `content_view_id`, `section_key=areas`, `open_source=user`, `display_mode=dialog`를 보낸다.

PC는 상세가 기본 본문에 표시되므로 직접 열기 동작이 없다. 기본 표시·초기화·프로그램의 `.click()`·반응형 전환은 열기로 기록하지 않는다. 사용자가 닫았다 다시 여는 행동은 새 열기 1회이며, 같은 방문 수로 집계한다. 공통 `ui_click`과 합산하지 않는다.

## 검증

```sh
node scripts/test-section-reach.mjs
node scripts/test-surgery-cta-measurement.mjs
node scripts/test-measurement-coverage.mjs
node scripts/test-performance-loader-requests.mjs
node scripts/test-internal-medicine-measurement.cjs
```

브라우저 검사는 실제 공개 화면 구조를 읽고 후보 스크립트를 메모리에서 대체한다. 운영 수집 요청은 가로채 모의 응답하며 예약·전화·광고 전송도 차단한다. `HELIX_IM_HTML`, `HELIX_IM_BOOTSTRAP`, `HELIX_IM_REPORT_DIR`로 확인한 HTML·배포 후보·증거 경로를 지정할 수 있다. 이 검사는 운영 저장 성공이나 운영 게시 완료의 증거가 아니다.

계측 시작일은 운영에서 새 고정 버전을 불러오는 것과 원본 저장을 확인한 뒤 확정한다. 섹션 계측이 없는 과거 기간은 미측정이며, 스크롤 깊이나 전체 체류에서 소급 추정하지 않는다.
