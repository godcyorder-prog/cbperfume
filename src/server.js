const config = require('./config');
const { connectDB, disconnectDB } = require('./db');
const { createApp } = require('./app');
const { expirePendingOrders } = require('./lib/orders');

async function main() {
  await connectDB();
  console.log('[db] connected');

  const app = createApp();
  const server = app.listen(config.port, () => console.log(`[web] CB Perfume running on ${config.siteUrl} (port ${config.port})`));

  // Cancel unpaid orders every 5 minutes.
  const timer = setInterval(() => expirePendingOrders().catch((e) => console.error('[expire]', e.message)), 5 * 60 * 1000);

  const shutdown = async (sig) => {
    console.log(`[web] ${sig} received, shutting down`);
    clearInterval(timer);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((e) => {
  console.error('[fatal]', e.message);
  process.exit(1);
});
