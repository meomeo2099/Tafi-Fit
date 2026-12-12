# 4.1 • Native beta

Giao diện Dart, CameraX/AVFoundation và ML Kit native. Xem README để biết giới hạn hiện tại. Tiếp theo cần đo FPS trên thiết bị, đối chiếu video có nhãn và khôi phục chức năng xuất overlay.

## Lịch sử trước 4.1

# Tafi Fit · Lộ trình phát triển

Ngày lập 12/12/2026 · Đã có bản thử nghiệm 4.0.0, đang chờ đối chứng thực tế · [Về trang dự án](README.md)

**Mốc đầu tiên** là mở một video squat đã quay trên điện thoại, nhìn thấy khung xương bám theo người tập và chạm vào từng rep để xem lại. Người dùng chọn bài trước khi phân tích. Video được xử lý trên máy.

## Phiên bản 4.0 Beta · Form Coach

Đã có năm chế độ tốc độ, ba mô hình ngoại tuyến, so sánh DTW với mẫu cá nhân và ghi nhãn từng rep. Các bài kế thừa phân tích theo nhóm chuyển động. Việc đối chứng cần tách dữ liệu phát triển và kiểm thử theo người tập. Chưa công bố tỷ lệ chính xác hoặc điểm kỹ thuật chuyên gia. Đo tỷ lệ đếm thừa, bỏ sót, sai số thời gian đảo chiều và tỷ lệ từ chối riêng theo từng bài, góc quay và thiết bị. Ưu tiên Squat, Deadlift, Bench Press, Push-up, Pull-up, Bicep Curl, Shoulder Press, Lateral Raise, Lat Pulldown và Romanian Deadlift.

## Phiên bản 3.1 · HLV và theo dõi nhiều người

Đã thêm hồ sơ trên cùng điện thoại, SQLite cục bộ, lịch tập tuần, nhật ký hiệp và tạ, nhắc tập tùy chọn và biểu đồ số đo. Cần kiểm tra quyền thông báo, thời gian nhắc thực tế và việc cập nhật trên điện thoại thật.

## Phiên bản 3.0 · Mở rộng 100+ bài

Bản dựng thử nghiệm hiện có [112 bài và biến thể](CATALOG.md), gồm 30 bài gốc và 82 biến thể. Có hướng dẫn quay, tìm kiếm tiếng Việt và tiếng Anh, lọc nhóm cơ và dụng cụ, nhận xét và bộ đếm theo nhóm chuyển động. Mốc danh mục đã đạt. Kiểm chứng trên thiết bị thật và video độc lập vẫn còn mở.

## Kế hoạch ban đầu và tiêu chí kiểm chứng

Ước tính cho một lập trình viên làm toàn thời gian, có điện thoại để thử và có sẵn người hỗ trợ quay mẫu. Tuần 1 bắt đầu khi triển khai. Các mốc dưới đây là mục tiêu để lập kế hoạch. Sau mỗi đợt thử, cập nhật tiến độ và ghi lý do nếu cần đổi phạm vi.

| Thời gian | Phiên bản | Bản dùng thử | Điều kiện chuyển bước |
|---|---|---|---|
| Tuần 1–2 | 0.1 · 1 bài | Android, nhập video squat, đo góc gối, đếm rep, xem lại | Đạt kiểm thử video squat ở dưới |
| Tuần 3–5 | 0.2 · 5 bài | Thêm cuốn tay, chống đẩy, deadlift và nâng tạ sang ngang. Có hướng dẫn quay từng bài | Báo cáo riêng từng bài. Bài chưa đạt vẫn ghi thử nghiệm |
| Tuần 6–7 | 0.3 · Camera | Kiểm tra khung hình, nhắc tiếng Việt, đếm ngược 5 giây, quay và phân tích sau buổi tập | Thử ở 2 điện thoại Android. Mất dấu người tập phải tạm dừng đếm |
| Tuần 8–9 | 0.4 · Xem lại | Đếm trực tiếp cho bài đạt kiểm thử, tua chậm, lưu lịch sử cục bộ, xuất video kèm khung xương | So kết quả trực tiếp với cùng video nhập lại. Kiểm tra đồng bộ hình, tiếng và khả năng xóa dữ liệu |
| Tuần 10–12 | 0.5 · Tối đa 15 bài | Mở rộng theo nhóm chuyển động, thử 5 bài đầu trên iPhone | Có thiết bị iOS, môi trường macOS và cấu hình ký. Nếu thiếu, ghi rõ phần iOS chưa kiểm thử |
| Sau beta | 1.0 · Hướng tới 30 bài | Phát hành các bài đã kiểm chứng, bổ sung nhận xét kỹ thuật theo từng góc quay | Chốt số bài và ngày phát hành dựa trên kết quả beta |

**Quy tắc cắt phạm vi** nếu thiếu video hoặc kết quả chưa ổn định, giữ số bài hiện tại. Lùi tính năng chấm điểm và mở rộng danh mục trước khi lùi phần kiểm thử. Đối chứng theo từng nhóm bài trước khi công bố độ chính xác.

## Hai tuần đầu

| Ngày làm việc | Công việc | Kết quả có thể kiểm tra |
|---|---|---|
| 1 | Khởi tạo Flutter, cấu hình Android và iOS, kiểm tra tự động bằng GitHub Actions | Chạy phân tích mã, kiểm thử và tạo APK debug. Không tự công khai APK |
| 2–3 | Làm màn hình chọn bài, hướng dẫn quay và trình phát video | Mở được video ngang, dọc, có thông tin xoay. Hủy chọn và tệp lỗi đều có đường quay lại |
| 4–5 | Tích hợp MediaPipe Pose Landmarker, chạy thử khi tắt mạng | Khung xương đúng vị trí khi phát, tạm dừng và tua. Đo thời gian xử lý clip 30 giây trên máy thử |
| 6–7 | Tính góc hông–gối–cổ chân, lọc rung, theo dõi pha đứng → hạ → lên → đứng | Mỗi chu kỳ hoàn chỉnh tạo một rep có thời điểm bắt đầu, điểm thấp nhất và kết thúc |
| 8 | Làm thanh thời gian và danh sách rep | Chạm rep để xem lại. Tua video không làm tăng bộ đếm |
| 9–10 | Chạy bộ kiểm thử, đối chiếu đếm tay, sửa lỗi và đóng gói | APK thử nghiệm, báo cáo sai số và danh sách giới hạn đã biết |

**Chạy song song từ ngày 1** chuẩn bị clip có sự đồng ý của người tập, đánh dấu rep thủ công và dành riêng một nhóm người để kiểm thử. Nếu chưa có clip thực tế, chỉ ghi nhận kết quả chạy trên dữ liệu giả lập.

## Hướng dẫn quay trong ứng dụng

Mỗi bài có thẻ minh họa vị trí điện thoại, hình người mẫu, vùng cần nhìn rõ và ví dụ khung hình chưa đạt. Đây là các góc đề xuất ban đầu cần thử trên máy thật.

| Bài | Vị trí điện thoại | Cần thấy rõ | Kết quả đầu tiên |
|---|---|---|---|
| Squat không tạ | Quay ngang người, máy ngang hông | Vai, hông, gối và cả bàn chân | Số rep, góc gối nhỏ nhất, thời gian hạ và đứng lên |
| Bicep curl một tay | Quay từ phía tay tập, máy ngang khuỷu | Vai, khuỷu, cổ tay suốt biên độ | Số rep từng bên, biên độ khuỷu |
| Push-up | Quay ngang, máy thấp gần sàn | Vai, khuỷu, cổ tay, hông và chân | Số rep, góc khuỷu, độ thẳng thân ước tính |
| Deadlift | Quay ngang, máy ngang hông | Vai, hông, gối và cổ chân, tránh đĩa tạ che khớp | Chu kỳ nâng và hạ, góc thân ước tính |
| Lateral raise | Chính diện, máy ngang ngực | Hai vai, khuỷu và cổ tay khi dang rộng | Số rep, chênh lệch độ cao tay trái và phải |

**Ví dụ thẻ squat** — Đặt máy cố định ngang hông, quay từ bên cạnh. Đứng sao cho cả đầu và bàn chân nằm trong hình. Thử một lần hạ người để kiểm tra khung hình trước khi quay cả hiệp.

- **Video có sẵn** · Kiểm tra các đoạn đủ dữ liệu. Đánh dấu đoạn bị che trên thanh thời gian, cho phép xem lại hoặc chọn video khác.
- **Camera trực tiếp** · Kiểm tra một người trong vùng tập, độ sáng, hướng cơ thể và các khớp cần thấy. Hiển thị từng lời nhắc cụ thể như “Lùi máy để thấy bàn chân”. Chỉ đếm ngược sau khi khung hình ổn định và người dùng bật tự quay. Cho phép hủy.
- **Giới hạn** · Góc quay ngang không đủ để kết luận đầu gối lệch vào trong. Khi cần góc khác, hướng dẫn quay bổ sung. Không suy ra tải trọng, lực cơ hay độ an toàn từ một góc quay.

## Kiến trúc dự kiến

- Flutter phụ trách giao diện, phát video, lịch sử và ngôn ngữ. Tách lớp nhận diện Android và iOS để có thể thay mô hình mà không viết lại bộ đếm.
- Mỗi khung hình trả về thời điểm, tọa độ và độ tin cậy. Quy đổi theo chiều xoay, tỉ lệ ảnh và chế độ camera trước trước khi vẽ. Phân tích một lần, lưu kết quả theo thời điểm để tua lại.
- Mỗi bài khai báo góc quay, khớp bắt buộc, tín hiệu đo, thứ tự các pha và tiêu chí bỏ qua khung hình. Khi mất dấu kéo dài, hủy chu kỳ dở dang và chờ tư thế bắt đầu mới.
- Phân biệt ba mức hỗ trợ trên giao diện **có hướng dẫn**, **đếm và đo**, **nhận xét kỹ thuật**. Một bài có hình minh họa chưa được tính vào số bài đã phân tích.

## Kiểm thử và dữ liệu

Các ngưỡng dưới đây là đề xuất nghiệm thu nội bộ, chưa phải kết quả đo được.

- [ ] Với từng bài, chuẩn bị tối thiểu 20 clip hợp lệ từ ít nhất 5 người dành riêng cho kiểm thử, gồm nhịp nhanh, chậm và dừng giữa rep. Không dùng người trong nhóm kiểm thử để chỉnh ngưỡng.
- [ ] Ghi số rep và mốc thời gian bằng tay. Đếm khớp hoàn toàn ít nhất 18/20 clip, không clip nào lệch quá 1 rep. Báo cả số clip app từ chối trên tổng số clip hợp lệ và tính các lần từ chối là chưa đạt.
- [ ] Thử riêng các trường hợp đứng yên, clip bắt đầu giữa rep, mất khớp, người khác đi qua và tua lặp. Không tạo rep giả do đứng yên, mất dấu hay tua lại.
- [ ] Đối chiếu góc hiển thị với góc đo tay trên cùng khung hình. Ghi sai số theo từng góc quay. Chưa đưa ra điểm kỹ thuật khi chưa có tiêu chí và dữ liệu được người có chuyên môn kiểm tra.
- [ ] Ghi máy, hệ điều hành, độ phân giải, thời gian phân tích, mức sử dụng bộ nhớ và lỗi khi xử lý liên tiếp 5 clip. Kiểm tra khi tắt mạng và khi từ chối quyền camera.
- [ ] Chỉ lưu video khi người dùng chọn lưu. Không đưa video cá nhân, tọa độ thật hoặc khóa ký lên repo công khai. Kiểm thử tự động dùng dữ liệu giả lập. Kiểm tra giấy phép riêng cho mã, mô hình, hình minh họa và dữ liệu trước khi tích hợp.

## Danh sách mở rộng theo thứ tự thử nghiệm

| Đợt | Bài bổ sung |
|---|---|
| 6–10 | Hammer curl, shoulder press, triceps pushdown, goblet squat, reverse lunge |
| 11–15 | Front raise, hip thrust, glute bridge, calf raise, pull-up |
| 16–20 | Bench press, incline dumbbell press, chest fly, cable crossover, chest press |
| 21–25 | Lat pulldown, seated cable row, one-arm dumbbell row, barbell row, face pull |
| 26–30 | Romanian deadlift, leg press, leg extension, leg curl, crunch |

Với máy cable và bài có ghế hoặc đĩa tạ che người, thử khả năng nhìn thấy các khớp trước khi viết bộ đếm. Nếu tín hiệu không đủ ổn định, giữ bài ở mức hướng dẫn quay.

## Mẫu báo cáo cuối mỗi đợt

| Bài và góc quay | Thiết bị | Clip khớp / tổng | Clip bị từ chối | Sai số rep lớn nhất | Lỗi còn lại | Quyết định |
|---|---|---|---|---|---|---|
| Squat ngang | Chưa thử | — | — | — | Chưa có kết quả | Chờ kiểm thử |
