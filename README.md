# B:ON — 피트니스 트레이너 · 회원 통합 관리 앱

> **몸의 스위치를 켜다 (B:ON)**  
> 트레이너의 빠른 수업 완료·일지 작성·일정 관리와 회원의 PT 예약·수강권·인바디 추이 관리를 **Firebase Authentication + Cloud Firestore** 기반으로 실시간 양방향 동기화하는 반응형 웹 애플리케이션입니다.

---

## 주요 기능

### 1. 인증 및 역할 기반 연동 (Firebase Authentication + Firestore)
- **트레이너 / 일반 회원 분리 가입 및 로그인**: 이메일·비밀번호 기반 Firebase Auth 인증
- **고유 트레이너 코드 발급 및 연동**: 트레이너 가입 시 고유 코드(예: `TR-892A`)가 발급되며, 회원은 해당 코드로 담당 트레이너 워크스페이스에 즉시 연결됩니다.
- **화면 체험하기 (Demo Mode)**: 별도 로그인 없이도 트레이너/회원 양쪽 대시보드와 인터랙션을 바로 체험할 수 있습니다.

### 2. 트레이너용 워크스페이스
- **홈**: 오늘의 PT 스케줄 타임라인, 1분 내 원클릭 출석/수업 완료(및 되돌리기), 운동 일지 작성·수정 모달, 신규 예약 승인 요청 배너, 월 매출 요약 및 결제 등록
- **일정표**: 월간 달력(일자별 수업 건수 표시) + 30분 단위 세로 타임테이블, 빈 슬롯 열기/닫기, 승인제 예약 수락·거절(사유 입력), 확정 수업 취소
- **회원관리**: 잔여 회차 오름차순 자동 정렬(`재등록 임박` 배지), 회원 이름 검색, 상세 모달(잔여/총 회차 수정, 인바디 기록 추가/삭제, 코칭 메모 저장)
- **마이페이지**: 고유 초대 코드 복사, 취소 가능 시간/예약 오픈 기간(1·2·4주)/요일별 근무 시간/휴게 시간 설정 및 일정표·회원 화면 실시간 반영

### 3. 일반 회원용 워크스페이스
- **홈**: PT 수강권 잔여 회차·진행률 프로그레스 바, 다가오는 수업 일정(승인 대기/예약 확정) 및 취소 모달, 최근 트레이너 수업 일지 + 전체보기 모달
- **수업 예약**: 트레이너가 설정한 근무 시간·휴게 시간·예약 오픈 기간이 실시간 반영된 달력 및 30분 단위 슬롯 예약 신청
- **마이페이지**: 내 기본 정보, 담당 트레이너 코드 변경, 지표별(체중 · 골격근량 · 체지방률) 인바디 변화 추이 꺾은선 그래프(SVG Line Chart)

---

## 프로젝트 구조

```text
├── public/
│   └── _redirects               # Netlify SPA 라우팅 리다이렉트 설정
├── src/
│   ├── components/              # 재사용 가능한 UI 컴포넌트 (달력, 차트, 모달 뷰 등)
│   ├── context/
│   │   └── AppContext.tsx       # 전역 상태 및 Firestore 실시간 동기화 컨텍스트
│   ├── data/                    # 초기 샘플 스케줄 및 회원 데이터
│   ├── firebase/
│   │   └── config.ts            # Firebase App, Auth, Firestore 통합 초기화 및 에러 핸들러
│   ├── pages/                   # 페이지 단위 화면 (로그인, 회원가입, 트레이너/회원 대시보드)
│   ├── services/                # Firebase Auth / Cloud Firestore 비즈니스 로직
│   ├── types/                   # TypeScript 도메인 타입 정의
│   ├── App.tsx                  # 루트 라우터 및 ErrorBoundary 구성
│   ├── index.css                # Tailwind CSS v4 전역 스타일
│   └── main.tsx                 # React 엔트리 포인트
├── .env.example                 # 환경변수 템플릿 (실제 키 미포함)
├── .gitignore                   # .env, firebase-applet-config.json, dist 등 제외 설정
├── eslint.config.mjs            # Firestore 보안 규칙 ESLint 설정
├── firestore.rules              # Cloud Firestore 보안 규칙
├── index.html                   # HTML 엔트리 포인트
├── package.json                 # 빌드 스크립트 및 의존성 목록
└── vercel.json                  # Vercel SPA 라우팅 리write 설정
```

---

## 로컬 실행 방법

### 1. 저장소 클론 및 패키지 설치
```bash
npm install
```

### 2. 환경변수(`.env`) 설정
프로젝트 루트의 `.env.example` 파일을 복사해 `.env` 파일을 생성한 뒤, 본인의 Firebase 프로젝트 설정값을 입력합니다.

```bash
cp .env.example .env
```

`.env` 파일 예시:
```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_FIREBASE_DATABASE_ID=(선택사항: 기본 데이터베이스가 아닌 경우 지정)
VITE_FIREBASE_MEASUREMENT_ID=(선택사항)
```

> **참고 (Firebase Console 설정):**
> - **Authentication > Sign-in method**에서 **이메일/비밀번호** 로그인 공급자를 활성화해 주세요.
> - **Firestore Database > 규칙(Rules)**에 루트의 `firestore.rules` 내용을 적용해 주세요.

### 3. 개발 서버 실행
```bash
npm run dev
```
브라우저에서 `http://localhost:3000` 으로 접속합니다.

### 4. 프로덕션 빌드 및 미리보기
```bash
npm run build
npm run preview
```

---

## 외부 호스팅 배포 (Vercel / Netlify / GitHub Pages)

- **Vercel**: 루트에 `vercel.json`이 포함되어 있어 SPA 새로고침 시에도 `404` 없이 동작합니다. Vercel 대시보드의 **Project Settings > Environment Variables**에 `.env.example`의 `VITE_FIREBASE_*` 변수들을 등록한 후 배포하세요.
- **Netlify**: 빌드 시 `public/_redirects`가 `dist/_redirects`로 복사되어 SPA 라우팅이 자동 지원됩니다. Build command는 `npm run build`, Publish directory는 `dist`로 설정하고 동일한 `VITE_FIREBASE_*` 환경변수를 등록하세요.
- **GitHub Pages**: `.github/workflows/deploy-pages.yml`이 포함되어 있습니다. GitHub 저장소의 **Settings > Pages > Source**를 `GitHub Actions`로 설정하고, **Settings > Secrets and variables > Actions**에 `VITE_FIREBASE_*` 시크릿을 등록한 뒤 `main` 브랜치에 푸시하면 자동 배포됩니다. (`.github/workflows/ci.yml`은 코드 푸시/PR 시 빌드 및 린트 검증을 수행합니다.)
