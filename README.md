# 생활계산기: 자동으로 돌아가는 광고 수익 사이트

연봉 실수령액·시급·퇴직금·대출·적금 계산기 **235페이지**를 자동 생성하는 정적 사이트입니다.
"연봉 4500 실수령액", "시급 12000원 월급" 같은 검색어마다 전용 페이지가 만들어져 검색 유입을 받고,
Google AdSense 광고(선택적으로 쿠팡 파트너스)로 수익이 납니다.

- 서버 비용 0원 (GitHub Pages 무료 호스팅)
- 매달 1일 자동 재빌드·배포 + 검색엔진(Bing·네이버) 자동 알림(IndexNow)
- 계산은 전부 브라우저에서 처리 → 유지보수 거의 없음
- 필요한 돈: 도메인 1년 약 1~2만원 (AdSense 승인에 사실상 필수)

## 직접 해야 하는 일 (한 번만)

1. **도메인 구매** (가비아, Cloudflare Registrar 등). 예: `moneycalc.kr`
2. **GitHub 공개 저장소 만들기** → 이 폴더의 파일을 전부 올리기 (`dist` 폴더 제외)
3. 저장소 **Settings → Pages → Source: GitHub Actions** 선택
4. **Settings → Secrets and variables → Actions → Variables** 에 추가
   - `SITE_URL` = `https://내도메인`
   - `INDEXNOW_KEY` = `1aa874fe4bbe7a528d8f12a65f4d8bb6` (미리 만들어 둔 값, 그대로 사용)
5. **Settings → Pages → Custom domain** 에 도메인 입력, 도메인 업체 DNS에 아래 등록
   - A 레코드 `@` → 185.199.108.153 / 185.199.109.153 / 185.199.110.153 / 185.199.111.153
   - CNAME `www` → `<GitHub아이디>.github.io`
   - 연결되면 "Enforce HTTPS" 체크
6. **Actions 탭 → build-and-deploy → Run workflow** 로 첫 배포
7. **Google Search Console**, **네이버 서치어드바이저**에 사이트 등록 → `/sitemap.xml` 제출
8. 사이트가 공개되고 1~2주 뒤 **Google AdSense 신청**. 승인되면 Variables에 `ADSENSE_CLIENT` = `ca-pub-xxxxxxxx` 추가 → 자동으로 광고·ads.txt 적용
9. (선택) **쿠팡 파트너스** 가입 후 배너 HTML을 `config.json` 의 `coupangBannerHtml` 에 넣기 (대가성 문구는 자동 표시)

## 1년에 한 번 할 일
매년 1월, `config.json` 의 `rates` (국민연금·건강보험·고용보험 요율, 최저시급, 연도)만 새 값으로 고치면
전체 페이지가 다시 만들어집니다.

## 로컬에서 미리보기
```
node build.js        # dist/ 생성
npm run preview      # http://localhost:8080
```

## 계산 기준 (2026)
국민연금 4.75%(기준소득월액 40만~637만원), 건강보험 3.595%, 장기요양 건강보험료의 13.14%, 고용보험 0.9%,
소득세는 근로소득공제·인적공제·근로소득세액공제·표준세액공제를 반영한 연말정산 기준 추정치입니다.
최저시급 10,320원(월 209시간 2,156,880원).
