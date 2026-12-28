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
- **Trạng thái:** `[ ]`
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
- **Trạng thái:** `[ ]`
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
- **Trạng thái:** `[ ]`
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
- **Trạng thái:** `[ ]`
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
- **Trạng thái:** `[ ]`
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
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `src/types/*`, `src/core/index.ts`
- **Phạm vi file:**
  - `src/ui/hooks/useGameEngine.ts`
  - `src/ui/styles/index.css`
- **Acceptance Criteria:**
  - Lưu độc lập `metaState` (`creator_legacy_meta_v1`) và `runState` (`creator_legacy_run_v1`).
  - Hỗ trợ điều phối cả phiên **Production Session** (Pha Quay → Pha Edit Xếp Gạch → Chốt clip).

### `[UI-02]` Màn hình Chính & Khởi tạo Kiếp Mới
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P1
- **Phụ thuộc:** `[UI-01]`
- **Phạm vi file:**
  - `src/ui/screens/MainMenuScreen.tsx`
  - `src/ui/components/LegacyBonusSummary.tsx`
- **Acceptance Criteria:**
  - Cho phép nhập tên, chọn **Hoàn cảnh xuất phát** (Sinh viên / Văn phòng / Tự do), chọn **Ngành mở đầu** (chỉ hiện mở khóa các ngành đã mở bằng Di Sản), chọn **Sở trường cá nhân**, và xem rõ buff Di Sản kế thừa.

### `[UI-03]` Bảng điều khiển Chơi chính (`RunDashboard`), Đời sống & Thẻ Phát Triển
- **Trạng thái:** `[ ]`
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
- **Trạng thái:** `[ ]`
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
- **Trạng thái:** `[ ]`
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
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-02]`
- **Phạm vi file:**
  - `tests/core/editingGrid.test.ts`
  - `tests/core/productionSession.test.ts`
- **Acceptance Criteria:**
  - Kiểm chứng xoay khối 90°, chặn đặt đè/tràn biên trên lưới `2×2`, `3×3`, `4×4`, `5×5`.
  - Kiểm chứng thưởng kín hàng/cột, thưởng lấp đầy 100%, thuật toán `autoPackBlocks` không bao giờ tạo trạng thái lỗi, và kiểm chứng điều kiện nhận tiền khi đặt khối Booking vào lưới.

### `[QA-02]` Unit Tests cho Life Sim, Đa ngành, Thất bại Sớm & Roguelite
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P0
- **Phụ thuộc:** `[GAMEPLAY-03]`, `[GAMEPLAY-04]`, `[GAMEPLAY-05]`
- **Phạm vi file:**
  - `tests/core/lifeSimAndContent.test.ts`
  - `tests/core/endingsAndLegacy.test.ts`
- **Acceptance Criteria:**
  - Kiểm chứng 3 hoàn cảnh sống, nghỉ việc Full-time, mốc bật kiếm tiền, Fan cứng giảm phạt loãng tệp đa ngành, Booking mạo hiểm có thể kích hoạt phốt.
  - Kiểm chứng đủ 5 trạng thái kết thúc kiếp, rút Thẻ Phát Triển, và mở khóa Ngành mới từ Điểm Di Sản có hiệu lực ở Kiếp 2.

### `[QA-03]` Headless Playthrough & Cân bằng 100 Kiếp (`5–8 năm`)
- **Trạng thái:** `[ ]`
- **Ưu tiên:** P1
- **Phụ thuộc:** `[GAMEPLAY-05]`
- **Phạm vi file:**
  - `tests/scenarios/balanceSimulation.test.ts`
- **Acceptance Criteria:**
  - Chạy tự động 100 kiếp (dùng Auto-Production) theo 3 phong cách (Văn phòng an toàn, Tự do cày cực đoan, Sinh viên đa ngành).
  - Xác nhận không xảy ra `NaN`, `Infinity`, kẹt AP/soft-lock; cày cực đoan thật sự bị Burnout/Suy kiệt sớm; tỉ lệ đạt mốc 5–8 năm tăng rõ rệt khi có nâng cấp Di Sản ở Kiếp 3+.
