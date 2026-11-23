import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
export function log(level:'info'|'warn'|'error',event:string,data:Record<string,unknown>={}) {
 const line=JSON.stringify({timestamp:new Date().toISOString(),service:'vendra-backend',level,event,...data});
 console.log(line);
 if(process.env.LOG_FILE) { try {mkdirSync(dirname(process.env.LOG_FILE),{recursive:true});appendFileSync(process.env.LOG_FILE,line+'\n');} catch { console.error('Could not write LOG_FILE'); } }
}
