Hãy thiết kế và viết code hoàn chỉnh cho một **website thiệp & hộp quà Giáng sinh tương tác nhiều người dùng/cá nhân hóa**, chạy mượt mà trên cả máy tính và điện thoại dưới dạng ứng dụng web (HTML5 + CSS3 + JavaScript thuần hoặc React/Vite; nếu làm web tĩnh không cần backend thì lưu trữ cây thông qua mã hóa URL/JSON/hash link để bất kỳ ai mở link đều xem được đúng cây thông đó, đồng thời hỗ trợ lưu nháp trên `localStorage`).

### 1. Giao diện & Bối cảnh ngoài trời ban đêm
- **Không gian chính:** Bối cảnh **ngoài trời ban đêm**, tuyết rơi nhẹ nhàng và **tuyết phủ kín mặt đất** (tạo lớp tuyết đọng tự nhiên dưới nền), ánh trăng/sao hoặc ánh đèn lễ hội dịu nhẹ, bầu trời đêm sâu ấm.
- **Tâm điểm chính giữa:** Một **cây thông Noel lớn** tỏa sáng với đèn trang trí, ngôi sao trên đỉnh và **các hộp quà đặt ngay dưới gốc cây** (nhiều màu sắc/kích thước khác nhau, có thể di chuột hoặc nhấp nháy nhẹ để dễ nhận biết).
- **Mục "Tạo cây thông của tôi":** Có nút/mục rõ ràng trên giao diện để người dùng tự tạo cây thông Giáng sinh của riêng mình, thêm nhiều hộp quà cho bạn bè, xuất ra **một đường link chia sẻ** để người khác truy cập thẳng vào cây thông đó.

### 2. Hệ thống Âm thanh (Nhạc nền, Hiệu ứng & Âm thanh riêng)
- **Nhạc nền Giáng sinh dịu nhẹ:** Có thể phát giai điệu Giáng sinh ấm áp (tổng hợp bằng Web Audio API để chạy ngay không phụ thuộc link ngoài dễ lỗi, và/hoặc cho phép nhập link nhạc/chọn file nhạc nền riêng nếu người tạo muốn).
- **Hiệu ứng âm thanh tương tác (SFX):** Tiếng lướt nhẹ khi hộp quà bay lại gần hoặc trả về, tiếng bật nắp hộp quà, tiếng mở giấy/lá thư, và tiếng chuông/lấp lánh nhẹ khi mở thành công.
- **Âm thanh riêng cho từng lá thư (tùy chọn):** Người tạo hộp quà có thể đính kèm một đoạn âm thanh/lời nhắn thoại/nhạc riêng cho từng người nhận (qua link nhạc/audio hoặc file audio nhẹ nếu phù hợp); khi mở lá thư có trình phát nhỏ gọn.
- **Điều khiển âm thanh rõ ràng:** Luôn có nút **Bật/Tắt nhạc nền** và **Bật/Tắt hiệu ứng âm thanh** trên góc màn hình (xử lý đúng chính sách autoplay của trình duyệt: chỉ phát nhạc khi người dùng bấm tương tác).

### 3. Luồng Tạo Hộp Quà (Dành cho chủ cây thông)
Khi tạo hoặc chỉnh sửa hộp quà dưới gốc cây, người tạo có thể nhập/chọn đầy đủ:
- **Tên người nhận / người muốn tặng** (hiển thị khi kiểm tra hộp quà).
- **Tiêu đề lá thư**.
- **Nội dung lời chúc / lá thư**.
- **Hình ảnh đính kèm** (chọn file ảnh từ máy hoặc nhập link ảnh).
- **Video đính kèm** (chọn file video ngắn từ máy hoặc nhập link video/embed để phát trực tiếp bên trong lá thư).
- **Âm thanh đính kèm cho lá thư** (tùy chọn nhập link audio/nhạc hoặc chọn file audio nhẹ).
- Hỗ trợ thêm nhiều hộp quà, xem trước, xóa hộp quà và tạo link chia sẻ cây thông hoàn chỉnh.

### 4. Luồng Mở Hộp Quà & Đọc Lá Thư (Chuỗi tương tác bắt buộc)
1. **Nhấn vào hộp quà dưới gốc cây:**
   - Hộp quà **bay/phóng to lại gần trung tâm màn hình**, đồng thời **hậu cảnh phía sau làm mờ lại (`blur` / lớp phủ tối)** để tập trung hoàn toàn vào món quà (kèm hiệu ứng âm thanh nhẹ).
2. **Xác nhận người nhận:**
   - Ngay khi hộp quà tiến lại gần, hiển thị rõ **tên của người nhận món quà đó** cùng **2 nút lựa chọn**:
     - **"Là quà của tôi, hãy mở ra"**
     - **"Đây không phải quà của tôi, trả lại"**
3. **Khi bấm "Đây không phải quà của tôi, trả lại":**
   - Hiển thị thông báo nhẹ nhàng/dễ thương (ví dụ: *"Hộp quà này dành cho [Tên người nhận] nhé!"*), bỏ làm mờ hậu cảnh và cho hộp quà **bay trả lại vị trí cũ dưới gốc cây**.
4. **Khi bấm "Là quà của tôi, hãy mở ra":**
   - **Nắp hộp quà mở ra** kèm hiệu ứng chuyển động mượt mà và **đưa ra một lá thư** nằm ngay trên/trong hộp (kèm âm thanh mở quà).
5. **Khi nhấn vào lá thư:**
   - **Lá thư mở ra** và **nội dung chi tiết hiện ra ở bên dưới** (hoặc trải rộng đẹp mắt), gồm: **Tiêu đề lá thư**, **Nội dung lời chúc**, **Hình ảnh** (nếu có), **Video** (nếu có) và **Âm thanh riêng** (nếu có), kèm nút đóng/cất thư hoặc quay lại gốc cây thông.

### 5. Chia sẻ Cây Thông qua Đường Link
- Khi người dùng bấm **"Tạo link chia sẻ"** ở mục *"Tạo cây thông của tôi"*, hệ thống đóng gói dữ liệu cây thông (tên chủ cây thông, lời chào, cài đặt nhạc nền, danh sách các hộp quà gồm tên người nhận, tiêu đề thư, nội dung, ảnh, video, âm thanh) vào URL (ví dụ dùng URL query/hash nén dữ liệu hoặc lưu trữ tương thích để mở bằng link đều hoạt động), kèm nút **Sao chép link** và thông báo đã sao chép.
- Khi người khác mở đường link đó, website tải đúng cây thông của người tạo để họ tìm và mở hộp quà dành cho mình (và vẫn có nút để họ tự bấm *"Tạo cây thông của tôi"* làm cây thông riêng).

### 6. Yêu cầu kỹ thuật & Trình bày
- Đảm bảo hiệu ứng chuyển động mượt (60fps, tối ưu tuyết rơi để không giật lag trên điện thoại), bố cục responsive trên cả desktop và mobile, xử lý an toàn khi người tạo không chèn ảnh/video/âm thanh (chỉ hiện phần nào có dữ liệu, không bị ô trống lỗi).
- Nếu dùng dữ liệu ảnh/video/audio upload từ máy khi tạo link chia sẻ, hãy xử lý khéo léo (ví dụ: cảnh báo rõ nếu file quá lớn vượt giới hạn độ dài URL và gợi ý dùng link ngoài hoặc file nhẹ, hoặc hỗ trợ lưu cục bộ khi test trên cùng trình duyệt).
- Trình bày kiến trúc/cách hoạt động ngắn gọn trước, sau đó viết code hoàn chỉnh để có thể chạy thử ngay.