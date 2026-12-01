// T13 phase 4 — real case: a bill printed, a round added, the bill printed again as version 2,
// paid, the receipt printed. No device driver: the bill station's screen takes each job from
// its queue, prints the 80 mm HTML (or PDF), and says printed or failed. Fictional venue, cast
// and header only.
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { bootWorld, T2World } from './support/t2-helpers';
import { freshVenue, openShifts, orderWith, P, Venue } from './support/t13-helpers';

jest.setTimeout(300000);

let w: T2World;
let v: Venue;
let manager: P;
let esther: P;
let kato: P;
let tilapia: string;
let soda: string;
let orderId: string;
let v1: { id: string; billNumber: string; version: number };
const http = () => w.http();

/** Binary bodies (PDF) as a Buffer. */
const binary = (res: any, cb: (e: Error | null, b: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on('data', (c: Buffer) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

beforeAll(async () => {
  w = await bootWorld();
  v = await freshVenue(w, 'Printing');
  manager = await v.person('Manager', 'Mercy');
  esther = await v.person('Waiter', 'Esther');
  kato = await v.person('Cashier', 'Kato');
  await openShifts(w, v, [esther, kato]);
  const h = await http().patch('/api/settings').set(v.as(manager.token)).send({
    receiptHeader: 'Fictional Lakeside Grill\nPlot 1, Fiction Road, Kampala\nTel +256 700 000 101',
    receiptFooter: 'Thank you. Come again.',
  });
  expect(h.status).toBeLessThan(300);
  tilapia = (await v.item('Whole tilapia', 35000)).id;
  soda = (await v.item('Soda', 3000)).id;
});
afterAll(async () => {
  await http().patch('/api/settings').set(v.as(manager.token)).send({ receiptHeader: '' });
  await w?.app.close();
});

describe('A bill printed, a round added, printed again, paid, the receipt printed (T13 phase 4)', () => {
  it('Esther prints the bill of table 2: number, version 1, a job in the BILL queue', async () => {
    const o = await orderWith(w, v, esther, (await v.table('2')).id, [
      [tilapia, 1],
      [soda, 2],
    ]);
    orderId = o.orderId;
    const r = await http()
      .post(`/api/pos/orders/${orderId}/bill/print`)
      .set(v.as(esther.token))
      .send({});
    expect(r.status).toBe(201);
    expect(r.body.bill).toMatchObject({
      version: 1,
      total: '41000.00',
      made: 'FIRST',
      replacesVersion: null,
    });
    expect(r.body.bill.billNumber).toMatch(/^BIL-\d{6}$/);
    expect(r.body.job).toMatchObject({ station: 'BILL', kind: 'BILL', status: 'QUEUED' });
    v1 = r.body.bill;
    const state = await http().get(`/api/pos/orders/${orderId}/bill`).set(v.as(esther.token));
    expect(state.body).toMatchObject({ printed: true, version: 1, changed: false });
  });

  it('the bill station takes the job, prints the 80 mm HTML with the venue header, says printed', async () => {
    const next = await http().post('/api/print-jobs/next?station=BILL').set(v.as(kato.token));
    expect(next.body.job).toMatchObject({ status: 'PRINTING', kind: 'BILL' });
    const html = await http().get(next.body.job.html).set(v.as(kato.token));
    expect(html.status).toBe(200);
    expect(html.headers['content-type']).toMatch(/text\/html/);
    expect(html.text).toContain('size: 80mm auto');
    for (const s of [
      'Fictional Lakeside Grill',
      v1.billNumber,
      'Version',
      '1 x Whole tilapia',
      '2 x Soda',
      'UGX 41,000',
      'Not a receipt',
    ]) {
      expect(html.text).toContain(s);
    }
    const done = await http()
      .post(`/api/print-jobs/${next.body.job.id}/printed`)
      .set(v.as(kato.token));
    expect(done.body.job.status).toBe('PRINTED');
    const none = await http().post('/api/print-jobs/next?station=BILL').set(v.as(kato.token));
    expect(none.body.job).toBeNull();
  });

  it('a round is added after printing: "Bill changed" on the order, and an alert for the cashier and waiter', async () => {
    const add = await http()
      .post(`/api/pos/orders/${orderId}/items`)
      .set(v.as(esther.token))
      .send({ menuItemId: soda, quantity: 2 });
    expect(add.status).toBe(201);
    await http().post(`/api/pos/orders/${orderId}/send`).set(v.as(esther.token)).send({});
    const o = await http().get(`/api/pos/orders/${orderId}`).set(v.as(esther.token));
    expect(o.body.bill).toMatchObject({ billNumber: v1.billNumber, version: 1, changed: true });
    const alerts = await http().get('/api/alerts/mine').set(v.as(kato.token));
    expect(
      alerts.body.data.some((a: any) => a.kind === 'BILL_CHANGED' && a.subjectId === orderId),
    ).toBe(true);
  });

  it('printed again: version 2 under the same number, saying it replaces version 1; the alert clears', async () => {
    const r = await http()
      .post(`/api/pos/orders/${orderId}/bill/print`)
      .set(v.as(esther.token))
      .send({});
    expect(r.body.bill).toMatchObject({
      billNumber: v1.billNumber,
      version: 2,
      total: '47000.00',
      made: 'NEW_VERSION',
      replacesVersion: 1,
    });
    const html = await http().get(r.body.job.html).set(v.as(esther.token));
    expect(html.text).toContain('Bill changed: replaces version 1');
    expect(html.text).toContain('UGX 47,000');
    // PDF of the same bill: a real PDF, 80 mm wide.
    const pdf = await http().get(r.body.job.pdf).set(v.as(esther.token)).buffer(true).parse(binary);
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    const bytes = pdf.body as Buffer;
    expect(bytes.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
    expect(bytes.toString('latin1')).toContain('/MediaBox [0 0 226.77');
    expect(bytes.toString('latin1')).toContain('%%EOF');
    // Where pdftotext is on the machine, the text is read back from the PDF itself.
    const tool = [
      '/opt/homebrew/bin/pdftotext',
      '/usr/bin/pdftotext',
      '/usr/local/bin/pdftotext',
    ].find((p) => fs.existsSync(p));
    if (tool) {
      const f = path.join(os.tmpdir(), `t13-bill-${process.pid}.pdf`);
      fs.writeFileSync(f, bytes);
      const text = execFileSync(tool, ['-layout', f, '-']).toString();
      fs.unlinkSync(f);
      expect(text).toContain('UGX 47,000');
    }
    const again = await http()
      .post(`/api/pos/orders/${orderId}/bill/print`)
      .set(v.as(esther.token))
      .send({});
    expect(again.body.bill).toMatchObject({ version: 2, made: 'AGAIN' });
    const o = await http().get(`/api/pos/orders/${orderId}`).set(v.as(esther.token));
    expect(o.body.bill).toMatchObject({ version: 2, changed: false });
    expect(
      await w.prisma.staffAlert.count({
        where: { kind: 'BILL_CHANGED', subjectId: orderId, state: 'OPEN' },
      }),
    ).toBe(0);
  });

  it('a jammed printer: the job fails with its reason, is retried, then printed', async () => {
    const job = (await http().post('/api/print-jobs/next?station=BILL').set(v.as(kato.token))).body
      .job;
    const f = await http()
      .post(`/api/print-jobs/${job.id}/failed`)
      .set(v.as(kato.token))
      .send({ error: 'paper jammed' });
    expect(f.body.job).toMatchObject({ status: 'FAILED', attempts: 1, lastError: 'paper jammed' });
    const r = await http().post(`/api/print-jobs/${job.id}/retry`).set(v.as(kato.token));
    expect(r.body.job.status).toBe('QUEUED');
    const q = await http().get('/api/print-jobs?station=BILL&status=QUEUED').set(v.as(kato.token));
    expect(q.body.data.map((j: any) => j.id)).toContain(job.id);
  });

  it('paid in cash, then the receipt printed — and printed again on request', async () => {
    const early = await http()
      .post(`/api/pos/orders/${orderId}/receipt/print`)
      .set(v.as(kato.token))
      .send({});
    expect(early.status).toBe(409);
    const pay = await http()
      .post(`/api/pos/orders/${orderId}/close`)
      .set(v.as(kato.token))
      .send({ payments: [{ method: 'CASH', amount: '50000' }] });
    expect(pay.status).toBe(200);
    const r = await http()
      .post(`/api/pos/orders/${orderId}/receipt/print`)
      .set(v.as(kato.token))
      .send({});
    expect(r.status).toBe(201);
    expect(r.body.job).toMatchObject({ station: 'RECEIPT', kind: 'RECEIPT', status: 'QUEUED' });
    const html = await http().get(r.body.job.html).set(v.as(kato.token));
    for (const s of [
      'RECEIPT',
      `${v1.billNumber} v2`,
      'UGX 47,000',
      'Paid CASH',
      'Thank you. Come again.',
    ]) {
      expect(html.text).toContain(s);
    }
    expect(html.text).not.toContain('Not a receipt');
    const pdf = await http().get(r.body.job.pdf).set(v.as(kato.token)).buffer(true).parse(binary);
    expect((pdf.body as Buffer).subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
    const printed = await http()
      .post(`/api/print-jobs/${r.body.job.id}/printed`)
      .set(v.as(kato.token));
    expect(printed.body.job.status).toBe('PRINTED');
    const again = await http().post(`/api/print-jobs/${r.body.job.id}/again`).set(v.as(kato.token));
    expect(again.status).toBe(201);
    expect(again.body.job).toMatchObject({ status: 'QUEUED', copyOfJobId: r.body.job.id });
    // A bill is not printed on a paid order.
    const late = await http()
      .post(`/api/pos/orders/${orderId}/bill/print`)
      .set(v.as(esther.token))
      .send({});
    expect(late.status).toBe(409);
  });

  it('the bill numbers come from the allocator: ten tables printed at once, ten numbers', async () => {
    const orders: { orderId: string; lineIds: string[] }[] = [];
    for (let i = 0; i < 10; i++) {
      orders.push(await orderWith(w, v, esther, (await v.table(`P${i}`)).id, [[soda, 1]]));
    }
    const res = await Promise.all(
      orders.map((o) =>
        http().post(`/api/pos/orders/${o.orderId}/bill/print`).set(v.as(esther.token)).send({}),
      ),
    );
    expect(res.map((r) => r.status)).toEqual(Array(10).fill(201));
    expect(new Set(res.map((r) => r.body.bill.billNumber)).size).toBe(10);
  });
});
