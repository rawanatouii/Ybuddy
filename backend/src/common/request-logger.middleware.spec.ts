import { RequestLoggerMiddleware } from './request-logger.middleware';

describe('RequestLoggerMiddleware', () => {
  const run = (statusCode: number) => {
    const middleware = new RequestLoggerMiddleware();
    const logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
    (middleware as any).logger = logger;
    let finish: () => void = () => undefined;
    const req = {
      method: 'POST',
      originalUrl: '/api/auth/login?token=secret-url',
      ip: '127.0.0.1',
      body: { password: 'secret-corps' },
    };
    const next = jest.fn();
    middleware.use(req, { statusCode, on: (_event: string, cb: () => void) => (finish = cb) }, next);
    finish();
    expect(next).toHaveBeenCalledTimes(1);
    return logger;
  };

  it('ne journalise ni le corps ni les paramètres d\'URL', () => {
    const line = run(200).log.mock.calls[0][0];
    expect(line).toContain('POST /api/auth/login 200');
    expect(line).not.toContain('secret');
  });

  it('élève le niveau pour les refus et les erreurs', () => {
    expect(run(401).warn).toHaveBeenCalledTimes(1);
    expect(run(500).error).toHaveBeenCalledTimes(1);
  });
});
