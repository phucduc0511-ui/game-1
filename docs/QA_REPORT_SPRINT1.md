# Báo Cáo Nghiệm Thu QA — Sprint 1

- **Ngày kiểm thử:** 2026-12-28
- **Nhánh kiểm thử:** `main` (đã đồng bộ `git pull origin main`)
- **Phạm vi kiểm thử:** Build Gate (`typecheck`, `test`, `build`), rà soát tĩnh nối dây `UI ↔ Core`, rà soát đường dẫn Asset & khả năng deploy web tĩnh (GitHub Pages), kiểm tra bố cục mobile dọc `390×844`, và bộ kiểm thử tích hợp/ca biên bằng Vitest.

---

## 1. Tóm Tắt Kết Quả Cổng Build & Kiểm Thử Tự Động

| Hạng mục | Lệnh chạy | Kết quả | Chi tiết |
| :--- | :--- | :---: | :--- |
| TypeScript Check | `npm run typecheck` | **PASS** | `tsc --noEmit` — 0 lỗi biên dịch kiểu. |
| Unit & Integration Tests (trước khi thêm QA suite) | `npm test` | **PASS** | 9/9 test files, **47/47** tests passed (7.00s). |
| Unit & Integration Tests (sau khi thêm QA suite) | `npm test` | **PASS** | 11/11 test files, **53/53** tests passed (5.52s). |
| Production Build | `npm run build` | **PASS** | Vite build thành công trong 2.09s (`dist/index.html` 0.49 kB, CSS 40.72 kB, JS 415.63 kB). |

### Bộ test QA mới bổ sung trong `tests/`
- `tests/scenarios/fullLifeCycle.integration.test.ts`: Kiểm thử trọn vòng 1 kiếp: Khởi tạo nhân vật → Pha Quay (`timing_bar` / `studio_incident`) + Block-Edit thủ công & Auto-Pack qua đủ 4 kích thước lưới **`2×2 → 3×3 → 4×4 → 5×5`** → Đời sống / Sự kiện / Booking → Tổng kết Kiếp (`RETIRE_RUN`) → `commitRunToMeta` (kiểm tra idempotent) → Mua nâng cấp Di Sản (`LegacyShop`) → Bắt đầu Kiếp #2 giữ nguyên di sản.
- `tests/scenarios/edgeCases.qa.test.ts`: Kiểm thử các ca biên: phá sản vượt `-debtLimit` & chặn hành động sau khi kết thúc run, `Energy = 0` không âm & chịu phạt sức khỏe, Burnout (`Stress = 100`) & Health Collapse (`Health = 0`), tuần tự hóa Save/Load JSON giữ nguyên 100% trạng thái RNG (`rngState`) kể cả giữa phiên quay/dựng, và quét bất biến không sinh `NaN` hay chỉ số âm vô lý qua cả 3 xuất thân.

### Kiểm tra nối dây UI ↔ Core & Asset
- **Nối dây UI ↔ Core:** `src/ui/App.tsx`, `src/ui/hooks/useGameEngine.ts`, toàn bộ 4 màn hình (`MainMenuScreen`, `RunDashboardScreen`, `EndOfRunScreen`, `LegacyShopScreen`) và các modal đều đã nối thật với `gameEngine` trong `src/core/`. Không còn `TODO`, mock data cứng hay nút `onClick` rỗng. Tuy nhiên còn một số nhãn giá/phần thưởng và điều kiện khóa nút lệch với `src/core/` (liệt kê ở mục P1).
- **Đối chiếu Asset thực tế:** 12/12 đường dẫn ảnh & SVG khai báo trong `src/ui/components/SimsIcon.tsx` đều có file thực tế tương ứng trong `public/assets/` (0 file thiếu). Tuy nhiên cấu hình đường dẫn gốc `/assets/...` và `vite.config.ts` hiện chưa tương thích với deploy sub-path như GitHub Pages (liệt kê ở mục P0).

---

## 2. Danh Sách Lỗi Phát Hiện Theo Mức Độ

### P0 — Nghiêm trọng (Crash / Kẹt game / Hỏng deploy web tĩnh)

1. **`[ARCHITECT]` Thiếu cấu hình `base` trong Vite gây vỡ toàn bộ JS/CSS (màn hình trắng 404) khi deploy lên GitHub Pages**
   - **Vị trí:** `vite.config.ts:9-10` (output sinh ra tại `dist/index.html:7-8`)
   - **Mô tả:** `defineConfig` không thiết lập `base: './'` (hoặc `base: '/game-1/'`). File `dist/index.html` sau build sinh ra `<script src="/assets/index-*.js">` và `<link href="/assets/index-*.css">`. Khi host dưới sub-path như GitHub Pages (`https://<user>.github.io/game-1/`), trình duyệt tải về `/assets/...` ở root domain → lỗi 404 và ứng dụng không khởi chạy được.

2. **`[UI]` Đường dẫn ảnh/SVG viết cứng dạng tuyệt đối `/assets/...` gây vỡ 100% ảnh (404) trên GitHub Pages**
   - **Vị trí:** `src/ui/components/SimsIcon.tsx:18-49`
   - **Mô tả:** Toàn bộ 12 đường dẫn trong `DOLLHOUSE_MAP_ASSET`, `STUDIO_SCENE_BY_TIER`, `AVATAR_BY_MOOD`, `BLOCK_TILE_SVG_BY_CATEGORY` đều dùng chuỗi bắt đầu bằng `/assets/...`. Kể cả khi `vite.config.ts` thêm `base`, Vite sẽ không tự viết lại các chuỗi này — cần chuyển sang `${import.meta.env.BASE_URL}assets/...` để tương thích web tĩnh sub-path.

---

### P1 — Lỗi Logic / Sai Công Thức / Lệch Dữ Liệu UI ↔ Core

3. **`[UI]` Hiển thị sai giá tiền & phần thưởng trong `LifeSocialPanel` so với Core**
   - **Vị trí:** `src/ui/components/LifeSocialPanel.tsx:118`, `src/ui/components/LifeSocialPanel.tsx:131`, `src/ui/components/LifeSocialPanel.tsx:189`
   - **Mô tả:**
     - Dòng 118 (`Ngày Chữa Lành`): UI ghi `$85`, nhưng Core (`src/core/data/lifeSim.ts:128`) trừ **`$150`**.
     - Dòng 131 (`Làm Thêm Part-time`): UI ghi `+$160+ Tiền mặt`, nhưng Core (`src/core/data/lifeSim.ts:139`) trả **`$220`**.
     - Dòng 189 (`Mượn Vốn`): UI ghi cứng `+$350`, nhưng Core (`src/core/config.ts:96-98`, `src/core/engine/lifeSim.ts:120-123`) dùng công thức giảm dần theo số lần vay (`$800 → $600 → $400 → $200`).

4. **`[UI]` Tính sai chi phí vật tư ước tính khi ghép Đa ngành (Hybrid) trong `ContentPrepModal`**
   - **Vị trí:** `src/ui/components/ContentPrepModal.tsx:55-60`
   - **Mô tả:** UI tự tính `estSupplyCost` và bỏ sót chi phí `secondaryNiche` (`+50%` `baseSupplyCost` ngành phụ theo `src/core/engine/productionSession.ts:44-61`), dù `@core/index` đã export sẵn hàm `calculateSupplyCost(creator, draft)`.

5. **`[UI]` Lệch điều kiện khóa nút và giá hiển thị ở `UpgradeShopModal` (Thiết bị & Khóa học)**
   - **Vị trí:** `src/ui/components/UpgradeShopModal.tsx:152-162` và `src/ui/components/UpgradeShopModal.tsx:204-207`
   - **Mô tả:**
     - **Thiết bị (dòng 152, 161):** UI hiển thị giá gốc `nextItem.cost` và khóa nút theo `cash < nextItem.cost`, bỏ qua giảm giá của thẻ Phát Triển `sale_hunter` trong Core (`src/core/engine/upgradeSystem.ts:119-122`). Người chơi đủ tiền sau giảm giá nhưng nhỏ hơn giá gốc sẽ bị khóa nút không bấm mua được.
     - **Khóa học (dòng 207):** UI kiểm tra `cash - discountedCost >= -debtLimit` (cho phép vay nợ), trái ngược với Core (`src/core/engine/upgradeSystem.ts:45`) yêu cầu `cash >= effectiveCost` (không cho nợ). Kết quả là nút vẫn sáng nhưng bấm vào sẽ báo lỗi `INSUFFICIENT_FUNDS`.

6. **`[GAMEPLAY]` Hành động `SIDE_GIG` và `TAKE_COURSE` không kiểm tra Burnout ngay khi Stress chạm 100**
   - **Vị trí:** `src/core/engine/turnResolver.ts:923-924`, `src/core/engine/turnResolver.ts:937-938`
   - **Mô tả:** Các nhánh `FINISH_PRODUCTION`, `PRODUCE_CONTENT_AUTO`, `RESOLVE_EVENT` và `END_MONTH` đều gọi `detectVitalFailure` để kết thúc kiếp ngay khi `stress >= 100`. Riêng `TAKE_COURSE` và `SIDE_GIG` bỏ qua bước kiểm tra này, cho phép người chơi đẩy Stress lên 100 rồi bấm `REST` ngay trong cùng tháng để tránh Burnout.

---

### P2 — Lỗi Hiển Thị Nhỏ / Mobile UX / Tối Ưu

7. **`[UI]` Thanh Footer Dock bị chật/tràn ngang trên khung dọc mobile `390×844`**
   - **Vị trí:** `src/ui/screens/RunDashboardScreen.tsx:131-187`
   - **Mô tả:** Ở chiều rộng `390px` (trừ `px-3` còn `366px`), 5 nút tròn (`4×40px + 48px + 4×8px gap = 240px`) + `gap-2` (`8px`) + nút `QUA THÁNG ▶` (`shrink-0 px-3.5 text-xs uppercase tracking-wide` ≈ `130–138px`) chiếm tổng cộng ~`378–386px > 366px`, dễ bị cắt cạnh phải do container cha đặt `overflow-hidden`. Khuyến nghị giảm `gap-1.5`, thu nhỏ 4 nút phụ xuống `h-9 w-9` và giảm padding nút `Qua Tháng`.

8. **`[GAMEPLAY]` Trùng ID dòng Nhật ký (duplicate React `key`) khi vượt 80 log**
   - **Vị trí:** `src/core/engine/stateHelpers.ts:46-56` (render tại `src/ui/components/MonthlyLogFeed.tsx:263-266`)
   - **Mô tả:** `createLogEntry` tạo ID theo `log-m${state.currentMonth}-${state.logs.length + 1}`. Khi mảng `logs` bị cắt ở ngưỡng `MAX_LOGS_KEPT = 80`, mọi log mới sinh ra trong cùng một tháng đều trùng ID `log-m<month>-81`, gây cảnh báo trùng `key` trong React.

9. **`[UI]` Các điểm tối ưu UX nhỏ trên các Modal**
   - **`src/ui/components/ContentPrepModal.tsx:78-86, 353, 362`:** Nút quay clip không khóa khi `cash < estSupplyCost` và `handleStartManual` / `handleAutoProduce` luôn gọi `onClose()` kể cả khi `onDispatch` thất bại (`INSUFFICIENT_FUNDS`), làm đóng modal đột ngột.
   - **`src/ui/components/LifeSocialPanel.tsx:72-83`:** Nút `Bảo lưu / Nghỉ sớm` cho Sinh viên không bị khóa trước Tháng 12 dù Core (`src/core/engine/lifeSim.ts:153-162`) chặn trước `studentEarlyQuitMonth = 12`.
   - **`src/ui/components/UpgradeShopModal.tsx:193-197`:** Banner ghi cứng `Ưu đãi Sinh viên: Giảm 25% học phí` mỗi khi `courseCostMultiplier < 1`, kể cả khi mức giảm đến từ thẻ Phát Triển hoặc khác 25%.
   - **`src/ui/components/DollhouseStage.tsx:96-134`:** Trên màn hình `390px`, khi đang có Booking chờ quay (`acceptedBookingOffers.length > 0`), thanh chuyển góc nhìn và pill `💼 X Booking chờ quay` khá sát nhau trong vùng rộng `350px`.

---

## 3. Kết Luận Nghiệm Thu Sprint 1

- **Core Engine & Gameplay Loop:** Ổn định, build sạch, vượt qua toàn bộ **53/53** unit/integration/edge-case tests với 0 lỗi `NaN`, 0 lỗi âm chỉ số, RNG tuần tự hóa Save/Load chính xác tuyệt đối.
- **Khuyến nghị trước khi phát hành bản chơi thử tĩnh (GitHub Pages):** Bắt buộc xử lý **2 lỗi P0** (`vite.config.ts` và đường dẫn `/assets/` trong `SimsIcon.tsx`), đồng bộ **4 lỗi P1** để số liệu hiển thị trên UI khớp 100% với Core, và tinh chỉnh lại Footer Dock cho màn hình `390×844` (**P2 #7**).
