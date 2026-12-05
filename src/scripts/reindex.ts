import 'dotenv/config';
import { indexStoreProducts } from '../lib/search';
import {prisma} from '../lib/prisma';
const storeId=process.argv[2]?Number(process.argv[2]):undefined;
if(storeId!==undefined&&(!Number.isInteger(storeId)||storeId<1))throw new Error('Usage: npm run search:reindex -- [store_id]');
// Uses ID keyset scanning, not offset; re-run after catalog writes in development.
const result=await indexStoreProducts(storeId,10000000);
console.log(JSON.stringify(result));
await prisma.$disconnect();
