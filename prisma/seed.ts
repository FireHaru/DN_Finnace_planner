import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("Thiếu DATABASE_URL để chạy seed.");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function seedTransactions() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Không cho phép chạy seed trên production.");
  }
  if (process.env.ALLOW_FINANCE_SEED !== "true") {
    throw new Error("Đặt ALLOW_FINANCE_SEED=true để xác nhận chạy seed dữ liệu.");
  }

  const email = process.env.SEED_USER_EMAIL?.trim();
  if (!email) throw new Error("Thiếu SEED_USER_EMAIL để xác định tài khoản nhận dữ liệu mẫu.");

  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) throw new Error("Không tìm thấy tài khoản seed.");

  const existingCount = await prisma.transaction.count({ where: { userId: user.id } });
  const categories = ["FOOD", "TRANSPORT", "ENTERTAINMENT", "SHOPPING", "BILLS", "SALARY", "INVESTMENT", "OTHER"];
  const today = new Date();
  const transactions = Array.from({ length: Math.max(30 - existingCount, 0) }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (index % 30));
    const income = index % 4 === 0;
    return {
      userId: user.id,
      type: income ? "INCOME" : "EXPENSE",
      amount: income ? 8_000_000 + index * 75_000 : 25_000 + index * 9_000,
      description: income ? `Thu nhập mẫu ${existingCount + index + 1}` : `Chi tiêu mẫu ${existingCount + index + 1}`,
      category: income ? "SALARY" : categories[index % categories.length],
      date: new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())),
    };
  });

  if (transactions.length) await prisma.transaction.createMany({ data: transactions });
  console.log(`Đã bảo đảm tài khoản có ít nhất 30 giao dịch mẫu (${existingCount + transactions.length} hiện có).`);
}

seedTransactions().finally(() => prisma.$disconnect());
