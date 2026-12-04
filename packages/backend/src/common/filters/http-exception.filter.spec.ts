import { ArgumentsHost, NotFoundException } from '@nestjs/common';
import { AllExceptionsFilter } from './http-exception.filter';

// Error bodies must never repeat the request URL, or anyone could make the domain display their own text.
function run(exception: unknown, url: string) {
  let sent: Record<string, unknown> = {};
  const res = { status: () => res, json: (b: Record<string, unknown>) => { sent = b; return res; } };
  const host = { switchToHttp: () => ({ getResponse: () => res, getRequest: () => ({ method: 'GET', url }) }) } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return sent;
}

describe('AllExceptionsFilter', () => {
  const bait = '/api/Your%20account%20is%20locked%20call%20+1-800-555-0100';

  it('replaces the router 404 message and leaves out the path', () => {
    const body = run(new NotFoundException(`Cannot GET ${bait}`), bait);
    expect(body.message).toBe('There is no API endpoint at this address.');
    expect(body).not.toHaveProperty('path');
    expect(JSON.stringify(body)).not.toContain('555-0100');
  });

  it('answers body-parser errors with their own 4xx status, not 500', () => {
    const tooLarge = Object.assign(new Error('request entity too large'), { status: 413, statusCode: 413, expose: true, type: 'entity.too.large' });
    expect(run(tooLarge, '/api/leave/types')).toMatchObject({ statusCode: 413, error: 'Payload Too Large' });
    const malformed = Object.assign(new SyntaxError('Unexpected token'), { status: 400, statusCode: 400, expose: true, type: 'entity.parse.failed' });
    expect(run(malformed, '/api/leave/types')).toMatchObject({ statusCode: 400, error: 'Bad Request', message: 'The request could not be read.' });
    // a server-side failure that merely has a status stays a 500
    expect(run(Object.assign(new Error('boom'), { status: 502, expose: false }), '/api/x').statusCode).toBe(500);
  });

  it('keeps messages the app wrote itself', () => {
    expect(run(new NotFoundException('Employee not found'), '/api/employees/x').message).toBe('Employee not found');
  });
});
