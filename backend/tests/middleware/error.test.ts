import { it, expect, vi } from 'vitest';
import type { Request, Response } from 'express';
import { handleError } from '../../src/middleware/error.js';

it('it should mask server errors and delegate failures after headers are sent', () => {
  const res = { headersSent: false, status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  const error = new Error('private');
  handleError(error, {} as Request, res as unknown as Response, next);
  expect(res.status).toHaveBeenCalledWith(500);
  expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' });
  res.headersSent = true;
  handleError(error, {} as Request, res as unknown as Response, next);
  expect(next).toHaveBeenCalledWith(error);
  expect(res.json).toHaveBeenCalledTimes(1);
});
