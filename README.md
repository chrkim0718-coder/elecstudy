# 전기기사 왕기초 학습장 (elecstudy)

전기기사 필기 매일 학습 메일(Day 1~17)을 그대로 구조화한 **정적 웹앱**입니다. 빌드 과정이 없어 Vercel에 이 저장소를 그대로 연결하면 바로 배포됩니다.

- **Day 1~17 공개** (Step 0 전기 왕기초 5일 완주 + Step 1 회로이론·제어공학 10일 완주 + Step 2 전기자기학 진행 — 전위와 등전위면까지), 전체 로드맵은 55일 + 실전 회독
- 매일 06:00 학습 메일이 `data/lessons.json`에 새 Day를 올리면 이 페이지도 함께 새로워집니다.

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 페이지 뼈대 (상단 진도 배전함 · 사이드바 · 본문 · 암기 카드 보기 탭) |
| `styles.css` | 노란 안전모·작업반장 수첩 테마 (라이트/다크 모드 자동) |
| `app.js` | 데이터 로드, Day 렌더, 퀴즈 채점, 검색, 진도 저장, URL(`?day=6`) 라우팅 |
| `data/lessons.json` | 학습 데이터 (Day 1~17 본문·암기법·O/X·퀴즈 85문제·Step 0~6 로드맵) |
| `vercel.json` | 정적 배포 설정 (`cleanUrls`, `lessons.json` 재검증 캐시 헤더) |

## 기능

- **Day 1~17 본문**: 쉬운 원리 해설 · 비교표 · 암기법 · O/X 함정 점검 · 실수 TOP 3 · 3줄 암기 카드
- **인터랙티브 5문제 퀴즈**: 보기를 누르면 즉시 채점(합격/재시험 도장) + 왕친절 해설 펼침, 틀리면 “다시 풀기”
- **URL 공유**: `?day=6` 또는 `#day=6` 으로 특정 Day 바로 열기, Day를 바꾸면 주소도 `?day=N`으로 갱신
- **검색**: 제목·본문·암기법·O/X·퀴즈 해설까지 검색해서 해당 위치로 이동
- **진도 필터**: 사이드바 로드맵(Step 0~6)에서 전체 / 안 본 Day / 완료한 Day만 표시
- **암기 카드 모아보기**: Day별 3줄 요약과 핵심 암기법을 카드로 복습 (`?view=cards`)
- **localStorage 저장**: 항목별 개별 키 `done_day_1`…`done_day_55`, `quiz_day_1`… (사용자가 탭할 때만 기록, 초기 로드에서 덮어쓰지 않음)
- **매일 06:00 자동 업데이트**: `data/lessons.json`만 바뀌면 Vercel이 자동 재배포

## Vercel 배포

1. Vercel → **Add New → Project → Import** 에서 `chrkim0718-coder/elecstudy` 저장소를 선택합니다.
2. Framework Preset **Other**, Build Command 비움, Output Directory `.` (루트). `vercel.json`이 함께 있어 그대로 정적 배포됩니다.
3. 배포 후 `https://<프로젝트>.vercel.app/?day=6` 형태로 각 Day를 바로 공유할 수 있습니다.

CLI로는 저장소 폴더에서 `vercel --prod` 한 번이면 됩니다.

## 매일 아침 새 Day 추가

`06:00` 전기기사 학습 메일 루틴이 `notes/electrician-lessons.json`에 새 Day를 추가하면, 같은 파일을 이 저장소의 `data/lessons.json`으로 복사해 커밋·푸시하는 것으로 끝납니다.

```bash
cp notes/electrician-lessons.json elecstudy/data/lessons.json
cd elecstudy && git add data/lessons.json && git commit -m "Day N 학습 추가" && git push
```

새 Day를 넣을 때 `data/lessons.json`의 `lessons` 배열에 항목을 추가하고, `meta.current_day`·`meta.next_day`와 `roadmap`의 해당 Step 항목만 갱신하면 페이지·진도(분모 55일)·로드맵이 모두 자동으로 따라갑니다.

## 로컬 미리보기

```bash
python3 -m http.server 8000
# http://localhost:8000/?day=6
```
