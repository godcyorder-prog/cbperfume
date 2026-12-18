// Loads CB Perfume's 15 products (with photos) into MongoDB.
// Safe to re-run: existing products (matched by slug) are left untouched unless you pass --reset.
//   npm run seed            add any missing products
//   npm run seed -- --reset delete all products and their photos, then re-create them
const fs = require('fs');
const path = require('path');
const { connectDB, disconnectDB, mongoose } = require('../src/db');
const Product = require('../src/models/Product');
const { saveImage } = require('../src/lib/media');

const START_STOCK = Number(process.env.SEED_STOCK || 25);
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function main() {
  await connectDB();
  const reset = process.argv.includes('--reset');
  if (reset) {
    await Product.deleteMany({});
    await mongoose.connection.db.collection('media.files').deleteMany({});
    await mongoose.connection.db.collection('media.chunks').deleteMany({});
    console.log('Cleared products and media.');
  }
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'seed', 'products.json'), 'utf8'));
  let created = 0;
  for (const [i, p] of data.entries()) {
    const slug = slugify(p.name);
    if (await Product.exists({ slug })) continue;
    const imgPath = path.join(__dirname, '..', 'seed', 'images', `${slug}.webp`);
    const images = [];
    if (fs.existsSync(imgPath)) images.push((await saveImage(fs.readFileSync(imgPath), `${slug}.webp`)).url);
    await Product.create({
      slug,
      name: p.name,
      family: p.family,
      character: p.character,
      notes: p.notes,
      description: p.description,
      images,
      isLatest: !!p.isLatest,
      sortOrder: i,
      reviewCount: 24,
      // Price from cbperfume.in (100 ml). Add a 50 ml size in the admin panel once its price is confirmed.
      variants: [{ size: '100 ml', sku: `CB-${slug.toUpperCase()}-100`, price: 1899, mrp: 2400, stock: START_STOCK }],
    });
    created++;
  }
  console.log(`Seed complete: ${created} product(s) created, ${data.length - created} already existed.`);
  await disconnectDB();
}

main().catch(async (e) => {
  console.error(e);
  await disconnectDB();
  process.exit(1);
});
