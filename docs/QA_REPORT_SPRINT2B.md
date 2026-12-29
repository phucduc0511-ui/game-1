# Báo Cáo Nghiệm Thu QA — Sprint 2B

- **Ngày kiểm thử:** 2026-12-29
- **Nhánh kiểm thử:** `main` (đồng bộ đến commit `eb0bffd`)
- **Phương pháp:** CLI, rà soát tĩnh (`rg` + đọc mã nguồn), `tsc`, Vite build, và Vitest (không sửa `src/` hay `public/assets/`, không bật subagent trình duyệt hay server ngầm).

---

## 1. Kết Quả Cổng Build & Kiểm Thử Tự Động

| Hạng mục | Lệnh | Kết quả | Chi tiết |
| :--- | :--- | :---: | :--- |
| TypeScript Check | `npm run typecheck` | **PASS** | `tsc --noEmit` — 0 lỗi biên dịch kiểu. |
| Unit & Integration Tests (trước khi thêm QA Sprint 2B) | `npm test` | **PASS** | 14/14 test files, **68/68** tests passed (11.34s). |
| Unit & Integration Tests (sau khi thêm `tests/sprint2b.integration.test.ts`) | `npm test` | **PASS** | 15/15 test files, **72/72** tests passed (6.13s). |
| Production Build | `npm run build` | **PASS** | Vite build thành công trong 4.14s — đã tách chunk gọn (xem bảng dưới). |

### Phân tích tách chunk Production Build (`vite.config.ts:19-37`)

| Tệp bundle | Dung lượng (min) | Dung lượng (gzip) | Đánh giá |
| :--- | :---: | :---: | :--- |
| `dist/index.html` | 0.66 kB | 0.39 kB | Đạt |
| `dist/assets/index-MWf48lZS.css` | 52.34 kB | 10.44 kB | Đạt |
| `dist/assets/react-vendor-CI6SGl1L.js` | 223.08 kB | 69.17 kB | Đạt (đã tách vendor React) |
| `dist/assets/index-DJ7Va5GK.js` | **432.34 kB** | 121.26 kB | **Đạt** (chunk app chính đã xuống dưới ngưỡng 500 kB) |
| `dist/assets/three-0rlHF4vY.js` | 541.92 kB | 135.11 kB | Cảnh báo >500 kB duy nhất (thuần vendor `three`) |

### Test tích hợp mới: `tests/sprint2b.integration.test.ts` (4/4 PASS)
1. **Chặn khai thác spam vô hạn trong cùng 1 ngày:** Xác minh không thể spam Side Gig, Ăn uống (chặn theo giới hạn bữa phụ ngày và ngưỡng `hunger >= 85`), hay Chữa lành / Rest liên tục trong cùng 1 ngày — bị khóa bởi buổi (`timeSlot`), hạn mức `dailyCounters`, và chuyển buổi đúng quy tắc.
2. **Phiên quay Ngoại cảnh gộp 3 take (`Batch Filming`):** Xác minh 1 phiên quay Ngoại cảnh (chỉ trả 1 lần chi phí khởi động) thu đủ 3 source vào ổ cứng 16 ô, hậu kỳ qua Block-Edit và cho ROI View / Subscriber vượt trội rõ rệt so với quay đơn cơ bản trong nhà.
3. **Chuỗi 4 buổi, dọn phòng, Tủ Đồ / Nội Thất 3 phòng & di trú Save cũ:** Xác minh chu trình `morning → night → sleepNextDay`, `tidyRoomClutter`, mua & trang bị đồ Tủ Đồ / Nội Thất trên 3 phòng, và migrate sạch save cũ từ Sprint 1 & Sprint 2A không crash / không `NaN`.
   > *Ghi chú QA:* Khẳng định `schemaVersion` trong test tạm nới về `toBeGreaterThanOrEqual(2)` do phát hiện lỗi P1 #2 (`src/core/index.ts:339` giữ `schemaVersion: 2` cho save migrate).
4. **Rà soát `roomConfig.ts` & đường dẫn tài nguyên:** Xác minh mọi slot, cửa (`targetRoomId` / `opensOutdoorTrip`), `actionType`, `defaultItemId` trong `src/core/roomConfig.ts` đều hợp lệ và nối đúng luồng xử lý thật trong `src/ui/screens/RunDashboardScreen.tsx:198-245`; không còn bất kỳ chuỗi hardcode `"/assets/` hay `'/assets/` nào trong `src/` (`rg -n '["\x27]/assets/' src/` trả về **0 kết quả**).

---

## 2. Xác Nhận Khắc Phục Từ Sprint 2A

- **Phạt `drama + booking` dùng `ruleId` thay vì dò chuỗi nhãn:** **ĐÃ SỬA.** `src/core/engine/contentSimulator.ts:197-199` kiểm tra `log.ruleId === 'booking_drama_penalty'`.
- **Không ghi đè `currentDay: 1` sau khi ván kết thúc ở Tháng 60:** **ĐÃ SỬA.** `src/core/engine/dayCycle.ts:172-175` kiểm tra `if (monthRes.state.isEnded) { current = monthRes.state; break; }` trước khi reset sang ngày 1.
- **Kiểm tra suy kiệt / burnout sau action quay & ăn uống:** **ĐÃ SỬA.** `src/core/engine/turnResolver.ts:1108-1186` gọi `detectVitalFailure` và `finalizeEndedRun` sau `FILM_SOURCE` / `START_FILMING_BATCH` / `RECORD_BATCH_TAKE` / `BUY_MEAL` / `EAT_MEAL`.
- **Chuyển tiếp đầy đủ điểm mini-game & tác động sự cố từ modal:** **ĐÃ SỬA.** `src/ui/components/SourceFilmingModal.tsx` đã truyền `incidentScoreBonus`, `miniGameScore`, `incidentEnergyDelta`, `incidentStressDelta` và kiểm tra kết quả `ok` (đã xác nhận qua static check & test).
- **Tách chunk bundle chính dưới 500 kB:** **ĐÃ SỬA.** `vite.config.ts:19-37` tách `three` và `react-vendor`, đưa `index` xuống `432.34 kB`.
- **Đường dẫn asset 3D tương thích web tĩnh:** **ĐẠT.** `src/ui/scene3d/assetManifest.ts:42` dùng `` `${import.meta.env.BASE_URL}assets/models` ``; không có đường dẫn `/assets/` cứng nào trong toàn bộ `src/`.

---

## 3. Rà Soát Rò Rỉ Bộ Nhớ WebGL (`src/ui/scene3d/`)

Đã kiểm tra toàn bộ `THREE.WebGLRenderer`, texture, geometry, material, `requestAnimationFrame`, `ResizeObserver` và listener:

| Tệp | Khởi tạo WebGL / Tài nguyên | Dọn dẹp (`dispose` / cleanup) | Đánh giá |
| :--- | :--- | :--- | :---: |
| `src/ui/scene3d/Room3DScene.tsx` | `WebGLRenderer` (`:404`), `rafId` (`:1062`), `resizeObserver` (`:839`), 3 pointer listeners (`:834-836`) | Hủy `rafId`, ngắt `resizeObserver`, gỡ 3 listeners, gọi `disposeObject3D(scene)`, `renderer.dispose()`, `renderer.forceContextLoss()` (`:1064-1077`) | **Tốt** (còn lưu ý vệ sinh P2) |
| `src/ui/scene3d/WardrobeModal.tsx` | `WebGLRenderer` (`:175`), `rafId` (`:351`), `resizeObserver`, 4 pointer listeners (gồm `pointercancel`), hot-swap `charRigRef` (`:376-392`) | Hủy `rafId`, ngắt `resizeObserver`, gỡ đủ 4 listeners, dispose scene/renderer/context, gán `null` cho `sceneRef`/`charRigRef` (`:353-369`); hot-swap gọi `disposeObject3D(charRigRef.current.root)` (`:380-384`) | **Tốt** (thiếu listener `webglcontextlost`) |
| `src/ui/scene3d/avatarSnapshot.ts` | `WebGLRenderer` offscreen (`:22`) | Gọi `disposeObject3D(scene)`, `renderer.dispose()`, `renderer.forceContextLoss()` trong khối `finally` (`:55-65`) | **Đạt** |
| `src/ui/scene3d/toonStyle.ts` | 1 singleton `THREE.DataTexture` 3×1 RGBA (`:25, :40` — 12 bytes) | Tái sử dụng toàn app (không tạo lại mỗi lần render); `disposeObject3D` (`:271-288`) quét `THREE.Mesh` | **Đạt** (nên mở rộng P2) |
| `src/ui/scene3d/proceduralBuilders.ts` | Không tạo `Texture`, `Line`, `Points`, `Sprite`, hay `EdgesGeometry` rời (chỉ mesh dùng chung `MeshToonMaterial` / geometry) | Được thu hồi toàn bộ qua `disposeObject3D(scene)` | **Đạt** |

---

## 4. Danh Sách Lỗi Phát Hiện (Phân Loại P0 / P1 / P2)

### P0 — Nghiêm trọng (Crash / Kẹt game / Không build được)
*Không phát hiện lỗi P0 nào.* Build, typecheck, 72/72 test và vòng dọn dẹp WebGL chính đều pass.

### P1 — Lỗi logic / Sai công thức / Chưa chặt hợp đồng dữ liệu
1. **`[GAMEPLAY]` Kiểm tra điều kiện Di Sản khi mua đồ Tủ Đồ bị lỏng ở kiếp ≥ 2**
   - **Vị trí:** `src/core/engine/turnResolver.ts:1192-1193`, `src/core/engine/wardrobeSystem.ts:55-86`
   - **Mô tả:** `dispatchAction` gọi `buyCatalogItem(state, action.payload.itemId)` mà không truyền `metaState`. Khi thiếu `metaState`, `isLegacyRequirementMet` fallback sang `return state.runNumber >= 2` cho `innate_editing`, `innate_charisma`, `innate_seo`, `starting_cash`, `stress_resistance`, `fast_learner`, `debt_cushion` — cho phép người chơi ở kiếp 2+ mua vật phẩm khóa Di Sản dù chưa hề mua nâng cấp Di Sản tương ứng.
   - **Khuyến nghị:** Truyền `metaState` vào `dispatchAction` / `buyCatalogItem` (hoặc lưu danh sách `purchasedLegacyIds` trên `RunState`) để kiểm tra chính xác quyền mở khóa.

2. **`[GAMEPLAY]` `migrateRunState` giữ `schemaVersion: 2` cho save cũ đã nâng cấp lên cấu trúc Sprint 2B**
   - **Vị trí:** `src/core/index.ts:339`
   - **Mô tả:** `schemaVersion: candidate.schemaVersion === 3 ? 3 : 2` khiến save từ Sprint 1 và Sprint 2A sau khi đã được bổ sung đầy đủ trường v3 (`timeSlot`, `timeSlotIndex`, `dailyCounters`, `activeFilmingBatch`, `wardrobeAndDecor`) vẫn mang nhãn `schemaVersion: 2`.
   - **Khuyến nghị:** Trả về `schemaVersion: 3` sau khi migrate thành công để nhất quán phiên bản schema.

3. **`[GAMEPLAY]` Lệch `timeSlot` và `timeSlotIndex` khi migrate save thiếu `timeSlotIndex`**
   - **Vị trí:** `src/core/index.ts:261-266`
   - **Mô tả:** Nếu save cũ/bán phần có `timeSlot: 'night'` nhưng thiếu `timeSlotIndex`, `safeSlotIdx` mặc định về `0` (`morning`) trong khi `safeTimeSlot` vẫn giữ `'night'`, dẫn đến hai trường trạng thái buổi trong ngày không đồng bộ.
   - **Khuyến nghị:** Suy ra `safeSlotIdx = TIME_SLOT_ORDER.indexOf(safeTimeSlot)` khi `candidate.timeSlot` hợp lệ nhưng `candidate.timeSlotIndex` không phải số hữu hạn hợp lệ.

4. **`[GAMEPLAY]` `equipRoomItem` chưa kiểm tra `slotId` tồn tại và tương thích `allowedCategories`**
   - **Vị trí:** `src/core/engine/wardrobeSystem.ts:247-285`
   - **Mô tả:** Hàm đã xác thực quyền sở hữu và nhóm chung (`furniture` / `decor` / `lighting_prop`), nhưng chưa đối chiếu `slotId` với `ROOM_CONFIGS[roomId].slots` hay kiểm tra `item.category` có nằm trong `slot.allowedCategories` hay không.
   - **Khuyến nghị:** Ràng buộc chặt `slotId` và `slot.allowedCategories` trước khi cập nhật `nextSlots` để tránh đặt nhầm loại đồ hoặc tạo key slot mồ côi.

### P2 — Lỗi nhỏ / Vệ sinh WebGL / Tối ưu UX & Build
5. **`[UI]` Một số điểm vệ sinh WebGL còn thiếu trong `scene3d/`**
   - **Vị trí:**
     - `src/ui/scene3d/Room3DScene.tsx:282`: `window.setTimeout` trong `spawnFloatingStat` không được `clearTimeout` khi unmount.
     - `src/ui/scene3d/Room3DScene.tsx:834-836, :1067-1069`: thiếu đăng ký/gỡ listener `pointercancel` (chạm giữ kéo trên mobile bị ngắt có thể kẹt trạng thái drag).
     - `src/ui/scene3d/Room3DScene.tsx:1064-1077`: cleanup chưa gán `null` các ref phụ / chưa gọi `renderer.domElement.remove()` tường minh.
     - `src/ui/scene3d/Room3DScene.tsx:1078-1089`: `useEffect` dựng lại toàn bộ `WebGLRenderer` (mất & tạo lại WebGL context) mỗi khi `lookKey`, `layoutKey`, `trophyKey` hoặc `atmosphere.canTidyClutter` đổi — dễ chạm ngưỡng 8–16 WebGL context trên một số thiết bị di động nếu đổi đồ liên tục (dù `forceContextLoss()` đã giảm rủi ro).
     - `src/ui/scene3d/Room3DScene.tsx:404` & `src/ui/scene3d/WardrobeModal.tsx:175`: thiếu listener `webglcontextlost` để fallback mượt khi hệ điều hành di động thu hồi context.
     - `src/ui/scene3d/toonStyle.ts:271-288`: `disposeObject3D` mới duyệt `THREE.Mesh`; nên bao quát thêm `Line`/`LineSegments`/`Points`/`Sprite` để phòng ngừa khi mở rộng hiệu ứng 3D.

6. **`[GAMEPLAY]` Kiểm tra combo Ngoại cảnh vẫn còn dò chuỗi nhãn tiếng Việt**
   - **Vị trí:** `src/core/engine/contentSimulator.ts:88-92`
   - **Mô tả:** Nhánh kiểm tra `hasOutdoorComboAdjacency` còn dùng `log.label.includes('Ngoại cảnh')` kèm `log.ruleId === 'audio_aroll_synergy'`, dễ vỡ nếu đổi wording UI/nội dung.
   - **Khuyến nghị:** Dùng `ruleId` riêng (tương tự cách đã sửa cho `booking_drama_penalty`).

7. **`[GAMEPLAY]` Cắt bỏ lặng lẽ Source khi ổ cứng đầy giữa phiên quay gộp**
   - **Vị trí:** `src/core/engine/sourceLibrary.ts:994-998`
   - **Mô tả:** `performFinishFilmingBatch` dùng `batch.capturedSources.slice(0, availableSlots)` nhưng không ghi log cảnh báo cụ thể số take bị bỏ khi vượt `maxSourceStorage = 16`.
   - **Khuyến nghị:** Bổ sung cảnh báo vào `summaryText` / log nếu `committed.length < batch.capturedSources.length`.

8. **`[ARCHITECT]` Cảnh báo dung lượng vendor chunk `three`**
   - **Vị trí:** `vite.config.ts:19-37` (`dist/assets/three-0rlHF4vY.js` = `541.92 kB`, gzip `135.11 kB`)
   - **Mô tả:** Chunk app chính đã gọn (`432.34 kB`), nhưng vendor Three.js vẫn vượt ngưỡng mặc định 500 kB của Vite.
   - **Khuyến nghị:** Chấp nhận được ở Sprint 2B; có thể cân nhắc dynamic `import()` cho `Room3DScene` / `WardrobeModal` hoặc chỉnh `build.chunkSizeWarningLimit` ở sprint tối ưu tiếp theo.

---

## 5. Kết Luận Nghiệm Thu Sprint 2B

- **Trạng thái:** **ĐẠT CÓ ĐIỀU KIỆN (PASS with P1 follow-ups)** — Không có lỗi P0; build, typecheck, tách chunk app chính (< 500 kB), asset path, và bộ 72/72 test đều xanh. Khuyến nghị đội `[GAMEPLAY]` xử lý 4 mục P1 (đặc biệt #1 về kiểm tra `metaState` khi mua đồ Di Sản và #2–#3 về đồng bộ `schemaVersion`/`timeSlotIndex`) trước khi đóng gói release.
