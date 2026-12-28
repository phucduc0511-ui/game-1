# Báo Cáo Nghiệm Thu QA — Sprint 2A

- **Ngày kiểm thử:** 2026-12-28
- **Nhánh kiểm thử:** `main` (đồng bộ đến commit `9c32b3b`)
- **Phương pháp:** CLI, rà soát tĩnh (`rg` + đọc mã nguồn), `tsc`, Vite build, và Vitest (không sửa `src/`, không bật subagent trình duyệt hay server ngầm).

---

## 1. Kết Quả Cổng Build & Kiểm Thử Tự Động

| Hạng mục | Lệnh | Kết quả | Chi tiết |
| :--- | :--- | :---: | :--- |
| TypeScript Check | `npm run typecheck` | **PASS** | `tsc --noEmit` — 0 lỗi biên dịch kiểu. |
| Unit & Integration Tests (trước khi thêm QA Sprint 2A) | `npm test` | **PASS** | 12/12 test files, **59/59** tests passed (8.94s). |
| Unit & Integration Tests (sau khi thêm `tests/sprint2a.integration.test.ts`) | `npm test` | **PASS** | 13/13 test files, **62/62** tests passed (5.39s). |
| Production Build | `npm run build` | **PASS** | Vite build thành công trong 2.45s (`dist/index.html` 0.50 kB, CSS 46.80 kB, JS 516.59 kB — có cảnh báo chunk > 500 kB). |

### Test tích hợp mới: `tests/sprint2a.integration.test.ts` (3/3 PASS)
1. **Chu kỳ trọn vẹn Sprint 2A:**
   - Mua đồ ăn (`BUY_MEAL`) cất tủ → ăn (`EAT_MEAL`) hồi đúng Độ No và Thể lực, trừ tồn kho chính xác.
   - Quay 3 Source: 1 Source `pc_desk`, 1 Source Ngoại cảnh `outdoor_trip` (trừ phí di chuyển, tiêu hao nhiều Thể lực/Độ No hơn và tốn 2 ngày), và 1 Source `drama` từ lựa chọn sự cố `filmAsDrama` (bị khóa xoay `lockedRotation: true`).
   - Dựng Block-Edit `4×4` từ 3 Source đã quay (chặn xoay khối Drama bằng `BLOCK_ROTATION_LOCKED`, xuất video tiêu thụ sạch 3 Source khỏi ổ cứng) và kiểm tra `4×4` + `7×7`: xác nhận bonus kề cạnh dương (`hook+aroll +7`, `aroll+broll +6`, `broll+outdoor +8`, `drama+hook +6 / +14% viral`, `aroll+booking +4`) lẫn phạt `drama + booking` (`-12đ`, `bookingPayout ×0.75`, giảm `brandReputation`).
   - Học skill (`TAKE_COURSE`) cộng điểm kỹ năng và tiêu tốn đúng số ngày (`courseDaysBasic = 2`).
   - Đi ngủ (`SLEEP_NEXT_DAY`) vượt Ngày 28 tự chốt sổ tháng sang Tháng 2 · Ngày 1.
   - Hoàn thành trọn vẹn **5 năm (60 tháng)** ở Ngày 28 Tháng 60 → kết thúc `career_completed`, nhận `completionBonus = 30`.
2. **Ràng buộc nghiêm ngặt sự cố theo bối cảnh/ngành:** Quét toàn bộ **5 bối cảnh × 8 ngành (40 tổ hợp)** — 100% có sự cố tương ứng và không có bất kỳ sự cố nào rò rỉ sai `allowedContexts` hay `allowedNiches`.
3. **Di trú Save cũ từ Sprint 1 (`migrateRunState`):** Save không có `schemaVersion`, `stamina`, `hunger`, `foodInventory`, `sourceLibrary`, `currentDay`, `lastSocialMonth` (kể cả save lỗi chứa `NaN`/`Infinity`, nợ âm vượt `-debtLimit`, `currentMonth = 96`) đều được chuẩn hóa sạch về giới hạn 60 tháng, không crash, không `NaN`, giữ nguyên `rngState` và chạy mượt các action Sprint 2A.

---

## 2. Xác Nhận Khắc Phục Từ Sprint 1 & Rà Soát Tĩnh `src/ui/`

- **Deploy tĩnh / Asset / 404:** **ĐÃ SỬA.** `vite.config.ts` đặt `base: './'`, `dist/index.html` xuất `./assets/index-*.js/css`. `src/ui/components/SimsIcon.tsx:20` dùng `const ASSET_BASE = ${import.meta.env.BASE_URL}assets`; toàn bộ 12 file ảnh/SVG đều tồn tại trong `public/assets/`. Không có ảnh vỡ 404.
- **Nút chết / TODO / Mock data:** Không phát hiện `TODO`, `FIXME`, mock data cứng hay handler `onClick` rỗng trong `src/ui/`.
- **Giá đồ ăn / Mốc kiếm tiền / Chi phí học skill / AP cũ:**
  - `MealMenuModal.tsx` đọc trực tiếp từ `catalog.meals` và `BALANCE.dayCycle.*` (không còn hardcode giá đồ ăn).
  - `StatusHud.tsx` & `MonthlyLogFeed.tsx` đọc `monetizationThreshold` từ `catalog.platforms` (fallback khớp `650` / `6_500`).
  - `UpgradeShopModal.tsx` dùng `getEffectiveEquipmentCost()` và `getEffectiveCourseCost()`, khóa nút khóa học khi `cash < discountedCost` (cấm nợ khớp Core).
  - `LifeSocialPanel.tsx` dùng `REST_OPTIONS`, `SIDE_GIG`, `getFamilyLoanAmount()`, và không còn tham chiếu `AP` cũ trong toàn bộ `src/ui/`.
- **Duplicate React key ở Nhật ký:** **ĐÃ SỬA** (`nextLogSequence` trong `src/core/engine/stateHelpers.ts:108-120`).

---

## 3. Danh Sách Lỗi Sprint 2A Theo Mức Độ

### P0 — Nghiêm trọng (Crash / Kẹt game / Hỏng build hoặc deploy)
- **Không phát hiện lỗi P0.** Build, typecheck, Vitest, đường dẫn deploy `./assets/` và di trú Save Sprint 1 đều sạch.

---

### P1 — Lỗi logic / Sai công thức / Đứt nối dây UI ↔ Core

1. **`[ARCHITECT]` `[GAMEPLAY]` `[UI]` Kết quả mini-game quay theo 5 bối cảnh & lựa chọn sự cố trong `SourceFilmingModal` bị bỏ qua hoàn toàn khi lưu Source**
   - **Vị trí:** `src/types/production.ts:88-93`, `src/core/engine/sourceLibrary.ts:338-340`, `src/ui/components/SourceFilmingModal.tsx:128-150`
   - **Mô tả:** `FilmSourceInput` chỉ có `{ context, niche, role, supplyTier }`. Dù `ContextFilmingMiniGames` tính điểm và hiển thị `Ước tính {miniOutcome.score}/100đ` cùng màn chọn sự cố có `scoreBonus`/`energyDelta`/`stressDelta`, `SourceFilmingModal` chỉ lấy `opt.filmAsDrama ? 'drama' : role` khi gọi `FILM_SOURCE`. Bên trong `performFilmSource`, Core bỏ qua hoàn toàn kết quả người chơi và quay ngẫu nhiên `rng.range(0.35, 0.95)`.
   - **Đề xuất:** Mở rộng `FilmSourceInput` nhận thêm `miniGameScore?` / `incidentBonus?` (có clamp an toàn ở Core) và truyền từ `SourceFilmingModal` để kỹ năng bấm mini-game thực sự quyết định chất lượng Source.

2. **`[GAMEPLAY]` `FILM_SOURCE` không kiểm tra Burnout / Health Collapse ngay sau khi quay**
   - **Vị trí:** `src/core/engine/turnResolver.ts:1024-1025` (logic tại `src/core/engine/sourceLibrary.ts:375-417`)
   - **Mô tả:** Các nhánh `TAKE_COURSE`, `SIDE_GIG`, `SLEEP_NEXT_DAY`, `FINISH_PRODUCTION` đều gọi `detectVitalFailure`. Riêng `FILM_SOURCE` (dù cộng Stress khi quay, thêm `+4` khi quay Drama, và trừ Health) lại bỏ qua kiểm tra này nếu chưa vượt Ngày 28 — cho phép Stress chạm `100` hoặc Health về `0` mà kiếp chơi vẫn chưa kết thúc.

3. **`[GAMEPLAY]` `advanceCalendarDays` ghi đè `currentDay: 1` lên trạng thái run đã kết thúc**
   - **Vị trí:** `src/core/engine/dayCycle.ts:250-262`
   - **Mô tả:** Khi chốt tháng từ Ngày 28 dẫn đến kết thúc run (`career_completed` ở Tháng 60, hoặc phá sản/burnout/suy kiệt), dòng 261 vẫn chạy `current = { ...monthRes.state, currentDay: 1 }` trước dòng `if (current.isEnded) break;`, làm sai ngày kết thúc (`Ngày 1` thay vì `Ngày 28`).

4. **`[UI]` Nhãn bảng quy đổi Điểm Di Sản trên `EndOfRunScreen` còn sót chữ cũ `Năm 5 / Năm 8`**
   - **Vị trí:** `src/ui/screens/EndOfRunScreen.tsx:213`
   - **Mô tả:** Giới hạn sự nghiệp Sprint 2A đã đổi thành **5 năm (60 tháng)** với mốc thưởng sớm **Năm 3 (36 tháng)** (`src/core/config.ts:9-11`), nhưng dòng label vẫn ghi cứng `"Thưởng cột mốc hoàn thành (Năm 5 / Năm 8)"`.

5. **`[UI]` Hiển thị lượng hồi Thể lực của Phòng quay chưa khớp công thức ngủ thực tế**
   - **Vị trí:** `src/ui/components/DollhouseStage.tsx:201-202`, `src/ui/components/UpgradeShopModal.tsx:330` (so với `src/core/engine/dayCycle.ts:174`)
   - **Mô tả:** UI hiển thị `Hồi +${env.monthlyEnergyRecovery} Thể lực` nhưng mỗi đêm ngủ (`applyOvernightSleepToCreator`) thực tế chỉ cộng `Math.round(env.monthlyEnergyRecovery * 0.4)` vào `sleepBaseStaminaRestore`.

---

### P2 — Lỗi hiển thị nhỏ / UX / Bảo trì mã nguồn

6. **`[UI]` `SourceFilmingModal` luôn chuyển sang bước `saved` kể cả khi `onDispatch` thất bại**
   - **Vị trí:** `src/ui/components/SourceFilmingModal.tsx:133-138`, `src/ui/components/SourceFilmingModal.tsx:144-149` (tương tự `src/ui/components/ContentPrepModal.tsx:85-95` gọi `onClose()` vô điều kiện)
   - **Mô tả:** Nên kiểm tra kết quả `ActionResult?.ok` (nếu `dispatch` trả về) trước khi chuyển bước `'saved'` hoặc đóng modal.

7. **`[UI]` Còn vài chuỗi mô tả xuất thân hardcode trong `LifeSocialPanel` và `MainMenuScreen`**
   - **Vị trí:** `src/ui/components/LifeSocialPanel.tsx:51` (`Tháng 36`, `25%`), `src/ui/components/LifeSocialPanel.tsx:56` (`+6 Stress/tháng`), `src/ui/screens/MainMenuScreen.tsx:216` (`-25% Học phí`).
   - **Mô tả:** Khớp số hiện tại nhưng nên đọc động từ `bgDef` (`graduationMonth`, `courseCostMultiplier`, `monthlyStressDelta`) để đảm bảo Single Source of Truth.

8. **`[GAMEPLAY]` `contentSimulator.ts` nhận diện phạt `Drama + Booking` bằng chuỗi hiển thị tiếng Việt**
   - **Vị trí:** `src/core/engine/contentSimulator.ts:175-177` (liên quan `src/core/engine/editingGrid.ts:288`)
   - **Mô tả:** `editingGrid.ts` dùng chung `ruleId: 'booking_hook_penalty'` cho cả `booking+drama` và `booking+hook`, nên `contentSimulator.ts` phải dò `log.label.includes('Drama chạm Quảng cáo')`. Nên tách riêng `ruleId: 'booking_drama_penalty'`.

9. **`[GAMEPLAY]` `TAKE_COURSE` nối thêm log hoàn thành khóa học sau khi run đã kết thúc**
   - **Vị trí:** `src/core/engine/upgradeSystem.ts:113-121`
   - **Mô tả:** Nếu khóa học 2–3 ngày vượt Ngày 28 và chốt sổ kết thúc kiếp chơi (`workingState.isEnded === true`), dòng 121 vẫn gọi `appendLog` thêm log khóa học vào cuối nhật ký đã đóng.

10. **`[UI]` Cảnh báo bundle JS lớn hơn 500 kB (`516.59 kB`)**
    - **Vị trí:** Output `npm run build` (`dist/assets/index-T5Kfarji.js`)
    - **Mô tả:** Nên cân nhắc tách `manualChunks` cho `react`/`react-dom` hoặc lazy-load các modal ít dùng để tối ưu tốc độ tải trên di động.

11. **`[UI]` Nhãn `Quay Source` trên Footer Dock hơi sát nút `Chốt Tháng ▶` ở khung `390×844`**
    - **Vị trí:** `src/ui/screens/RunDashboardScreen.tsx:144-199`, `src/ui/screens/RunDashboardScreen.tsx:357`
    - **Mô tả:** Các nút phụ đã thu gọn `h-9 w-9` tốt hơn Sprint 1, nhưng nhãn `Quay Source` (`whitespace-nowrap`) làm cột nút giữa rộng ~56px thay vì `44px`; nên rút gọn nhãn thành `Quay` hoặc giảm khoảng cách chữ để dư biên an toàn trên màn `390px`.

---

## 4. Kết Luận Nghiệm Thu Sprint 2A

- **Mức độ ổn định:** **ĐẠT (0 P0)** — toàn bộ luồng lõi Sprint 2A (ngày/tháng 28 ngày, giới hạn 5 năm / 60 tháng, Độ No / Thể lực / Đồ ăn, Ổ cứng Source, 5 bối cảnh & sự cố không lệch, Block-Edit `4×4..7×7` với kề cạnh & phạt `drama + booking`, di trú Save Sprint 1) đều vượt qua **62/62** test và build sạch sẵn sàng cho GitHub Pages.
- **Ưu tiên khắc phục ở đợt vá tiếp theo / Sprint 2B:** Nối dây điểm mini-game & lựa chọn sự cố từ `SourceFilmingModal` xuống `FILM_SOURCE` (**P1 #1**), thêm kiểm tra Burnout/Health Collapse cho `FILM_SOURCE` (**P1 #2**), giữ nguyên `currentDay: 28` khi run kết thúc ở cuối tháng (**P1 #3**), và sửa 2 nhãn text cũ/lệch (**P1 #4, #5**).
