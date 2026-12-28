# Art Style & UI Handover Guide — Creator Legacy (Sprint 1 → Sprint 2)

Tài liệu "truyền nghề" ngắn gọn dành cho **UI & Visual Dev** tiếp quản giao diện dự án **Creator Legacy**.

---

## 1. Bảng Màu Chuẩn (Master Color Palette)

Giao diện kết hợp **HUD sáng thoáng kiểu *The Sims 4*** với **bối cảnh căn phòng/nhân vật tông Comic ấm**:

### 1.1. Giao diện HUD, Khung Panel & Nút bấm (*The Sims 4* UI)
| Vai trò | Mã Hex | Quy ước sử dụng |
| :--- | :--- | :--- |
| **Canvas nền ngoài** | `#E5EDF5` | Nền bao ngoài khung dọc điện thoại trên màn hình rộng. |
| **Surface nền chính** | `#F4F7FA` | Nền màn hình app, nền thẻ phụ (`.sims-panel-soft`), ô input. |
| **Panel / Thẻ nổi** | `#FFFFFF` | Khung HUD, modal, sheet, thẻ thông tin chính (`.sims-panel`, bo góc `14px–16px`). |
| **Viền mảnh / Đậm** | `#D8E2EE` / `#C2D1E3` | Viền mảnh `1px` cho panel, pill chỉ số và nút phụ (`.sims-btn-ghost`). |
| **Chữ chính / Chữ phụ** | `#1A2B3C` / `#5A6E82` | Chữ tiêu đề, con số chỉ số độ tương phản cao / nhãn giải thích phụ. |
| **Sims Blue (CTA phụ)** | `#1D72C8` *(đế `#145699`)* | Nút điều hướng, quản lý, Tự Xếp Auto, Qua Tháng khi còn AP (`.sims-btn-blue`). |
| **Sims Green (CTA chính)** | `#46B94E` *(đế `#2F8F36`)* | Nút hành động trọng tâm kiểu `PLAY ▶`: Bắt đầu Kiếp, Bấm Quay, Xuất Video (`.sims-btn-green`). |

### 1.2. Bối cảnh, Nhân vật & Khối gạch Block-Edit (Warm Comic Palette)
| Vai trò | Mã Hex | Quy ước sử dụng |
| :--- | :--- | :--- |
| **Gạch Cam Đất (Terracotta)** | `#C95B3C` *(đậm `#9C3F25`)* | Tường gạch phòng quay, gạch **Cảnh Quay (`scene`)**, nhãn `🔥 Đang Trend`, cảnh báo `Stress`/Booking mạo hiểm. |
| **Xanh Teal Trầm** | `#2F7D95` *(đậm `#1F596B`)* | Tủ locker/cửa/mút tiêu âm, tai nghe nhân vật, gạch **Hiệu Ứng (`effect`)**, chỉ số `Fan cứng` & Kỹ năng. |
| **Gỗ Ấm / Vàng Sồi** | `#D89B62` *(đậm `#A66E38`)* | Sàn & bàn gỗ, áo nhân vật, gạch **Quảng Cáo (`booking`)**, vùng **Khoảnh Khắc Vàng** & nút Cửa hàng. |
| **Kem Sáng Ấm** | `#F5EBE0` | Thảm, ánh đèn ấm tự nhiên và nền chi tiết bên trong ô gạch SVG. |

---

## 2. Quy Chuẩn Nét Vẽ, Phong Cách & Danh Mục `public/assets/`

### 2.1. Quy tắc Tạo Ảnh Raster & Code SVG
- **Phong cách ảnh Raster (Bối cảnh & Avatar):** Semi-3D stylized kiểu *The Sims 4* kết hợp **viền nét mực comic ấm (cel-shaded ink outlines)** và **bề mặt sơn lì (matte painterly texture)**, ánh sáng nắng ấm tự nhiên hoặc đèn bàn vàng ấm. Nhân vật giữ đồng nhất 100% khuôn mặt, kiểu tóc nâu rối nhẹ, áo sweater màu vàng gỗ `#D89B62` và tai nghe chụp tai xanh teal `#2F7D95` trên cổ.
- **Phong cách Icon HUD & Gạch Block-Edit:** Vẽ bằng **SVG phẳng (flat vector)** có viền tối mảnh tạo độ sắc nét như comic, bo góc vuông gọn. Toàn bộ 18 file `.svg` vừa được lưu chuẩn trong `public/assets/`, vừa được nhúng thành inline React SVG component trong `src/ui/components/SimsIcon.tsx` để hiển thị tức thì `0ms` không tốn request mạng; 8 ảnh `.png` được preload ngay khi vào app qua `<RasterAssetPreloader />`.
- **CÁC YẾU TỐ CẤM TUYỆT ĐỐI:**
  - **Cấm màu Neon / Cyberpunk / Đèn LED RGB tím-hồng-xanh chói.**
  - **Cấm bề mặt bóng nhựa (glossy plastic / 3D toy sheen).**
  - **Cấm chữ chuyển màu lòe loẹt (gradient/ombre text) hoặc lạm dụng nền tối.**
  - **Cấm nhúng chữ hay khung UI cứng đè vào trong file ảnh raster.**

### 2.2. Danh sách Toàn bộ 26 File trong `public/assets/`

| Đường dẫn File | Định dạng | Tỷ lệ & Kích thước | Mô tả & Công dụng |
| :--- | :--- | :--- | :--- |
| `public/assets/scenes/dollhouse-map.png` | PNG | `3:4` (`675×900`) | Bản đồ căn phòng nhìn thẳng từ trên xuống (Top-down Dollhouse) chia 5 khu vực gắn Hotspot tương tác. |
| `public/assets/scenes/studio-tier-0-dorm.png` | PNG | `4:3` (`880×660`) | Bối cảnh `EnvironmentTier 0`: Phòng trọ ghép khởi nghiệp (bàn nhỏ, tripod điện thoại, giường tầng). |
| `public/assets/scenes/studio-tier-1-private.png` | PNG | `4:3` (`880×660`) | Bối cảnh `EnvironmentTier 1`: Phòng trọ riêng ấm cúng (PC đơn, mic thu âm, ring light ấm). |
| `public/assets/scenes/studio-tier-2-apartment.png` | PNG | `4:3` (`880×660`) | Bối cảnh `EnvironmentTier 2`: Căn hộ có góc quay riêng (vách tiêu âm teal, 2 màn hình, softbox, sofa). |
| `public/assets/scenes/studio-tier-3-studio.png` | PNG | `4:3` (`880×660`) | Bối cảnh `EnvironmentTier 3`: Studio độc lập chuyên nghiệp (vòm gạch cao, máy quay cinema, kệ cúp). |
| `public/assets/avatars/creator-normal.png` | PNG | `1:1` (`400×400`) | Chân dung Creator trạng thái **Bình thường / Tập trung**. |
| `public/assets/avatars/creator-inspired.png` | PNG | `1:1` (`400×400`) | Chân dung Creator trạng thái **Hứng khởi** (`energy >= 68, stress <= 38` hoặc vừa nổ Viral/hạng `S/SS`). |
| `public/assets/avatars/creator-burnout.png` | PNG | `1:1` (`400×400`) | Chân dung Creator trạng thái **Mệt mỏi / Burnout** (`stress >= 70`, `energy <= 25`, `health <= 30`). |
| `public/assets/blocks/tile-scene.svg` | SVG | `1:1` (`viewBox 0 0 64 64`) | Ô gạch **Cảnh Quay (`scene`)** nền cam đất `#C95B3C` + icon clapperboard. |
| `public/assets/blocks/tile-effect.svg` | SVG | `1:1` (`viewBox 0 0 64 64`) | Ô gạch **Hiệu Ứng (`effect`)** nền xanh teal `#2F7D95` + icon tia hậu kỳ `✦`. |
| `public/assets/blocks/tile-music.svg` | SVG | `1:1` (`viewBox 0 0 64 64`) | Ô gạch **Nhạc Nền (`music`)** nền xanh dương `#1D72C8` + icon nốt nhạc `♫`. |
| `public/assets/blocks/tile-booking.svg` | SVG | `1:1` (`viewBox 0 0 64 64`) | Ô gạch **Quảng Cáo (`booking`)** nền vàng gỗ `#D89B62` + icon nhãn tài trợ `$`. |
| `public/assets/icons/plumbob-legacy.svg` | SVG | `1:1` (`viewBox 0 0 48 48`) | Biểu tượng tinh thể xanh lá `#46B94E` đại diện thương hiệu & Điểm Di Sản. |
| `public/assets/icons/hotspot-pin.svg` | SVG | `1:1` (`viewBox 0 0 40 40`) | Ghim tròn đính trên 5 điểm bấm Hotspot của bản đồ Dollhouse. |
| `public/assets/icons/stat-ap.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Icon đồng hồ Thời gian & điểm hành động `AP`. |
| `public/assets/icons/stat-cash.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Icon đồng xu Tiền mặt (`cash`). |
| `public/assets/icons/stat-energy.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Icon tia sét Năng lượng (`energy`). |
| `public/assets/icons/stat-health.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Icon trái tim Sức khỏe (`health`). |
| `public/assets/icons/stat-stress.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Icon ngọn lửa áp lực `Stress`. |
| `public/assets/icons/dock-dollhouse.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Icon nút tròn Dock: Đổi góc nhìn Bản đồ Phòng / Góc Quay. |
| `public/assets/icons/dock-social.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Icon nút tròn Dock: Mở bảng Đời sống, Công việc & Xã hội. |
| `public/assets/icons/dock-produce.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Icon nút tròn trung tâm Dock: Mở Chuẩn bị Quay & Dựng Clip. |
| `public/assets/icons/dock-shop.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Icon nút tròn Dock: Mở Cửa hàng Thiết bị, Khóa học & Phòng quay. |
| `public/assets/icons/dock-log.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Icon nút tròn Dock: Mở Thống kê Kênh, Clip & Nhật ký tháng. |
| `public/assets/icons/platform-youtube.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Huy hiệu nền tảng YouTube tông cam đất ấm. |
| `public/assets/icons/platform-tiktok.svg` | SVG | `1:1` (`viewBox 0 0 36 36`) | Huy hiệu nền tảng TikTok tông xanh teal trầm. |

---

## 3. Bản Đồ `src/ui/` & Trạng Thái Nối Logic Thật vs. Mock Data

### 3.1. Sơ đồ File đã xây dựng trong `src/ui/`
- **Root & Styles:**
  - `src/ui/App.tsx`, `src/ui/index.ts`: Khung dọc mobile-first (`max-w-[430px]`, `100dvh`), toast thông báo, điều hướng 4 màn hình chính.
  - `src/ui/styles/index.css`: Design tokens CSS, class nút/panel kiểu *The Sims 4* và hiệu ứng micro-animation.
- **Screens (`src/ui/screens/`):**
  - `MainMenuScreen.tsx`: Tạo kiếp mới (Tên, Hoàn cảnh, Ngành mở sẵn/đã mở khóa, Sở trường) hoặc Tiếp tục kiếp đang lưu.
  - `RunDashboardScreen.tsx`: Màn chơi chính ghép HUD ghim viền, `DollhouseStage`, thanh Dock 5 nút tròn + điều phối mọi modal/mini-game.
  - `EndOfRunScreen.tsx`: Tổng kết 5 kết cục sự nghiệp (`RunEndReason`) và bảng quy đổi `LegacyPointBreakdown`.
  - `LegacyShopScreen.tsx`: Cửa hàng Cây Kế Thừa 2 tab (8 nâng cấp xuất phát + 4 mở khóa ngành mới).
- **Components (`src/ui/components/`):**
  - `StatusHud.tsx` (`TopStatusHud` & `BottomAvatarVitalsCluster`), `DollhouseStage.tsx` (5 Hotspot trên `dollhouse-map.png` + góc phòng `Tier 0–3`), `LifeSocialPanel.tsx`, `UpgradeShopModal.tsx`, `EventAndBookingModal.tsx`, `DevelopmentCardModal.tsx`, `MonthlyLogFeed.tsx`, `ContentPrepModal.tsx`, `FilmingMiniGame.tsx` (Timing Bar & Sự cố vui), `EditGridMiniGame.tsx` (lưới xếp gạch `2×2..5×5`), `LegacyBonusSummary.tsx`, `SimsIcon.tsx`.
- **Cầu nối Engine & Mock Fallback:**
  - `src/ui/hooks/useGameEngine.ts`
  - `src/ui/mocks/mockCatalog.ts`, `src/ui/mocks/mockEngineFallback.ts`

### 3.2. Phân tách Rõ Chỗ Đã Nối Logic Thật vs. Tầng Mock Dự Phòng
Toàn bộ tương tác từ UI **đều đi qua `src/ui/hooks/useGameEngine.ts` và gọi trực tiếp `gameEngine` / helper từ `@core/index`**:

| Chức năng / Luồng dữ liệu | Trạng thái nối `@core/index` trên `main` | Vai trò của `src/ui/mocks/` hiện tại |
| :--- | :--- | :--- |
| Lưu trữ `localStorage` (`creator_legacy_meta_v1`, `creator_legacy_run_v1`) | **Đang chạy thật 100%** trong `useGameEngine.ts` | Không dùng mock. |
| `getCatalog()`, `createInitialMetaState()`, `getUnlockedNiches()`, `createNewRun()`, `getEditGridSize()`, `formatCareerDate()` | **Đã nối & chạy thật 100%** từ `src/core/index.ts` (sau khi đồng bộ commit `[GAMEPLAY]` `c11936d`) | `MOCK_CATALOG` & `applyMockMetaToNewRun` chỉ tự bật nếu `getCatalog().backgrounds.length === 0` (hiện đang tắt vì `core` đã trả đủ dữ liệu thật). |
| `dispatchAction()` (toàn bộ 19 `GameAction`: Quay/Edit, Học, Mua thiết bị/phòng, Xã hội, Qua tháng, Rút thẻ, Sự kiện, Booking, Giải nghệ) | **Đã nối & chạy thật 100%** qua `turnResolver` của `src/core/` | `dispatchActionMockFallback` chỉ đóng vai trò lưới bảo hiểm tự động nếu sau này Sprint 2/3 thêm `GameAction` mới mà `core` tạm trả `errorCode === 'NOT_IMPLEMENTED'`. |
| `canPlaceBlock()`, `scoreEditGrid()`, `getMetaUpgradeCost()`, `purchaseMetaUpgrade()`, `commitRunToMeta()` | **Đã nối & chạy thật 100%** từ `src/core/index.ts` | Các hàm `*Mock` trong `mockEngineFallback.ts` hiện ở chế độ chờ dự phòng (có thể giữ để prototype nhanh UI Sprint 2 trước khi `[GAMEPLAY]` code xong, hoặc xóa gọn khi không còn cần). |

---

## 4. Quy Tắc Vận Hành Dành Cho UI Dev Tiếp Quản

1. **Giới hạn Phạm vi File Tuyệt đối:**
   - Chỉ được phép tạo/sửa file trong `src/ui/`, `src/styles/` (hoặc `src/ui/styles/`), và `public/assets/`.
   - **Tuyệt đối không đụng vào** `src/core/`, `src/types/`, hay `tests/` để tránh xung đột với nhánh `[GAMEPLAY]` và `[QA]`. Nếu cần đổi kiểu dữ liệu trong `src/types/`, phải đề xuất qua Architect.
2. **Không bật Trình duyệt / Browser Subagent Test Tự động:**
   - Không gọi subagent mở trình duyệt test tự động để tiết kiệm quota và thời gian chạy.
   - Quy trình kiểm chứng tiêu chuẩn trước mỗi lần commit: chạy `npm run typecheck` (`0 errors`), `npm test` (xanh 100%), và `npm run build` (đóng gói Vite thành công).
3. **Giữ Kiến trúc Thuần UI & Mobile-First:**
   - Thiết kế luôn ưu tiên khung dọc điện thoại (`390×844` / `max-w-[430px]`), ghim gọn HUD ở viền để nhường diện tích giữa màn hình cho bối cảnh phòng quay.
   - Không viết công thức tính điểm/kinh tế trực tiếp trong component React; mọi lệnh thay đổi trạng thái game phải gửi qua `dispatch(action)` của `useGameEngine.ts`.
