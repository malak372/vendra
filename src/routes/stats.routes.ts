import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { json } from '../lib/http';
export const statsRouter=Router();
statsRouter.get('/stats',async(_req,res)=>{
 const [stores,products,customers]=await Promise.all([prisma.stores.count(),prisma.products.count({where:{is_active:true}}),prisma.customers.count()]);
 json(res,{stores,products,customers});
});
