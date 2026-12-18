// Adds demo customers, orders and messages so you can try the admin panel.
// Everything it adds is marked as demo and can be removed again:
//   npm run demo           add demo data (removes any older demo data first)
//   npm run demo -- --remove   remove all demo data
// Demo customers use @demo.cbperfume.test emails and cannot log in.
// Demo orders are numbered CB-DEMO-…  Products and stock are not changed.
const crypto = require('crypto');
const { connectDB, disconnectDB } = require('../src/db');
const Product = require('../src/models/Product');
const Order = require('../src/models/Order');
const User = require('../src/models/User');
const Message = require('../src/models/Message');

const DOMAIN = '@demo.cbperfume.test';
const PREFIX = 'CB-DEMO-';

const PEOPLE = [
  ['Meera Nair', 'Kozhikode'], ['Arjun Menon', 'Kochi'], ['Sara Thomas', 'Thrissur'], ['Rahul Das', 'Kannur'],
  ['Fathima Rasheed', 'Malappuram'], ['Vivek Pillai', 'Thiruvananthapuram'], ['Anjali Krishnan', 'Kollam'],
  ['Nikhil Varma', 'Palakkad'], ['Ayesha Basheer', 'Kozhikode'], ['Joel Mathew', 'Kottayam'],
  ['Divya Suresh', 'Bengaluru'], ['Hari Prasad', 'Chennai'],
];
const MESSAGES = [
  ['Do you ship to Dubai? I would like to send Influence to my brother.', 'new'],
  ['Is there a sample size of Moonlit before I buy the 100 ml?', 'new'],
  ['My order arrived beautifully packed, thank you!', 'read'],
  ['Can I get a gift note added to my order?', 'replied'],
];
// [days ago, status] for each order, spread over the last ~2 months
const ORDERS = [
  [0, 'paid'], [0, 'paid'], [1, 'processing'], [1, 'paid'], [2, 'processing'], [3, 'shipped'], [4, 'shipped'],
  [5, 'delivered'], [6, 'delivered'], [8, 'delivered'], [10, 'cancelled'], [12, 'delivered'], [15, 'shipped'],
  [18, 'delivered'], [21, 'refunded'], [25, 'delivered'], [30, 'delivered'], [34, 'delivered'], [40, 'needs_attention'],
  [45, 'delivered'], [52, 'delivered'], [60, 'delivered'],
];

const daysAgo = (d, hour) => {
  const t = new Date();
  t.setDate(t.getDate() - d);
  t.setHours(hour, (hour * 7) % 60, 0, 0);
  return t > new Date() ? new Date(Date.now() - 60000) : t;
};

async function removeDemo() {
  const rx = new RegExp(DOMAIN.replace(/\./g, '\\.') + '$');
  const [o, u, m] = await Promise.all([
    Order.deleteMany({ number: { $regex: '^' + PREFIX } }),
    User.deleteMany({ email: rx, role: 'customer' }),
    Message.deleteMany({ email: rx }),
  ]);
  return { orders: o.deletedCount, customers: u.deletedCount, messages: m.deletedCount };
}

async function main() {
  await connectDB();
  const removed = await removeDemo();
  if (process.argv.includes('--remove')) {
    console.log(`Demo data removed: ${removed.customers} customers, ${removed.orders} orders, ${removed.messages} messages.`);
    return;
  }
  const products = await Product.find({ isActive: true });
  if (!products.length) throw new Error('No products found. Run `npm run seed` first.');

  // Unusable password: demo customers can never sign in.
  const passwordHash = '$2a$10$' + crypto.randomBytes(40).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 53);
  const customers = await User.insertMany(
    PEOPLE.map(([name, city], i) => {
      const first = name.split(' ')[0].toLowerCase();
      return {
        name,
        email: first + DOMAIN,
        phone: '98' + String(46000000 + i * 731).padStart(8, '0'),
        passwordHash,
        role: 'customer',
        address: { name, phone: '98' + String(46000000 + i * 731).padStart(8, '0'), line1: `${12 + i} Rose Garden Lane`, city, state: ['Bengaluru'].includes(city) ? 'Karnataka' : city === 'Chennai' ? 'Tamil Nadu' : 'Kerala', pincode: String(673001 + i * 17) },
        blocked: i === PEOPLE.length - 1,
        createdAt: daysAgo(70 - i * 6, 11),
        lastLoginAt: i % 3 ? daysAgo(i, 20) : undefined,
      };
    })
  );

  const orders = ORDERS.map(([d, status], i) => {
    const c = customers[i % customers.length];
    const lines = [products[(i * 5) % products.length], ...(i % 3 === 0 ? [products[(i * 5 + 3) % products.length]] : [])];
    const items = lines.map((p, j) => {
      const v = p.variants[(i + j) % p.variants.length];
      const qty = 1 + ((i + j) % 4 === 0 ? 1 : 0);
      return { product: p._id, variant: v._id, name: p.name, size: v.size, image: p.images[0], unitPrice: v.price, qty, lineTotal: v.price * qty };
    });
    const subtotal = items.reduce((s, x) => s + x.lineTotal, 0);
    const shipping = subtotal >= 500 ? 0 : 60;
    const at = daysAgo(d, 9 + ((i * 3) % 13));
    const n = String(at.getFullYear()) + String(at.getMonth() + 1).padStart(2, '0') + String(at.getDate()).padStart(2, '0');
    return {
      number: `${PREFIX}${n}-${String(100 + i)}`,
      user: c._id,
      email: c.email,
      items,
      subtotal,
      shipping,
      total: subtotal + shipping,
      address: c.address,
      status,
      payment: { provider: 'razorpay', paidAt: at, method: ['upi', 'card', 'netbanking'][i % 3] },
      tracking: ['shipped', 'delivered'].includes(status) ? { carrier: 'Delhivery', number: 'DEMO' + (7700100 + i) } : undefined,
      history: [{ status: 'paid', at, note: 'Demo order' }],
      createdAt: at,
      updatedAt: at,
    };
  });
  await Order.insertMany(orders);

  await Message.insertMany(
    MESSAGES.map(([message, status], i) => ({ name: PEOPLE[i][0], email: PEOPLE[i][0].split(' ')[0].toLowerCase() + DOMAIN, message, status, createdAt: daysAgo(i * 2, 15) }))
  );

  console.log(`Demo data added: ${customers.length} customers, ${orders.length} orders, ${MESSAGES.length} messages.`);
  console.log('Remove it any time with: npm run demo -- --remove');
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
