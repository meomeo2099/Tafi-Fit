# Tafi Fit 4.1.3 • Native beta

Flutter vẽ trực tiếp giao diện. Dart tính góc và đếm rep. CameraX trên Android và AVFoundation trên iOS cung cấp hình ảnh cho ML Kit Pose Detection native thông qua plugin Flutter. Kotlin và Swift đọc khung hình video đã lưu trên luồng riêng. Không khởi chạy máy chủ cục bộ, trình duyệt, WebView, JavaScript hay mô hình WASM.

Ứng dụng dùng SQLite riêng trên máy. Bản thử Android `vn.tafi.tafi_fit.native413` cài song song với 4.1.1 vì chưa có khóa ký cũ. Giữ ứng dụng cũ để xem dữ liệu trước đây. Bản release CI dùng chữ ký thử nghiệm của máy build, chưa có khóa cập nhật cố định. iOS cần ký bằng Xcode.

## Khởi động 4.1.3

Hiện giao diện trước khi đọc dữ liệu. Mỗi bước nạp có giới hạn thời gian và thông báo lỗi riêng. Android dùng thư mục filesDir của ứng dụng qua Kotlin và giữ hàm khởi tạo WorkDatabase_Impl khi R8 tối ưu mã. CI kiểm tra mở APK hai lần trên máy ảo Android 14. Chưa kiểm chứng riêng trên MIUI hoặc HyperOS.

## Đếm rep 4.1.1

Mỗi bên có bộ đếm riêng. Hai chu kỳ chồng nhau ít nhất nửa chu kỳ ngắn hơn và có thời điểm đảo chiều gần nhau được gộp thành một lần. Khi hai bên luân phiên, mỗi lần hoàn thành được tính riêng. Hiệu chỉnh theo trung vị ba lần trở về của mỗi bên, dung sai tối đa 2° và 6% khoảng giữa hai ngưỡng. Không siết ngưỡng sau ba rep. Mất dấu khớp quá 0,4 giây sẽ hủy chu kỳ dở dang.

Nếu thiếu rep, dừng video ở cuối lần tập đó, chọn **Thêm rep tại vị trí đang xem** và xác nhận. Với hiệp trực tiếp, chọn **Thêm rep bị thiếu** sau khi kết thúc. Dấu trừ bỏ rep thêm tay. Các lần thêm tay chỉ cộng vào tổng số, không dùng làm mẫu hay tính góc. Đánh dấu **Đếm nhầm** hoặc **Chưa đủ rep** để loại một lần tự đếm. Số trên video và kết quả được cập nhật cùng nhau. Số thứ tự trong danh sách vẫn giữ cả lần bị loại để tiện xem lại.

## Dùng thử

1. Chọn hồ sơ rồi tìm một trong [112 bài và biến thể](CATALOG.md). Đặt máy theo hướng dẫn của bài. 30 ảnh minh họa nhóm cơ dùng chung cho các biến thể.
2. Chọn **Cân bằng** và **Nhanh** để thử trước. Đặt máy dọc, ưu tiên camera sau. **Trực tiếp** chỉ phân tích. **Quay và xem lại** ghi video không tiếng rồi quét lại. Có thể mở video 1 giây đến 5 phút từ máy.
3. Dòng Camera nhận hiển thị tốc độ khung hình app nhận được. AI là số lần xử lý xong trong một giây. Tốc độ 60 FPS là mức yêu cầu. Khi bận, app bỏ khung hình trực tiếp để tránh tồn đọng. Video dùng các mốc lấy mẫu đều 15/30/60 mỗi giây, có thể lấy trùng khung nếu nguồn chậm. Giải mã video dài có thể mất nhiều thời gian.
4. Xem lại từng rep, đổi tốc độ phát, đánh dấu rep thừa, chọn mẫu cá nhân hoặc lưu vào lịch sử. So sánh DTW dùng góc chính cùng bên. Màu cam là gợi ý xem lại. ML Kit ước lượng 33 điểm, app dùng các điểm thân và chi. Số đo 3D, thời gian vận động và tốc độ tay là ước tính. Tốc độ chỉ hiện khi nhập chiều dài cẳng tay, dễ sai nếu quay chéo. Bài kéo xô thẳng tay có bốn pha. Chưa đo lực cơ hay xác nhận độ chính xác với HLV.
5. HLV lập lịch theo ngày, dụng cụ, mục tiêu và thời lượng. Có lịch bù, nhắc giờ, nhật ký rep và tạ, đồng hồ nghỉ. Tab Số đo lưu 9 chỉ số theo ngày.

Khác biệt với 4.0 trong đợt chuyển đổi này gồm hai mô hình Nhanh/Chính xác thay Lite/Full/Heavy, chia sẻ video gốc, chưa xuất video ghép khung xương, chưa có toàn bộ quy tắc tư thế, đoạn rep thiếu và biểu đồ xu hướng cũ. Chưa xác nhận hiệu năng trên thiết bị thật.

## Build

Dùng Flutter 3.50.3, Java 21, iOS từ 15.5. Chạy trong bản sao sạch. Thư mục android và ios được sinh từ template. Tệp tùy chỉnh cho hai nền tảng nằm trong native.

```sh
python3 tool/setup.py
dart analyze lib
flutter test test/native_test.dart test/rep_test.dart test/startup_test.dart
flutter build apk --release --target-platform android-arm,android-arm64,android-x64
# macOS, CocoaPods
flutter config --no-enable-swift-package-manager
flutter build ios --release --no-codesign
```

Kiểm thử Dart dùng quỹ đạo góc giả lập cho 112 bài tại 6/15/24/30/60 FPS, mất khớp, lịch và giao diện. Các tệp JS cũ giữ để đối chiếu dữ liệu 4.0, chỉ ảnh webapp/art được đóng gói cùng assets/moves.json. GitHub Actions kiểm tra APK trước khi đưa bản build lên.
