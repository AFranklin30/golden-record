'use strict';

require('dotenv').config();
process.env.PORT = '0';

const express = require('express');
const request = require('supertest');
const app = require('../../index');
const logger = require('../../src/lib/logger');

describe('Express global error handler (S3-04)', () => {
  let errorSpy;

  beforeEach(() => {
    errorSpy = jest.spyOn(logger, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  function buildThrowingApp() {
    const testApp = express();
    testApp.use(express.json());
    testApp.post('/boom', () => {
      throw new Error('secret database password leaked');
    });
    testApp.get('/boom-async', async () => {
      throw new Error('async secret failure');
    });
    testApp.get('/client-error', () => {
      const err = new Error('malformed input details');
      err.status = 400;
      throw err;
    });
    testApp.use(app.errorHandler);
    return testApp;
  }

  test('returns 500 JSON { error: "internal_error" } with no stack trace or message on throw', async () => {
    const testApp = buildThrowingApp();
    const res = await request(testApp)
      .post('/boom')
      .send({ email: 'customer@example.com', name: 'Jane Doe' });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'internal_error' });
    expect(res.text).not.toContain('secret database password leaked');
    expect(res.text).not.toContain('Error:');
    expect(res.text).not.toContain('errorHandler.test.js');

    expect(errorSpy).toHaveBeenCalledTimes(1);
    const [msg, meta] = errorSpy.mock.calls[0];
    expect(msg).toBe('unhandled request error');
    expect(meta).toMatchObject({ method: 'POST', path: '/boom', status: 500 });
    expect(JSON.stringify(meta)).not.toContain('customer@example.com');
    expect(JSON.stringify(meta)).not.toContain('Jane Doe');
  });

  test('returns 500 JSON on rejected async route without stack trace', async () => {
    const testApp = buildThrowingApp();
    const res = await request(testApp).get('/boom-async');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'internal_error' });
    expect(res.text).not.toContain('async secret failure');
    expect(res.text).not.toContain('errorHandler.test.js');
  });

  test('preserves error status below 500 while returning clean JSON', async () => {
    const testApp = buildThrowingApp();
    const res = await request(testApp).get('/client-error');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'internal_error' });
    expect(res.text).not.toContain('malformed input details');
  });

  test('index.js catches malformed JSON via mounted error handler with clean JSON', async () => {
    const res = await request(app)
      .post('/v1/dashboard/session')
      .set('Content-Type', 'application/json')
      .send('{not valid json');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'internal_error' });
    expect(res.text).not.toContain('SyntaxError');
  });

  test('delegates to next(err) when headers are already sent', () => {
    const err = new Error('late failure');
    const next = jest.fn();
    const res = { headersSent: true, status: jest.fn(), json: jest.fn() };

    app.errorHandler(err, { method: 'GET', path: '/stream' }, res, next);

    expect(next).toHaveBeenCalledWith(err);
    expect(res.status).not.toHaveBeenCalled();
  });
});
