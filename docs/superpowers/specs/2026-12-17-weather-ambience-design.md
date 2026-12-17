# DarkWeather: trang mô phỏng thời tiết (hình ảnh và âm thanh)

Ngày: 2026-12-17 · Trạng thái: chờ duyệt lần cuối

## 1. Mục đích

Trang xem thời tiết phải là **một trải nghiệm thư giãn và ấn tượng**, không chỉ là một bảng số. Cả trang đổi theo thời tiết thật của tỉnh đang chọn:

- Đang mưa thì cả trang có mưa rơi và tiếng mưa.
- Đang nắng thì trang sáng và nóng, kèm tiếng chim.
- Trang phải chạy được lâu mà không làm phiền người dùng, giống như "một cửa sổ nhìn ra ngoài trời".

Mẫu tham khảo là prototype đã được duyệt hướng: `proto.html`, `proto/fx.js`, `proto/fx.css` (xem mục 7).

## 2. Hành vi đã chốt

- **Thời tiết của cả trang = thời tiết thật của tỉnh đang chọn.** Mặc định là Đà Nẵng (`vn[0]`). Bấm vào Đắk Lắk thì cả trang chuyển sang thời tiết Đắk Lắk. Các tỉnh không được chọn không ảnh hưởng gì đến nền trang, hiệu ứng hay âm thanh.
- **Mỗi thẻ (ảnh đại diện của tỉnh) đổi theo thời tiết thật của chính tỉnh đó**, không phụ thuộc vào tỉnh đang chọn.
- Áp dụng cho cả tab Việt Nam và tab Thế giới, vì tỉnh hay thành phố đang chọn đều có dữ liệu thời tiết.
- Khi đổi tỉnh hoặc khi dữ liệu thay đổi (app tự làm mới mỗi 15 phút), hình và tiếng **chuyển dần trong khoảng 2 giây**, không chuyển đột ngột.

## 3. Các loại thời tiết

Ánh xạ từ mã thời tiết (WMO) của Open-Meteo, dựa trên `current.weather_code` và `current.is_day`:

| Loại | Mã WMO | Nền trang và hiệu ứng | Âm thanh |
|---|---|---|---|
| Nắng (`sunny`) | 0–1 ban ngày | nền xanh trời ấm, mặt trời góc trên phải, tia nắng xoay chậm, bụi sáng bay, cả trang ám màu cam | chim hót |
| Có mây (`cloudy`) | 2–3 ban ngày | mây trôi ngang, nền xám xanh | gió nhẹ và một ít tiếng chim |
| Mưa phùn (`drizzle`) | 51–57 | hạt mưa nhỏ, thưa | mưa nhỏ và gió |
| Mưa (`rain`) | 61, 80, 66 | mưa vừa, rơi xiên | tiếng mưa |
| Mưa to (`heavy`) | 63, 65, 67, 81, 82 | mưa dày, gió mạnh | mưa to và gió |
| Dông (`storm`) | 95–99 | mưa rất to, mây tối, tia chớp và màn hình lóe sáng | mưa, sấm nền, và tiếng sấm trễ 0,6–1,8 giây sau mỗi tia chớp |
| Sương mù (`fog`) | 45, 48 | sương dày trôi chậm | gió |
| Đêm quang (`night`) | 0–1 ban đêm | sao lấp lánh, thỉnh thoảng có sao băng, đom đóm | tiếng dế |
| Đêm nhiều mây (`cloudynight`) | 2–3 ban đêm | sao và mây tối | dế nhỏ hơn và gió |

- **Nhãn chữ trên thẻ phải khớp với loại thời tiết** (quyết định của tôi): mã 1 ban ngày đổi nhãn thành "Nắng, ít mây", mã 2 là "Có mây", mã 3 là "Nhiều mây", mã 63 là "Mưa vừa", mã 65, 81 và 82 là "Mưa to". Nhãn và cảnh dùng chung `kindOf()`, để không bao giờ có cảnh thẻ ghi "Có mây" mà cả trang lại nắng chói.
- Tuyết (71–77, 85–86) hiếm gặp ở Việt Nam: tạm dùng cảnh `cloudy` (quyết định của tôi).
- Mưa vào ban đêm vẫn dùng cảnh mưa, nhưng nền tối hơn. Builder tự quyết chi tiết.
- Mức độ mạnh hay nhẹ của từng cảnh lấy theo prototype (số hạt, tốc độ, độ đậm). Đây là điểm xuất phát, sẽ tinh chỉnh khi xem bản thật.

## 4. Thiết kế

### 4.1 Lớp hiệu ứng toàn trang (canvas)

- Một `<canvas>` cố định phủ cả màn hình, nằm **trên** nội dung, không nhận click (`pointer-events:none`). Mưa có 3 tầng xa gần. Hạt mưa gần có thể "bắn tóe" khi chạm mép trên các thẻ và bảng (`.card`, `.panel`, các ô dự báo 7 ngày).
- Nền màu theo thời tiết là các lớp gradient nằm **dưới** nội dung, chuyển đổi bằng opacity. Thanh menu và các bảng chuyển sang dạng **bán trong suốt, làm mờ phía sau** (backdrop blur) để nhìn thấy thời tiết xuyên qua, nhưng chữ phải luôn đọc rõ.
- Chuyển cảnh: cảnh cũ mờ dần, cảnh mới hiện dần (khoảng 1,8 giây).
- Dừng vẽ khi tab bị ẩn để tiết kiệm pin. Âm thanh thì vẫn phát (xem 4.3).

### 4.2 Ảnh đại diện từng tỉnh (hướng 1: xử lý trên ảnh có sẵn)

- Mỗi thẻ có thuộc tính thời tiết riêng (`data-wx`). CSS sẽ đổi `filter` của ảnh (độ sáng, độ bão hòa màu, sắc độ, độ mờ) và phủ thêm một lớp:
  - **Nắng:** ảnh rực và ấm, có vệt nắng chói ở góc.
  - **Mây:** ảnh nhạt màu, có mây trôi.
  - **Mưa:** ảnh tối và lạnh màu, có vệt mưa động. Mưa to thì dày hơn.
  - **Dông:** ảnh rất tối, thỉnh thoảng lóe chớp.
  - **Sương mù:** ảnh mờ và nhạt, có lớp sương.
  - **Đêm:** ảnh xanh đậm, có sao.
- Thay thế lớp `.rain` và lớp `.night` hiện có trên thẻ.
- **Tách ảnh ra từng file** (quyết định của tôi): bỏ ảnh ghép `scenes.png`, thay bằng `public/scenes/danang.webp`, `daklak.webp`, `hcm.webp`, `world.webp`. Mỗi ảnh khoảng 1600×1000 px (tỉ lệ 16:10), phần chính của cảnh nằm ở giữa. Builder cắt 4 ô từ `scenes.png` hiện tại để tạo bộ ảnh ban đầu.
- **Ảnh mới cần có:** bản ban ngày, trời trong, trung tính (không mưa, không hoàng hôn) cho **Đắk Lắk** và **TP. Hồ Chí Minh**, cùng phong cách tranh với ảnh hiện tại. Chủ dự án sẽ cung cấp. Trong lúc chờ, builder vẫn dùng `scenes.png` hiện tại. Khi có ảnh mới, chỉ cần ghi đè file `daklak.webp` và `hcm.webp` theo đúng kích thước trên, không cần sửa code.

### 4.3 Âm thanh

- Dùng file âm thanh lặp vòng có giấy phép CC0 (đã thử trong prototype, nguồn ghi ở `public/proto-sounds/SOURCES.txt`): `birds.ogg`, `rain.ogg`, `storm.ogg`, `crickets.mp3`.
- **Tiếng gió và tiếng sấm theo tia chớp được tạo bằng Web Audio**, không cần file.
- Mỗi loại thời tiết có một tổ hợp âm lượng (xem bảng `MIX` trong `proto/fx.js`). Khi đổi loại thời tiết, các âm lượng chuyển dần trong khoảng 2 giây.
- **Nút loa nằm trên thanh menu**, có trạng thái bật hoặc tắt và một hình cột sóng nhỏ chuyển động khi đang phát.
  - Mặc định tắt.
  - Trang nhớ lựa chọn của người dùng trong `localStorage`.
  - Nếu lần trước người dùng để bật, âm thanh bắt đầu ở lần click hoặc chạm đầu tiên vào trang, vì trình duyệt chặn tự phát tiếng.
- File âm thanh **chỉ tải khi người dùng bật loa**, và chỉ tải những file mà loại thời tiết hiện tại cần. Việc này giữ cho lần tải trang đầu tiên nhẹ.
- **Âm thanh vẫn tiếp tục phát khi chuyển tab hoặc thu nhỏ cửa sổ** (chủ dự án đã chọn), giống một app nhạc thư giãn. Chỉ phần hình ảnh (canvas) dừng vẽ khi tab bị ẩn.
- Nén lại các file trước khi đưa vào sản phẩm. `storm.ogg` hiện nặng 6,7 MB, nên cắt ngắn hoặc giảm bitrate. Builder nhắm khoảng 1 MB mỗi file.

### 4.4 Trợ năng và hiệu năng

- Người đặt `prefers-reduced-motion: reduce`: **không có chuyển động** (không canvas, không ảnh động trên thẻ, không chớp), chỉ đổi màu nền và màu ảnh. Âm thanh vẫn dùng được nếu tự bật.
- Chớp sáng phải dịu: độ đậm tối đa khoảng 0,55 và không quá 3 lần mỗi giây, để an toàn cho người nhạy cảm với ánh sáng nhấp nháy.
- Trên điện thoại: giảm số hạt khoảng một nửa và giới hạn `devicePixelRatio` tối đa là 2.
- Mục tiêu: không làm trang giật khi cuộn trên máy tầm trung.

## 5. Các cách đã cân nhắc

| Cách | Ưu | Nhược | Kết quả |
|---|---|---|---|
| **A. Canvas và file âm thanh CC0 thật** | chân thật, nhẹ, chỉnh mạnh yếu theo dữ liệu | phải tìm và nén file âm thanh | **Đã chọn** |
| B. Canvas và âm thanh tạo bằng code | không cần file | tiếng chim tạo bằng code nghe giả, đi ngược mục tiêu thư giãn | Loại |
| C. Video nền cho từng loại thời tiết | đẹp ngay từ đầu | mỗi video nặng vài MB, lệch với ảnh minh họa, khó chỉnh theo dữ liệu | Loại |

Với ảnh đại diện từng tỉnh:

- **Hướng 1 (đổi màu và phủ lớp lên ảnh có sẵn, thay 2 ảnh trung tính): đã chọn.**
- Hướng 2 (một bộ tranh khoảng 12 ảnh, mỗi tỉnh có ảnh riêng cho từng loại thời tiết): không làm lúc này.

## 6. Mục tiêu, không làm, và những điều phải tránh

- **Mục tiêu:** mở trang là "cảm" được thời tiết của tỉnh đang chọn. Bật loa thì nghe được không khí của thời tiết đó. Đổi tỉnh thì trang chuyển dần sang thời tiết mới.
- **Không làm lần này:** bộ tranh theo từng loại thời tiết, chỉnh âm lượng chi tiết, hiệu ứng theo giờ trong ngày (bình minh, hoàng hôn), tuyết thật.
- **Phải tránh (dù chạy đúng vẫn là thất bại):**
  - Chữ, số nhiệt độ hoặc biểu đồ bị khó đọc vì hiệu ứng.
  - Âm thanh tự phát to bất ngờ.
  - Trang giật hoặc ngốn pin khi để mở lâu.
  - Lần tải trang đầu bị nặng hơn đáng kể vì phải tải âm thanh.

## 7. Prototype và phạm vi

- Prototype (`proto.html`, `proto/`, `public/proto-sounds/`) là **bản làm thử để bỏ đi**. Phần làm thật viết lại thành module TypeScript và component React trong app, không copy nguyên file.
- Khi xong, xoá prototype. File âm thanh chuyển sang `public/sounds/` sau khi đã nén.
- Prototype đang nhận diện thời tiết bằng cách đọc chữ trên thẻ. Bản thật phải dùng **mã thời tiết** lấy từ dữ liệu.

## 8. Để builder tự quyết

- Cấu trúc module, ví dụ: `ambience/scenes.ts`, `ambience/audio.ts`, component `<Ambience>`, nút `<SoundToggle>`.
- Hàm `kindOf(weather_code, is_day)` dùng chung cho cả trang và từng thẻ.
- Cách tách màu và hằng số. Cách vẽ chi tiết trên canvas, miễn là giữ đúng cảm giác như prototype.
- Chi tiết dừng vẽ khi tab bị ẩn, và cách nén âm thanh.
- Cập nhật `check.mjs` để kiểm tra: lớp hiệu ứng có hiện, nút loa có trên thanh menu, không có lỗi trên console.
