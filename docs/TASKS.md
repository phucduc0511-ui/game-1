# Sprint 1 Task Breakdown — Creator Legacy (Minimal Playable Prototype)

> **Mục tiêu Sprint 1:** Chơi được trọn vẹn **1 vòng lặp Life Sim + Block-Edit + Roguelite đầy đủ** trên trình duyệt (điện thoại & PC):  
> *Chọn Hoàn cảnh sống & Sở trường → Nuôi nghề (đi học/đi làm + quan hệ xã hội) & sản xuất clip qua Mini-game Quay + Edit Xếp Gạch (`2×2`→`5×5`) → Rút Thẻ Phát Triển → Kết thúc kiếp (5–8 năm hoặc thất bại sớm) → Nhận Điểm Di Sản → Mua Cây Kế Thừa & Mở khóa Ngành mới → Bắt đầu Kiếp 2.*

---

## Quy ước Đọc Bảng Đầu Việc
- **Tag vai trò:** `[GAMEPLAY]` (`src/core/`), `[UI]` (`src/ui/`), `[QA]` (`tests/`).
- **Trạng thái:** `[ ]` Chưa làm · `[/]` Đang làm · `[x]` Hoàn thành.
- **Chống xung đột:** Mỗi agent chỉ chỉnh sửa đúng danh sách file trong **Phạm vi file** (xem thêm `docs/ARCHITECTURE.md`).

---

## Nhóm 1: `[GAMEPLAY]` — Logic Lõi & Cân Bằng (`src/core/`)

### `[GAMEPLAY-01]` Seeded RNG & Dữ liệu tĩnh Catalog Sprint 1
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `src/types/*`
- **Phạm vi file:**
  - `src/core/rng.ts`
  - `src/core/data/niches.ts` (4 ngành mở sẵn + 4 ngành mở khóa qua Di Sản, 5 Sở trường)
  - `src/core/data/platforms.ts` (TikTok & YouTube kèm mốc bật kiếm tiền)
  - `src/core/data/lifeSim.ts` (3 Hoàn cảnh xuất phát, hành động Xã hội, mẫu Booking sạch/mạo hiểm)
  - `src/core/data/upgrades.ts` (8 khóa học, 4 loại thiết bị × 4 bậc, 3 gói vật tư, 4 bậc môi trường)
  - `src/core/data/blocks.ts` (Khối Hậu kỳ cố định: Hiệu ứng, Nhạc, Meme; mẫu khối Cảnh quay & Quảng cáo)
  - `src/core/data/cardsAndEvents.ts` (12 Thẻ Phát Triển + 12 Sự kiện Đời thực + 10 Sự cố Trường quay vui)
  - `src/core/data/metaUpgrades.ts` (12 nâng cấp Cây Kế Thừa: 8 chỉ số/xuất phát + 4 mở khóa ngành mới)
- **Acceptance Criteria:**
  - `SeededRng` deterministic 100%, không dùng `Math.random()`.
  - Toàn bộ dữ liệu khớp tuyệt đối interface trong `src/types/*`.

### `[GAMEPLAY-02]` Engine Pha Quay & Mini-game Edit Xếp Gạch (`2×2` → `5×5`)
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-01]`
- **Phạm vi file:**
  - `src/core/engine/editingGrid.ts`
  - `src/core/engine/productionSession.ts`
- **Acceptance Criteria:**
  - `getEditGridSize(computerTier, editingSkill)` trả chính xác kích thước `2 | 3 | 4 | 5`.
  - Hỗ trợ đầy đủ thao tác thuần túy trên lưới Block-Edit: xoay khối 90° (`rotateBlockShape`), kiểm tra hợp lệ (`canPlaceBlock`), đặt/nhấc khối, tự xếp thông minh (`autoPackBlocks`), tính điểm kín hàng/cột (`+8%`) & lấp đầy 100% bảng (`+20%`).
  - Pha Quay hỗ trợ cả 2 kiểu: **Timing Bar** (tính vùng Xanh/Vàng theo thiết bị + `energy`) và **Xử lý Sự cố vui** (3 lựa chọn), sinh ra danh sách Khối Cảnh Quay + Khối Hậu kỳ + Khối Booking (nếu clip có gắn Booking).
  - Hỗ trợ chế độ **Làm Nhanh (Auto)** trả thẳng điểm hoàn thiện hợp lý mà không phải chơi thủ công.

### `[GAMEPLAY-03]` Bộ Mô phỏng Hiệu suất Clip, Fan cứng, Đa ngành & Booking
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-02]`
- **Phạm vi file:**
  - `src/core/engine/contentSimulator.ts`
- **Acceptance Criteria:**
  - Quy đổi kết quả từ phiên Quay + Edit Xếp Gạch thành `ContentPerformanceResult` (`0–100`, hạng `D/C/B/A/S/SS`, View, Fan cứng mới, Subscribers mới, Doanh thu).
  - Áp dụng đúng **Mốc bật kiếm tiền** (YouTube `>= 1.000` sub, TikTok `>= 10.000` follower), khác biệt RPM & kho video thụ động.
  - Tính thưởng **Khớp Sở trường & Xu hướng**, thưởng **Đa ngành Synergy (`+15%`)**, và phạt loãng tệp (`-20%`, giảm dần khi có nhiều **Fan cứng** hoặc có Thẻ Phát Triển tương ứng).
  - Nếu clip có gắn Booking và đã xếp khối Booking lọt vào bảng Edit → chi trả tiền Booking; với Booking mạo hiểm, quay xác suất bóc phốt ảnh hưởng `brandReputation` & `stress`.

### `[GAMEPLAY-04]` Hệ thống Life Sim (Công việc, Quan hệ Xã hội, Nâng cấp) & Vòng lặp Tháng
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-03]`
- **Phạm vi file:**
  - `src/core/engine/lifeSim.ts`
  - `src/core/engine/upgradeSystem.ts`
  - `src/core/engine/turnResolver.ts`
- **Acceptance Criteria:**
  - Xử lý trọn vẹn 3 Hoàn cảnh sống: lương cứng văn phòng / trợ cấp sinh viên / tiêu hao AP cố định / tốt nghiệp sau Tháng 36 / hành động **Nghỉ việc sang Full-time** (`QUIT_DAY_JOB`).
  - Xử lý hành động gặp gỡ 3 Mối quan hệ (`Gia đình`, `Bạn bè`, `Người yêu/Collab`), giảm nhẹ khi bỏ bê, và quyền **Mượn vốn Gia đình** khi thân thiết `>= 70`.
  - Xử lý nâng cấp 4 trụ cột (Khóa học, Thiết bị, Môi trường, Nghỉ ngơi, Làm thêm).
  - Xử lý chuyển tháng, rút **Thẻ Phát Triển (1 trong 3)** vào đầu mỗi năm & cột mốc lớn, kích hoạt Sự kiện Đời thực + Đề nghị Booking, và kiểm tra đủ 5 điều kiện kết thúc kiếp (`bankruptcy`, `burnout`, `health_collapse`, `retired_early`, `career_completed` ở Tháng 96).

### `[GAMEPLAY-05]` Hệ thống Roguelite (Điểm Di Sản, Cây Kế Thừa, Mở khóa Ngành & Facade)
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-04]`
- **Phạm vi file:**
  - `src/core/engine/legacySystem.ts`
  - `src/core/engine/createRun.ts`
  - `src/core/index.ts`
- **Acceptance Criteria:**
  - Tính `RunSummary` & `LegacyPointBreakdown` (tối thiểu 5 điểm cho kiếp thua sớm).
  - Xử lý mua 12 nâng cấp trên `MetaSaveState` (8 nâng cấp chỉ số/xuất phát + 4 mở khóa Ngành mới).
  - `createNewRun` áp dụng đầy đủ nâng cấp Di Sản, Hoàn cảnh xuất phát và Sở trường khởi đầu.
  - Xuất đầy đủ `GameEngineApi` tại `src/core/index.ts`.

---

## Nhóm 2: `[UI]` — Giao diện Mobile-first Thân thiện Người Mới (`src/ui/`)

### `[UI-01]` Cầu nối Engine & Lưu trữ Tách biệt (`localStorage`)
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `src/types/*`, `src/core/index.ts`
- **Phạm vi file:**
  - `src/ui/hooks/useGameEngine.ts`
  - `src/ui/styles/index.css`
- **Acceptance Criteria:**
  - Lưu độc lập `metaState` (`creator_legacy_meta_v1`) và `runState` (`creator_legacy_run_v1`).
  - Hỗ trợ điều phối cả phiên **Production Session** (Pha Quay → Pha Edit Xếp Gạch → Chốt clip).

### `[UI-02]` Màn hình Chính & Khởi tạo Kiếp Mới
- **Trạng thái:** `[x]`
- **Ưu tiên:** P1
- **Phụ thuộc:** `[UI-01]`
- **Phạm vi file:**
  - `src/ui/screens/MainMenuScreen.tsx`
  - `src/ui/components/LegacyBonusSummary.tsx`
- **Acceptance Criteria:**
  - Cho phép nhập tên, chọn **Hoàn cảnh xuất phát** (Sinh viên / Văn phòng / Tự do), chọn **Ngành mở đầu** (chỉ hiện mở khóa các ngành đã mở bằng Di Sản), chọn **Sở trường cá nhân**, và xem rõ buff Di Sản kế thừa.

### `[UI-03]` Bảng điều khiển Chơi chính (`RunDashboard`), Đời sống & Thẻ Phát Triển
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[UI-01]`
- **Phạm vi file:**
  - `src/ui/screens/RunDashboardScreen.tsx`
  - `src/ui/components/StatusHud.tsx`
  - `src/ui/components/LifeSocialPanel.tsx`
  - `src/ui/components/UpgradeShopModal.tsx`
  - `src/ui/components/EventAndBookingModal.tsx`
  - `src/ui/components/DevelopmentCardModal.tsx`
  - `src/ui/components/MonthlyLogFeed.tsx`
- **Acceptance Criteria:**
  - HUD đơn giản, rõ ràng, thân thiện người mới (Năm/Tháng `1..96`, AP khả dụng, Tiền mặt, 3 thanh màu Energy/Health/Stress, Sub & Fan cứng, trạng thái Bật kiếm tiền, Trend tháng).
  - Bảng Đời sống hiển thị trạng thái công việc/học tập (kèm nút **"Nghỉ việc làm Full-time"** khi đủ điều kiện) và 3 thanh trái tim Quan hệ xã hội (Gia đình, Bạn bè, Người yêu/Collab).
  - Modal **Chọn 1 trong 3 Thẻ Phát Triển** đẹp mắt khi sang năm mới/đạt cột mốc; Modal Sự kiện & Booking (có nhãn cảnh báo rõ Booking mạo hiểm).

### `[UI-04]` Luồng Mini-game Quay & Edit Xếp Gạch (`2×2` → `5×5`)
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[UI-01]`
- **Phạm vi file:**
  - `src/ui/components/ContentPrepModal.tsx`
  - `src/ui/components/FilmingMiniGame.tsx`
  - `src/ui/components/EditGridMiniGame.tsx`
- **Acceptance Criteria:**
  - Màn chuẩn bị clip gắn sẵn nhãn gợi ý (`🔥 Đang Trend`, `✨ Hợp sở trường`, `+Tiền Booking`) và có nút **⚡ Làm Nhanh (Auto)**.
  - `FilmingMiniGame` chơi mượt cả 2 dạng: thanh trượt **Timing Bar** 1 chạm và thẻ **Xử lý Sự cố vui** 3 lựa chọn.
  - `EditGridMiniGame` hiển thị lưới vuông `2×2` → `5×5` trực quan kiểu Block Blast: chạm chọn khối ở khay dưới (Cảnh quay / Hiệu ứng / Nhạc / Booking) → chạm ô đặt vào lưới, hỗ trợ **Xoay 90°**, chạm lại để nhấc ra, hiển thị nổi bật hiệu ứng kín hàng/cột & **⚡ Tự Xếp (Auto)**, bấm **"Xuất Video"** xem điểm `0–100` & hạng `D..SS`.

### `[UI-05]` Màn hình Tổng kết Kiếp & Cửa hàng Di Sản (`LegacyShop`)
- **Trạng thái:** `[x]`
- **Ưu tiên:** P1
- **Phụ thuộc:** `[UI-01]`
- **Phạm vi file:**
  - `src/ui/screens/EndOfRunScreen.tsx`
  - `src/ui/screens/LegacyShopScreen.tsx`
  - `src/ui/index.ts`
- **Acceptance Criteria:**
  - Tổng kết rõ lý do kết thúc kiếp, thống kê sự nghiệp (Số năm, Sub, Fan cứng, Ngành thành thạo) và bảng quy đổi Điểm Di Sản.
  - Cửa hàng Di Sản chia 2 tab gọn: **Nâng cấp Xuất phát (8 mục)** và **Mở khóa Ngành Mới (4 ngành)**, kèm nút bắt đầu Kiếp mới ngay lập tức.

---

## Nhóm 3: `[QA]` — Kiểm thử, Block-Edit & Cân bằng (`tests/`)

### `[QA-01]` Unit Tests cho Block-Edit Grid (`2×2` → `5×5`) & Pha Quay
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-02]`
- **Phạm vi file:**
  - `tests/core/editingGrid.test.ts` (và `src/core/engine/__tests__/editingGrid.test.ts`)
  - `tests/core/productionSession.test.ts` (và `src/core/engine/__tests__/productionSession.test.ts`)
- **Acceptance Criteria:**
  - Kiểm chứng xoay khối 90°, chặn đặt đè/tràn biên trên lưới `2×2`, `3×3`, `4×4`, `5×5`.
  - Kiểm chứng thưởng kín hàng/cột, thưởng lấp đầy 100%, thuật toán `autoPackBlocks` không bao giờ tạo trạng thái lỗi, và kiểm chứng điều kiện nhận tiền khi đặt khối Booking vào lưới.

### `[QA-02]` Unit Tests cho Life Sim, Đa ngành, Thất bại Sớm & Roguelite
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-03]`, `[GAMEPLAY-04]`, `[GAMEPLAY-05]`
- **Phạm vi file:**
  - `tests/scenarios/fullLifeCycle.integration.test.ts`
  - `tests/scenarios/edgeCases.qa.test.ts`
- **Acceptance Criteria:**
  - Kiểm chứng 3 hoàn cảnh sống, nghỉ việc Full-time, mốc bật kiếm tiền, Fan cứng giảm phạt loãng tệp đa ngành, Booking mạo hiểm có thể kích hoạt phốt.
  - Kiểm chứng đủ 5 trạng thái kết thúc kiếp, rút Thẻ Phát Triển, và mở khóa Ngành mới từ Điểm Di Sản có hiệu lực ở Kiếp 2.

### `[QA-03]` Headless Playthrough & Cân bằng 100 Kiếp (`5–8 năm`)
- **Trạng thái:** `[x]`
- **Ưu tiên:** P1
- **Phụ thuộc:** `[GAMEPLAY-05]`
- **Phạm vi file:**
  - `src/core/__tests__/headlessSimulation.test.ts`
  - `docs/QA_REPORT_SPRINT1.md`
- **Acceptance Criteria:**
  - Chạy tự động mô phỏng đa chiến lược; xác nhận không có `NaN`, `Infinity`, kẹt AP/soft-lock; cày cực đoan bị Burnout/Suy kiệt sớm; đã chốt vá toàn bộ P0/P1.

---

# Sprint 2A Task Breakdown — Đại Tu Lõi Gameplay (Chưa làm 3D)

> **Phạm vi Sprint 2A:** Chuyển đổi lõi sang **nhịp 28 ngày/tháng × 5 năm (60 tháng)** với **Stamina & Độ No (`hunger`) + Đồ ăn**, **Ổ cứng Source (`sourceLibrary` 10–12 ô) & Quay theo 5 bối cảnh**, **Sự cố lọc bối cảnh + `filmAsDrama`**, và **Block-Edit `4×4 → 7×7` với Polyomino 5–6 ô + `lockedRotation` + Kề cạnh (`AdjacencyBonusLog`)**.  
> **Ghi chú tách pha:** Toàn bộ không gian 3D / camera / mô hình phòng 3D thuộc **Sprint 2B** — Sprint 2A giữ nguyên giao diện 2D mobile-first để tập trung hoàn thiện và cân bằng lõi gameplay.

---

## Nhóm 1: `[GAMEPLAY]` — Đại Tu Lõi Engine Sprint 2A (`src/core/`)

### `[GAMEPLAY-2A-01]` Dữ liệu Sprint 2A (Đồ ăn, Polyomino 5–6 ô & Sự cố theo Bối cảnh)
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `src/types/*` (đã cập nhật sẵn cho Sprint 2A)
- **Phạm vi file:**
  - `src/core/config.ts` (cập nhật `maxYears: 5`, `maxCareerMonths: 60`, `daysPerMonth: 28`, `maxSourceStorage: 12`, thông số `stamina`/`hunger`)
  - `src/core/data/meals.ts` (danh mục 5–6 `MealItem` từ Mì gói rẻ đến Bữa Healthy / Tiệc hồi sức)
  - `src/core/data/blocks.ts` (thêm 7 mẫu `PolyominoShapeTemplate` 5–6 ô: `u_5`, `w_5`, `z_5`, `plus_5`, `c_6`, `t_long_5`, `f_5`)
  - `src/core/data/cardsAndEvents.ts` (thêm bộ `FILMING_INCIDENTS` có bắt buộc `allowedContexts` + `allowedNiches?` + lựa chọn `filmAsDrama`)
  - `src/core/data/catalog.ts` (gắn `meals`, `filmingIncidents`, `polyominoTemplates` vào `GAME_CATALOG`)
- **Acceptance Criteria:**
  - Mọi `FilmingIncident` đều có `allowedContexts` không rỗng và ít nhất 1 lựa chọn `filmAsDrama` ở các sự cố phù hợp.
  - Toàn bộ 7 hình Polyomino 5–6 ô có số ô chính xác (5 hoặc 6 ô), liên thông trực giao và chuẩn hóa tọa độ gốc `(0,0)`.

### `[GAMEPLAY-2A-02]` Nhịp Ngày (28 ngày × 60 tháng), Stamina, Độ No & Hệ thống Đồ ăn
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2A-01]`
- **Phạm vi file:**
  - `src/core/engine/dayCycle.ts`
  - `src/core/engine/lifeSim.ts`
  - `src/core/engine/createRun.ts`
  - `src/core/engine/turnResolver.ts`
- **Acceptance Criteria:**
  - Bỏ ràng buộc AP cố định; chuyển mọi hành động sang tiêu hao `stamina` + giảm `hunger`.
  - Xử lý đầy đủ `BUY_MEAL`, `EAT_MEAL`, `SLEEP_NEXT_DAY`: ngày chạy `1..28`, hết Ngày 28 tự động chốt cuối tháng (thu nhập thụ động, lương, tiền nhà, trend mới, sự kiện tháng) và sang Ngày 1 tháng sau; hết Tháng 60 (5 năm) tự động kết thúc `career_completed`.
  - Phạt đói (`hunger < 20`): giảm lượng `stamina` hồi sau khi ngủ và trừ nhẹ `health`.
  - Đảm bảo `migrateRunState` chuyển đổi Save Sprint 1 sang cấu trúc Sprint 2A sạch sẽ, không mất dữ liệu.

### `[GAMEPLAY-2A-03]` Ổ cứng Source (`sourceLibrary` 10–12 ô) & Quay theo Bối cảnh
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2A-01]`, `[GAMEPLAY-2A-02]`
- **Phạm vi file:**
  - `src/core/engine/sourceLibrary.ts`
  - `src/core/engine/productionSession.ts`
- **Acceptance Criteria:**
  - Xử lý `FILM_SOURCE` (lọc sự cố đúng `allowedContexts` & `allowedNiches`), trả `SOURCE_STORAGE_FULL` khi ổ cứng đạt `maxSourceStorage` (10–12 ô).
  - Nếu người chơi chọn nhánh `filmAsDrama` ("Quay luôn làm hậu trường"), sinh thêm/lưu `VideoSource` có `role: 'drama'`, `isDrama: true`.
  - Xử lý `DELETE_SOURCE` (giải phóng ổ cứng) và `START_EDIT_FROM_SOURCES` (chọn nhiều source từ ổ cứng để nạp vào bảng Block-Edit, tiêu thụ source sau khi `FINISH_PRODUCTION`).

### `[GAMEPLAY-2A-04]` Block-Edit `4×4 → 7×7`, `lockedRotation` & Tính điểm Kề cạnh (`AdjacencyBonusLog`)
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2A-01]`, `[GAMEPLAY-2A-03]`
- **Phạm vi file:**
  - `src/core/engine/editingGrid.ts`
  - `src/core/engine/contentSimulator.ts`
  - `src/core/index.ts`
- **Acceptance Criteria:**
  - `getEditGridSize` trả về `4 | 5 | 6 | 7` theo bậc `computer` và `editing`.
  - `ROTATE_TRAY_BLOCK` trả lỗi `BLOCK_ROTATION_LOCKED` khi `block.lockedRotation === true`.
  - `scoreEditGrid` tính thêm `adjacencyScoreDelta` và danh sách `adjacencyLogs` (cộng điểm cho `hook+aroll`, `aroll+broll`, `audio+aroll`, `drama+hook` tăng Viral; phạt nhẹ `booking+hook`).
  - `autoPackBlocks` hỗ trợ tốt lưới tới `7×7`, khối Polyomino 5–6 ô và tôn trọng `lockedRotation`.
  - Viết bổ sung unit test trong `src/core/engine/__tests__/` cho toàn bộ cơ chế Sprint 2A và giữ 100% test pass.

---

## Nhóm 2: `[UI]` — Giao diện Mobile-first cho Sprint 2A (`src/ui/` — Chưa làm 3D)

### `[UI-2A-01]` HUD Nhịp Ngày (5 Năm · 28 Ngày), Thanh Stamina/Độ No & Tủ Đồ Ăn
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2A-02]`
- **Phạm vi file:**
  - `src/ui/components/StatusHud.tsx`
  - `src/ui/components/LifeSocialPanel.tsx`
  - `src/ui/screens/RunDashboardScreen.tsx`
- **Acceptance Criteria:**
  - HUD hiển thị `Năm X · Tháng Y/60 · Ngày Z/28`, thay hiển thị AP bằng thanh **Thể lực (`Stamina`)** và thanh **Độ No (`Hunger`)** (cảnh báo khi đói `< 20`).
  - Nút Footer chuyển từ "Qua Tháng" sang **"Đi Ngủ (Qua Ngày ▶)"** (hiển thị rõ mốc chốt tháng ở Ngày 28).
  - Thêm mục **Mua & Ăn Đồ Ăn (`MealItem` / `foodInventory`)** trong `LifeSocialPanel` lấy giá trực tiếp từ `catalog.meals`.

### `[UI-2A-02]` Chọn Bối Cảnh Quay (`FilmingContext`), Ổ Cứng Source & Nhánh `filmAsDrama`
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2A-03]`
- **Phạm vi file:**
  - `src/ui/components/ContentPrepModal.tsx`
  - `src/ui/components/FilmingMiniGame.tsx`
  - `src/ui/components/SourceLibraryModal.tsx` *(mới)*
- **Acceptance Criteria:**
  - Cho phép chọn 1 trong 5 bối cảnh quay (`pc_desk`, `studio_tripod`, `kitchen`, `sofa`, `outdoor_trip`) và vai trò source (`SourceRole`) để quay lưu vào **Ổ cứng Source (X/12 ô)**.
  - `FilmingMiniGame` làm nổi bật nút chọn **"🎬 Quay luôn làm hậu trường (`filmAsDrama`)"** khi gặp sự cố đúng bối cảnh.
  - `SourceLibraryModal` hiển thị danh sách source đã quay (badge Role, Niche, Quality, Drama, hình khối, icon khóa xoay), hỗ trợ xóa source và chọn nhiều source để bấm **"Vào Bảng Dựng Block-Edit"**.

### `[UI-2A-03]` Bảng Block-Edit `4×4 → 7×7`, Khối Polyomino 5–6 Ô & Bảng Log Kề Cạnh
- **Trạng thái:** `[x]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2A-04]`
- **Phạm vi file:**
  - `src/ui/components/EditGridMiniGame.tsx`
- **Acceptance Criteria:**
  - Lưới tự động co giãn mượt từ `4×4` đến `7×7` không tràn ngang màn hình dọc `390×844`.
  - Hiển thị rõ hình khối Polyomino 5–6 ô trong khay dưới, hiển thị biểu tượng khóa xoay `🔒` và vô hiệu hóa nút Xoay 90° với khối `lockedRotation: true`.
  - Hiển thị trực quan danh sách `adjacencyLogs` (xanh cho combo cộng điểm/Viral, đỏ cho phạt đặt Booking sát Hook) ngay dưới bảng dựng khi xếp gạch.

---

# Sprint 2B Task Breakdown — 4 Buổi/Ngày T1 + Phiên Quay Gộp + Nhà 3D 3 Phòng & Tủ Đồ 360°

> **Nền tảng đã hoàn thành bởi Lead Architect:** Cài `three` + `@types/three`, cấu hình `manualChunks` (`three` & `react-vendor`), cập nhật `src/types/` (`wardrobe3d.ts`, `TimeSlot`, `DailyCounters`, `DayMilestone`, `FilmingSessionConfig`), cập nhật `migrateRunState`, và tạo khung `src/ui/scene3d/assetManifest.ts` + `modelNormalizer.ts`.

---

## Nhóm 1: `[GAMEPLAY-2B]` — 4 Buổi/Ngày, Cân Bằng, Phiên Quay Gộp & Kho Tủ Đồ (`src/core/`)

### `[GAMEPLAY-2B-01]` Hệ 4 Buổi/Ngày (`TimeSlot`), Chống Spam (`DailyCounters`) & Mốc 28 Ngày
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `src/types/*` (đã có sẵn)
- **Phạm vi file:**
  - `src/core/config.ts` (nâng `maxSourceStorage: 16`, thêm hằng số giới hạn chống spam ngày & cấu hình 4 buổi)
  - `src/core/engine/dayCycle.ts` (tiến buổi `morning → noon → afternoon → night`, reset `dailyCounters` khi ngủ qua ngày, hàm `getMonthMilestones(state)`)
  - `src/core/engine/lifeSim.ts` (ràng buộc `sideGigsToday <= 1`, `quickSnacksToday <= 2`, thêm hành động `TIDY_ROOM` 1 lần/ngày)
  - `src/core/engine/createRun.ts` (khởi tạo `schemaVersion: 3`, `timeSlot: 'morning'`, `timeSlotIndex: 0`, `dailyCounters`, `wardrobeAndDecor`)
- **Acceptance Criteria:**
  - Mọi hành động chính tiến đúng `timeSlotIndex`; hết 4 buổi tự động báo/yêu cầu `SLEEP_NEXT_DAY`.
  - `SIDE_GIG`, ăn vặt nhanh và `TIDY_ROOM` trả mã lỗi `DAILY_LIMIT_REACHED` khi vượt giới hạn ngày.
  - `getMonthMilestones(state)` trả đầy đủ mốc ngày đóng tiền nhà (Ngày 28), hạn chót Booking đang nhận, và sự kiện tháng.

### `[GAMEPLAY-2B-02]` Phiên Quay Gộp Nhiều Source (`Batch Filming Session`) & Ổ Cứng 16 Ô
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2B-01]`
- **Phạm vi file:**
  - `src/core/data/filmingSessions.ts` *(mới: cấu hình 5 bối cảnh `FilmingSessionConfig`)*
  - `src/core/engine/sourceLibrary.ts` (cài `START_FILMING_BATCH`, `RECORD_BATCH_TAKE`, `FINISH_FILMING_BATCH`, nâng trần ổ cứng 16 ô)
  - `src/core/engine/turnResolver.ts` (nối 3 action batch + kiểm tra Burnout/Health sau mỗi take)
- **Acceptance Criteria:**
  - Trả 1 lần chi phí khởi động khi `START_FILMING_BATCH`; quay liên tiếp tối đa `maxTakes` (Ngoại cảnh 3 take, PC/Bếp/Studio 2–3 take, Sofa 2 take).
  - Hỗ trợ `FINISH_FILMING_BATCH` dừng sớm bất cứ lúc nào mà vẫn giữ trọn các Source đã quay vào `sourceLibrary` (tối đa 16 ô).

### `[GAMEPLAY-2B-03]` Dữ Liệu & Logic Tủ Đồ / Trang Trí 3 Phòng (`WardrobeAndDecorState`)
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2B-01]`
- **Phạm vi file:**
  - `src/core/data/cosmetics.ts` *(mới: danh mục `CatalogItem` cho tóc, mặt, trang phục, phụ kiện, nội thất 3 phòng)*
  - `src/core/data/catalog.ts` (gắn `filmingSessions` và `cosmeticCatalog` vào `GAME_CATALOG`)
  - `src/core/engine/wardrobeSystem.ts` *(mới: `BUY_COSMETIC_ITEM`, `UPDATE_CHARACTER_LOOK`, `UPDATE_ROOM_DECOR`, `SWITCH_ROOM`, `SET_AVATAR_SNAPSHOT`)*
  - `src/core/index.ts` (export `getMonthMilestones`, `FILMING_SESSIONS`, `COSMETIC_CATALOG`)
- **Acceptance Criteria:**
  - Mua vật phẩm kiểm tra đủ tiền và điều kiện `legacyRequiredId` (nếu có); không cho trang bị vật phẩm chưa sở hữu (`COSMETIC_NOT_OWNED`).
  - Unit test mới (`src/core/engine/__tests__/sprint2b.test.ts`) phủ đủ 4 buổi, chống spam, batch filming 16 ô, tủ đồ & di trú Save `v1/v2 → v3`.

---

## Nhóm 2: `[UI-2B]` — Giao Diện Ngang Mobile/PC, 4 Buổi & Nhà 3D 3 Phòng (`src/ui/`)

> **Chia 2 Lượt rõ ràng để kiểm soát độ phức tạp và dễ nghiệm thu:**

### Lượt 3.1 — Bố Cục Ngang (Landscape), HUD 4 Buổi, Thanh Mốc 28 Ngày & Phiên Quay Gộp

#### `[UI-2B-01]` Màn Hình Ngang Mobile/PC + HUD 4 Buổi + Thanh Mốc 28 Ngày
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2B-01]`
- **Phạm vi file:**
  - `src/ui/App.tsx` (mở rộng khung responsive hỗ trợ Landscape Mobile + Desktop rộng thay vì khóa cứng `max-w-[430px]`)
  - `src/ui/components/StatusHud.tsx` (hiển thị 4 buổi Sáng/Trưa/Chiều/Tối, Avatar từ `wardrobeAndDecor.avatarDataUrl`, thanh 28 ngày kèm chấm mốc `DayMilestone`)
  - `src/ui/screens/RunDashboardScreen.tsx` (bố cục 2 cột thoáng cho Landscape: sân khấu trung tâm + cột điều khiển gọn; nút Dọn phòng `TIDY_ROOM`)
- **Acceptance Criteria:**
  - Hiển thị đẹp, không tràn trên cả Landscape Mobile (`844×390`), Tablet và Desktop (`1280×720`), vẫn dùng được trên màn dọc.
  - Thanh mốc 28 ngày hiển thị rõ ngày đóng tiền nhà, hạn chót Booking và sự kiện tháng.

#### `[UI-2B-02]` UI Phiên Quay Gộp (`Batch Filming`) & Ổ Cứng 16 Ô
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2B-02]`
- **Phạm vi file:**
  - `src/ui/components/SourceFilmingModal.tsx` (chuyển luồng sang `START_FILMING_BATCH` → lặp `RECORD_BATCH_TAKE` hiển thị `Take X/3` + nút **"Dừng & Lưu Sớm"** `FINISH_FILMING_BATCH`)
  - `src/ui/components/SourceLibraryModal.tsx` (cập nhật hiển thị dung lượng `X/16 ô`)
- **Acceptance Criteria:**
  - Người chơi trả phí khởi động 1 lần, quay liên tiếp 2–3 take trong 1 phiên hoặc bấm dừng sớm giữ trọn source đã quay.

---

### Lượt 3.2 — Nhà 3D 3 Phòng (Hướng A) + Tủ Đồ 360° & Chụp Avatar

#### `[UI-2B-03]` Sân Khấu Nhà 3D 3 Phòng (Three.js Thuần — Hướng A)
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-2B-03]`, `[UI-2B-01]`, `src/ui/scene3d/assetManifest.ts`, `src/ui/scene3d/modelNormalizer.ts`
- **Phạm vi file:**
  - `src/ui/scene3d/proceduralBuilders.ts` *(mới: dựng hình khối Three.js Low-Poly ấm áp cho nhân vật & 17 món nội thất/decor trong manifest)*
  - `src/ui/scene3d/Room3DScene.tsx` *(mới: canvas Three.js cho 3 phòng `studio` / `living` / `kitchen`, ánh sáng thay đổi theo `TimeSlot`, raycasting nhấn trực tiếp vào đồ vật để mở hành động tương ứng, tự động `dispose()` sạch GPU memory khi unmount)*
  - `src/ui/components/DollhouseStage.tsx` (tích hợp tab chuyển 3 phòng 3D + fallback an toàn nếu WebGL không khả dụng)
- **Acceptance Criteria:**
  - Chuyển đổi mượt giữa 3 phòng (`studio`, `living`, `kitchen`), mọi vật thể đi qua `normalizeModelToSlot` bám sàn `y = 0` không lơ lửng hay xuyên tường.
  - Ánh sáng phòng thay đổi trực quan theo 4 buổi (`morning`/`noon`/`afternoon`/`night`).

#### `[UI-2B-04]` Tủ Đồ 360° (3D Wardrobe), Cửa Hàng Decor & Chụp Chân Dung Avatar
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P1
- **Phụ thuộc:** `[UI-2B-03]`
- **Phạm vi file:**
  - `src/ui/scene3d/Wardrobe3DModal.tsx` *(mới: sân khấu 3D xoay nhân vật 360° bằng kéo tay/chuột, bảng tùy biến 10 thuộc tính `CharacterLook`, mua đồ `BUY_COSMETIC_ITEM`, và nút chụp chân dung lưu `SET_AVATAR_SNAPSHOT`)*
  - `src/ui/components/RoomDecorModal.tsx` *(mới: đổi màu tường/sàn và cắm đồ nội thất/decor đã mua vào các slot trong 3 phòng qua `UPDATE_ROOM_DECOR`)*
- **Acceptance Criteria:**
  - Xoay nhân vật 360° mượt trên cả cảm ứng điện thoại và chuột PC; thay tóc/mặt/áo/phụ kiện cập nhật tức thời trên model 3D.
  - Bấm "Lưu & Chụp Avatar" xuất ảnh PNG data URL và hiển thị ngay trên `StatusHud`.


