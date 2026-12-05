import { createClient } from 'redis';
const client = createClient({ url:process.env.REDIS_URL || 'redis://127.0.0.1:6379' });
client.on('error', error => console.error(JSON.stringify({level:'error',service:'redis',message:String(error)})));
let connecting: Promise<unknown> | undefined;
export async function redis() {
  if (!client.isOpen) { connecting ??= client.connect().catch(error => {connecting=undefined;throw error;}); await connecting; }
  return client;
}
export async function closeRedis() { if (client.isOpen) await client.quit(); }
