/**
 * Chạy thử cả web như người dùng thật. Cần web đang chạy với dữ liệu mẫu và DEMO_LOGIN=1:
 *   npm run db:seed -- --reset && npm run build && npm start
 *   npm run test:e2e
 * Đổi địa chỉ bằng BASE_URL, đổi trình duyệt bằng CHROME_PATH, chụp ảnh vào thư mục SHOTS.
 */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE_URL ?? "http://localhost:3000", SHOTS = process.env.SHOTS;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const problems = [];
let step = "";
const open = async (viewport = { width: 1280, height: 860 }) => {
  const page = await (await browser.newContext({ viewport, baseURL: BASE, locale: "vi-VN" })).newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => problems.push(`${step}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/404/.test(m.text())) problems.push(`${step}: ${m.text()}`); });
  return page;
};
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };
const demo = async (page, label) => { await page.goto("/dang-nhap"); await page.getByRole("button", { name: label }).click(); await page.locator(".nav .me").waitFor(); };
const test = async (name, run) => { step = name; try { await run(); console.log(`đạt   ${name}`); } catch (e) { problems.push(`${name}: ${e.message}`); console.log(`HỎNG  ${name}`); } };
const see = (page, text) => page.getByText(text).first().waitFor();

const guest = await open(), reader = await open({ width: 390, height: 844 }), author = await open(), boss = await open();
const stamp = Date.now().toString(36), title = `Tiệm sửa đồng hồ ${stamp}`;

await test("khách xem trang chủ, tìm không dấu, lọc thể loại", async () => {
  await guest.goto("/"); await guest.getByRole("heading", { level: 1, name: "Chuyến tàu cuối đến ga Mùa Hạ" }).waitFor(); await shot(guest, "trang-chu");
  await guest.getByRole("searchbox").fill("lung rua"); await guest.keyboard.press("Enter"); await guest.waitForURL(/\/kho\?q=/);
  assert.equal(await guest.locator(".bk").count(), 1);
  await guest.goto("/kho"); await guest.getByRole("link", { name: "Hoàn thành" }).click(); await guest.waitForURL(/tinh-trang=xong/);
  await guest.waitForFunction(() => document.querySelectorAll(".bk").length === 1); await see(guest, "Cáo trắng dưới hiên nhà số 7");
});
await test("khách đọc truyện, đổi nền còn nhớ, phím mũi tên sang chương", async () => {
  await guest.goto("/"); await guest.locator(".bk").first().click(); await guest.waitForURL(/\/truyen\//); await guest.getByRole("heading", { name: "Mục lục" }).waitFor(); await guest.waitForTimeout(SHOTS ? 900 : 0); await shot(guest, "trang-truyen");
  await guest.goto("/truyen/chuyen-tau-cuoi-den-ga-mua-ha/1"); await guest.getByRole("button", { name: "Chỉnh chữ và nền" }).click(); await guest.getByRole("button", { name: "Đêm" }).click();
  await guest.reload(); assert.equal(await guest.locator(".rd").getAttribute("data-n"), "dem");
  await guest.keyboard.press("ArrowRight"); await guest.waitForURL(/\/2$/);
});
await test("khách không vào được tủ, bàn viết, quản trị", async () => {
  for (const p of ["/tu", "/viet", "/quan-tri"]) { await guest.goto(p); assert.match(guest.url(), /dang-nhap\?tiep=/); }
  await guest.goto("/dang-nhap?tiep=//evil.example"); assert.equal(await guest.locator('input[name="tiep"]').first().inputValue(), "/");
});
await test("đăng ký, sai mật khẩu, đăng nhập lại", async () => {
  const p = await open(), mail = `moi-${stamp}@vd.vn`;
  await p.goto("/dang-ky"); await p.getByLabel("Tên hiển thị").fill("Người Mới"); await p.getByLabel("Email").fill(mail); await p.getByLabel("Mật khẩu").fill("matkhau-dai"); await p.getByRole("button", { name: "Tạo tài khoản" }).click();
  await p.locator(".nav .me").click(); await p.getByRole("button", { name: "Đăng xuất", exact: true }).click(); await p.getByRole("link", { name: "Đăng nhập" }).click(); await p.waitForURL(/dang-nhap/); await shot(p, "dang-nhap");
  await p.getByLabel("Email").fill(mail); await p.getByLabel("Mật khẩu").fill("sai-be-bet"); await p.getByRole("button", { name: "Đăng nhập", exact: true }).click(); await see(p, "Email hoặc mật khẩu không đúng");
  assert.equal(await p.getByLabel("Email").inputValue(), mail);
  await p.getByLabel("Mật khẩu").fill("matkhau-dai"); await p.getByRole("button", { name: "Đăng nhập", exact: true }).click(); await p.locator(".nav .me").waitFor();
  await p.goto("/tai-khoan"); await p.getByLabel("Tên hiển thị").fill("Tên Khác"); await p.getByRole("button", { name: "Lưu hồ sơ" }).click(); await see(p, "Đã lưu hồ sơ"); await p.getByRole("heading", { level: 1, name: "Tên Khác" }).waitFor(); await shot(p, "tai-khoan");
  await p.getByLabel("Mật khẩu hiện tại").fill("sai-be-bet"); await p.getByLabel("Mật khẩu mới").fill("matkhau-khac"); await p.getByRole("button", { name: "Đổi mật khẩu" }).click(); await see(p, "Mật khẩu hiện tại không đúng");
  await p.getByLabel("Mật khẩu hiện tại").fill("matkhau-dai"); await p.getByLabel("Mật khẩu mới").fill("matkhau-khac"); await p.getByRole("button", { name: "Đổi mật khẩu" }).click(); await see(p, "Đã đổi mật khẩu");
});
await test("độc giả cất truyện, đọc hết chương, tủ nhớ chỗ đang đọc", async () => {
  await demo(reader, "Vào vai độc giả"); await reader.goto("/truyen/chuyen-tau-cuoi-den-ga-mua-ha");
  await reader.getByRole("button", { name: "Cất vào tủ" }).click(); await reader.getByRole("button", { name: "Bỏ khỏi tủ" }).waitFor();
  await reader.goto("/truyen/chuyen-tau-cuoi-den-ga-mua-ha/1"); await shot(reader, "trang-doc-mobile");
  const saved = reader.waitForResponse((r) => r.url().endsWith("/api/doc") && /"percent":100/.test(r.request().postData() ?? ""));
  await reader.evaluate(() => scrollTo(0, document.body.scrollHeight)); assert.equal((await saved).status(), 204);
  await reader.goto("/tu"); await see(reader, "Đang đọc chương 1 trên 2"); await shot(reader, "tu-mobile");
  await reader.goto("/truyen/chuyen-tau-cuoi-den-ga-mua-ha"); await see(reader, "Đã đọc"); await see(reader, "Đọc tiếp chương 2"); await shot(reader, "trang-truyen-mobile");
  await reader.goto("/quan-tri"); assert.equal(new URL(reader.url()).pathname, "/");
});
await test("tác giả tạo truyện, bản nháp tự lưu, rồi đăng", async () => {
  await demo(author, "Vào vai tác giả"); await author.waitForURL(/\/viet$/); await shot(author, "ban-viet");
  await author.getByRole("link", { name: "Truyện mới" }).click(); await author.getByLabel("Tên truyện").fill(title); await author.getByLabel("Giới thiệu").fill("Tiệm chỉ nhận đồng hồ chạy lùi.");
  await author.getByLabel("Bí ẩn").check(); await author.getByRole("radio", { name: "Hải đăng đêm sao" }).check(); await shot(author, "truyen-moi");
  await author.getByRole("button", { name: "Tạo truyện" }).click(); await author.waitForURL(/\/viet\/\d+$/);
  await author.getByLabel("Tên chương mới").fill("Kim giây đi lạc"); await author.getByRole("button", { name: "Thêm chương" }).click(); await author.waitForURL(/\/viet\/\d+\/\d+$/);
  const body = author.getByLabel("Nội dung chương"); await body.fill("Khách đặt đồng hồ lên quầy."); await see(author, "Đã lưu,"); await author.reload(); assert.equal(await body.inputValue(), "Khách đặt đồng hồ lên quầy.");
  await guest.goto(`/kho?q=${stamp}`); assert.equal(await guest.locator(".bk").count(), 0);
  await body.press("Control+End"); await body.pressSequentially("\nNó chạy lùi thật."); await author.getByRole("button", { name: "Đăng chương" }).click(); await author.getByRole("link", { name: "Xem trên web" }).waitFor(); await shot(author, "soan-chuong");
  await guest.reload(); assert.equal(await guest.locator(".bk").count(), 1); await guest.locator(".bk").click(); await guest.getByRole("link", { name: "Đọc chương 1" }).click(); await see(guest, "Nó chạy lùi thật.");
});
await test("chương đã đăng chỉ đổi khi bấm cập nhật, hai tab không ghi đè", async () => {
  const other = await author.context().newPage(); other.setDefaultTimeout(8000); await other.goto(author.url());
  await author.getByLabel("Nội dung chương").fill("Bản sửa một."); await author.waitForTimeout(1800); await guest.reload(); await see(guest, "Nó chạy lùi thật.");
  await author.getByRole("button", { name: "Cập nhật chương" }).click(); await see(author, "Đã lưu,"); await guest.reload(); await see(guest, "Bản sửa một.");
  await other.getByLabel("Nội dung chương").fill("Bản cũ ghi đè."); await other.getByRole("button", { name: "Cập nhật chương" }).click(); await see(other, "vừa được sửa ở tab khác"); await other.close({ runBeforeUnload: false });
});
await test("bình luận, báo cáo, quản trị ẩn", async () => {
  await reader.goto(new URL(guest.url()).pathname); const text = `Đọc cuốn ghê ${stamp} <b>x</b>`;
  await reader.getByLabel("Bình luận của bạn").fill(text); await reader.getByRole("button", { name: "Gửi bình luận" }).click(); await see(reader, text); assert.equal(await reader.getByLabel("Bình luận của bạn").inputValue(), "");
  await author.goto(new URL(guest.url()).pathname); await author.locator(".c1", { hasText: stamp }).getByRole("button", { name: "Báo cáo" }).click(); await see(author, "Đã báo cáo");
  await demo(boss, "Vào vai quản trị"); await boss.waitForURL(/quan-tri/); await shot(boss, "quan-tri"); await boss.getByRole("link", { name: "Bình luận bị báo cáo" }).click(); await see(boss, text); await shot(boss, "quan-tri-binh-luan");
  await boss.locator("li", { hasText: stamp }).getByRole("button", { name: "Ẩn bình luận" }).click(); await boss.getByText(text).waitFor({ state: "detached" });
  await guest.reload(); assert.equal(await guest.getByText(text).count(), 0);
});
await test("cất truyện thì được báo chương mới, chuông hết số khi đã xem", async () => {
  const path = new URL(guest.url()).pathname.replace(/\/1$/, "");
  await reader.goto("/thong-bao"); await shot(reader, "thong-bao-mobile"); await reader.goto(path); await reader.getByRole("button", { name: "Cất vào tủ" }).click(); await reader.getByRole("button", { name: "Bỏ khỏi tủ" }).waitFor();
  await author.goto("/viet"); await author.getByRole("link", { name: title }).click(); await author.getByLabel("Tên chương mới").fill("Kim giờ đi tìm"); await author.getByRole("button", { name: "Thêm chương" }).click(); await author.waitForURL(/\/viet\/\d+\/\d+$/);
  await author.getByLabel("Nội dung chương").fill("Nó tìm cả đêm."); await author.getByRole("button", { name: "Đăng chương" }).click(); await author.getByRole("link", { name: "Xem trên web" }).waitFor();
  await reader.goto("/kho"); await reader.getByRole("link", { name: "Thông báo, 1 tin mới" }).click(); await reader.getByRole("link", { name: /Kim giờ đi tìm/ }).click(); await reader.waitForURL(/\/2$/);
  await reader.goto("/kho"); await reader.getByRole("link", { name: "Thông báo", exact: true }).waitFor();
});
await test("trả lời bình luận, người kia được báo và mở đúng chỗ", async () => {
  await reader.goto(new URL(guest.url()).pathname); await reader.getByLabel("Bình luận của bạn").fill(`Hỏi tác giả ${stamp}`); await reader.getByRole("button", { name: "Gửi bình luận" }).click(); await see(reader, `Hỏi tác giả ${stamp}`);
  await author.goto("/thong-bao"); await author.getByRole("link", { name: new RegExp(`Hỏi tác giả ${stamp}`) }).click(); await author.waitForURL(/#bl-\d+$/);
  const root = author.locator(".cms > .c1", { hasText: `Hỏi tác giả ${stamp}` }); await root.waitFor(); assert.ok(await root.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; }), "bình luận nằm ngoài màn hình");
  await root.getByRole("button", { name: "Trả lời" }).click(); await author.getByLabel("Trả lời của bạn").fill(`Tác giả đáp ${stamp}`); await shot(author, "tra-loi"); await author.getByRole("button", { name: "Gửi trả lời" }).click(); await author.locator(".kids .c1", { hasText: `Tác giả đáp ${stamp}` }).getByText("Tác giả", { exact: true }).waitFor();
  await reader.goto("/thong-bao"); await see(reader, "Vũ Khánh Linh trả lời bạn");
});
await test("thống kê đếm khách, không đếm tác giả, rê chuột ra số", async () => {
  await author.goto("/viet/thong-ke"); await shot(author, "thong-ke"); await author.getByRole("link", { name: title }).click(); await author.waitForURL(/truyen=/); await author.locator(".sb[aria-current]", { hasText: title }).waitFor();
  const seen = Number(await author.locator(".nums dd").first().innerText()); assert.ok(seen >= 2 && seen <= 4, `đếm ra ${seen}`);
  await author.locator(".dc .plot").focus(); await author.keyboard.press("End"); await see(author, `${seen} lượt đọc`);
  await reader.goto("/viet/thong-ke"); assert.equal(new URL(reader.url()).pathname, "/viet");
});
await test("trang tác giả, và tài khoản mẫu không cho đổi mật khẩu", async () => {
  await guest.goto(new URL(guest.url()).pathname.replace(/\/1$/, "")); await guest.locator(".by a").click(); await guest.waitForURL(/\/tac-gia\/\d+$/); await guest.getByRole("heading", { level: 1, name: "Vũ Khánh Linh" }).waitFor(); await shot(guest, "tac-gia"); await guest.goBack(); await guest.getByRole("link", { name: "Đọc chương 1" }).click(); await guest.waitForURL(/\/1$/);
  await reader.goto("/tai-khoan"); await see(reader, "tài khoản mẫu nhiều người dùng chung"); assert.equal(await reader.getByLabel("Mật khẩu mới").count(), 0);
});
await test("quản trị ẩn truyện thì cả trang truyện lẫn trang đọc đều 404", async () => {
  await boss.goto("/quan-tri"); const row = boss.locator(".tb li", { hasText: title }); await row.getByRole("button", { name: "Ẩn truyện" }).click(); await row.getByRole("button", { name: "Ẩn thật" }).click(); await row.getByText("Đang ẩn").waitFor();
  const path = new URL(guest.url()).pathname; for (const p of [path, path.replace(/\/1$/, "")]) assert.equal((await guest.goto(p)).status(), 404);
  await boss.goto("/quan-tri?muc=nguoi-dung"); await see(boss, "Tài khoản của bạn"); await see(boss, "Tài khoản mẫu"); assert.equal(await boss.getByText(/@vd\.vn/).count(), 0); await shot(boss, "quan-tri-nguoi-dung");
});
await test("không trang nào tràn ngang ở 360px", async () => {
  await author.goto("/viet"); const edit = await author.getByRole("link", { name: "Chuyến tàu cuối đến ga Mùa Hạ" }).getAttribute("href");
  await author.goto(edit); const write = await author.getByRole("link", { name: "3. Ga Que Kem" }).getAttribute("href");
  for (const [p, urls] of [[boss, ["/", "/kho", "/tu", "/thong-bao", "/tai-khoan", "/quan-tri", "/quan-tri?muc=nguoi-dung", "/truyen/chuyen-tau-cuoi-den-ga-mua-ha", "/truyen/chuyen-tau-cuoi-den-ga-mua-ha/1"]], [author, ["/viet", "/viet/moi", "/viet/thong-ke", "/viet/thong-ke?ngay=90", "/thong-bao", edit, write]], [guest, ["/dang-nhap", "/dang-ky"]]]) {
    await p.setViewportSize({ width: 360, height: 780 });
    for (const u of urls) { assert.equal((await p.goto(u)).status(), 200, u); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `${u} tràn ${over}px`); const name = { "/": "trang-chu", "/viet/thong-ke": "thong-ke", [edit]: "sua-truyen", [write]: "viet-chuong" }[u]; if (name) await shot(p, `360-${name}`); }
  }
});
await browser.close();
if (problems.length) { console.error("\nLỗi:\n" + problems.join("\n")); process.exit(1); }
console.log("\nTất cả đều đạt");
