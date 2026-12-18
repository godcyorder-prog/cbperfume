// Create an admin login, or update one that already has this username.
//   PowerShell:
//     $env:ADMIN_USERNAME='owner'; $env:ADMIN_PASSWORD='a-strong-password-1'; npm run create-admin
//   Optional: ADMIN_NAME (shown in the panel), ADMIN_EMAIL (needed only for "Forgot password?" emails).
const { connectDB, disconnectDB } = require('../src/db');
const User = require('../src/models/User');
// Email is required in the database; admins made with only a username get a placeholder.
const ADMIN_PLACEHOLDER_DOMAIN = 'admin.local';

async function main() {
  const username = (process.env.ADMIN_USERNAME || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const name = process.env.ADMIN_NAME || 'CB Admin';

  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    console.error('Set ADMIN_USERNAME: 3-30 characters, letters, numbers, dots, dashes or underscores.');
    process.exit(1);
  }
  if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    console.error(`Set ADMIN_PASSWORD: at least 12 characters with a letter and a number (yours has ${password.length} characters).`);
    process.exit(1);
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('ADMIN_EMAIL is not a valid email address. Leave it empty if you don\'t need one.');
    process.exit(1);
  }

  await connectDB();
  let user = await User.findOne({ username }).select('+passwordHash');
  if (!user && email) {
    user = await User.findOne({ email }).select('+passwordHash');
    if (user && user.role !== 'admin') {
      console.error('A customer account already uses that email. Use a different ADMIN_EMAIL, or leave it empty.');
      await disconnectDB();
      process.exit(1);
    }
  }
  const isNew = !user;
  if (!user) user = new User({ name, email: email || `${username}@${ADMIN_PLACEHOLDER_DOMAIN}` });
  else if (email && email !== user.email) {
    if (await User.exists({ email, _id: { $ne: user._id } })) {
      console.error('Another account already uses that email.');
      await disconnectDB();
      process.exit(1);
    }
    user.email = email;
  }
  if (process.env.ADMIN_NAME) user.name = name;
  user.username = username;
  user.role = 'admin';
  await user.setPassword(password);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  console.log(`Admin ${isNew ? 'created' : 'updated'}. Sign in at /admin with username: ${username}`);
  await disconnectDB();
}

main().catch(async (e) => {
  console.error(e.message);
  await disconnectDB();
  process.exit(1);
});
