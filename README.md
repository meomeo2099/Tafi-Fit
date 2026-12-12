# Tafi Fit · 4.0.0 Beta

Ứng dụng phân tích video tập gym trên điện thoại. Flutter mở giao diện web cục bộ, MediaPipe Pose Landmarker Lite, Full hoặc Heavy chạy ngay trên thiết bị. [112 bài và biến thể](CATALOG.md) có tên Việt và Anh, bộ lọc dụng cụ, nhóm cơ mục tiêu, gợi ý đặt máy và bộ đếm dựa trên góc khớp. [Lộ trình và tiêu chí thử nghiệm](ROADMAP.md)

30 bài gốc và 82 biến thể dùng chung 30 hình minh họa theo nhóm cơ. Ảnh có thể khác tư thế hoặc dụng cụ. Các biến thể kế thừa cách đo theo nhóm chuyển động, với ngưỡng đếm và gợi ý đặt máy theo từng bài. Chưa kiểm chứng từng biến thể bằng video thực tế.

## Form Coach 4.0

Bản thử Android cài riêng với mã gói `vn.tafi.tafi_fit.beta4`. Hãy giữ bản 3.1 nếu còn dữ liệu. Mỗi bản có vùng lưu trữ riêng. Bản 4 không tự sao chép dữ liệu 3.1.

Trong **Phân tích**, chọn đúng bài rồi mở **Form Coach 4.0**. Chế độ và mô hình được lưu theo hồ sơ.

| Chế độ | Camera yêu cầu | AI trực tiếp tối đa | Phân tích lại tối đa |
|---|---|---|---|
| Tự động | 1080p60 | 30 FPS, theo tốc độ xử lý | 30 mẫu/s |
| Tiết kiệm | 720p30 | 15 FPS | 15 mẫu/s |
| Cân bằng | 720p30 | 30 FPS | 30 mẫu/s |
| Hiệu năng cao | 1080p60 | 30 FPS | 60 mẫu/s |
| Chuyên sâu | 1080p60 | 60 FPS | 60 mẫu/s |

Tốc độ phụ thuộc camera, ánh sáng, WebView và phần cứng. Khi xem lại, dòng trạng thái tách tốc độ nguồn, mật độ lấy mẫu và tốc độ xử lý thực tế. [Mediabunny](https://github.com/Vanilagy/mediabunny) 1.28.0 đọc mốc thời gian cục bộ. Với định dạng chưa đọc được, app báo bước tua ước tính. Gói có giấy phép MPL 2.0 đi kèm. Khi chuyển khung nguồn, khung xương hiển thị mẫu AI gần nhất trước thời điểm đang xem.

Bộ đếm dùng góc 2D, lọc One Euro và yêu cầu giữ qua điểm đảo chiều. Sau ba rep rõ cùng bên, hiệu chỉnh giới hạn tối đa 4° ở ngưỡng trở về. Xem góc nhiều khớp, góc 3D ước lượng và các đoạn chưa hoàn chỉnh trong phần kết quả. Rep cần xác nhận không tự cộng vào nhật ký HLV. Nhãn “Cần sửa” vẫn ghi nhận một lần hoàn thành chu kỳ.

**Dùng làm mẫu** lưu 24 điểm thời gian với các góc khớp cho từng bài và hồ sơ. Chọn cùng bên, cùng góc quay để đối chiếu lần sau. Nếu chưa có mẫu, so sánh với tối đa 5 rep rõ khác cùng bên bằng DTW khi có tối thiểu 3 rep phù hợp. Điểm giống được tính từ sai lệch góc chia cho biên độ ngưỡng của bài. Mẫu cá nhân và nhãn người dùng chưa được chuyên gia xác nhận. Điểm giống và độ đều không đo độ chính xác kỹ thuật. Xóa mẫu ở Form Coach, xóa nhãn đã lưu cùng hiệp ở Lịch sử.

## Hồ sơ và số đo

1. Vào **Hồ sơ +**, nhập tên, chọn **Thêm người**. Chuyển người bằng danh sách tên trên đầu trang. Hồ sơ đầu tiên “Tôi” có thể đổi tên.
2. Mở **Số đo**, chọn ngày và nhập một hoặc nhiều chỉ số. Cân nặng tính theo kg. Ngực, eo, bụng, mông, bắp tay, đùi, bắp chân và cổ tính theo cm. Một ngày có một bản ghi mỗi người. Biểu đồ so sánh các lần có dữ liệu của chỉ số đã chọn.
3. Mở **HLV cá nhân**, chọn mục tiêu, ngày tập, thời lượng, dụng cụ và thời gian nghỉ. Lịch mẫu dùng quy tắc có sẵn. Có thể thay bài, thêm bài, sửa hiệp và rep theo ngày, dời một buổi hoặc bật tự dời buổi bỏ lỡ. Thời lượng là mục tiêu ước tính.
4. Ghi rep và tạ theo từng hiệp hoặc bấm **Phân tích** ở bài đang tập. Sau khi lưu phân tích, xác nhận để ghi cả vào nhật ký HLV. Xóa lịch sử phân tích không xóa nhật ký HLV. Có thể hoàn tác hiệp gần nhất của mỗi bài. Nhắc tập là tùy chọn trên điện thoại, lập trước 28 ngày, tối đa 60 mốc chung. Mở ứng dụng để làm mới, giờ báo phụ thuộc hệ điều hành.

### Lưu trên máy

Bản Android và iOS dùng SQLite trong thư mục Application Support riêng của ứng dụng, tệp `tafi_fit.db`. Bảng `profiles` giữ tên và cấu hình. Các bảng `measurements`, `workouts`, `sessions` liên kết hồ sơ bằng khóa ngoại. Xóa hồ sơ xóa dữ liệu liên quan. Lần tạo database đầu tiên đọc `history.json` của bản trước vào hồ sơ Tôi và chỉ xóa tệp cũ sau khi giao dịch thành công. Bản web thử nghiệm dùng localStorage theo địa chỉ trình duyệt.

Chưa có tài khoản độc lập, khóa riêng từng hồ sơ, mã hóa bổ sung cho SQLite hoặc sao lưu đám mây trong ứng dụng. Ai mở được app có thể xem các hồ sơ. Gỡ app, xóa dữ liệu hoặc mất máy có thể làm mất lịch sử.

## Dùng thử

1. Chọn đúng bài và biến thể trước khi quay. Đặt điện thoại cố định theo hướng dẫn, đủ sáng, chỉ một người trong khung. Hình tô xanh minh họa nhóm cơ mục tiêu, không đo hoạt động cơ thực.
2. Chọn video dài từ 1 giây đến 5 phút hoặc mở camera. Nếu quay trực tiếp, bấm **Tự quay sau 5s**. Khi đủ điều kiện, bộ đếm bắt đầu. Mất dấu trước khi quay sẽ đặt lại đếm ngược. Có thể đổi camera, hủy hoặc tắt nhắc giọng nói.
3. Bấm **Dừng và xem** để phân tích lại. Chạm một rep để xem chậm. Góc, biên độ, thời gian và chênh lệch hai bên là ước tính theo mặt phẳng hình ảnh. Hãy thử quay ngang toàn thân cho Squat.
4. **Lưu kết quả** chỉ lưu số đo. Xóa từng buổi hoặc tất cả trong Lịch sử. **Xuất video** tạo bản có khung xương, có tùy chọn giữ âm thanh từ video nhập nếu thiết bị hỗ trợ, ở tốc độ phát thường. Giữ ứng dụng mở đến khi hiện bảng chia sẻ. Định dạng WebM hoặc MP4 tùy thiết bị.

## Xem lại hiệp tập

Đặt mục tiêu số rep, chọn bên đo và chạm vào biểu đồ góc để tua. Nhận xét theo rep dựa trên biên độ và thời gian. Chỉ số ổn định cần ít nhất ba rep đủ tin cậy và không đánh giá kỹ thuật. Các đoạn bị cắt giữa động tác được tách riêng. Lọc lịch sử theo bài để xem xu hướng.

## Phạm vi kiểm thử

- Bản Android thử nghiệm cho ARM32, ARM64 và x86_64, Android 7.0 trở lên, cần WebView hiện đại hỗ trợ WebGL, WebAssembly và MediaRecorder. Kiểm tra quyền camera nếu không mở được. Khi thiết bị không giải mã được video, thử MP4 H.264. Chưa xác minh trên điện thoại thật.
- Ứng dụng lấy tối đa 60 mẫu mỗi giây khi phân tích video, lọc góc và xác nhận chu kỳ qua hai ngưỡng. Đo một bên ổn định cho mỗi chu kỳ. Không tự nhận diện bài, không đo tải trọng, không chấm điểm an toàn. Khớp khuất, góc xiên, chuyển động nhanh và máy tập có thể làm kết quả sai. Chưa có bộ đối chứng 20 clip mỗi bài. Chưa có đánh giá độc lập về độ chính xác.
- 840 kiểm thử tự động gồm lịch tập, số đo, góc và tọa độ giả lập. Đã thử luồng nhập, camera mô phỏng và xuất video bằng Chromium. Ba clip Pexels dùng để hiệu chỉnh gồm squat 8837221 (5 rep), squat 4838220 (2 rep, một lần ước tính) và chống đẩy 4964649 (3 rep trọn vẹn, đầu clip dở dang). Đây là kết quả quan sát trên Chromium, chưa phải đánh giá độc lập.
- iOS dùng chung mã nguồn và cần thử trên máy thật. Chưa có IPA ký phân phối.
- Video và mô hình không gửi lên máy chủ từ bộ phân tích. Flutter chỉ phục vụ tài nguyên ứng dụng trên địa chỉ loopback của máy. Giọng nói phụ thuộc bộ tổng hợp giọng của thiết bị. Tệp xuất có thể nằm trong bộ nhớ đệm khi chia sẻ.

## Tạo bản Android

Dùng Flutter 3.50.3, Java 21, Android SDK 36, Python 3 và Node 22 trở lên. Lần thiết lập cần Internet. Chạy từ gốc repo sạch.

```sh
python3 tool/setup.py
node --test test/*.test.mjs
dart analyze lib
flutter build apk --debug --target-platform android-arm,android-arm64,android-x64
```

Lấy APK ở `build/app/outputs/flutter-apk/app-debug.apk`. Các thư mục nền tảng do Flutter sinh từ mẫu. Script thêm quyền, biểu tượng Android, cấu hình mạng nội bộ và bản sao cục bộ của plugin WebView để tương thích AGP 9. Không sửa bộ nhớ đệm pub dùng chung. Dùng cùng khóa ký nếu muốn cài đè lên một bản trước. GitHub Actions lưu APK thử nghiệm dưới dạng artifact khi workflow Android thành công.

Trên macOS có Xcode, chạy lệnh thiết lập ở trên và `flutter build ios --release --no-codesign` để kiểm tra biên dịch. Cần cấu hình signing trong Xcode để cài lên iPhone. GitHub Actions biên dịch cả Android và iOS khi đẩy mã lên main.

## Thử trên trình duyệt máy phát triển

```sh
python3 tool/setup.py --web-only
python3 -m http.server 8000 --bind 127.0.0.1 --directory webapp
```

Mở http://127.0.0.1:8000 từ chính máy đó. Nếu triển khai web trên máy khác, camera cần ngữ cảnh an toàn như HTTPS. Không mở trực tiếp index.html bằng file://.

Sau khi thiết lập web, cài Python Playwright, Chromium và FFmpeg để chạy `python3 test/browser.py` và `TEST_FPS=60 python3 test/browser.py`. Có thể đặt biến CHROMIUM trỏ đến tệp thực thi. Kiểm thử này dùng tọa độ giả lập để xác minh quy trình trong giao diện.

## Mã nguồn và tài nguyên

- [Bộ đo góc, cấu hình và đếm rep](webapp/engine.mjs) · [Camera và video](webapp/app.mjs) · [Tích hợp Flutter](lib/main.dart)
- [Google MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) và [Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision). Script thiết lập xác minh SHA-256 của gói và model trước khi đóng gói.
- [Tài liệu góc khớp của Google](https://developers.google.com/ml-kit/vision/pose-detection/classifying-poses). Ngưỡng riêng của dự án là giả thuyết thử nghiệm. Hình minh họa được tạo cho ứng dụng, cần rà soát thêm về giải phẫu.
- Không đưa video cá nhân, dữ liệu cơ thể, mật khẩu hoặc khóa ký vào repo. Không nhập bộ dữ liệu Fitness-AQA hoặc video của người dùng khác vào ứng dụng.
