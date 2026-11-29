#Mầm Finance Planner

Ứng dụng theo dõi thu chi và mục tiêu tiết kiệm, xây dựng bằng Next.js 16 App Router, React, TypeScript, Prisma ORM 7, Better Auth 1.7, Zod 4 và Neon Postgres. Giao diện dùng Tailwind CSS v4, Radix UI/shadcn và Recharts; hỗ trợ desktop, tablet và điện thoại.

## Ảnh giao diện

Ảnh giao diện desktop dùng dữ liệu mẫu; không chứa thông tin đăng nhập hoặc số liệu của tài khoản thật.

| Tổng quan | Giao dịch |
|---|---|
| ![Màn hình tổng quan](./screenshots/overview.png) | ![Màn hình giao dịch](./screenshots/transactions.png) |

| Ngân sách | Mục tiêu |
|---|---|
| ![Màn hình ngân sách và giao dịch định kỳ](./screenshots/budgets.png) | ![Màn hình mục tiêu tiết kiệm](./screenshots/goals.png) |

| Thông tin cá nhân |
|---|
| ![Chỉnh sửa thông tin cá nhân](./screenshots/Profile.png) |

| Đăng nhập | Tạo tài khoản |
|---|---|
| ![Màn hình đăng nhập](./screenshots/login.png) | ![Màn hình đăng ký](./screenshots/register.png) |

## Vercel-Managed Neon database

Database của ứng dụng được tạo qua Vercel-Managed Neon integration. Vercel quản lý kết nối và billing; database bên dưới là Neon Postgres, truy cập qua Prisma 7 và PostgreSQL adapter.

1. Tạo hoặc mở project trên Vercel, sau đó cài [Neon Postgres integration](https://vercel.com/marketplace/neon). Chọn **Create New Neon Account** nếu muốn Vercel quản lý tài nguyên Neon.
2. Kết nối database với project Vercel và chọn môi trường cần dùng (`Development`, `Preview`, `Production`). Integration sẽ thêm `DATABASE_URL` vào môi trường đã chọn.
3. Với database mới, cấu hình `DATABASE_URL` rồi chạy `npm run db:migrate`. Nếu đang dùng database cũ đã tạo từ `db/schema.sql`, chạy lại [`db/schema.sql`](./db/schema.sql) trong Neon SQL Editor để thêm các cột mới, sau đó đánh dấu schema ban đầu đã có và áp dụng migration tiếp theo:

   ```sh
   npx prisma migrate resolve --applied 20261129000000_bootstrap
   npm run db:migrate
   ```

   Sao lưu database trước khi thay đổi schema. Không chạy migration production cho đến khi đã kiểm tra đúng Neon branch.
4. Khi chạy local, sao chép `.env.example` thành `.env` rồi thay placeholder `DATABASE_URL` bằng connection string Neon:

   ```powershell
   Copy-Item .env.example .env
   ```

   Thay placeholder trong `.env` bằng connection string Neon. Tạo secret bằng lệnh dưới đây, rồi đặt **chuỗi được in ra** làm giá trị `BETTER_AUTH_SECRET` trong `.env` (không nhập nguyên văn placeholder):

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

   Thêm URL local vào `.env`:

   ```env
   BETTER_AUTH_URL=http://localhost:3000
   ```

   Để bật đăng nhập GitHub, tạo OAuth App trong GitHub Developer Settings, đặt callback URL là `http://localhost:3000/api/auth/callback/github`, rồi thêm `GITHUB_CLIENT_ID` và `GITHUB_CLIENT_SECRET` vào `.env`. Trên production, dùng callback URL theo domain production.

   File `.env` đã được Git ignore; không đặt connection string hoặc secret thật trong `.env.example` hay biến `NEXT_PUBLIC_*`.

5. Cài dependencies và chạy:

   ```sh
   npm install
   npm run dev
   ```

Để deploy, import repository này vào Vercel, kết nối Neon integration với project và cấu hình `DATABASE_URL`, `BETTER_AUTH_SECRET` (secret ngẫu nhiên tối thiểu 32 ký tự), `BETTER_AUTH_URL` (URL gốc của production), `GITHUB_CLIENT_ID` và `GITHUB_CLIENT_SECRET` trong **Project Settings → Environment Variables**. Preview deployments tự dùng URL preview của Vercel. Sau khi thay đổi environment variables hoặc cập nhật database schema, deploy lại project.

## Lệnh hữu ích

```sh
npm run typecheck
npm run lint
npm test
npm run prisma:generate
npm run db:migrate
npm run build
npm start
```

Tạo dữ liệu mẫu trong local development: đăng ký tài khoản trước, đặt `ALLOW_FINANCE_SEED=true` và `SEED_USER_EMAIL` trong `.env`, sau đó chạy `npm run db:seed`. Script chỉ bổ sung giao dịch để tài khoản đó có ít nhất 30 giao dịch; không chạy trên production.

## Dữ liệu và API

Ứng dụng hỗ trợ đăng ký và đăng nhập bằng email/mật khẩu, tên đăng nhập/mật khẩu hoặc GitHub khi OAuth credentials đã cấu hình. Người dùng mới chọn tên đăng nhập khi đăng ký; tài khoản hiện có có thể đặt tên đăng nhập một lần trong phần thông tin cá nhân. Sau khi đặt, tên đăng nhập không thể thay đổi. Tên đăng nhập dài 3–30 ký tự, gồm chữ cái, chữ số, dấu chấm hoặc dấu gạch dưới và không phân biệt chữ hoa/chữ thường.

Mọi thao tác ghi tài chính dùng Server Actions và Zod 4; DAL `requireUser()` xác thực phiên, còn truy vấn/mutations luôn gắn `userId`. `GET /api/transactions` giữ lại như Route Handler và trả 401 khi chưa đăng nhập. Bộ lọc giao dịch được lưu trên URL và áp dụng phía server. Số dư là tổng thu trừ tổng chi; tiến độ wishlist giới hạn trong 0–100%. Mỗi mục tiêu có hạn chót và gợi ý số tiền cần để dành mỗi tháng. Toast mốc 50%, 75% và 100% được ghi nhận để không lặp lại.

Ngân sách được thiết lập theo danh mục cho từng tháng; dashboard hiển thị mức đã chi và cảnh báo khi chạm 80% hoặc 100% hạn mức. Giao dịch định kỳ (ví dụ lương hoặc tiền trọ) có thể tự tạo giao dịch theo tháng; mỗi mẫu định kỳ chỉ sinh tối đa một giao dịch trong một tháng. Thanh điều hướng desktop tự rút gọn nhãn bằng dấu ba chấm và chuyển sang chế độ chỉ biểu tượng khi bề rộng sidebar không đủ. Biểu đồ chi tiêu donut co giãn theo khung chứa, còn nhãn chú giải được giới hạn để tránh tràn/chồng lên biểu đồ.

## Checklist đề bài

- ✅ Đăng ký/đăng nhập email-mật khẩu, đăng xuất, hồ sơ và dữ liệu riêng theo tài khoản.
- ✅ GitHub OAuth được hỗ trợ; cần cấu hình OAuth client ID/secret để bật nút đăng nhập.
- ✅ CRUD giao dịch với validate phía server, VND nguyên dương và danh mục theo đề.
- ✅ Ngân sách theo danh mục/tháng, cảnh báo mức sử dụng 80% và 100%.
- ✅ Giao dịch định kỳ có thể tự sinh theo tháng và chống sinh trùng.
- ✅ CRUD wishlist, tiến độ giới hạn 0–100%, hạn chót và gợi ý tiết kiệm theo tháng.
- ✅ Dashboard số dư, biểu đồ Recharts và bảng dữ liệu hỗ trợ trình đọc màn hình.
- ✅ Giao diện responsive với nhãn sidebar tự rút gọn và biểu đồ chi tiêu co giãn.
- ✅ Bộ lọc thời gian/danh mục/loại trên URL, thực hiện phía server.
- ✅ Thông báo mốc tiết kiệm 50%/75%/100%, có kiểm thử hàm thuần.
- ✅ Tính năng mở rộng: mục tiêu tiết kiệm có hạn chót và số tiền cần để dành hàng tháng.
- ✅ Prisma 7, Neon PostgreSQL, Better Auth, Zod 4, Tailwind v4, Radix/shadcn, next-themes.
- ✅ Unit tests, component test và GitHub Actions CI cho lint/typecheck/test/build.
- ✅ `.env.example`, `AGENTS.md` có luật dự án và `AI_LOG.md`.
- ✅ Ảnh màn hình tổng quan, giao dịch, ngân sách, mục tiêu, đăng nhập và đăng ký đã được thêm trong [`screenshots/`](./screenshots/).
- ✅ Link production Vercel và tài khoản demo cần được chủ dự án cung cấp/cấu hình.
- ✅ Các tag `fp1`, `fp2`, `fp3`, `v1.0` đã được bổ sung đầy đủ.

**Giới hạn hiện biết:** xác minh email và đặt lại mật khẩu qua email chưa bật; đăng nhập GitHub chỉ hoạt động sau khi khai báo OAuth credentials; migration cần được chạy trên đúng Neon branch sau khi sao lưu.
