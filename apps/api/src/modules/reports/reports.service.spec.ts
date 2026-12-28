import { Test, TestingModule } from '@nestjs/testing';
import { MOVED_TO_REPORT_BOOK, ReportsService } from './reports.service';
import { REPORTS } from '../stock/report-book.service';
import { PrismaService } from '../../common/prisma';
import { AuditService } from '../../common/audit';
import { BadRequestException, NotFoundException, NotImplementedException } from '@nestjs/common';
import * as fs from 'fs';

jest.mock('fs', () => ({
  existsSync: jest.fn().mockReturnValue(true),
  mkdirSync: jest.fn(),
  writeFileSync: jest.fn(),
  statSync: jest.fn().mockReturnValue({ size: 1234 }),
}));

describe('ReportsService', () => {
  let service: ReportsService;
  let prisma: any;
  let audit: any;

  const orgId = 'org-1';
  const branchId = 'branch-1';
  const userId = 'user-1';

  beforeEach(async () => {
    prisma = {
      reportRun: {
        create: jest.fn(),
        update: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      exportArtifact: {
        create: jest.fn(),
        update: jest.fn(),
        findFirst: jest.fn(),
      },
      order: {
        aggregate: jest.fn(),
        findMany: jest.fn(),
        groupBy: jest.fn(),
      },
      orderItem: {
        groupBy: jest.fn(),
        findMany: jest.fn(),
      },
      payment: {
        groupBy: jest.fn(),
      },
      refund: {
        aggregate: jest.fn(),
        findMany: jest.fn(),
      },
      shift: {
        findMany: jest.fn(),
      },
      stockAdjustment: {
        findMany: jest.fn(),
      },
      anomalyEvent: {
        findMany: jest.fn(),
      },
      menuItem: {
        findMany: jest.fn(),
      },
      category: {
        findMany: jest.fn(),
      },
      discount: {
        findMany: jest.fn(),
      },
      tillSession: {
        findMany: jest.fn(),
      },
      cashMovement: {
        findMany: jest.fn(),
      },
      inventoryItem: {
        findMany: jest.fn(),
      },
      reservation: {
        findMany: jest.fn(),
        count: jest.fn(),
      },
      reservationDeposit: {
        findMany: jest.fn(),
      },
      event: {
        findMany: jest.fn(),
      },
      eventBooking: {
        findMany: jest.fn(),
      },
      eventCheckIn: {
        findMany: jest.fn(),
      },
      user: {
        findMany: jest.fn(),
      },
    };
    audit = { log: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  /** Fake report run returned from create */
  function fakeRun(overrides: any = {}) {
    return {
      id: 'run-1',
      orgId,
      branchId,
      reportType: 'SHIFT_END',
      reportWindow: 'DAY',
      requestedById: userId,
      status: 'PENDING',
      ...overrides,
    };
  }

  // ── List Reports ── (K4: the generator tests left with the generators)

  it('should list reports with pagination', async () => {
    prisma.reportRun.findMany.mockResolvedValue([fakeRun()]);
    prisma.reportRun.count.mockResolvedValue(1);

    const result = await service.listReports(orgId, branchId, { page: 1, pageSize: 10 });

    expect(result.data.length).toBe(1);
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
  });

  // ── Get Report By ID ──

  it('should get report by id', async () => {
    prisma.reportRun.findFirst.mockResolvedValue(fakeRun());

    const result = await service.getReportById(orgId, 'run-1');
    expect(result.id).toBe('run-1');
  });

  it('should throw NotFoundException for missing report', async () => {
    prisma.reportRun.findFirst.mockResolvedValue(null);

    await expect(service.getReportById(orgId, 'missing')).rejects.toThrow(NotFoundException);
  });

  // ── Export Artifact ──

  it('should create export artifact for completed report', async () => {
    prisma.reportRun.findFirst.mockResolvedValue(
      fakeRun({ status: 'COMPLETED', summary: { shiftCount: 1 }, reportType: 'SHIFT_END' }),
    );
    prisma.exportArtifact.create.mockResolvedValue({
      id: 'art-1',
      status: 'PENDING',
      storagePath: '/tmp/test.csv',
      fileName: 'test.csv',
      mimeType: 'text/csv',
    });
    prisma.exportArtifact.update.mockResolvedValue({
      id: 'art-1',
      status: 'READY',
    });

    const result = await service.createExport(orgId, branchId, userId, 'run-1', 'CSV' as any);

    expect(result.status).toBe('READY');
    expect(fs.writeFileSync).toHaveBeenCalled();
  });

  // ── C-01 (NG-01 / MP0-03): the fake PDF export is withdrawn ──

  describe('C-01 export formats', () => {
    function mockCompletedRun() {
      prisma.reportRun.findFirst.mockResolvedValue(
        fakeRun({
          status: 'COMPLETED',
          reportType: 'DAILY_SALES',
          summary: { grossSales: '33014100', netSales: '27954840', orderCount: 374 },
        }),
      );
      prisma.exportArtifact.create.mockResolvedValue({
        id: 'art-1',
        status: 'PENDING',
        storagePath: '/tmp/daily_sales.csv',
        fileName: 'daily_sales.csv',
        mimeType: 'text/csv',
      });
      prisma.exportArtifact.update.mockResolvedValue({ id: 'art-1', status: 'READY' });
    }

    it('refuses PDF with 501 Not Implemented instead of a text file stamped application/pdf', async () => {
      mockCompletedRun();
      (fs.writeFileSync as jest.Mock).mockClear();

      await expect(
        service.createExport(orgId, branchId, userId, 'run-1', 'PDF' as any),
      ).rejects.toThrow(NotImplementedException);

      // Nothing was written, no artifact row was created, no audit event was emitted.
      expect(fs.writeFileSync).not.toHaveBeenCalled();
      expect(prisma.exportArtifact.create).not.toHaveBeenCalled();
      expect(audit.log).not.toHaveBeenCalled();
    });

    it('the 501 message names the real reason and the working alternative', async () => {
      mockCompletedRun();

      await expect(
        service.createExport(orgId, branchId, userId, 'run-1', 'PDF' as any),
      ).rejects.toThrow(/does not have a PDF renderer/);
      await expect(
        service.createExport(orgId, branchId, userId, 'run-1', 'PDF' as any),
      ).rejects.toThrow(/CSV/);
    });

    it('CSV still works end to end and writes a .csv artifact as text/csv', async () => {
      mockCompletedRun();
      (fs.writeFileSync as jest.Mock).mockClear();

      const result = await service.createExport(orgId, branchId, userId, 'run-1', 'CSV' as any);

      expect(result.status).toBe('READY');
      expect(fs.writeFileSync).toHaveBeenCalledTimes(1);
      const [writtenPath, content] = (fs.writeFileSync as jest.Mock).mock.calls[0];
      expect(String(writtenPath)).toMatch(/\.csv$/);
      expect(content).toContain('Gross Sales,33014100');
      expect(content).toContain('Net Sales,27954840');

      const created = prisma.exportArtifact.create.mock.calls[0][0].data;
      expect(created.mimeType).toBe('text/csv');
      expect(created.fileName).toMatch(/\.csv$/);
    });

    it('the catalog no longer advertises PDF on any report', () => {
      const catalog = service.getReportCatalog();
      expect(catalog.length).toBeGreaterThan(20);
      for (const entry of catalog) {
        expect(entry.formats).toEqual(['CSV']);
      }
    });
  });

  it('should reject export for non-completed report', async () => {
    prisma.reportRun.findFirst.mockResolvedValue(fakeRun({ status: 'PENDING' }));

    await expect(
      service.createExport(orgId, branchId, userId, 'run-1', 'CSV' as any),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject export if report not found', async () => {
    prisma.reportRun.findFirst.mockResolvedValue(null);

    await expect(
      service.createExport(orgId, branchId, userId, 'missing', 'CSV' as any),
    ).rejects.toThrow(NotFoundException);
  });

  // ── Get Export Artifact ──

  it('should get export artifact by id', async () => {
    prisma.exportArtifact.findFirst.mockResolvedValue({
      id: 'art-1',
      orgId,
      status: 'READY',
    });

    const result = await service.getExportArtifact(orgId, 'art-1');
    expect(result.id).toBe('art-1');
  });

  it('should throw NotFoundException for missing artifact', async () => {
    prisma.exportArtifact.findFirst.mockResolvedValue(null);

    await expect(service.getExportArtifact(orgId, 'missing')).rejects.toThrow(NotFoundException);
  });

  // ── Download ──

  it('should return file path for ready artifact', async () => {
    (fs.existsSync as jest.Mock).mockReturnValue(true);
    prisma.exportArtifact.findFirst.mockResolvedValue({
      id: 'art-1',
      orgId,
      status: 'READY',
      storagePath: '/tmp/test.csv',
      fileName: 'test.csv',
      mimeType: 'text/csv',
    });

    const result = await service.getExportFilePath(orgId, 'art-1');
    expect(result.fileName).toBe('test.csv');
    expect(result.mimeType).toBe('text/csv');
  });

  it('should reject download for non-ready artifact', async () => {
    prisma.exportArtifact.findFirst.mockResolvedValue({
      id: 'art-1',
      orgId,
      status: 'PENDING',
    });

    await expect(service.getExportFilePath(orgId, 'art-1')).rejects.toThrow(BadRequestException);
  });

  // ── Report Catalog ──

  it('should return report catalog with correct structure', () => {
    const catalog = service.getReportCatalog();
    expect(Array.isArray(catalog)).toBe(true);
    expect(catalog.length).toBeGreaterThan(20);
    // K4: the 24 old generators are MOVED, each naming its report-book key or null.
    const moved = catalog.filter((c: any) => c.status === 'MOVED');
    expect(moved.map((c: any) => c.key).sort()).toEqual(Object.keys(MOVED_TO_REPORT_BOOK).sort());
    expect(moved).toHaveLength(24);
    expect(catalog.filter((c: any) => c.status === 'IMPLEMENTED')).toHaveLength(0);
    for (const m of moved) expect(m.reportBook).toBe(MOVED_TO_REPORT_BOOK[m.key]);
    const bookKeys = new Set(REPORTS.map((r) => r.key));
    const unknown = Object.values(MOVED_TO_REPORT_BOOK).filter((k) => k && !bookKeys.has(k));
    expect(unknown).toEqual([]);
    for (const entry of catalog) {
      expect(entry).toHaveProperty('key');
      expect(entry).toHaveProperty('title');
      expect(entry).toHaveProperty('description');
      expect(entry).toHaveProperty('status');
      expect(entry).toHaveProperty('formats');
      expect(entry).toHaveProperty('permission');
    }
  });
});
