import { Router } from 'express';
import { statsScopeSchema } from '@pzw/shared';
import { requireReady } from '../../middleware/change.js';
import { readStats } from './state.js';

export function statsRouter(ready: () => boolean) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (req, res) => {
    const scope = statsScopeSchema.default('season').safeParse(req.query.scope);
    if (scope.success) res.json(await readStats(scope.data));
    else res.status(400).json({ error: 'invalid_scope' });
  });

  return router;
}
