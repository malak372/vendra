import { Router } from 'express';
import { prisma } from '../lib/prisma';
export const healthRouter=Router();
healthRouter.get('/health',(_req,res)=>res.json({status:'ok',project:'Vendra',service:'backend'}));
healthRouter.get('/db-health',async(_req,res)=>{
 try{await prisma.$queryRaw`SELECT 1`;res.json({status:'ok',database:'reachable'});}
 catch{res.status(503).json({status:'unavailable',database:'unreachable'});}
});
