# ValoTune

Ứng dụng Windows giúp tìm cấu hình Valorant hợp với bạn: DPI, sens, ADS và ống ngắm, màu địch, màu tâm, tay cầm súng, màu màn hình, cùng phòng tập và tối ưu Windows.

- Chạy: tải file exe ở [Releases](https://github.com/Issak002/ung-dung-toi-uu-cai-at-valorant/releases) rồi mở (không cần cài).
- Tự build: `npm install`, rồi `npm start` để chạy thử hoặc `npm run dist` để tạo file exe.
- Kiểm thử phần tính toán: `npm test`.
- Ra bản mới: tăng version bằng `npm version 1.2.0 --no-git-tag-version`, đẩy lên `main`, rồi vào Actions > Build và đăng release > Run workflow.

| File | Việc |
|---|---|
| `src/stats.js` | Công thức sens, phân tích cú vẩy, chọn mức tốt nhất, so màu |
| `src/tests.js` | Các bài đo và bài tập |
| `src/mover.js`, `src/drills.js` | Vật lý di chuyển, tầm nhìn quanh góc, các bài peek |
| `src/audio.js`, `music.js` | Bài đo âm thanh, nhạc YouTube và Spotify |
| `src/arena.js`, `src/world.js` | Đọc chuột, khung chạy bài đo, cảnh 3D |
| `src/crosshair.js` | Đọc, ghi, vẽ mã tâm ngắm |
| `installer/CAI-DAT.bat` | Trình cài của bản nhẹ: tải Electron, kiểm tra hash, chép app vào. Đặt cạnh thư mục `app/` gồm `main.js`, `preload.js`, `optimizer.js`, `music.js`, `index.html`, `style.css`, `dist/`, `assets/` và `package.json` |
| `optimizer.js` | Đọc, áp dụng, hoàn tác cài đặt Windows |

Ứng dụng không đọc bộ nhớ, không vẽ đè và không sửa file của game.
