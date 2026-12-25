import 'dotenv/config';
import { app } from './app';
import { prisma } from './lib/prisma';
import { closeRedis } from './lib/redis';
import { closeAuthDb } from './lib/auth-db';
import { adminReads } from './lib/admin-reads';
import { warmDashboardPool } from './lib/admin-overview';
import { databaseName } from './lib/auth-config';
import { log } from './lib/logger';
const port=Number(process.env.PORT||4000);
if(!Number.isSafeInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
const server=app.listen(port,()=>console.log(`Vendra backend listening on http://localhost:${port}`));
// Only the full dataset needs a head start. Never hold up the listening socket.
server.once('listening', () => {
  if (!process.env.DATABASE_URL) return;
  try {
    if (databaseName(process.env.DATABASE_URL) !== 'shopdb_full') return;
  } catch {
    log('warn', 'admin_count_prewarm_invalid_target');
    return;
  }
  void adminReads.orderCount('startup')
    .then(state => warmDashboardPool(state.orders_refreshing))
    .catch(() => log('warn', 'admin_startup_prewarm_failed'));
});
async function stop(){server.close();await Promise.allSettled([prisma.$disconnect(),closeRedis(),closeAuthDb()]);process.exit(0);}
process.once('SIGINT',()=>{void stop();});process.once('SIGTERM',()=>{void stop();});
