# Tafi Fit

Ứng dụng điện thoại phân tích động tác tập gym từ video. Dự án đang ở bước khởi tạo, chưa có bản cài đặt.

[Xem lộ trình phát triển, hướng dẫn quay và tiêu chí kiểm thử](ROADMAP.md)

## Mục tiêu bản thử nghiệm 0.1

Người tập chọn một video squat quay ngang, thấy khung xương vẽ trên video và xem lại từng lần tập.

- [ ] Chọn video có sẵn và hiển thị đúng chiều quay.
- [ ] Dùng MediaPipe Pose Landmarker trên thiết bị để xác định vị trí hông, gối và cổ chân.
- [ ] Vẽ khung xương và hiển thị góc gối ước tính theo từng khung hình.
- [ ] Đếm một rep khi người tập hoàn thành chu kỳ đứng, hạ người và đứng lên.
- [ ] Cho phép tua đến từng rep để xem lại biên độ và thời gian thực hiện.

Khi các khớp bị che hoặc ra khỏi khung hình, ứng dụng cần báo thiếu dữ liệu và tránh đếm thêm rep. Bản đầu tập trung vào các số đo quan sát được. Việc đánh giá kỹ thuật cần được kiểm chứng riêng.

## Kiểm thử

Đối chiếu kết quả với số rep đếm tay trên các video có tốc độ tập khác nhau. Kiểm tra thêm trường hợp đứng yên, dừng giữa rep, tua lại và mất dấu khớp. Dùng dữ liệu tọa độ giả lập cho kiểm thử tự động.

## Hướng phát triển

Dự kiến dùng Flutter cho Android và iOS. Sau khi kiểm thử squat, mở rộng lần lượt sang bicep curl, push-up, deadlift và lateral raise.

## Quyền riêng tư

Ưu tiên xử lý video ngay trên điện thoại. Không đưa video tập cá nhân, dữ liệu cơ thể thật, khóa ký ứng dụng hoặc thông tin đăng nhập lên GitHub.
