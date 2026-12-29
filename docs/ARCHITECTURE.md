# Architecture & Multi-Agent Collaboration Guide

Tài liệu này quy định **Tech Stack**, **ranh giới kiến trúc**, và **quy ước chống xung đột (conflict-free workflow)** để nhiều agent (`Architect`, `[GAMEPLAY]`, `[UI]`, `[QA]`) có thể làm việc song song trong dự án **Creator Legacy** mà không sửa đụng file của nhau.

---

## 1. Tech Stack (Sprint 1)

| Thành phần | Công nghệ | Lý do chọn |
| :--- | :--- | :--- |
| **Ngôn ngữ** | TypeScript `5.8+` (`strict: true`) | Ép kiểu chặt chẽ qua `src/types/`, phát hiện lỗi hợp đồng dữ liệu ngay lúc compile. |
| **UI & Build** | React `19` + Vite `6` | Khởi chạy tức thì, mượt mà cho cả Dashboard Life Sim lẫn tương tác lưới Block-Edit. |
| **Styling** | Tailwind CSS `4` (`@tailwindcss/vite`) | Thiết kế Mobile-first nhanh, thân thiện người mới chơi trên điện thoại & PC. |
| **Testing** | Vitest `3` | Chạy unit test thuật toán Block-Edit, kinh tế & mô phỏng 100 kiếp trên Node không cần DOM. |
| **Lưu trữ** | Browser `localStorage` | Lưu tách biệt `RunState` (kiếp hiện tại) và `MetaSaveState` (Điểm Di Sản & Ngành đã mở khóa). |

---

## 2. Cấu trúc Thư mục & Ranh giới Kiến trúc

```text
game-1/
├── docs/                  # Tài liệu thiết kế, kiến trúc & đầu việc (Architect sở hữu)
├── src/
│   ├── types/             # [CONTRACT] Kiểu dữ liệu & chữ ký API chung (Pure types, 0 logic)
│   │   ├── content.ts     # Nền tảng, 8 Ngành (4 gốc + 4 mở khóa), Sở trường, Booking, Xu hướng
│   │   ├── creator.ts     # Hoàn cảnh sống, 3 Mối quan hệ, Sống còn, Tài chính, Kỹ năng, Kênh
│   │   ├── production.ts  # Phiên Mini-game Pha Quay (Timing/Sự cố) & Pha Edit Xếp Gạch (2x2..5x5)
│   │   ├── progression.ts # Khóa học, Thiết bị, Môi trường, Sự kiện, Thẻ Phát Triển
│   │   ├── roguelite.ts   # Lý do kết thúc kiếp, Điểm Di Sản, Cây Kế Thừa, MetaSaveState
│   │   ├── gameState.ts   # RunState, GameAction, TurnReport, GameCatalog, GameEngineApi
│   │   └── index.ts       # Barrel export duy nhất của src/types/
│   ├── core/              # [GAMEPLAY] 100% Pure TypeScript Engine (CẤM import React/DOM/ui)
│   │   ├── data/          # Dữ liệu tĩnh (niches, platforms, backgrounds, blocks, cards, events, meta)
│   │   ├── engine/        # Logic thuần (editingGrid, filmingSession, contentSimulator, lifeSim, turnResolver, legacySystem)
│   │   ├── rng.ts         # Seeded PRNG deterministic
│   │   └── index.ts       # Public Facade duy nhất xuất ra cho UI
│   ├── ui/                # [UI] Giao diện React + Tailwind Mobile-first
│   │   ├── hooks/         # useGameEngine.ts (cầu nối duy nhất gọi @core)
│   │   ├── components/    # HUD, SocialPanel, FilmingMiniGame, EditGridMiniGame, DevelopmentCardModal, Shop
│   │   ├── screens/       # MainMenu, RunDashboard, EndOfRun, LegacyShop
│   │   ├── styles/        # Tailwind entry & theme tokens
│   │   ├── App.tsx        # Root App
│   │   └── index.ts       # Barrel export
│   └── main.tsx           # Bootstrap gắn React vào #root
└── tests/                 # [QA] Unit tests & simulation tests (Vitest)
    ├── core/
    └── scenarios/
```

### 2.1. Quy tắc Phụ thuộc (Dependency Direction Rules)

```mermaid
flowchart TD
    UI["src/ui/ (React Views & Mini-game UI)"] -->|Chỉ gọi qua| CoreFacade["src/core/index.ts"]
    UI -->|Import type| Types["src/types/"]
    CoreFacade --> CoreInternal["src/core/engine/* & src/core/data/*"]
    CoreInternal -->|Import type| Types
    Tests["tests/ (QA)"] -->|Test trực tiếp| CoreFacade
    Tests -->|Test chi tiết| CoreInternal
    Tests -->|Import type| Types
```

1. **`src/types/` không được import bất kỳ file nào từ `src/core/`, `src/ui/`, hay `react`.** Chỉ chứa `type` và `interface` thuần túy.
2. **`src/core/` tuyệt đối không được import từ `src/ui/`, `react`, `react-dom`, hay truy cập `window`/`document`/`localStorage`.**
   - Toàn bộ logic **Block-Edit (`editingGrid.ts`)** (xoay khối 90°, kiểm tra hợp lệ `canPlaceBlock`, đặt/nhấc khối, tự xếp `autoPackBlocks`, tính điểm kín hàng/cột/lấp đầy bảng) phải là **Pure Functions** trong `src/core/engine/` để UI chỉ việc vẽ lưới và `[QA]` viết unit test dễ dàng.
   - Mọi yếu tố ngẫu nhiên **bắt buộc dùng `SeededRng`** từ `src/core/rng.ts`, **cấm dùng `Math.random()` trực tiếp** trong `src/core/engine/`.
3. **`src/ui/` không tự tính công thức game** (không tính chất lượng clip, điểm xếp gạch, tiền view, burnout, hay điểm Di Sản trong component React). Mọi tương tác gửi qua `src/core/index.ts` thông qua `src/ui/hooks/useGameEngine.ts`.
4. **Lưu trữ `localStorage` nằm ở tầng `src/ui/hooks/`** (tách 2 key: `creator_legacy_meta_v1` và `creator_legacy_run_v1`).

---

## 3. Quy ước Chống Xung Đột cho Nhiều Agent (Multi-Agent Protocol)

### 3.1. Ma trận Quyền Sở Hữu File (File Ownership Matrix)

| Vai trò | Thư mục / File được phép Ghi (Write) | Thư mục Chỉ Đọc (Read-Only) | Cấm tuyệt đối |
| :--- | :--- | :--- | :--- |
| **Architect** | `docs/**`, `src/types/**`, `package.json`, `tsconfig.json`, `vite.config.ts` | Toàn bộ repo | Không ghi đè logic chi tiết khi agent khác đang giữ lock |
| **`[GAMEPLAY]`** | `src/core/**` | `docs/**`, `src/types/**` | Không sửa `src/ui/**`, `src/types/**`, `tests/**` |
| **`[UI]`** | `src/ui/**`, `src/main.tsx`, `index.html` | `docs/**`, `src/types/**`, `src/core/index.ts` | Không sửa `src/core/**`, `src/types/**`, `tests/**` |
| **`[QA]`** | `tests/**` | Toàn bộ repo | Không tự ý sửa code sản phẩm (`src/core/**`, `src/ui/**`); báo lỗi bằng failing test |

### 3.2. Quy trình thay đổi Contract (`src/types/`)
- `src/types/` là **hợp đồng đóng băng (frozen contract)** cho mỗi đợt làm việc song song.
- Nếu `[GAMEPLAY]` hoặc `[UI]` cần thêm trường dữ liệu hoặc action mới: gửi đề xuất cho **Architect** cập nhật `src/types/` và chạy `npm run typecheck` trước khi đồng bộ sang các agent.

### 3.3. Tách File theo Module Nhỏ bên trong cùng một Vai trò
- Mỗi đầu việc trong `docs/TASKS.md` gắn với danh sách file cụ thể (VD: `editingGrid.ts` tách riêng với `lifeSim.ts` và `legacySystem.ts`; `EditGridMiniGame.tsx` tách riêng với `RunDashboardScreen.tsx`).
- File barrel (`src/core/index.ts`, `src/ui/index.ts`) chỉ cập nhật cuối cùng sau khi module con vượt qua `npm run typecheck`.

### 3.4. Quy ước Đường dẫn Import (Path Aliases)
Luôn dùng path alias đã cấu hình trong `tsconfig.json` và `vite.config.ts`:
- `@game-types/*` → `src/types/*` *(không dùng `@types/*` vì trùng namespace dành riêng của TypeScript/DefinitelyTyped)*
- `@core/*` → `src/core/*`
- `@ui/*` → `src/ui/*`

### 3.5. Tiêu chuẩn Hoàn thành (Definition of Done - DoD)
Trước khi bàn giao bất kỳ đầu việc nào trong `docs/TASKS.md`, agent bắt buộc kiểm tra:
1. Chỉ chỉnh sửa các file thuộc quyền sở hữu của vai trò mình.
2. `npm run typecheck` trả về `0 errors`.
3. `npm test` vượt qua toàn bộ bộ kiểm thử hiện có.
4. `npm run build` đóng gói thành công (với thay đổi liên quan đến `src/ui/` hoặc config).

---

## 4. Kiến trúc Mở Rộng Sprint 2A (Đại tu Lõi Gameplay — Chưa làm 3D)

Sprint 2A mở rộng lõi mô phỏng trên chính hợp đồng `src/types/` theo hướng **tương thích ngược hoàn toàn** với Sprint 1 (phần đồ họa 3D được cô lập hoàn toàn sang **Sprint 2B** để không cản tiến độ cân bằng gameplay):

### 4.1. Hợp đồng Di trú Save (`schemaVersion: 1 → 2`)
- `localStorage` giữ nguyên 2 khóa `creator_legacy_meta_v1` và `creator_legacy_run_v1`.
- Khi tải `RunState` cũ từ Sprint 1 (chưa có `schemaVersion`), `src/ui/hooks/useGameEngine.ts` luôn gọi qua `gameEngine.migrateRunState(raw)` (đã cài sẵn trong `src/core/index.ts`):
  - Gán `schemaVersion = 2`, `currentDay = 1`, `sourceLibrary = []`, `creator.foodInventory = {}`.
  - Khởi tạo `creator.vitals.stamina = creator.vitals.energy` và `creator.vitals.hunger = 80`.
- Quy tắc bất biến: **Không bao giờ làm crash hoặc xóa mất tiến độ người chơi đang lưu từ Sprint 1.**

### 4.2. Phân chia Module mới trong `src/core/` (Sprint 2A)
- **`src/core/data/meals.ts`:** Danh mục `MealItem` (đồ ăn hồi `hunger` + `stamina`).
- **`src/core/data/blocks.ts`:** Bổ sung `POLYOMINO_TEMPLATES` (7 khối lớn 5–6 ô: `u_5`, `w_5`, `z_5`, `plus_5`, `c_6`, `t_long_5`, `f_5`) & quy tắc kề cạnh (`ADJACENCY_RULES`).
- **`src/core/data/cardsAndEvents.ts`:** Bổ sung danh mục `FILMING_INCIDENTS` có bắt buộc `allowedContexts` + `allowedNiches?` + lựa chọn `filmAsDrama`.
- **`src/core/engine/editingGrid.ts`:** Mở rộng `getEditGridSize` (`4 | 5 | 6 | 7`), chặn xoay khi `block.lockedRotation === true`, và bổ sung hàm thuần `evaluateAdjacencyBonuses(grid)` trả về `adjacencyScoreDelta` + `adjacencyLogs`.
- **`src/core/engine/sourceLibrary.ts`:** Quản lý ổ cứng 10–12 ô (`FILM_SOURCE`, `DELETE_SOURCE`, `START_EDIT_FROM_SOURCES`, sinh `VideoSource` từ kết quả quay hoặc `filmAsDrama`).
- **`src/core/engine/dayCycle.ts`:** Quản lý nhịp ngày (`day: 1..28`, `month: 1..60`, `maxYears = 5`), tiêu hao `stamina`/`hunger`, ăn uống (`BUY_MEAL`, `EAT_MEAL`) và ngủ qua ngày (`SLEEP_NEXT_DAY` tự gọi chốt cuối tháng ở Ngày 28).

---

## 5. Kiến trúc Sprint 2B (4 Buổi/Ngày T1 + Phiên Quay Gộp + Nhà 3D 3 Phòng)

### 5.1. Nguyên tắc Tích hợp Three.js Thuần & Tối ưu Bundle
- **Không dùng React Three Fiber** để tránh xung đột phiên bản React 19; sử dụng **`three` thuần** (`three` + `@types/three`) bọc trong React component/hook tại `src/ui/scene3d/`.
- **Tách chunk trong `vite.config.ts`:** `build.rollupOptions.output.manualChunks` tách riêng `three` và `react-vendor` khỏi bundle ứng dụng chính (đưa toàn bộ chunk dưới ngưỡng 500 kB và chỉ tải chunk 3D khi cần).
- **Khung chuẩn hóa 3D (`src/ui/scene3d/`):**
  - `src/ui/scene3d/assetManifest.ts`: Ánh xạ ID nhân vật/nội thất sang cả preset hình khối Three.js tự code (fallback 100% không bao giờ hỏng) lẫn đường dẫn `.glb` dùng `${import.meta.env.BASE_URL}assets/models/...` (tương thích Vercel & GitHub Pages).
  - `src/ui/scene3d/modelNormalizer.ts`: Hàm `normalizeModelToSlot(object3D, targetSize)` dùng `THREE.Box3` scale đồng nhất vừa ô cắm, căn giữa X/Z và ép đáy chạm chính xác mặt sàn `y = 0`.
- **Ranh giới tuyệt đối:** `src/core/` **không bao giờ** import `three` hay bất kỳ file nào từ `src/ui/scene3d/`. Mọi trạng thái 3D có thể lưu (`WardrobeAndDecorState`, `CharacterLook`, `RoomLayout`, `currentRoomId`) đều là dữ liệu JSON thuần định nghĩa tại `src/types/wardrobe3d.ts`.

### 5.2. Hợp đồng Di trú Save (`v1 / v2 → v3`)
- `migrateRunState` trong `src/core/index.ts` tự động bổ sung các trường Sprint 2B khi đọc Save cũ từ Sprint 1 hoặc Sprint 2A:
  - `timeSlot = 'morning'`, `timeSlotIndex = 0`.
  - `dailyCounters = { sideGigsToday: 0, quickSnacksToday: 0, roomTidiedToday: false }`.
  - `activeFilmingBatch = null`.
  - `wardrobeAndDecor = createDefaultWardrobeAndDecorState()`.


