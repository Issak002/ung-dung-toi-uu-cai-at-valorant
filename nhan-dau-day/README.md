# Nhãn đầu dây

Đọc bản vẽ điện dạng PDF, tìm các chân nối với một thiết bị rồi xuất nhãn hai đầu dây ra CSV. Ví dụ dây từ CTT1 chân 1 tới XA1 chân 1 cho hai nhãn `CTT1:1/XA1:1` và `XA1:1/CTT1:1`, tất cả ở chung một cột.

- Dùng ngay: mở `dist/index.html` bằng Chrome hoặc Edge, không cần mạng.
- File exe: vào Actions > Nhãn đầu dây > lần chạy mới nhất, tải mục `NhanDauDay-exe`.
- Tự build: `npm install`, rồi `npm start` để chạy thử hoặc `npm run dist` để tạo file exe.
- File exe chạy không cần cài. Bản vẽ chỉ nằm trên máy, app không gửi đi đâu.
- Kiểm thử: `npm test` (phần dò dây), `node test/ui.mjs` (giao diện, cần Playwright).

| File | Việc |
|---|---|
| `src/extract.js` | Lấy nét vẽ, vòng tròn và chữ từ PDF |
| `src/engine.js` | Nhận ra thiết bị, số chân, lần theo dây |
| `src/strips.js` | Đọc bảng Terminal diagram, tên tủ và tên trang |
| `src/labels.js` | Tạo nhãn và CSV |
| `src/app.js` | Giao diện |
| `src/sample.js` | Bản vẽ mẫu, cũng dùng để kiểm thử |

## Chuyển trang

- Gõ số trang ở góc dưới bản vẽ rồi Enter. Số này tính theo thứ tự trang trong file PDF.
- Khi đã chọn thiết bị: bấm "Trang tiếp theo", hoặc Enter trong ô tìm kiếm (Shift+Enter để quay lại). Hết thì vòng về trang đầu.

## Lọc và sắp xếp

- Ô "Lọc trang": gõ `20` thì chỉ hiện thiết bị và dây ở trang 20. Gõ được nhiều trang, ví dụ `12, 17-19`. Số trang là thứ tự trong file PDF, giống ô số trang dưới bản vẽ.
- Ô "Sắp xếp": theo số chân hoặc theo số trang từ nhỏ tới lớn.
- "Chọn hết" chỉ chọn những dây đang hiện, và nhãn vào CSV theo đúng thứ tự đó.

## Nhiều tủ trong một file

Tủ khác nhau thường dùng lại cùng tên thiết bị, nên app tách theo tủ (lấy từ mục lục của file PDF, hoặc ô LOCATION ở khung tên). Chọn tủ ở ô "Tủ", hoặc bấm "Tủ tiếp theo có ..." để xem thiết bị cùng tên ở tủ kế.

## Cách app hiểu bản vẽ

- Dây chạm vào thân dây khác là có nối; hai dây chỉ cắt ngang nhau thì không.
- Ở chỗ rẽ có nét vát (kiểu EPLAN), nét vát chỉ về chân mà cả hai dây cùng đấu vào.
- Chỗ rẽ vuông góc không có nét vát thì không rõ đi dây thế nào: app liệt kê mọi khả năng và ghi chú cần xem lại.
- Mạch bên trong khung thiết bị không được tính là dây.
- Dây sang trang khác (ví dụ `P / 13.0:A`) được ghép tự động nếu tìm thấy đầu kia trong cùng tủ. Không thấy thì app ghi tên điểm chuyển trang để nhập tay.
- Có bảng Terminal diagram thì app đối chiếu từng dây với bảng: khớp, chỉ có trong bảng, hoặc bảng không ghi (cần xem lại).
- Bản scan, ảnh chụp hoặc PDF không có chữ thì chỉ xem và nhập tay.
