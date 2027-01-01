import { BillingService } from './billing.service';

describe('operator alerts', () => {
  const make = (env: Record<string, string | undefined>, prisma: Record<string, unknown> = {}) => {
    const mail = { send: jest.fn().mockResolvedValue(undefined) };
    const notifications = { notifyRoles: jest.fn().mockResolvedValue(undefined) };
    const db = { company: { findUnique: jest.fn().mockResolvedValue({ name: 'Acme <b>Ltd</b>' }) }, ...prisma };
    const service = new BillingService(db as never, { get: (k: string) => env[k] } as never, { invalidate: jest.fn() } as never, notifications as never, mail as never);
    return { service, mail, notifications, db };
  };

  it('emails OPS_ALERT_EMAIL with the company name escaped', async () => {
    const { service, mail } = make({ OPS_ALERT_EMAIL: 'ops@example.com', SUPPORT_EMAIL: 'support@example.com' });
    await service.alertOperator('c1', 'Payment failed', 'Renewal did not go through.');
    expect(mail.send).toHaveBeenCalledTimes(1);
    const [to, subject, html] = mail.send.mock.calls[0];
    expect(to).toBe('ops@example.com');
    expect(subject).toBe('[JantaHR] Payment failed: Acme <b>Ltd</b>');
    expect(html).toContain('Acme &lt;b&gt;Ltd&lt;/b&gt;');
  });

  it('falls back to SUPPORT_EMAIL, and stays quiet with no address', async () => {
    const a = make({ SUPPORT_EMAIL: 'support@example.com' });
    await a.service.alertOperator(null, 'X', 'y');
    expect(a.mail.send.mock.calls[0][0]).toBe('support@example.com');
    const b = make({});
    await b.service.alertOperator('c1', 'X', 'y');
    expect(b.mail.send).not.toHaveBeenCalled();
  });

  it('never throws when sending fails', async () => {
    const { service, mail } = make({ SUPPORT_EMAIL: 's@example.com' });
    mail.send.mockRejectedValue(new Error('smtp down'));
    await expect(service.alertOperator('c1', 'X', 'y')).resolves.toBeUndefined();
  });

  it('the daily sweep tells the operator about trials ending in 3 days and trials that ended', async () => {
    const prev = process.env.EDITION;
    process.env.EDITION = 'cloud';
    try {
      const now = new Date('2026-12-14T00:00:00Z');
      const subscription = {
        findMany: jest.fn()
          .mockResolvedValueOnce([{ companyId: 'old' }]) // trials already over
          .mockResolvedValueOnce([{ companyId: 'soon', trialEndsAt: new Date('2026-12-17T00:00:00Z') }])
          .mockResolvedValueOnce([{ companyId: 'tomorrow', trialEndsAt: new Date('2026-12-14T12:00:00Z') }])
          .mockResolvedValueOnce([]), // plans bought during a trial whose first charge is due
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      };
      const { service, mail, notifications } = make({ SUPPORT_EMAIL: 's@example.com' }, { subscription });
      await service.sweep(now);
      const subjects = mail.send.mock.calls.map((c) => c[1]);
      expect(subjects).toEqual(expect.arrayContaining([expect.stringContaining('Free trial ended'), expect.stringContaining('Free trial ends in 3 days')]));
      // the company's own owner hears about it too, not only the operator
      const titles = notifications.notifyRoles.mock.calls.map((c) => c[2].title);
      expect(titles).toEqual(expect.arrayContaining(['Your free trial has ended', 'Your trial ends in 3 days', 'Your trial ends tomorrow']));
    } finally {
      if (prev === undefined) delete process.env.EDITION; else process.env.EDITION = prev;
    }
  });
});
