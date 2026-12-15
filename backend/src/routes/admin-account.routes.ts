import type { RequestHandler, Router } from 'express';
import type { createAdminAccountActions } from '../lib/admin-accounts';
import { bigId, HttpError, integer, json, requiredString } from '../lib/http';
import type { log } from '../lib/logger';
import type { Identity } from '../lib/sessions';

function accountId(value: unknown) {
  const id = typeof value === 'number' && Number.isSafeInteger(value) ? String(value) : value;
  return bigId(id, 'user ID').toString();
}

// Registered after the router's platform administrator authorization.
export function registerAdminAccountActions(
  router: Router,
  actions: ReturnType<typeof createAdminAccountActions>,
  writeGate: RequestHandler,
  audit: typeof log,
) {
  router.post('/admin/users', writeGate, async (req, res) => {
    const email = requiredString(req.body?.email, 'email', 190).toLowerCase();
    const { password, role } = req.body ?? {};
    if (email.length > 190 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Invalid email');
    if (typeof password !== 'string' || password.length < 10 || Buffer.byteLength(password) > 72 ||
        password !== password.trim() || password.includes('\0')) {
      throw new HttpError(400, 'Password must be at least 10 characters and at most 72 UTF-8 bytes, with no surrounding whitespace');
    }
    if (role !== 'customer' && role !== 'merchant') throw new HttpError(400, 'Select a customer or merchant role');
    const id = await actions.create(email, password, role);
    const { id: actorId } = res.locals.identity as Identity;
    audit('info', 'admin_account_created', { actorId, userId: id, role });
    json(res, { id, email, role }, 201);
  });

  router.patch('/admin/users/:id', writeGate, async (req, res) => {
    const userId = accountId(req.params.id);
    const active = req.body?.isActive;
    if (typeof active !== 'boolean') throw new HttpError(400, 'isActive must be boolean');
    const { id: actorId } = res.locals.identity as Identity;
    const changed = await actions.setActive(actorId, userId, active);
    audit('info', 'admin_account_status', { actorId, userId, isActive: active, changed });
    json(res, { ok: true, changed });
  });

  router.post('/admin/merchant-assignments', writeGate, async (req, res) => {
    const userId = accountId(req.body?.userId);
    const storeId = integer(req.body?.storeId, 'store ID', 1, 4_294_967_295);
    const tenantId = await actions.assign(userId, storeId);
    const { id: actorId } = res.locals.identity as Identity;
    audit('info', 'admin_merchant_assigned', { actorId, userId, storeId, tenantId });
    json(res, { ok: true, userId, storeId, tenantId }, 201);
  });

  router.delete('/admin/merchant-assignments/:userId/:storeId', writeGate, async (req, res) => {
    const userId = accountId(req.params.userId);
    const storeId = integer(req.params.storeId, 'store ID', 1, 4_294_967_295);
    await actions.removeAssignment(userId, storeId);
    const { id: actorId } = res.locals.identity as Identity;
    audit('info', 'admin_merchant_assignment_removed', { actorId, userId, storeId });
    json(res, { ok: true });
  });
}
