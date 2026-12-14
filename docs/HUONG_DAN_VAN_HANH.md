# Hướng dẫn vận hành Xưởng Hoạt Hình Code

Bản hướng dẫn này đi theo đúng thứ tự bạn sẽ dùng app: khởi động, cài đặt lần đầu, làm một video bằng tay, rồi cho máy tự sản xuất. Phần cuối là cách xử lý sự cố thường gặp.

## 1. Khởi động hằng ngày

1. Mở PowerShell tại thư mục dự án (`D:\CODE\phim_AI`).
2. Chạy `npm run dev`. Lệnh này bật cả máy chủ (cổng 3001) và giao diện (cổng 5173).
3. Mở trình duyệt tại `http://localhost:5173`.
4. Khi xong việc, bấm `Ctrl + C` trong cửa sổ PowerShell để tắt.

Cần có sẵn: Node.js 20 trở lên, Python 3.10 trở lên và gói giọng đọc miễn phí (`pip install edge-tts`). FFmpeg đã đi kèm, không phải cài.

**Dữ liệu nằm ở đâu:** mọi dự án, nhân vật, cài đặt, giọng đọc và video xuất ra đều nằm trong thư mục `data/` của dự án. Thư mục này **không** được đưa lên GitHub, nên hãy tự sao lưu nó (chép sang ổ khác hoặc Google Drive) định kỳ. Từng dự án cũng có thể tải về dạng `.json` bằng nút sao lưu ở Trang chủ.

## 2. Cài đặt lần đầu

Bấm **Cài đặt AI** ở góc dưới thanh bên trái.

- **Nhà cung cấp AI:** chọn Google Gemini (khuyên dùng: rẻ, có tra nguồn Google), Anthropic Claude, hoặc OpenAI / DeepSeek / Groq / Ollama.
- **API Key:** dán khóa của nhà cung cấp đã chọn. Khóa chỉ lưu trên máy bạn và không bao giờ hiện lại đầy đủ.
- **Chưa có khóa?** Vẫn dùng được hết nhờ **chế độ 0đ**: app đưa bạn một đoạn prompt để dán vào ChatGPT, Gemini hoặc Claude bản web miễn phí, rồi bạn dán kết quả trả về lại vào app.
- **Giọng đọc máy:** mặc định là Edge (miễn phí). Có thể đổi sang Azure, OpenAI hoặc ElevenLabs nếu có khóa.
- **AI soát hình** cần một model xem được ảnh: Gemini Flash, Claude hoặc GPT-4o đều được. Model chỉ đọc chữ sẽ báo "không nhìn được ảnh".

Dấu chấm cạnh chữ "Cài đặt AI": xanh là đã kết nối, vàng là chưa có khóa.

**Nếu mới lập kênh**, vào **Khởi đầu kênh** trả lời vài câu hỏi. App sẽ đề xuất chủ đề kênh, nền tảng, lịch đăng và 10 ý tưởng video đầu tiên, rồi lưu vào hồ sơ kênh để các bước sau dùng.

## 3. Làm một video, từng bước

Khi đang mở một dự án, thanh trên cùng hiện các bước quy trình. Bước nào xong sẽ có dấu tích xanh. Menu **Công cụ** gom các công cụ AI theo đúng thứ tự dưới đây.

### Bước 1: Tạo kịch bản

Vào **Tạo video mới**.

1. Chọn lĩnh vực: Lịch sử & Văn hóa, Khoa học, Tài chính, Tâm lý & Kỹ năng sống, Kể chuyện / Ngụ ngôn / Bí ẩn, Công nghệ & AI. Ba lĩnh vực Lịch sử, Tâm lý và Kể chuyện mặc định cho **nhân vật tự diễn** (xem Bước 4); ba lĩnh vực còn lại mặc định người dẫn đứng giải thích.
2. Nhập chủ đề, hoặc bấm một ý tưởng gợi ý.
3. Chọn khổ hình: **Ngang 16:9** cho YouTube, **Dọc 9:16** cho Shorts, TikTok và Reels.
4. Chọn gói thời lượng và nhịp kể:
   - **Dồn dập:** khoảng 15 giây mỗi đoạn, hợp video ngắn.
   - **Kể chuyện liền mạch:** khoảng 30 giây mỗi đoạn, dùng mặc định.
   - **Kể sâu chi tiết:** khoảng 50 giây mỗi đoạn.
5. Chọn các ô tùy chọn bên dưới ô *Yêu cầu thêm cho AI* (xem **Chọn 4 ô tùy chọn** ngay dưới đây).
6. Bấm **Bắt đầu tạo kịch bản & tra nguồn**. Video dài 25 phút trở lên sẽ được chia chương và viết lần lượt.

**Chọn 4 ô tùy chọn:**

- **🎮 POV nhập vai** (mặc định tắt): bật khi muốn người xem *đóng vai* một nhân vật. Lời kể thành "Bạn là Thoát Hoan… Bạn nhìn ra bờ sông…", nhân vật đó luôn có mặt, máy quay có góc tay cầm đồ vật, góc sau lưng, cận cực mặt, bảng thông số kiểu game. Khi bật:
  - gõ **một** tên nhân vật vào ô *Bạn nhập vai ai?* — tên thật, đúng chính tả (Thoát Hoan, Trần Hưng Đạo, cô bé bán diêm…). Để trống thì POV không chạy;
  - để tích **Mở bằng khoảnh khắc cao trào rồi tua lại** nếu muốn đoạn mở gây sốc rồi *tua lại* "3 năm trước"; bỏ tích nếu muốn kể thẳng từ đầu;
  - hợp nhất với Lịch sử và Kể chuyện; chủ đề nên xoay quanh **một người** trải qua nhiều biến cố (một chiến dịch, một cuộc đời, một ngày định mệnh).
- **✍️ Biên tập viên AI** (nên bật): đọc lại cả kịch bản, nối các đoạn cho liền, xen câu dài/ngắn, giữ nguyên năm, tên, con số.
- **🎭 Kịch hóa** (nên bật với Lịch sử, Tâm lý, Kể chuyện và POV): AI chèn vài lượt đối đáp giữa nhân vật. Với Khoa học, Tài chính, Công nghệ (người dẫn đứng kể) ô này không có tác dụng.
- **✨ AI vẽ nhân vật & bối cảnh** (nên bật): vẽ bối cảnh và trang phục riêng cho phim, đẹp hơn bộ có sẵn.

Mỗi ô bật thêm *1 lượt gọi AI*. Nếu đang dùng gói AI miễn phí hay bị báo *quá tải*, tắt bớt **AI vẽ** trước, rồi tới **Kịch hóa**; sau này vẫn chạy lại được từ menu **Công cụ**.

**Công thức gợi ý:**

- *Phim lịch sử / kể chuyện thường:* tắt POV, bật 3 ô còn lại.
- *Phim POV nhập vai:* bật cả 4 ô, gõ tên nhân vật, để tích *Mở bằng cao trào*. Nhịp kể **Kể chuyện liền mạch**, 8–15 phút cho YouTube; 1–3 phút cho Shorts/TikTok.
- *Khoa học, Tài chính, Công nghệ:* tắt POV và Kịch hóa, bật Biên tập viên và AI vẽ.
- *Muốn nhanh, tiết kiệm lượt AI:* chỉ bật Biên tập viên.

Ở chế độ 0đ: bấm **Copy Prompt**, dán vào AI bản web, chép toàn bộ đoạn JSON nó trả lời rồi dán vào ô bên dưới và bấm **Nhập JSON & Mở Studio**. App tự sửa các lỗi JSON nhỏ.

### Bước 2: Sửa lời, kiểm chứng và tạo giọng

Vào **Kịch bản & Chấm điểm**.

- Sửa lời kể trực tiếp. Mỗi cảnh là một **trường đoạn** (một nơi, một thời điểm) với lời kể liền một đoạn; app tự chia góc máy theo từng câu.
- **Biên tập viên AI** có thể chạy lại bất cứ lúc nào. Nó không cho phép bản sửa làm mất con số, năm tháng hoặc rút ngắn quá 15%.
- **Kiểm chứng sự kiện:** AI kiểm từng câu có năm, tên, con số và đánh dấu đúng, đáng ngờ hoặc sai kèm đề xuất sửa.
- **Chấm điểm 4 nền tảng** (YouTube, Shorts, TikTok, Facebook Reels): nên đạt từ 80 điểm. Có nút áp dụng gợi ý tự động.
- Bấm **Tạo toàn bộ giọng đọc TTS**. App tạo giọng, khớp khẩu hình từng chữ và xếp lại nhịp nghỉ giữa các câu. Người dẫn chuyện một giọng, **mỗi nhân vật có lời thoại một giọng riêng**, không ai trùng ai.
- Xem và chỉnh ở Studio → bảng phải (tab Dự án) → **Phân vai giọng**: nghe thử từng người bằng câu thoại đầu tiên của họ, đổi giọng gốc hoặc cao độ. Đổi xong bấm tạo giọng lại.
- Edge (miễn phí) chỉ có 2 giọng tiếng Việt (1 nam, 1 nữ). Nhân vật cùng giới được tách bằng cao độ và nhịp: trẻ con cao hơn, người già trầm và chậm hơn. Được khoảng 6 nhân vật nam (hoặc nữ) nghe khác nhau. Phim đông nhân vật hơn thì tích **mượn thêm giọng đa ngôn ngữ** (giọng khác hẳn nhưng đọc tiếng Việt hơi lơ lớ).
- Dùng OpenAI TTS thì mỗi nhân vật được một giọng thật khác nhau. ElevenLabs hiện vẫn đọc cả phim bằng một giọng (chọn trong Cài đặt).
- Mỗi khi đổi lời (sửa tay, Biên tập viên, Kịch hóa), bấm tạo giọng lại. Câu nào không đổi thì giữ giọng cũ, không tốn thời gian.
- Muốn dùng giọng thật: trong Studio, chọn câu thoại và bấm **Thu âm** (hoặc tải file giọng lên) ở bảng bên phải.

### Bước 3: Bối cảnh và hình ảnh

Mở menu **Công cụ** trên thanh trên cùng.

- **Phân cảnh:** xem mỗi địa điểm trong truyện đang dùng bối cảnh nào. Cùng một nơi thì luôn cùng một bối cảnh. Nơi nào khớp kém sẽ được đánh dấu; bạn có thể đổi bối cảnh, bấm **AI vẽ riêng**, bật/tắt biến thể theo giờ trong ngày, hoặc **Về bối cảnh gốc**.
- **AI vẽ hình:** AI đọc kịch bản rồi thiết kế nhân vật và vẽ bối cảnh vector riêng. Bối cảnh vẽ ra được tự chấm điểm; nếu dưới 65 điểm, AI vẽ lại một lần. Việc vẽ dùng **Model vẽ nhân vật & bối cảnh** trong Cài đặt AI: chọn model mạnh nhất còn lượt (đời mới, Pro hoặc Flash; tránh Flash-Lite). Vẽ chỉ tốn vài lượt mỗi phim, còn lời kể, góc máy… vẫn dùng model chính. Bấm **Kiểm tra model gọi được** thì app tự gợi ý model vẽ.
- **Dàn cảnh tự động:** với kênh lịch sử, khi lời kể nhắc tới đoàn quân, dân làng… Đạo diễn thêm **quần chúng** đang làm đúng việc (kéo pháo, hành quân, reo hò, cày ruộng, hoảng loạn). Khi có đèn dầu, nến, đống lửa, đuốc, ánh trăng (hoặc cảnh đêm trong nhà), Đạo diễn thêm **nguồn sáng** với quầng sáng ấm và góc tối.

### Bước 4: Đạo diễn AI và nhân vật tự diễn

Menu **Công cụ** → **Đạo diễn AI**. Đạo diễn chia góc máy, cho nhân vật diễn, thêm chữ nhấn và đạo cụ theo từng câu kể. Nó tự chạy sau khi tạo kịch bản và chạy lại khi tạo giọng (để khớp từng chữ). Những gì bạn sửa tay được giữ lại khi chạy lại.

**Các lựa chọn trong hộp Đạo diễn AI:**

- **Nhịp dựng:** **Nhẹ nhàng** (video dài, kể chuyện), **Cân bằng**, hoặc **Sôi động** (TikTok, Reels).
- **Cách dàn dựng:**
  - **Nhân vật tự diễn** (mặc định cho Lịch sử, Tâm lý, Kể chuyện): người dẫn chỉ lồng tiếng, nhân vật trong truyện đứng trên sân khấu và diễn theo lời kể.
  - **Người dẫn đứng kể**: người dẫn đứng trên hình suốt phim, minh họa bằng đạo cụ. Hợp với Khoa học, Tài chính, Công nghệ.
- **Hình 2.5D** (mặc định bật): nhân vật nghiêng 3/4, quay đầu nhìn người đang nói; lúc quay người đi qua góc nhìn thẳng nên trông như xoay người chứ không lật hình. Khi máy quay đẩy vào, nền phóng ít hơn nhân vật nên có chiều sâu, chân vẫn bám sàn. Bỏ tick để về hình phẳng.
- **AI lập phân cảnh:** AI đọc từng câu để chọn góc máy, chữ nhấn, động tác, ai có mặt, và đề xuất thêm nhân vật còn thiếu.
- **Kịch hóa đối đáp** (chỉ hiện khi chọn Nhân vật tự diễn): xem bên dưới.

**Nhân vật tự diễn làm gì:**

- Ai được nhắc trong câu kể thì bước lên sân khấu (tối đa 3 người một cảnh) và diễn đúng việc đang kể: viết thư thì cầm cuộn thư, khước từ thì giơ tay quyết liệt, khóc thì cúi mặt, ngạc nhiên thì giật mình, mỉm cười thì vui vẻ. Máy quay cắt sang người đang hành động.
- Phe ta đứng trái, phe địch đứng phải, quay mặt vào nhau; người kia phản ứng theo phe. Câu chỉ nói "ông", "vị tướng ấy", "cô ấy", "cậu bé" thì người vừa được nhắc diễn tiếp. Người đã đứng ở cùng địa điểm cảnh trước thì vẫn ở đó, không bước vào lại.
- Cảnh mở đầu không nhắc ai và cảnh kêu gọi khán giả (bình luận, đăng ký) thì người dẫn ra mặt.
- **Tự dựng nhân vật còn thiếu** từ lời kể:
  - Lịch sử: người có danh xưng + tên đang làm gì đó ("thái tử Thoát Hoan viết thư…") và nhân vật lịch sử quen thuộc (Tôn Sĩ Nghị, Trần Hưng Đạo…). Người chỉ được nhắc ("dòng dõi của vua…") thì không.
  - Truyện, Tâm lý: người có danh xưng + tên ("cậu bé Nam", "cô giáo Lan", "bạn Minh", "bà Tư", "tên Lý Thông") và vai không tên được nhắc từ 2 câu trở lên ("người mẹ", "cậu con trai", "người vợ", "ông lão", "dì ghẻ", "tên trộm"…). Nhân vật được dựng đúng giới tính và tuổi: trẻ con nhỏ hơn, giọng cao hơn; người già tóc bạc. Sau đó lời kể chỉ cần nói "mẹ", "Nam" là nhận ra.

**Đối đáp:** khi nhân vật nói thẳng với nhau, nhân vật đó tự nói bằng giọng riêng và nhép môi. Người nói hướng về người nghe, câu có dấu "!" thì mở bằng chỉ tay. Người nghe quay sang và phản ứng theo phe và giọng câu nói: gật đầu, tức giận, đắc ý, suy nghĩ khi bị hỏi; với người thân thì bị trách mắng cúi buồn, được khen hay nghe lời yêu thương thì gật đầu vui. Máy quay dùng **góc qua vai** xen với cận mặt. Câu nói thẳng mà chưa ai nghe thì đối thủ vừa xuất hiện ở các cảnh trước được đưa lên làm người nghe.

**Hành động hai người** (Đạo diễn đọc từ câu kể, người làm bước tới người kia rồi cả hai cùng diễn):

- *trao / dâng / đưa … cho*: đưa thư, kiếm, thiệp, sách; người kia đưa tay đón rồi cầm lấy.
- *chém / giao đấu*: xông tới vung kiếm; đối thủ hoảng hốt, hoặc cùng vung kiếm nếu là giao đấu.
- *quỳ / xin hàng / tạ tội*: quỳ một gối trước người kia.
- *quát mắng / chất vấn*: bước lên chỉ tay, người kia phản ứng.
- *ôm*: hai người ôm nhau; câu có khóc, chia tay thì ôm trong nước mắt.
- *bắt tay*: bắt tay rồi nói chuyện vui vẻ.
- *vỗ vai / an ủi / động viên*: đặt tay lên vai, người kia cúi đầu buồn rồi gật nhẹ.
- *cãi nhau / tranh cãi / to tiếng*: hai người thay phiên chỉ tay.

Câu có ý ép buộc hay phủ định ("dụ ông đầu hàng", "không chịu quỳ") và các cụm như "ôm mặt", "ôm mộng" không bị dựng thành hành động.

**Kịch hóa đối đáp:** kịch bản thường chỉ có lời người kể, nên AI chọn 3–6 khoảnh khắc cao trào và chèn 2–4 lượt lời ngắn giữa các nhân vật, ngay sau câu kể dẫn tới đó. Lời kể giữ nguyên.

1. Trong hộp Đạo diễn AI, bấm **AI kịch hóa & dựng** (hoặc tick *Chế độ miễn phí*, chép lệnh sang AI bản web rồi dán JSON trả về).
2. App tự lưu phiên bản cũ trước khi đổi, rồi dựng lại cảnh ngay.
3. **Tạo lại giọng đọc** cho các câu mới.
4. Đọc lướt các câu mới trong trang Kịch bản. Không ưng thì bấm **AI kịch hóa lại** (thay toàn bộ lời kịch hóa cũ) hoặc **Gỡ lời kịch hóa**.

App tự loại câu có năm/con số không có trong lời kể, câu của nhân vật không có trong phim và câu gần như lặp lại một câu đã có (ví dụ nói trước câu nói nổi tiếng ở cảnh sau). Phim lịch sử dùng xưng hô thời đại (ta/ngươi, trẫm/khanh); kênh khác dùng xưng hô đời thường (mẹ/con, anh/em, tớ/cậu). Câu kịch hóa không bị chèn khung chữ to hay đạo cụ (đã có phụ đề) và không đưa vào kiểm chứng sự kiện, vì đó là lời dựng lại chứ không phải tư liệu.

**Mẹo viết lời kể để nhân vật diễn tốt:**

- Lần đầu nhắc ai thì gọi đủ danh xưng + tên ("cậu bé Nam", "tướng Trần Bình Trọng"), sau đó gọi tắt hoặc "ông", "cô ấy".
- Viết người làm đứng trước động từ, người nhận đứng sau: "Nam đưa cho mẹ tấm thiệp", "cô giáo Lan bắt tay Nam".
- Câu nhân vật nói thẳng thì tách thành một câu thoại riêng, gán cho nhân vật đó và chọn người nghe ở ô **Nói với** (Studio).
- Mỗi trường đoạn nên xoay quanh 2–3 người; nhiều hơn sẽ chỉ có 3 người lên sân khấu.
- Đặt phe (ta/địch) và tên gọi khác cho nhân vật trong **Xưởng nhân vật** nếu Đạo diễn xếp sai bên hoặc không nhận ra.

**POV nhập vai (người xem "là" một nhân vật):**

1. Ở **Tạo video mới**, tích **🎮 POV nhập vai**, gõ tên nhân vật vào ô *Bạn nhập vai ai?* (có thể là phe địch, vd Thoát Hoan). Nên để tích **Mở bằng khoảnh khắc cao trào rồi tua lại**.
2. AI viết lời kể ngôi thứ hai ("Bạn là…"). Cảnh 1 là khoảnh khắc căng nhất, cảnh 2 quay về đầu câu chuyện với nhãn kiểu "3 năm trước".
3. Đạo diễn tự dựng:
   - nhân vật nhập vai luôn có mặt;
   - câu nhắc đồ vật trên tay (ấn vàng, bức thư, bản đồ, thanh kiếm, cuốn sách) thành *góc nhìn thứ nhất*: hai tay cầm vật trước mặt;
   - khi có người đứng đối diện thì máy đặt *sau lưng* nhân vật nhập vai;
   - lúc căng thẳng thì cận cực mặt;
   - con số ("tám vạn quân") hoặc câu "Nhãn: giá trị" hiện thành *bảng thông số* kiểu game;
   - cảnh có nhãn tua lại chuyển bằng hiệu ứng *TUA LẠI* (băng hình chạy ngược) rồi in nhãn "3 NĂM TRƯỚC".
4. Phim đã có sẵn: mở **Đạo diễn AI**, chọn nhân vật ở mục **POV nhập vai**, rồi bấm dựng lại. Nhãn tua lại của từng cảnh sửa ở ô **Nhãn tua lại** trong bảng thuộc tính cảnh (Studio), sửa xong bấm dựng lại.
5. Muốn thêm góc tay cầm, viết rõ đồ vật trong câu ("Bạn siết chặt bức thư…"). Muốn có bảng thông số, viết câu ngắn "Quân số: tám vạn."

**Kiểm tra phim POV sau khi AI viết xong** (trang **Kịch bản & Chấm điểm**):

- [ ] Lời kể dùng "bạn" xuyên suốt; câu nào AI lỡ viết "ông ấy"/"hắn" cho nhân vật nhập vai thì sửa thành "bạn".
- [ ] Cảnh 1 là đoạn cao trào, kết bằng một câu treo lơ lửng.
- [ ] Cảnh 2 có ô **Nhãn tua lại** (Studio → chọn cảnh 2 → bảng bên phải). Nếu AI quên, gõ "3 năm trước" (hoặc mốc đúng của truyện) rồi bấm Đạo diễn dựng lại.
- [ ] Các cảnh sau không bị gắn nhãn tua lại nhầm (chỉ cảnh quay về quá khứ mới cần).
- [ ] Nhập vai phe địch thì kể khách quan, đúng sử; chạy **Kiểm chứng sự kiện** như phim thường.

Dùng chế độ 0đ (copy prompt) cũng được: tích POV và gõ tên *trước* khi bấm **Copy Prompt**, và giữ nguyên tên đó khi bấm **Nhập JSON**.

### Bước 5: Chỉnh trong Studio

Vào **Studio dựng phim**.

- Giữa là sân khấu xem trước, dưới là dòng thời gian (cảnh, chữ, lời thoại, động tác, đạo cụ), bên phải là bảng thuộc tính của thứ đang chọn.
- Kéo các khối trên dòng thời gian để đổi thời điểm; bấm vào nhân vật, chữ, đạo cụ trên sân khấu để chỉnh.
- Chế độ Nhân vật tự diễn: chọn cảnh, mục **Nhân vật diễn** cho chọn tối đa 3 người luôn có mặt cả cảnh (bấm Đạo diễn dựng lại để áp dụng). Nhân vật bạn tự kéo vào cảnh được giữ nguyên.
- Chọn cảnh, trong bảng phải có mục **Quần chúng** (nhân vật gốc, động tác, đồ cầm, số người, vị trí, xa–gần, số hàng) và **Ánh sáng** (đèn dầu, nến, lửa, đuốc, cửa sổ, trăng; độ tối phần còn lại).
- Chọn nhân vật để đổi **cảm xúc** (có thêm *Quyết tâm*), **động tác** (cầm, giơ cao, kéo, đẩy, quỳ, chém, trao đồ, ôm, bắt tay, vỗ vai an ủi) và **đồ cầm trên tay** (giáo, kiếm, cờ, đuốc, đèn lồng, cuộn thư, sách, cuốc, bút lông, dây thừng).
- Chọn một câu thoại của nhân vật, ô **Nói với** chọn người nghe: người đó sẽ quay sang và phản ứng, máy quay dùng góc qua vai.
- Chọn đạo cụ, tick **Khung ảnh tư liệu** để đóng khung kiểu ảnh cũ có chú thích và dòng "Nguồn: …".
- Trong **Xưởng nhân vật** chỉnh **phe trong truyện** (ta/địch), **tên gọi khác** (để Đạo diễn nhận ra trong lời kể, vd "vua Quang Trung, Nguyễn Huệ"), **độ tuổi** (trẻ em nhỏ hơn, người già lưng hơi còng), **màu quần** và **nét riêng trên mặt** (nếp nhăn, quầng mắt, râu lún phún, sẹo, tàn nhang, nốt ruồi).
- Bảng phải còn có: nhạc nền (có thể tải nhạc MP3/WAV riêng), kiểu phụ đề (8 kiểu), chuyển cảnh mặc định, giọng người kể.
- **Âm thanh theo cảm xúc** (bảng phải, dưới nhạc nền), 4 công tắc mặc định đều bật:
  - **Nhạc đổi theo tâm trạng**: trận đánh nghe hào hùng, đoạn hy sinh chuyển sang piano buồn, đoạn bí ẩn nghe hồi hộp. Đoạn ngắn hơn 9 giây được gộp với đoạn bên cạnh, chỗ chuyển nhạc tan dần vào nhau.
  - **Tiếng nền theo cảnh**: lửa tí tách, đám đông, chiến trận xa, sông nước, đêm côn trùng, gió, mưa. Máy tự nhận ra từ ánh sáng, quần chúng, nơi chốn và lời kể. Tiếng nền nhỏ hẳn dưới giọng.
  - **Tiếng động theo hành động**: bước chân khi đi vào, gươm khi giơ kiếm, reo hò khi quần chúng ăn mừng, trống khi hành quân, tiếng nện trầm khi nhân vật gục xuống, hít vào khi hoảng hốt. Tiếng lệch trái/phải theo chỗ đứng.
  - **Giọng kể diễn cảm**: đoạn buồn đọc chậm và trầm, đoạn hào hùng đọc nhanh và cao hơn chút. Trước câu nói đanh thép (có dấu "!") của nhân vật sẽ lặng lâu hơn. Phải **tạo lại giọng đọc** mới nghe thấy thay đổi.
- Chọn cảnh, mục **Âm thanh trường đoạn** cho đổi tâm trạng nhạc (có cả *Lặng*, tức không nhạc) và bật/tắt từng tiếng nền. Bấm *tự nhận* để trả lại cho máy chọn.
- Phím tắt xem ở mục 9.

### Bước 6: Soát lỗi

- **Soát hình** (menu Công cụ): AI xem các khung hình chính và chỉ ra bối cảnh lệch, chữ che mặt, đạo cụ sai thời đại, khung bị cắt… Bấm sửa từng lỗi hoặc **Sửa tự động**. Có chế độ dán miễn phí: tải ảnh ghép và prompt, dán vào AI bản web.
- **Soát chuyển động** (thẻ **Chuyển động** trong cửa sổ Soát hình): bắt lỗi chỉ lộ ra khi phim chạy — chữ/đạo cụ chớp nhoáng, máy zoom/lia gắt, nhân vật trượt không bước chân hoặc đi vào quá nhanh, nhầm người nói, chữ chồng nhau. Phần **kiểm tra bằng luật** miễn phí: bấm **Làm mượt N chỗ** hoặc **Sửa** từng dòng. Bấm **AI soát chuyển động** để AI xem các dải 4 khung liên tiếp (M1, M2…) ở đoạn nhiều chuyển động; bản sửa "làm mượt" bớt zoom/lia, cho nhân vật đi chậm lại và giữ chữ đủ lâu. Lỗi chuyển động cũng hiện trong Soát phim (QA) và sửa được bằng nút sửa nhanh.
- **Soát phim (QA)** (menu Công cụ): kiểm lỗi kỹ thuật như câu chưa có giọng, chữ quá dài, ký tự lạ, sự kiện bị nghi sai. Nhiều lỗi có nút sửa nhanh.
- **Đa dạng kênh** (trang Kịch bản): so với các video cùng chủ đề trước đó để tránh lặp bối cảnh, câu mở đầu, kiểu tiêu đề.

### Bước 7: Xuất và đăng

- **Ảnh bìa:** tạo ảnh 1080p có chữ lớn, nhãn góc, mũi tên chỉ điểm.
- **Cắt Shorts:** app chọn 1–3 đoạn hay nhất của video dài, cắt thành video dọc 30–60 giây kèm câu mời xem bản đầy đủ.
- **Xuất video** (nút đỏ): chọn 1080p hoặc 720p (nhanh gấp đôi), 30 hoặc 24 FPS, in phụ đề lên hình hay không, chuẩn âm lượng -14 LUFS, logo chìm và màn kết. Có thể xuất cùng lúc cả bản ngang và bản dọc. Nếu máy có card đồ họa, chọn **Tự nhận GPU** để xuất nhanh hơn.
- **Gói đăng bài (.zip)** (trong hộp Xuất video, sau khi xuất xong): gồm MP4, phụ đề `.srt`, ảnh bìa và `metadata.txt` (tiêu đề, mô tả, hashtag theo từng nền tảng).

Một file dọc 9:16 đăng được cùng lúc lên YouTube Shorts, TikTok và Facebook Reels.

## 4. Phiên bản và hoàn tác

- `Ctrl + Z` / `Ctrl + Y` để hoàn tác hoặc làm lại thao tác tay.
- Trước mỗi thao tác AI (biên tập lời, kịch hóa, vẽ hình, góc máy, tạo giọng, soát hình), app tự lưu một **phiên bản**. Mở ô chọn dự án trên thanh trên cùng → **Phiên bản** để xem bản đó khác gì và khôi phục. App giữ 10 bản gần nhất cho mỗi dự án; khôi phục cũng lưu bản hiện tại trước nên không bao giờ mất.

## 5. Sản xuất hàng loạt

Vào **Sản xuất hàng loạt**, xếp nhiều chủ đề vào hàng đợi. Máy làm lần lượt từng video: viết kịch bản → đạo diễn → giọng đọc → gắn nhận diện kênh → xuất MP4 và `.srt`. Hàng đợi được lưu lại, nên tắt app rồi mở lại vẫn chạy tiếp.

## 6. Tự động hóa khép kín (Autopilot)

Vào **Tự động hóa khép kín**. Máy tự làm trọn chu trình:

1. Học từ số liệu các video đã đăng.
2. Sinh ý tưởng mới và xếp vào lịch đăng.
3. Viết kịch bản, AI vẽ hình, tạo giọng đọc.
4. **AI soát hình** và tự sửa lỗi hình, rồi **soát chuyển động** (luật miễn phí + AI xem dải khung liên tiếp) và tự làm mượt.
5. Kiểm chứng sự kiện và chấm **Cổng kiểm duyệt** (điểm nền tảng, độ đa dạng, lỗi QA, điểm hình).
6. Xuất MP4 (kèm bản khổ còn lại và Shorts nếu bật), đóng gói `.zip`.
7. Gửi Webhook (Discord, n8n, Make, Zapier) nếu đạt; nếu không đạt thì giữ lại ở trạng thái **cần duyệt** kèm lý do.

Cấu hình nên xem lại: chu kỳ chạy, độ dài mỗi tập, khổ hình, ngưỡng điểm chất lượng (mặc định 65), điểm hình tối thiểu (mặc định 6/10, đặt 0 để không chặn), Webhook URL. Bấm **Lưu cấu hình** sau khi đổi.

Tập ở trạng thái **cần duyệt**: mở dự án đó, đọc lý do, sửa trong Studio, rồi xuất tay.

## 7. Phát triển kênh

- **Cẩm nang & Lịch đăng:** lộ trình 30 ngày, công thức câu mở đầu (hook), danh sách việc cần làm.
- **Lịch tháng:** kéo thả ý tưởng vào ngày đăng.
- **Số liệu sau đăng:** ghi lượt xem, tỷ lệ xem hết của từng video. Autopilot dùng số liệu này để chọn chủ đề tiếp theo.

## 8. Xử lý sự cố

- **Tạo giọng báo lỗi:** kiểm tra `python --version` và chạy lại `pip install edge-tts`. Edge đôi khi chặn tạm thời; chờ vài phút rồi tạo lại (các câu đã có giọng được giữ trong bộ nhớ đệm).
- **AI báo hết hạn mức (429 / quota):** mỗi model Gemini free có hạn mức riêng theo phút và theo ngày. Khi model đang dùng hết lượt, app tự chuyển ngay sang model kế tiếp trong danh sách xoay vòng và tạm bỏ qua model vừa hết (theo phút: ~1 phút, theo ngày: 1 giờ). Càng tích nhiều model, càng ít bị dừng giữa chừng. Kiểm tra model tốn 1 lượt cho mỗi model.
- **AI báo "quá tải" / "high demand":** máy chủ của nhà cung cấp đang bận (lỗi tạm thời, không phải lỗi app hay khóa API). App đã tự thử lại vài lần, và với Gemini còn tự đổi sang model khác trong **danh sách xoay vòng** (Cài đặt AI → bấm **Kiểm tra model gọi được** để app tự tích các model key của bạn dùng được, rồi Lưu; chưa chọn thì dùng gemini-3.5-flash-lite, gemini-flash-lite-latest, gemini-3.5-flash). Nếu vẫn báo lỗi: chờ vài phút rồi bấm lại, đổi nhà cung cấp trong Cài đặt AI, hoặc dùng chế độ 0đ (chép lệnh sang AI bản web).
- **Soát hình báo "không nhìn được ảnh":** model đang chọn không hỗ trợ ảnh; đổi sang Gemini Flash, Claude hoặc GPT-4o, hoặc dùng chế độ dán miễn phí.
- **Trang trống, không thấy dự án:** máy chủ vừa khởi động lại. Đợi vài giây rồi tải lại trang (`F5`). Dữ liệu không mất.
- **Xuất video chậm:** chọn 720p, 24 FPS, hoặc bật Tự nhận GPU.
- **Ổ đĩa đầy:** Cài đặt AI → **Bộ nhớ & Dọn dẹp**: dọn file xuất cũ và giọng đọc không còn dùng.
- **Lỡ tay làm hỏng dự án:** dùng **Phiên bản** để khôi phục (mục 4).

## 9. Phím tắt trong Studio

- `Space`: phát / tạm dừng
- `S`: tách cảnh tại vị trí kim chạy
- `Ctrl + D`: nhân bản cảnh đang chọn
- `Delete`: xóa đối tượng hoặc cảnh đang chọn
- `Ctrl + Z` / `Ctrl + Y`: hoàn tác / làm lại
- `,` / `.`: sang cảnh trước / cảnh sau

## 10. Danh sách kiểm tra trước khi đăng

- [ ] Điểm nền tảng định đăng đạt từ 80.
- [ ] Mọi câu đã có giọng đọc (bước "Giọng đọc" có dấu tích).
- [ ] Kiểm chứng sự kiện không còn mục "sai".
- [ ] Đã đọc lướt các câu kịch hóa (nếu có) và thấy hợp với nhân vật, đúng tinh thần sự việc.
- [ ] Soát hình đạt từ 7/10 và không còn lỗi nặng.
- [ ] Thẻ Chuyển động báo "Không thấy lỗi chuyển động nào".
- [ ] Soát phim (QA) không còn lỗi đỏ.
- [ ] Đã có ảnh bìa, tiêu đề và mô tả cho từng nền tảng.
- [ ] Xem lại bản MP4 xuất ra ít nhất một lượt từ đầu đến cuối.
