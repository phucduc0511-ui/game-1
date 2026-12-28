# Game Design Document (GDD) — Creator Legacy

> **Thể loại:** Life & Career Simulator + Block-Edit Production + Roguelite Meta-Progression  
> **Nền tảng mục tiêu:** Web Mobile-first & Desktop (React + TypeScript)  
> **Triết lý thiết kế:** **Chân thật, đời thường nhưng dễ hiểu trong 3 giây & giải trí cuốn lâu**  
> **Thời lượng mục tiêu 1 kiếp (Run):** **40 – 60 phút** thực chơi (không tính thời gian dừng suy nghĩ), tương ứng **5 – 8 năm sự nghiệp (60 – 96 tháng)** — có thể kết thúc sớm hơn nếu thất bại (Phá sản, Burnout/Stress, Suy kiệt thể chất).

---

## 1. Tầm nhìn & Trải nghiệm Cốt lõi (Core Fantasy)

Người chơi bắt đầu một "kiếp sự nghiệp" Content Creator sát đời thực: vẫn còn **gia đình, bạn bè, người yêu/cộng đồng**, vẫn phải **đi học hoặc đi làm công việc ngoài để nuôi nghề** trong giai đoạn đầu khi kênh chưa bật kiếm tiền.

- **Cuộc sống song song (Life Sim):** Tự quyết định thời điểm **Nghỉ việc để làm Creator Full-time**, cân bằng giữa tiền nhà, sức khỏe, áp lực tinh thần (`Stress`) và 3 mối quan hệ xã hội.
- **Sáng tạo nội dung đa ngành & độc bản:** Chọn **Nền tảng**, **Ngành** (4 ngành mở sẵn + 4 ngành mở khóa qua Điểm Di Sản, hỗ trợ làm **Đa ngành / Hybrid**), ghép **Sở trường cá nhân** với **Xu hướng tháng**, quay qua **Mini-game Pha Quay** rồi dựng clip bằng **Mini-game Edit Xếp Gạch (Block-Edit `2×2` → `5×5`)** thân thiện, trực quan và gây nghiện.
- **Vòng lặp Roguelite:** Mỗi năm/cột mốc lớn rút **Thẻ Phát Triển** (chọn 1 trong 3) để tạo lối chơi riêng; cuối kiếp (dù thành công hay thất bại sớm) tổng kết thành **Điểm Di Sản (Legacy Points)** để nâng cấp **Cây Kế Thừa** (vốn, kỹ năng có sẵn, thiết bị mở màn, mở khóa ngành mới...) cho kiếp sau.

---

## 2. Nhịp độ Thời gian & Vòng lặp 1 Kiếp (5–8 Năm / 60–96 Tháng)

### 2.1. Khung thời gian
- **Đơn vị thời gian:** `Tháng (Month)` (12 tháng = 1 năm).
- **Năm 1 – Năm 5 (Tháng 1 – 60):** Khởi nghiệp sinh tồn, bật kiếm tiền, ổn định cuộc sống & mở rộng đa ngành.
- **Mốc Năm 5 (Tháng 60):** Mở khóa thưởng hoàn thành khi chọn **Giải nghệ & Truyền nghề**.
- **Năm 6 – Năm 8 (Tháng 61 – 96):** Chinh phục đỉnh cao sự nghiệp; hết **Tháng 96 (8 năm)** tự động kết thúc kiếp trong vinh quang (`career_completed`).
- **Tốc độ chơi:** Mỗi tháng có `3 AP` gốc (có thể bị trừ bởi công việc/học tập) → ~30–40 giây/tháng → **40–60 phút/kiếp**.

### 2.2. Vòng lặp 1 Tháng (Monthly Turn Loop)
1. **Đầu tháng:**
   - Sinh **Xu hướng thị trường (`MonthlyTrend`)** (chủ đề nóng + ngành hot `+30%` / ngành bão hòa `-15%`).
   - Cộng **Lương công việc ngoài** (nếu đang đi làm) hoặc **Trợ cấp gia đình** (nếu là Sinh viên có quan hệ Gia đình tốt).
   - Cộng **Doanh thu thụ động** từ kho video cũ (nếu đã bật kiếm tiền trên YouTube) và nạp lại `AP` khả dụng.
   - Nếu bước sang **Năm mới** (Tháng 13, 25, 37, 49, 61, 73, 85) hoặc đạt **Cột mốc lớn** → hiện **Rút Thẻ Phát Triển (chọn 1 trong 3)**.
2. **Giai đoạn Hành động (tiêu AP):**
   - **Quay & Dựng Clip (`1 AP` thường / `2 AP` dự án lớn):** Vào quy trình 2 bước (Pha Quay + Pha Edit Xếp Gạch) hoặc bấm **⚡ Làm Nhanh (Auto)**.
   - **Học Khóa học Kỹ năng (`1 AP` + Tiền):** Tăng kỹ năng (`editing`, `charisma`, `algorithmSeo`, `resilience`), mở khóa thêm khối Hậu kỳ & mở rộng bảng Edit.
   - **Giao tiếp / Dành thời gian Xã hội (`1 AP`):** Gặp **Gia đình**, **Bạn bè/Đồng nghiệp**, hoặc **Người yêu/Collab** để tăng tình cảm, giảm `Stress` và nhận hỗ trợ thực tế.
   - **Nghỉ ngơi / Chăm sóc sức khỏe (`1 AP`):** Hồi `Energy`, `Health`, giảm `Stress`.
   - **Làm thêm Part-time (`1 AP`):** Kiếm tiền gấp trả nợ/mua vật tư, tăng nhẹ `Stress`.
   - **Mua Thiết bị / Nâng Môi trường / Nghỉ việc sang Full-time (`0 AP`):** Thao tác quản lý tức thời.
3. **Cuối tháng:**
   - Trừ **Chi phí sinh hoạt cố định (`monthlyUpkeep`)**.
   - Giảm nhẹ tự nhiên các mối quan hệ bị bỏ bê quá nhiều tháng.
   - Có xác suất kích hoạt **Sự kiện Đời thực / Nghề nghiệp (`RandomEvent`)** hoặc **Đề nghị Booking** (Sạch / Mạo hiểm).
   - Kiểm tra **Điều kiện Kết thúc Kiếp**.

---

## 3. Hệ thống Đời sống Thực tế (Life Sim)

### 3.1. 3 Hoàn cảnh Xuất phát (Starting Backgrounds)
| Hoàn cảnh | Lợi thế đầu kiếp | Áp lực thực tế | Chuyển trạng thái |
| :--- | :--- | :--- | :--- |
| **Sinh viên (`student`)** | Tiền trọ rẻ, giảm `25%` học phí Khóa học, có thể nhận trợ cấp Gia đình. | Tốn `1 AP` cố định cho việc học trong 3 năm đầu (Tháng 1–36) trước khi tốt nghiệp. | Tự động tốt nghiệp sang Full-time sau Tháng 36 (hoặc chọn bảo lưu/nghỉ sớm từ Tháng 12). |
| **Nhân viên văn phòng (`office_worker`)** | Có **lương cứng hàng tháng** nuôi nghề & mua gear, vốn mở màn khá. | Chiếm `1 AP` cố định & cộng thêm `+6 Stress` mỗi tháng từ công việc. | Có thể bấm **"Nghỉ việc làm Full-time"** bất cứ lúc nào (từ bỏ lương cứng để lấy lại trọn `3 AP`). |
| **Tự do / Part-time (`freelancer`)** | Trọn vẹn `3 AP`/tháng để tập trung làm clip ngay từ đầu. | Không có lương cứng, áp lực tiền thuê nhà & nguy cơ Phá sản rất cao. | Đã ở trạng thái tự do; có thể đi làm Part-time theo lượt khi cần tiền. |

### 3.2. 3 Mối quan hệ Xã hội (`0 – 100`)
- **Gia đình (`family`):** Quan hệ >= 70 giúp giảm Stress mỗi tháng và mở quyền **mượn vốn khẩn cấp** khi sắp phá sản; tụt dưới 25 gây áp lực gia đình (+Stress hàng tháng).
- **Bạn bè / Đồng nghiệp (`friends`):** Quan hệ cao giúp hoạt động đi chơi hồi Stress cực mạnh, thỉnh thoảng mở sự kiện giới thiệu đồ Review/mối Booking sạch.
- **Người yêu / Cộng đồng Collab (`partner_collab`):** Quan hệ >= 60 mở khóa buff **Hỗ trợ Quay / Collab** (tăng Fan cứng và tỉ lệ Viral); bỏ bê lâu dễ xảy ra sự kiện rạn nứt gây sốc tinh thần.

### 3.3. Chỉ số Nhân vật & Tài chính Thực tế
- **Sống còn:** `energy` (`0–100`), `health` (`0–100`; `<= 0` → Suy kiệt), `stress` (`0–100`; `>= 100` → Burnout).
- **Tài chính:** `cash`, `monthlyUpkeep`, `debtLimit`, `monthlySalary`.
- **Mốc bật kiếm tiền (Monetization Gate):**
  - **YouTube:** Bật kiếm tiền từ view khi đạt `>= 1.000` Subscribers YouTube.
  - **TikTok:** Bật quỹ nhà sáng tạo / tiếp thị khi đạt `>= 10.000` Followers TikTok.
  - *(Trước khi bật kiếm tiền, người chơi vẫn có thể sống nhờ lương/làm thêm/Booking nhỏ để cảm nhận đúng giai đoạn khởi nghiệp khó khăn ngoài đời!)*
- **Fan cứng (`coreFans`) vs. View ảo (`casualViews`):**
  - Video đầu tư kỹ năng + khớp sở trường + hoàn thiện cao (`A/S/SS`) tạo tỉ lệ **Fan cứng** cao.
  - **Fan cứng** giúp giữ view nền ổn định và **giảm mạnh phạt loãng tệp khi làm đa ngành**.
- **Booking (Quảng cáo tài trợ):**
  - *Booking Sạch:* Tiền thưởng vừa phải, an toàn, tăng nhẹ `brandReputation`.
  - *Booking Mạo hiểm:* Tiền thưởng rất lớn (cứu phá sản nhanh), nhưng có tỉ lệ **bị bóc phốt** làm tụt mạnh `brandReputation` & cộng lớn `Stress`.

---

## 4. Ngành Nội dung, Sở trường, Xu hướng & 4 Trụ cột Nâng cấp

### 4.1. 8 Ngành Nội dung (4 Mở sẵn + 4 Mở khóa bằng Điểm Di Sản)
- **Mở sẵn từ Kiếp 1:**
  1. **Gaming (`gaming`):** Chi phí vừa, dễ ra đều, thiên về `charisma` & PC.
  2. **Mukbang (`mukbang`):** Dễ nổ view TikTok/YouTube, tốn nguyên liệu đồ ăn, quay dày dễ tụt `health`.
  3. **Du lịch (`travel`):** Hình ảnh đẹp, dễ hút nhãn hàng, tốn vốn di chuyển & `energy` nhưng giảm nhẹ `stress`.
  4. **Review (`review`):** RPM YouTube & uy tín cao, cần vốn mua sản phẩm thật & `editing`/ánh sáng tốt.
- **Mở khóa vĩnh viễn bằng Điểm Di Sản (Cây Kế Thừa):**
  5. **Nấu ăn / Ẩm thực (`cooking`):** Chi phí nguyên liệu vừa, tỉ lệ Fan cứng cao, bền vững hơn Mukbang.
  6. **Podcast / Tâm sự (`podcast`):** Chi phí vật tư rất thấp, ưu tiên `charisma` & Micro xịn, tạo Fan cứng cực mạnh.
  7. **Thời trang / Lifestyle (`lifestyle`):** Hút Booking nhãn hàng cực tốt, cần Ánh sáng & Môi trường đẹp.
  8. **Kiến thức / Tài chính (`education`):** RPM YouTube cao nhất game, đòi hỏi `editing` & `brandReputation` cao.

**Luật Đa ngành (Hybrid):** Có thể gắn thêm **1 Niche phụ** cho clip. Nếu cả 2 ngành đều `mastery >= 25` → **Synergy `+15%`**. Nếu kênh lớn (`> 10.000` sub) nhảy đột ngột sang ngành mới `mastery < 15` mà tỉ lệ Fan cứng thấp → tạm phạt loãng tệp `-20%`.

### 4.2. Sở trường Cá nhân (`PersonalTalent`) & Xu hướng Tháng
Mỗi nhân vật chọn **1 Sở trường mở đầu** (có thể mở thêm qua Thẻ Phát Triển):
- `comedy` (**Hài hước / Lầy lội**): Tăng tỉ lệ Viral & tương tác TikTok.
- `storytelling` (**Kể chuyện cảm xúc**): Tăng chuyển đổi **Fan cứng** & độ giữ chân YouTube.
- `deep_dive` (**Phân tích có tâm**): Tăng `brandReputation` & điểm chất lượng Review/Kiến thức/Gaming.
- `trend_hunter` (**Nhạy bắt Trend**): Tăng thưởng khi làm đúng **Chủ đề Xu hướng tháng**.
- `cozy_chill` (**Chữa lành / Chill**): Giảm `Stress` khi quay Du lịch/Nấu ăn/Podcast, tăng fan trung thành.

### 4.3. 4 Trụ cột Nâng cấp trong Kiếp
1. **Khóa học Kỹ năng (`editing`, `charisma`, `algorithmSeo`, `resilience`):** Tăng chỉ số vĩnh viễn trong kiếp và mở khóa thêm khối Hậu kỳ xịn.
2. **Trang thiết bị (`camera`, `audio`, `computer`, `lighting` — Tier `0 → 3`):** Tăng chất lượng cảnh quay; riêng **Máy tính (`computer`) + `editing`** quyết định kích thước **Bảng Edit Xếp Gạch**.
3. **Vật tư tiêu hao (`budget` / `standard` / `premium`):** Chi tiền theo từng clip để nâng chất lượng khối Cảnh quay sinh ra.
4. **Môi trường làm việc (Tier `0 → 3`):** *Phòng trọ ghép → Phòng trọ riêng → Căn hộ có góc quay → Studio riêng* (tăng trần chất lượng & hồi sức, nhưng tăng `monthlyUpkeep`).

---

## 5. Mini-game Sản xuất Clip Độc Bản (Thân thiện Người Mới)

Mỗi lần sản xuất clip chỉ mất **~8–12 giây** thao tác vui tay (và luôn có nút **⚡ Làm Nhanh (Auto)** ngay cạnh nếu người chơi muốn đi nhanh):

### Bước 1 — Chuẩn bị (1 màn chọn gọn có nhãn gợi ý `🔥 Đang Trend` / `✨ Hợp Sở trường`)
Chọn **Nền tảng**, **Ngành chính** (+ tùy chọn Ngành phụ), **Sở trường áp dụng**, **Mức Vật tư**, và tùy chọn **Gắn Booking đang có**.

### Bước 2 — Pha Quay (Filming Mini-game — 1 trò ngắn ngẫu nhiên)
- **Kiểu A — Căn nhịp Khoảnh khắc Vàng (Timing Bar):** Thanh trượt chạy qua lại, bấm **1 nút QUAY!** đúng vùng Xanh/Vàng (thiết bị xịn & `energy` cao làm vùng Vàng to hơn).
- **Kiểu B — Xử lý Sự cố Trường quay (Fun Incident):** 1 tình huống đời thực hài hước (*hàng xóm khoan tường, ăn cay sặc, rớt sản phẩm review, rớt mạng lúc chơi game*) → chọn 1 trong 3 phản ứng vui có icon gợi ý rõ ràng.

> **Đầu ra Pha Quay:** Sinh ra **2 – 4 Khối Cảnh Quay (Scene Blocks)** với hình dạng (`1×1`, `1×2`, `2×1`, chữ `L`, `2×2`...) và điểm chỉ số ngẫu nhiên theo độ chuẩn lúc quay + Vật tư + Thiết bị.

### Bước 3 — Pha Dựng: "Edit Xếp Gạch" (Block-Edit Grid `2×2` → `5×5`)
Lấy cảm hứng từ cảm giác xếp gạch siêu trực quan của **Block Blast**:
- **Kích thước Bảng Dựng mở rộng dần theo tiến trình:**
  - `2×2` (4 ô): Khởi đầu (Điện thoại cũ / `editing < 20`) — cực dễ hiểu cho người mới!
  - `3×3` (9 ô): Khi có `computer >= 1` hoặc `editing >= 20`.
  - `4×4` (16 ô): Khi có `computer >= 2` hoặc `editing >= 45`.
  - `5×5` (25 ô): Khi có `computer >= 3` hoặc `editing >= 75`.
- **3 loại Khối gạch xếp vào bảng:**
  1. **Khối Cảnh Quay (`scene`):** Sinh từ Pha Quay — nguồn điểm chính của clip.
  2. **Khối Hậu kỳ (`effect` / `music`):** Hiệu ứng, Nhạc nền Trend, Meme/Chữ chạy có kích thước & điểm cố định (mở khóa dần theo `editing`).
  3. **Khối Quảng Cáo (`booking`):** Nếu clip nhận Booking, xuất hiện thêm 1 khối `2×1` hoặc `2×2` — **xếp lọt vào bảng thì nhận trọn tiền Booking**, bù lại nó chiếm chỗ của cảnh hay/hiệu ứng!
- **Thao tác siêu thân thiện:** Chạm chọn khối → chạm ô trên bảng để đặt (có nút **Xoay 90°**, chạm lại khối trên bảng để nhấc ra, và nút **⚡ Tự Xếp (Auto)**).
- **Thưởng Block Blast:**
  - Xếp kín mỗi **hàng hoặc cột**: `+8%` điểm hoàn thiện.
  - Xếp kín **100% bảng**: `+20%` thưởng **Mượt Mà (Perfect Fit)**.
- **Đầu ra:** Tổng hợp thành **Điểm Hoàn Thiện (`0–100`) & Xếp hạng (`D / C / B / A / S / SS`)** → tính View, Viral, Fan cứng và Doanh thu!

---

## 6. Cơ chế Roguelite: Thẻ Phát Triển, Kết thúc Kiếp & Điểm Di Sản

### 6.1. Thẻ Phát Triển (`DevelopmentCard` — Chọn 1 trong 3 trong kiếp)
Xuất hiện vào mỗi **đầu Năm mới** và các **Cột mốc lớn** (Bật kiếm tiền đầu tiên, 100K Sub, 1M Sub). Sprint 1 có **12 Thẻ Phát Triển** tiêu biểu, ví dụ:
- *Bậc Thầy Đa Nhiệm:* Xóa bỏ phạt loãng tệp khi làm đa ngành.
- *Bàn Tay Vàng Block-Edit:* Khối Hậu kỳ +35% điểm & tự động thêm 1 khối Hiệu ứng `1×1` miễn phí mỗi clip.
- *Gia Đình Là Điểm Tựa:* Quan hệ Gia đình không tụt theo tháng & hồi thêm `Stress` mỗi đầu tháng.
- *Chúa Tể Drama:* Sự kiện scandal tăng gấp đôi View nhưng vẫn giữ rủi ro giảm Uy tín.
- *Săn Sale Vật Tư:* Giảm 20% chi phí Vật tư & Thiết bị trong suốt kiếp.
- *Cân Bằng Cuộc Sống:* Giảm 25% `Stress` từ công việc ngoài & quay clip.

### 6.2. 5 Điều kiện Kết thúc Kiếp (`RunEndReason`)
| Trạng thái | Loại | Điều kiện |
| :--- | :--- | :--- |
| `bankruptcy` | Thất bại sớm | `cash < -debtLimit` sau khi trừ chi phí cuối tháng. |
| `burnout` | Thất bại sớm | `stress >= 100`. |
| `health_collapse` | Thất bại sớm | `health <= 0`. |
| `retired_early` | Hoàn thành sớm | Tự chọn "Giải nghệ & Truyền nghề" (mở từ Tháng 12; thưởng lớn từ Tháng 60 / Năm 5). |
| `career_completed` | Hoàn thành trọn vẹn | Trụ vững hết **Tháng 96 (8 năm)**. |

### 6.3. Điểm Di Sản & Cây Kế Thừa (Sprint 1: 12 Nâng cấp Vĩnh viễn)
- **Công thức Điểm Di Sản:** Dựa trên `peakSubscribers`, `totalViews`, `coreFans`, `monthsSurvived`, số ngành đạt `mastery >= 50` và thưởng hoàn thành năm 5 / năm 8 (tối thiểu `5` điểm cho mọi kiếp thua sớm).
- **Nhóm Nâng cấp Xuất phát & Kỹ năng (8 nút):** Quỹ khởi nghiệp, Năng khiếu Edit, Duyên ống kính, Nhạy thuật toán, Tâm lý thép (kháng Stress), Tư duy tự học (học nhanh), Hành trang cũ (Gear Tier 1 sẵn), Đường lui tài chính (`debtLimit`).
- **Nhóm Mở khóa Ngành mới (4 nút):** Mở khóa **Nấu ăn**, **Podcast**, **Thời trang/Lifestyle**, **Kiến thức/Tài chính** cho mọi kiếp về sau.

---

## 7. Đại tu Lõi Gameplay — Sprint 2A (Không làm 3D; 3D thuộc Sprint 2B)

Sprint 2A nâng cấp chiều sâu Life Sim & Block-Edit từ nền tảng Sprint 1 (tương thích ngược hoàn toàn với Save Sprint 1 qua `migrateRunState`):

### 7.1. Nhịp Ngày & Giới hạn Sự nghiệp 5 Năm
- **Giới hạn thời gian:** `maxYears = 5` (**60 tháng**), mỗi tháng gồm **`28` ngày** (`day: 1..28`, `month: 1..60`).
- **Bỏ AP cố định — thay bằng Thể lực (`stamina: 0..100`) & Độ No (`hunger: 0..100`):**
  - Mọi hành động trong ngày (Quay source, Dựng clip, Học khóa học, Đi chơi/Xã hội, Làm thêm) đều tiêu hao `stamina` và giảm `hunger`.
  - Khi đi ngủ (`SLEEP_NEXT_DAY`), ngày tăng lên `+1`, hồi `stamina` theo Môi trường sống & `hunger` (đói `< 20` bị phạt hồi stamina và tụt `health`). Hết **Ngày 28** sẽ tự động chạy chốt cuối tháng (lương, doanh thu thụ động, tiền thuê nhà, xu hướng tháng mới, sự kiện tháng).
  - **Hệ thống Đồ ăn (`MealItem` & `foodInventory`):** Người chơi mua đồ ăn bằng tiền (Mì gói, Cơm hộp, Bữa Healthy, Tiệc Nạp Năng Lượng...) để ăn trực tiếp hoặc trữ tủ lạnh giúp hồi `hunger` + `stamina` (kèm hiệu ứng `health`/`stress`).

### 7.2. Ổ cứng Source (`sourceLibrary`) & Quay theo Bối cảnh (`FilmingContext`)
- **Tách pha Quay và pha Dựng:** Người chơi quay nguyên liệu thô theo **5 bối cảnh thực tế** (`pc_desk`, `studio_tripod`, `kitchen`, `sofa`, `outdoor_trip`) và lưu vào **Ổ cứng Source (`sourceLibrary`, giới hạn 10–12 ô)**.
- **Vai trò Source (`SourceRole`):** `'hook' | 'aroll' | 'broll' | 'audio' | 'outdoor' | 'drama' | 'booking'`.
- **Cấu trúc `VideoSource`:** Lưu `id`, `context`, `niche`, `role`, `quality`, `isDrama`, `createdMonth`, `shapeId`, `lockedRotation?`.
- **Sự cố Quay lọc chặt theo Bối cảnh (`FilmingIncident`):**
  - Mỗi sự cố **bắt buộc** khai báo `allowedContexts: FilmingContext[]` (và tùy chọn `allowedNiches?: NicheId[]`) — loại bỏ hoàn toàn lỗi sự cố bếp xuất hiện khi ngồi bàn PC.
  - Bổ sung lựa chọn **`filmAsDrama` ("Quay luôn làm hậu trường")**: giữ máy quay tiếp tình huống sự cố để thu về một `VideoSource` mang vai trò `'drama'` (`isDrama: true`) cất vào ổ cứng nhằm kích hoạt combo Viral khi dựng.

### 7.3. Block-Edit `4×4 → 7×7`, Polyomino 5–6 Ô & Kề Cạnh (`AdjacencyBonusLog`)
- **Mở rộng Bảng Dựng:** Nâng kích thước bảng từ `4×4` (khởi đầu) → `5×5` → `6×6` → `7×7` (theo cấp `computer` & kỹ năng `editing`).
- **Khối Polyomino lớn (5–6 ô) & Khóa xoay (`lockedRotation`):**
  - Bổ sung 7 hình khối lớn chiến thuật: **Chữ U (`u_5`)**, **Chữ W (`w_5`)**, **Chữ Z bậc thang (`z_5`)**, **Dấu `+` (`plus_5`)**, **Chữ C khoét ruột (`c_6`)**, **Chữ T dài (`t_long_5`)**, **Chữ F lệch (`f_5`)**.
  - Một số khối đặc biệt (như source quay lỗi góc hoặc khối Quảng cáo cứng) mang cờ `lockedRotation: true` — không thể xoay 90° trên bảng dựng.
- **Tính điểm Kề cạnh trực giao (`AdjacencyBonusLog`):**
  - Khi hai khối nằm cạnh nhau trên bảng dựng, hệ thống đánh giá tương tác theo `SourceRole` (VD: `hook + aroll` tăng giữ chân, `aroll + broll` tăng nhịp dựng, `audio + aroll` tăng độ chuyên nghiệp, `drama + hook` tăng đột biến tỉ lệ Viral, `booking + hook` bị phạt tụt điểm giữ chân, `booking + aroll` an toàn giữ trọn tiền tài trợ). Toàn bộ thưởng/phạt hiển thị rõ trong `adjacencyLogs`.

---

## 8. Roadmap Tiếp Theo (Sprint 2B & Sprint 3)

- **Sprint 2B (Không gian 3D & Đời sống Trực quan):**
  - Nâng cấp góc nhìn Dollhouse/Studio sang mô hình 3D tương tác (nhấn vào từng khu vực `pc_desk`, `kitchen`, `sofa`, `studio_tripod` để kích hoạt hành động tương ứng).
  - Mùa vụ 12 tháng thật, Cạn Ý Tưởng (Creative Block) và chuỗi xử lý khủng hoảng Drama.
- **Sprint 3 (Ekip, Đế chế & Roguelite Nâng cao):**
  - Thuê **Ekip** (Editor, Quay phim, Quản lý Booking) kèm gánh nặng lương cứng hàng tháng.
  - **Kinh doanh Thương hiệu riêng** theo ngành & **Kỷ vật Di Sản (Relics)** + Chế độ Thử thách.

