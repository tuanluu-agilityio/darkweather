# DarkWeather

Trang xem thời tiết Việt Nam và thế giới. Cả trang **mô phỏng thời tiết thật** của nơi bạn đang chọn, cả hình ảnh lẫn âm thanh.

**Bản chạy thật:** https://nangmua.netlify.app

![DarkWeather](prototype.png)

## Tính năng

- **Thời tiết hiện tại**, biểu đồ 24 giờ tới (nhiệt độ, khả năng mưa, gió) và dự báo 7 ngày. Có sẵn 3 tỉnh Việt Nam: Đà Nẵng (mặc định), Đắk Lắk và TP. Hồ Chí Minh.
- **Tab Thế giới:** tìm thành phố, lưu thành phố yêu thích, đổi giữa °C và °F.
- **Cả trang đổi theo thời tiết của nơi đang chọn.** Bấm vào thẻ của một tỉnh, cả trang chuyển dần sang thời tiết của tỉnh đó:

  | Thời tiết | Hình ảnh | Âm thanh |
  |---|---|---|
  | Nắng | tia nắng, bụi sáng, trang ám màu cam ấm | chim hót |
  | Có mây | mây trôi | gió nhẹ, ít tiếng chim |
  | Mưa phùn, mưa, mưa to | mưa xiên có xa có gần, bắn tóe trên mép các thẻ | tiếng mưa, gió |
  | Dông | mưa rất to, tia chớp, màn hình lóe sáng | mưa, sấm vang sau mỗi tia chớp |
  | Sương mù | sương trôi | gió |
  | Đêm | sao, sao băng, đom đóm | dế |

- **Ảnh mỗi tỉnh đổi theo thời tiết của chính tỉnh đó:** rực ấm khi nắng, tối lạnh khi mưa, lóe chớp khi dông, xanh đậm khi đêm.
- **Nút "Âm thanh" trên thanh menu:**
  - Mặc định tắt, và trang nhớ lựa chọn của bạn.
  - File âm thanh chỉ tải khi bạn bật loa.
  - Âm thanh vẫn phát khi bạn chuyển sang tab khác.
  - Trình duyệt chỉ cho phát tiếng sau một lần bấm hoặc chạm. Vì vậy nếu lần trước bạn để bật, âm thanh sẽ bắt đầu ở lần bấm hoặc chạm đầu tiên.
- **Trợ năng:** khi hệ điều hành đặt chế độ giảm chuyển động, trang không có hiệu ứng chuyển động, chỉ đổi màu. Tia chớp được làm dịu. Trên điện thoại, số hạt mưa giảm một nửa.

Dữ liệu thời tiết lấy từ [Open-Meteo](https://open-meteo.com/), không cần API key.

## Công nghệ

React 19, TypeScript, Vite 8, Tailwind CSS 4, Recharts, Motion, lucide-react. Hiệu ứng dùng Canvas 2D, âm thanh dùng Web Audio. Test bằng Vitest và Playwright.

## Chạy trên máy

Cần Node.js 20 trở lên.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # kiểm tra kiểu TypeScript và build ra dist/
npm run preview    # chạy bản build ở http://localhost:4173
```

## Kiểm tra

```bash
npm test                                   # unit test (Vitest)
npm run build && npx vite preview --port 4173
node check.mjs                             # kiểm tra end-to-end bằng Playwright
node check.mjs https://nangmua.netlify.app # hoặc kiểm tra trang thật
```

- `check.mjs` in mỗi mục `ok:` hoặc `ASSERT FAILED:` và lưu ảnh chụp `check-wide.png`, `check-phone.png`.
- Script dùng Chromium headless shell của Playwright. Đường dẫn được ghi cứng ở đầu file, sửa lại nếu máy bạn để Chromium ở chỗ khác.
- Thêm `?debug` vào đường dẫn trang để bật vài hàm chỉ đọc mà `check.mjs` dùng để kiểm tra.

## Cấu trúc

```
main.tsx              App: thanh menu, thẻ các tỉnh, biểu đồ, dự báo 7 ngày
weather.ts            Danh sách địa điểm, tải và cache dữ liệu Open-Meteo
style.css             Giao diện chung
ambience/
  kind.ts             Mã thời tiết (WMO) → loại thời tiết và nhãn tiếng Việt
  scenes.ts           Các lớp vẽ trên canvas: mưa, nắng, mây, đêm, chớp
  Ambience.tsx        Nền màu, canvas và tia chớp phủ toàn trang
  mix.ts, audio.ts    Bảng âm lượng theo thời tiết, bộ phát âm thanh
  SoundToggle.tsx     Nút "Âm thanh" trên thanh menu
  ambience.css        Màu nền theo thời tiết, hiệu ứng trên ảnh các tỉnh
public/scenes/        Ảnh các tỉnh (.webp)
public/sounds/        Âm thanh lặp (CC0), nguồn ghi trong SOURCES.txt
scripts/assets.sh     Tạo lại ảnh và nén âm thanh bằng ffmpeg
docs/superpowers/     Bản thiết kế và kế hoạch thực hiện
```

## Thay ảnh các tỉnh

1. Chuẩn bị ảnh ban ngày, trời trong, **không** vẽ sẵn mưa hay hoàng hôn. Hiệu ứng thời tiết sẽ được phủ lên ảnh.
2. Kích thước khuyến nghị: **1600×1000 px** (tỉ lệ 16:10), phần chính của cảnh nằm ở giữa.
3. Ghi đè `public/scenes/<tên>.webp`. Tên file lấy từ trường `art` của địa điểm trong `weather.ts`: `danang`, `daklak`, `hcm`, hoặc `world` cho các thành phố thế giới.

Không cần sửa code.

## Âm thanh

Tất cả âm thanh đều có giấy phép CC0, lấy từ OpenGameArt. Nguồn ghi trong `public/sounds/SOURCES.txt`. Tiếng gió và tiếng sấm được tạo bằng code (Web Audio). Để nén lại từ file gốc, cần ffmpeg:

```bash
SOUND_SRC=thu-muc-chua-file-goc bash scripts/assets.sh
```

## Deploy

Site được host trên Netlify. Cấu hình build nằm trong `netlify.toml` (`npm run build` → `dist`). Deploy thủ công:

```bash
npm run build
npx netlify-cli deploy --prod --dir dist --no-build
```
