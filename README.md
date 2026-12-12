# Tafi Fit · 3.0.0 thử nghiệm

Ứng dụng phân tích video tập gym trên điện thoại. Flutter mở giao diện web cục bộ, MediaPipe Pose Landmarker Lite chạy ngay trên thiết bị. [112 bài và biến thể](CATALOG.md) có tên Việt và Anh, bộ lọc dụng cụ, nhóm cơ mục tiêu, gợi ý đặt máy và bộ đếm dựa trên góc khớp. [Lộ trình và tiêu chí thử nghiệm](ROADMAP.md)

30 bài gốc và 82 biến thể dùng chung 30 hình minh họa theo nhóm cơ. Ảnh có thể khác tư thế hoặc dụng cụ. Các biến thể kế thừa cách đo theo nhóm chuyển động, với ngưỡng đếm và gợi ý đặt máy theo từng bài. Chưa kiểm chứng từng biến thể bằng video thực tế.

## Dùng thử

1. Chọn đúng bài và biến thể trước khi quay. Đặt điện thoại cố định theo hướng dẫn, đủ sáng, chỉ một người trong khung. Hình tô xanh minh họa nhóm cơ mục tiêu, không đo hoạt động cơ thực.
2. Chọn video dài từ 1 giây đến 5 phút hoặc mở camera. Nếu quay trực tiếp, bấm **Tự quay sau 5s**. Khi đủ điều kiện, bộ đếm bắt đầu. Mất dấu trước khi quay sẽ đặt lại đếm ngược. Có thể đổi camera, hủy hoặc tắt nhắc giọng nói.
3. Bấm **Dừng và xem** để phân tích lại. Chạm một rep để xem chậm. Góc, biên độ, thời gian và chênh lệch hai bên là ước tính theo mặt phẳng hình ảnh. Hãy thử quay ngang toàn thân cho Squat.
4. **Lưu kết quả** chỉ lưu số đo. Xóa từng buổi hoặc tất cả trong Lịch sử. **Xuất video** tạo bản có khung xương, có tùy chọn giữ âm thanh từ video nhập nếu thiết bị hỗ trợ, ở tốc độ phát thường. Giữ ứng dụng mở đến khi hiện bảng chia sẻ. Định dạng WebM hoặc MP4 tùy thiết bị.

## Xem lại hiệp tập

Đặt mục tiêu số rep, chọn bên đo và chạm vào biểu đồ góc để tua. Nhận xét theo rep dựa trên biên độ và thời gian. Chỉ số ổn định cần ít nhất ba rep đủ tin cậy và không đánh giá kỹ thuật. Các đoạn bị cắt giữa động tác được tách riêng. Lọc lịch sử theo bài để xem xu hướng.

## Phạm vi kiểm thử

- Bản Android thử nghiệm cho ARM64, Android 7.0 trở lên, cần WebView hiện đại hỗ trợ WebGL, WebAssembly và MediaRecorder. Kiểm tra quyền camera nếu không mở được. Khi thiết bị không giải mã được video, thử MP4 H.264. Chưa xác minh trên điện thoại thật.
- Ứng dụng lấy khoảng 10 mẫu mỗi giây khi phân tích video, lọc góc và xác nhận chu kỳ qua hai ngưỡng. Đo một bên ổn định cho mỗi chu kỳ. Không tự nhận diện bài, không đo tải trọng, không chấm điểm an toàn. Khớp khuất, góc xiên, chuyển động nhanh và máy tập có thể làm kết quả sai. Chưa có bộ đối chứng 20 clip mỗi bài. Chưa đạt chuẩn phát hành 1.0.
- 235 kiểm thử tự động dùng góc và tọa độ giả lập. Đã thử luồng nhập, camera mô phỏng và xuất video bằng Chromium. Ba clip Pexels dùng để hiệu chỉnh gồm squat 8837221 (5 rep), squat 4838220 (2 rep, một lần ước tính) và chống đẩy 4964649 (3 rep trọn vẹn, đầu clip dở dang). Đây là kết quả quan sát trên Chromium, chưa phải đánh giá độc lập.
- iOS dùng chung mã nguồn và cần thử trên máy thật. Chưa có IPA ký phân phối.
- Video và mô hình không gửi lên máy chủ từ bộ phân tích. Flutter chỉ phục vụ tài nguyên ứng dụng trên địa chỉ loopback của máy. Giọng nói phụ thuộc bộ tổng hợp giọng của thiết bị. Tệp xuất có thể nằm trong bộ nhớ đệm khi chia sẻ.

## Tạo bản Android

Dùng Flutter 3.50.3, Java 21, Android SDK 36, Python 3 và Node 22 trở lên. Lần thiết lập cần Internet. Chạy từ gốc repo sạch.

```sh
python3 tool/setup.py
node --test test/*.test.mjs
dart analyze lib
flutter build apk --debug --target-platform android-arm64
```

Lấy APK ở `build/app/outputs/flutter-apk/app-debug.apk`. Các thư mục nền tảng do Flutter sinh từ mẫu. Script thêm quyền, biểu tượng Android, cấu hình mạng nội bộ và bản sao cục bộ của plugin WebView để tương thích AGP 9. Không sửa bộ nhớ đệm pub dùng chung. Dùng cùng khóa ký nếu muốn cài đè lên một bản trước. GitHub Actions lưu APK thử nghiệm dưới dạng artifact khi workflow Android thành công.

Trên macOS có Xcode, chạy lệnh thiết lập ở trên và `flutter build ios --release --no-codesign` để kiểm tra biên dịch. Cần cấu hình signing trong Xcode để cài lên iPhone. GitHub Actions biên dịch cả Android và iOS khi đẩy mã lên main.

## Thử trên trình duyệt máy phát triển

```sh
python3 tool/setup.py --web-only
python3 -m http.server 8000 --bind 127.0.0.1 --directory webapp
```

Mở http://127.0.0.1:8000 từ chính máy đó. Nếu triển khai web trên máy khác, camera cần ngữ cảnh an toàn như HTTPS. Không mở trực tiếp index.html bằng file://.

Sau khi thiết lập web, cài Python Playwright, Chromium và FFmpeg để chạy `python3 test/browser.py`. Có thể đặt biến CHROMIUM trỏ đến tệp thực thi. Kiểm thử này dùng tọa độ giả lập để xác minh quy trình trong giao diện.

## Mã nguồn và tài nguyên

- [Bộ đo góc, cấu hình và đếm rep](webapp/engine.mjs) · [Camera và video](webapp/app.mjs) · [Tích hợp Flutter](lib/main.dart)
- [Google MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) và [Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision). Script thiết lập xác minh SHA-256 của gói và model trước khi đóng gói.
- [Tài liệu góc khớp của Google](https://developers.google.com/ml-kit/vision/pose-detection/classifying-poses). Ngưỡng riêng của dự án là giả thuyết thử nghiệm. Hình minh họa được tạo cho ứng dụng, cần rà soát thêm về giải phẫu.
- Không đưa video cá nhân, dữ liệu cơ thể, mật khẩu hoặc khóa ký vào repo. Không nhập bộ dữ liệu Fitness-AQA hoặc video của người dùng khác vào ứng dụng.
