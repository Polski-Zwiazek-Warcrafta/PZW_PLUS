import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { handleError } from '../../src/middleware/error.js';

const logError = vi.hoisted(() => vi.fn());

vi.mock('../../src/log.js', () => ({ logError }));

const req = { method: 'POST', originalUrl: '/api/auth/login?private=1' } as Request;

beforeEach(() => logError.mockReset());

it('it should mask and save server errors and delegate failures after headers are sent', () => {
  const res = { headersSent: false, status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  const error = new Error('private');
  handleError(error, req, res as unknown as Response, next);
  expect(res.status).toHaveBeenCalledWith(500);
  expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' });
  // The query string may hold anything, so it is not saved.
  expect(logError).toHaveBeenCalledWith('api', error, { method: 'POST', path: '/api/auth/login' });
  res.headersSent = true;
  handleError(error, req, res as unknown as Response, next);
  expect(next).toHaveBeenCalledWith(error);
  expect(res.json).toHaveBeenCalledTimes(1);
});

it('it should not save mistakes of the sender', () => {
  const res = { headersSent: false, status: vi.fn().mockReturnThis(), json: vi.fn() };
  handleError({ status: 413 }, req, res as unknown as Response, vi.fn());
  expect(res.status).toHaveBeenCalledWith(413);
  expect(logError).not.toHaveBeenCalled();
});
