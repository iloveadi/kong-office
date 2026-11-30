# 콩 비서실 현황판

김웅님의 블로그스팟 9곳과 카트픽을 한 화면에서 보는 통합 대시보드입니다.
모바일 '홈 화면에 추가'로 앱처럼 쓸 수 있는 PWA입니다.

- 배포: <https://iloveadi.github.io/kong-office/>
- 운영 채널: **블로그스팟 9 + 카트픽 1 = 10곳**

## 무엇을 보여주나

| 영역 | 내용 |
| --- | --- |
| 상단 요약 | 운영 채널 수, 블로그스팟 공개 글 수, 서치콘솔 색인 대기 건수, 마지막 갱신 시각 |
| 블로그스팟 9종 | 블로그별 총 공개 글 수, 최신 글 제목·날짜(클릭하면 글로 이동), 오늘 발행 편수, 바로가기 |
| 카트픽 | 글 수와 최신 글 |
| 서치콘솔 | 색인 대기 건수·하루 한도·예상 소요일, 지난 실행 결과 |
| 다음 예정 (맨 위) | 매일 발행·아침 브리핑·색인 요청 등 예정된 작업 |
| 잠금 화면 | 첫 접속 시 비밀번호 입력, 통과 후 1시간 동안 쿠키로 유지(본문·데이터는 해제 후 표시) |

## 데이터 갱신

`data.json`은 손으로 쓰지 않고 스크립트가 실제 사이트를 조회해 만듭니다.

```bash
python3 scripts/update_data.py
# 서치콘솔 대기 건수까지 notes.md에서 다시 읽으려면
python3 scripts/update_data.py --notes ../scheduled-actions/🔍-블팟-5종-서치콘솔-색인-요청-이어가기/notes.md
```

- 블로그스팟: `https://{블로그주소}/feeds/posts/default?alt=json&max-results=20` 의
  `openSearch$totalResults`(총 글 수)와 최근 글 20건(오늘 발행 편수 계산)을 읽습니다.
- 카트픽: `/sitemap.xml`의 글 주소를 세어 총 편수를 구하고, `/rss`에서 최신 글을 읽습니다.
- 추측값은 넣지 않습니다. 조회에 실패한 채널은 `ok: false`로 남고 화면에 그대로 드러납니다.

## 구조

```
index.html            화면 뼈대
assets/style.css      콩 비서실 테마(노란 ㄷ 캐릭터, 크림 배경)
assets/app.js         data.json 렌더링
data.json             현재 데이터(스크립트가 생성)
manifest.json         PWA 매니페스트
sw.js                 오프라인 캐시(화면·스크립트는 네트워크 우선)
icons/                앱 아이콘(192·512·maskable·apple-touch)
scripts/update_data.py  데이터 수집 스크립트
```

## 배포

GitHub Pages(`main` 브랜치 루트)로 서비스합니다. `.nojekyll` 파일로 Jekyll 처리를 끕니다.
`assets/*.css|js` 주소 뒤의 `?v=` 값을 올리면 브라우저 캐시(10분)를 건너뛰고 즉시 반영됩니다.
