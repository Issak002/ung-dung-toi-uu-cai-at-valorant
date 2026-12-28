# Nhãn đầu dây

Đọc bản vẽ điện dạng PDF, tìm các chân nối với một thiết bị rồi xuất nhãn hai đầu dây ra CSV. Ví dụ dây từ CTT1 chân 1 tới XA1 chân 1 cho hai nhãn `CTT1:1/XA1:1` và `XA1:1/CTT1:1`, tất cả ở chung một cột.

- Dùng ngay: mở `dist/index.html` bằng Chrome hoặc Edge, không cần mạng.
- File exe: vào Actions > Nhãn đầu dây > lần chạy mới nhất, tải mục `NhanDauDay-exe`.
- Tự build: `npm install`, rồi `npm start` để chạy thử hoặc `npm run dist` để tạo file exe.
- Kiểm thử: `npm test` (phần dò dây), `node test/ui.mjs` (giao diện, cần Playwright).

| File | Việc |
|---|---|
| `src/extract.js` | Lấy nét vẽ, vòng tròn và chữ từ PDF |
| `src/engine.js` | Nhận ra thiết bị, số chân, lần theo dây |
| `src/labels.js` | Tạo nhãn và CSV |
| `src/app.js` | Giao diện |
| `src/sample.js` | Bản vẽ mẫu, cũng dùng để kiểm thử |

## Chuyển trang

- Gõ số trang ở góc dưới bản vẽ rồi Enter. Số này tính theo thứ tự trang trong file PDF.
- Khi đã chọn thiết bị: bấm "Trang tiếp theo", hoặc Enter trong ô tìm kiếm (Shift+Enter để quay lại). Hết thì vòng về trang đầu.

## Cách app hiểu bản vẽ

- Dây chạm vào thân dây khác là có nối; hai dây chỉ cắt ngang nhau thì không.
- Ở chỗ rẽ có nét vát (kiểu EPLAN), nét vát chỉ về chân mà cả hai dây cùng đấu vào.
- Chỗ rẽ vuông góc không có nét vát thì không rõ đi dây thế nào: app liệt kê mọi khả năng và ghi chú cần xem lại.
- Mạch bên trong khung thiết bị không được tính là dây.
- Dây sang trang khác chưa tự ghép: app ghi tên điểm chuyển trang để nhập tay.
- Bản scan, ảnh chụp hoặc PDF không có chữ thì chỉ xem và nhập tay.
