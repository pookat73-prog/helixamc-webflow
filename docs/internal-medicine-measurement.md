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

## 진료 영역 모바일 상세 열기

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

화면·센터·CSV의 지표명은 **모바일 상세 열기**로 구분한다. 전송 이벤트 이름은 `internal_medicine_area_detail_open`을 유지한다. PC 카드 본문에는 상세 진입 동작이 없고 시술 링크 5개는 미연결 상태이며, 기존 영상종양센터 링크는 별도의 지점 CTA다. 이 클릭들을 모바일 상세 열기로 바꾸지 않는다. 모바일은 상세창 UI의 범위를 뜻하며 페이지 진입 시 정한 `device`와 구분한다.

## 센터의 방문 연결 기준

도달·체류·모바일 상세를 연 방문 수는 `content_view_id`로 집계한다. 기존 `internal_medicine_page_view`에는 이 값이 없으므로, 기존 세션 모듈이 JSON에 넣는 `sid + step`은 page_view와의 연결 확인에만 쓴다. 방문 수를 `sid + step`으로 합치지 않는다.

같은 `sid + step`에 page_view 1개와 `content_view_id` 1개가 고유하게 연결돼야 해당 page_view의 계측 관측을 확인한다. 누락·모호한 중복·식별자 충돌은 **연결 확인 필요**로 표시한다. 정상 연결된 새 방문과 도달 기록 없는 기존 page_view가 섞이면 **부분 측정**이다. 선택 범위에 섹션 기록이 없으면 **미측정**으로 표시하고 숫자를 채우지 않는다. 이 판정은 운영 배포 성공이나 실제 미발생의 증명이 아니다.

부분 측정의 체류 비율은 해당 섹션 도달이 관측된 고유 `content_view_id` 수를 분모로, 그 집합 안에서 체류가 관측된 표식 수를 분자로 쓴다. page_view 수나 체류 전송 횟수로 대체하지 않는다. 모바일 상세 열기 횟수는 재열기를 포함하지만, 연 방문 수는 같은 `content_view_id`를 한 번만 센다. 센터 내보내기의 기준 JSON에는 연결 여부의 건수 진단도 포함한다.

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
