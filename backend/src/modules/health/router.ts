import { Router } from 'express';
import { healthSchema } from '@pzw/shared';

export function healthRouter(isReady: () => boolean) {
  const router = Router();

  router.all('/health', (req, res) => {
    if (req.method !== 'GET') {
      res.set('Allow', 'GET').status(405).json({ error: 'Method not allowed' });
      return;
    }
    const body = healthSchema.parse({ ready: isReady() });
    res.status(body.ready ? 200 : 503).json(body);
  });

  return router;
}
