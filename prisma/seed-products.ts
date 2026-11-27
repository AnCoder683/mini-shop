import { prisma } from "../src/db";

// Seed ~10.000 sản phẩm giả để đo tốc độ query ở việc 2.3 (index).
// Chỉ chạy trên DB dev: npm run seed:products (lệnh này nạp .env, không phải .env.test)

const TOTAL = 10_000;
// Gửi từng lô 1.000 dòng. Một câu INSERT có giới hạn số tham số (~65.000),
// 10.000 dòng × 6 cột = 60.000 → sát giới hạn, nên chia nhỏ cho chắc
const BATCH_SIZE = 1_000;

const CATEGORIES = ["Trà", "Cà phê", "Bánh", "Nước ép", "Sữa chua"];
const FLAVORS = ["đào", "sen", "sữa", "chanh", "dâu", "xoài", "cam"];

// Dữ liệu sinh theo công thức cố định (không random): chạy lại ra y hệt → đo trước/sau so sánh được
function buildProduct(i: number) {
  const category = CATEGORIES[i % CATEGORIES.length];
  const flavor = FLAVORS[i % FLAVORS.length];
  return {
    // SEED-00001 … SEED-10000. Viết hoa sẵn, giống quy ước sku của app
    sku: `SEED-${String(i).padStart(5, "0")}`,
    name: `${category} ${flavor} ${i}`,
    // 10.000đ … 500.000đ, bước 1.000đ → nhiều SP trùng giá (để thấy vai trò khoá phụ id)
    price: 10_000 + ((i * 7919) % 491) * 1_000,
    stock: (i * 31) % 200,
    // Cứ 10 SP thì 1 SP ẩn → khoảng 10% isActive = false
    isActive: i % 10 !== 0,
  };
}

async function main() {
  let inserted = 0;

  for (let start = 1; start <= TOTAL; start += BATCH_SIZE) {
    const batch = [];
    for (let i = start; i < start + BATCH_SIZE && i <= TOTAL; i++) {
      batch.push(buildProduct(i));
    }
    // skipDuplicates: sku đã có thì bỏ qua (ON CONFLICT DO NOTHING) → chạy lại không lỗi, không trùng
    const result = await prisma.product.createMany({ data: batch, skipDuplicates: true });
    inserted += result.count;
  }

  const seedTotal = await prisma.product.count({ where: { sku: { startsWith: "SEED-" } } });
  const seedHidden = await prisma.product.count({
    where: { sku: { startsWith: "SEED-" }, isActive: false },
  });
  console.log(`Inserted this run: ${inserted}`);
  console.log(`SEED products in DB: ${seedTotal} (hidden: ${seedHidden})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
