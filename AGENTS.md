<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Luật dự án

- Dùng Next.js 16 App Router và TypeScript; đọc hướng dẫn trong `node_modules/next/dist/docs/` trước khi thay đổi API của Next.js.
- Dùng Prisma ORM 7 với PostgreSQL adapter cho dữ liệu; không thêm truy vấn qua client database khác.
- Mọi thao tác ghi tài chính phải qua Server Action, kiểm tra đầu vào bằng Zod phía server và dùng DAL `requireUser()` để xác thực.
- Mọi truy vấn/sửa/xoá dữ liệu tài chính phải giới hạn theo `userId`; không tin `userId` gửi từ client.
- Tiền VND lưu dưới dạng giá trị nguyên; kiểm tra số an toàn trước khi ghi.
- Giữ secrets trong `.env`; chỉ cập nhật placeholder trong `.env.example`, không đưa credentials thật vào Git hoặc log.
- Chạy lint, typecheck, unit/component tests và production build trước khi hoàn tất thay đổi.
