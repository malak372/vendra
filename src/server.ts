import 'dotenv/config';
import { app } from './app';
import { prisma } from './lib/prisma';
import { closeRedis } from './lib/redis';
import { closeAuthDb } from './lib/auth-db';
const port=Number(process.env.PORT||4000);
if(!Number.isSafeInteger(port)||port<1||port>65535)throw new Error('Invalid PORT');
const server=app.listen(port,()=>console.log(`Vendra backend listening on http://localhost:${port}`));
async function stop(){server.close();await Promise.allSettled([prisma.$disconnect(),closeRedis(),closeAuthDb()]);process.exit(0);}
process.once('SIGINT',()=>{void stop();});process.once('SIGTERM',()=>{void stop();});
