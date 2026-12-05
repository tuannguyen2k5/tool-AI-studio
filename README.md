# Xưởng Hoạt Hình Code — Studio Làm Video YouTube & TikTok Đa Lĩnh Vực

Ứng dụng web chạy cục bộ giúp bạn sản xuất video hoạt hình 2D **vẽ hoàn toàn bằng code (Procedural Canvas 2D)** — chi phí gần như bằng 0, đồng nhất 100% gương mặt nhân vật, tích hợp AI viết kịch bản có tra nguồn, đánh giá độ phù hợp YouTube/TikTok và Cẩm nang xây kênh 30 ngày.

## Tính Năng Chính
- **6 Lĩnh Vực Sẵn Có**: Lịch sử & Văn hóa, Khoa học & Giải thích, Tài chính & Kinh doanh, Tâm lý & Kỹ năng sống, Kể chuyện & Bí ẩn, Công nghệ & AI.
- **Đồ Họa Vẽ Bằng Code (4 Kiểu Vẽ)**: Vẽ tay viền đậm, Phẳng hiện đại, Giấy cổ sử ký, Truyện tranh; 20+ nhân vật tham số hóa (tự động nhép miệng lip-sync theo từng từ), 22+ bối cảnh động, 33+ đạo cụ & biểu đồ tăng trưởng.
- **AI Viết Kịch Bản & Chế Độ 0 Đồng API**:
  - Hỗ trợ **Gemini API** (tích hợp Google Search tra nguồn), **Claude API**, và **OpenAI / DeepSeek / Groq / Ollama**.
  - Hỗ trợ chế độ **Copy Prompt → Dán JSON** (dùng bản web miễn phí, có bộ tự sửa lỗi JSON).
  - Hỗ trợ chia nhiều chương cho video dài **25+ phút**.
- **Đánh Giá Độ Phù Hợp Kênh (YouTube & TikTok)**: Chấm điểm 0–100 cho Hook, Nhịp cắt, Thời lượng/WPM, Cấu trúc CTA, An toàn Bật Kiếm Tiền + gợi ý Tiêu đề/Thumbnail/SEO + nút **Tạo bản cắt ngắn 9:16** chỉ 1 chạm.
- **Cẩm Nang Xây Kênh Kèm Lộ Trình 30 Ngày**: Hướng dẫn 5 giai đoạn thực chiến, 5 công thức Hook và checklist theo dõi tiến độ lưu cục bộ.
- **Giọng Đọc Miễn Phí & Xuất MP4 Streaming**: Tích hợp Microsoft Edge Neural TTS (Tiếng Việt & Tiếng Anh), nhạc nền/SFX sinh bằng code không bản quyền có auto-ducking, xuất **MP4 (16:9 & 9:16)** kèm file phụ đề **`.srt`** và ảnh khung **`.png`**.

## Yêu Cầu Hệ Thống
- **Node.js 20+** (đã kiểm thử trên Node 24)
- **Python 3.10+** kèm gói `edge-tts` để tạo giọng đọc miễn phí:
  ```bash
  pip install edge-tts
  ```
- FFmpeg được đóng gói sẵn qua `ffmpeg-static` (không cần cài riêng).

## Khởi Chạy
```bash
npm install
npm run dev
```
Sau đó mở trình duyệt tại: `http://localhost:5173`

## Phím Tắt Trong Studio
- `Space`: Phát / Tạm dừng
- `S`: Tách cảnh tại vị trí kim chạy
- `Ctrl + D`: Nhân bản cảnh hiện tại
- `Delete`: Xóa đối tượng / cảnh đang chọn
- `Ctrl + Z` / `Ctrl + Y`: Hoàn tác / Làm lại
- `,` / `.`: Chuyển nhanh sang cảnh trước / cảnh sau

## Lệnh Kiểm Thử & Đóng Gói
- Chạy unit test: `npm test`
- Kiểm tra TypeScript & build production: `npm run build`
- Chạy bản production: `npm start` (mở `http://localhost:3001`)
