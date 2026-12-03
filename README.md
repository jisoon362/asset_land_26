# 자산랜드

엑셀 "자산 포트폴리오" 대시보드를 웹으로 옮긴 정적 사이트(GitHub Pages).
주식·예적금·입출금·보험을 직접 입력하면 자산 추이, 섹터 비중, 종목별 손익을 보여줘요.
환율·주가는 외부에서 읽어옵니다.

## 올리는 법
1. GitHub에서 새 저장소 `asset_land` 생성 → 이 폴더의 파일을 전부 업로드(`.github` 폴더 포함)
2. Settings → Pages → Branch: `main` / root → `https://<아이디>.github.io/asset_land/`
3. (선택, 권장) Actions 탭 → "시세·환율 업데이트" → Run workflow. 이후 평일 2회 자동 갱신돼요.
   - 어떤 종목을 받을지는 `data/tickers.json` 에 있어요. 앱 설정 탭의 "Actions용 tickers.json 복사"로 내 보유 종목 목록을 만들어 붙여넣으세요.
   - 저장소가 public 이면 이 파일에 종목 코드가 노출돼요(수량·금액은 올라가지 않아요).

## 데이터는 어디에 저장되나요?
입력한 값은 **브라우저 localStorage**에만 저장돼요(저장소에 올라가지 않음).
기기를 바꾸거나 브라우저 데이터를 지우기 전에 설정 → 내보내기(JSON)로 백업하세요.

## 외부 데이터 읽는 순서
1. `data/market.json` (GitHub Actions가 갱신)
2. 환율: open.er-api.com
3. 시세: Yahoo Finance (브라우저에선 CORS 때문에 프록시를 거쳐 시도 → 막히면 설정 탭에서 현재가를 직접 입력)

## 구조
- `index.html / style.css` · `js/core.js`(저장·계산) · `js/api.js`(외부 데이터) · `js/charts.js`(SVG 차트) · `js/app.js`(화면)
- `scripts/update-market.mjs` + `.github/workflows/update.yml` : 시세·환율 자동 갱신
