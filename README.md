# Hiên Truyện

[![Kiểm tra](https://github.com/NguyenHoangViet666/hien-truyen/actions/workflows/ci.yml/badge.svg)](https://github.com/NguyenHoangViet666/hien-truyen/actions/workflows/ci.yml)

Web đọc và viết truyện chữ tiếng Việt. Độc giả đọc, cất truyện vào tủ, bình luận. Tác giả viết nháp rồi đăng từng chương. Quản trị kiểm duyệt.

![Trang chủ](docs/anh/trang-chu.png)

| Trang truyện | Bàn viết | Thống kê |
| --- | --- | --- |
| ![Trang truyện](docs/anh/trang-truyen.png) | ![Bàn viết](docs/anh/ban-viet.png) | ![Thống kê](docs/anh/thong-ke.png) |

## Có gì

**Độc giả**
- Tìm truyện không cần gõ dấu, lọc theo thể loại và tình trạng.
- Trang đọc chỉnh được cỡ chữ, kiểu chữ, giãn dòng, bốn màu nền. Đoàn tàu trên đầu trang chạy theo chỗ đang đọc.
- Đăng nhập thì chỗ đang đọc được giữ trên mọi máy. Đọc xong một chương thì nút "Đọc tiếp" dẫn sang chương kế.
- Truyện trong tủ có chương mới, hay có người trả lời bình luận, là chuông báo. Bấm vào thì mở đúng chỗ.

**Tác giả**
- Bản nháp tự lưu. Chương đã đăng chỉ đổi khi bấm "Cập nhật chương", độc giả không thấy câu viết dở.
- Mở một chương ở hai tab thì tab cũ không ghi đè được tab mới.
- Thống kê 7, 30 hoặc 90 ngày: lượt đọc từng ngày, và tỉ lệ đọc hết của từng chương để thấy độc giả bỏ dở ở đâu.
- Trả lời bình luận với nhãn "Tác giả", có trang riêng gom các truyện của mình.
- Bìa chọn từ tám tranh giấy cắt, tên truyện tự chia dòng theo độ dài.

**Quản trị**
- Ẩn truyện, chọn truyện lên đầu trang chủ, xử lý bình luận bị báo cáo, đổi vai và khóa tài khoản.

## Công nghệ

Next.js 16 (App Router, Server Actions), React 19, TypeScript, MySQL 8, Drizzle ORM, Zod, Vitest, Playwright. CSS viết tay, tranh là SVG tự vẽ bằng `scripts/art.mjs`.

## Chạy thử

Cần Node 22.12 trở lên và Docker.

```bash
cp .env.example .env
npm install
docker compose up -d --wait
npm run db:migrate
npm run db:seed
npm run dev
```

Mở http://localhost:3000, vào trang Đăng nhập rồi bấm một trong ba nút tài khoản mẫu. Truyện, bình luận và lượt đọc trong dữ liệu này đều là mẫu.

| Vai | Email | Mật khẩu |
| --- | --- | --- |
| Độc giả | docgia@hientruyen.test | hientruyen123 |
| Tác giả | tacgia@hientruyen.test | hientruyen123 |
| Quản trị | quantri@hientruyen.test | hientruyen123 |

## Kiểm tra

```bash
npm run check      # kiểu dữ liệu, lint, unit test
npm run test:int   # nghiệp vụ trên MySQL thật, dùng database hien_truyen_test
npm run test:e2e   # chạy cả web bằng trình duyệt, xem hướng dẫn đầu file tests/e2e/smoke.mjs
```

`test:e2e` cần Playwright có sẵn trên máy: `npm install --no-save playwright && npx playwright install chromium`.

GitHub Actions chạy cả ba bộ này ở mỗi lần push (`.github/workflows/ci.yml`).

## Cách tổ chức

```
src/lib/domain     luật thuần, không đụng database: thứ tự chương, chia dòng tên truyện, giờ đăng
src/lib/services   nghiệp vụ và truy vấn, kiểm tra chủ sở hữu ở đây
src/app/actions.ts mọi thao tác ghi: kiểm tra đăng nhập, kiểm tra dữ liệu, gọi services
src/app            các trang
src/components     giao diện dùng lại
docs/ban-thu       hai bản thử giao diện trước khi làm, bản 1 được chọn
```

Vài quyết định đáng nói:

- **Chương đã đăng luôn liền nhau từ chương 1.** Chỉ đăng được chương kế tiếp và chỉ gỡ được chương mới nhất, nên độc giả không gặp mục lục thủng lỗ. Các thao tác này khóa dòng truyện trong transaction, bấm đăng hai lần cùng lúc chỉ tính một.
- **Truyện công khai được xét ở một chỗ duy nhất** (`isPublic` trong `services/catalog.ts`). Truyện bị ẩn biến mất cùng lúc khỏi trang chủ, kho, tủ, trang đọc và bình luận.
- **Mỗi thông báo chỉ tới một lần.** Báo chương mới nằm chung transaction với việc đăng chương, nên không có chuyện đăng được mà không báo. Khóa duy nhất theo người nhận và nguồn tin giữ cho việc gỡ rồi đăng lại không làm phiền độc giả lần nữa.
- **Lượt đọc gộp sẵn theo ngày** (bảng `chapter_days`), không lưu từng lượt, không lưu ai đã đọc. Ngày tính theo giờ Việt Nam. Tác giả tự xem truyện mình thì không tính.
- **Đăng nhập tự viết, không thêm thư viện.** Mật khẩu băm bằng scrypt. Cookie giữ mã phiên ngẫu nhiên, database chỉ lưu bản băm của mã đó. Sai 8 lần thì chặn email đó 10 phút. Đổi mật khẩu thì các máy khác bị đăng xuất. Khóa tài khoản là các phiên đang mở mất hiệu lực ngay.

## Đưa lên mạng

Repo đã cấu hình sẵn cho [Vercel](https://vercel.com) (`vercel.json`), database dùng MySQL hoặc [TiDB Cloud](https://tidbcloud.com). Test nghiệp vụ chạy đạt trên MySQL 8.0, TiDB 7.5 và 8.5.

1. Tạo database ở TiDB Cloud, chọn vùng gần Singapore nhất, rồi chép chuỗi kết nối dạng `mysql://...`.
2. Import repo này ở Vercel, thêm biến `DATABASE_URL` là chuỗi vừa chép. Bản trưng bày thì thêm `DEMO_LOGIN` bằng `1`.
3. Bấm Deploy. Lệnh build tự tạo bảng, và tự đổ dữ liệu mẫu nếu là bản trưng bày.

Chạy ở máy chủ khác: `npm run db:migrate`, `npm run build`, `npm start`. Cookie đăng nhập cần HTTPS.

`DEMO_LOGIN=1` cho **bất kỳ ai** vào vai quản trị. Khi bật, email người đăng ký bị ẩn và ba tài khoản mẫu không khóa hay đổi vai được, nhưng khách vẫn sửa và ẩn được truyện. Chạy thật thì đừng bật và đừng chạy `db:seed`, vì mật khẩu mẫu nằm công khai trong README này.

Chưa có gửi email, nên chưa có quên mật khẩu và xác nhận email.
