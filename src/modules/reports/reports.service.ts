import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Model } from 'mongoose';
import * as Handlebars from 'handlebars';
import puppeteer from 'puppeteer';
import sharp from 'sharp';
import { Report, ReportDocument } from '../../schemas/report.schema';
import {
  Inspection,
  InspectionDocument,
} from '../../schemas/inspection.schema';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import { UserRole } from '../../schemas/user.schema';
import { ReportStatus } from '../../common/enums/report-status.enum';
import { InspectionItemStatus } from '../../common/enums/inspection-item-status.enum';
import { InspectionItemType } from '../../common/enums/inspection-item-type.enum';
import { InspectionRating } from '../../common/enums/inspection-rating.enum';
import { InspectionVerdict } from '../../common/enums/inspection-verdict.enum';
import { UploadCategory } from '../../common/enums/upload-category.enum';
import { UploadsService } from '../uploads/uploads.service';
import { ReportNumberGeneratorService } from './report-number-generator.service';
import { INSPECTION_REPORT_TEMPLATE } from './templates/inspection-report.template';

const REPORTS_QUEUE = 'reports';
// Matches VEHICLE_FRONT_VIEW_ITEM.id in the inspection template seed data.
const COVER_PHOTO_ITEM_ID = 'vehicle-front-view';

interface Caller {
  userId: string;
  role: UserRole;
}

type Tone = 'good' | 'fair' | 'poor' | 'neutral';

// Raw, presentation-agnostic report data — shared by the PDF renderer
// (which maps it to display strings for Handlebars) and the JSON view
// endpoints (which hand numbers/enums straight to the frontend to format
// with its own components, e.g. an animated score ring).
export interface ReportViewData {
  reportNumber: string;
  shareToken: string;
  generatedAt: string | null;
  inspectionDate: string | null;
  inspectorName: string;
  templateName: string;
  vehicle: {
    title: string;
    brand: string;
    model: string;
    year: number | null;
    variant: string;
    color: string;
    vin: string;
    odometerKm: number | null;
    registrationNumber: string;
    fuelType: string;
    transmissionType: string;
  };
  cityName: string;
  // Full front view of the car (the template's cover-photo item), falling
  // back to the front bumper photo, then any exterior photo — null when the
  // inspection has no suitable photo at all.
  coverPhotoUrl: string | null;
  overallScore: number | null;
  rating: InspectionRating | null;
  verdict: InspectionVerdict | null;
  sectionScores: Array<{
    sectionId: string;
    sectionName: string;
    score: number | null;
    weight: number;
  }>;
  keyFindings: Array<{
    sectionId: string;
    itemId: string;
    label: string;
    status: InspectionItemStatus;
    note?: string;
  }>;
  sections: Array<{
    id: string;
    name: string;
    score: number | null;
    items: Array<{
      id: string;
      label: string;
      guidance?: string;
      type: InspectionItemType;
      status?: InspectionItemStatus;
      numberValue?: number;
      textValue?: string;
      subItemRows: Array<{ label: string; value: string }>;
      note?: string;
      photoUrls: string[];
    }>;
  }>;
}

export interface ReportListEntry {
  id: string;
  bookingId: string;
  shareToken: string;
  vehicleTitle: string;
  inspectionDate: string | null;
  overallScore: number | null;
  rating: InspectionRating | null;
  verdict: InspectionVerdict | null;
}

const RATING_LABEL: Record<InspectionRating, string> = {
  [InspectionRating.EXCELLENT]: 'Excellent',
  [InspectionRating.GOOD]: 'Good',
  [InspectionRating.FAIR]: 'Fair',
  [InspectionRating.POOR]: 'Poor',
  [InspectionRating.CRITICAL]: 'Critical',
};

const VERDICT_LABEL: Record<InspectionVerdict, string> = {
  [InspectionVerdict.RECOMMENDED]: 'Recommended',
  [InspectionVerdict.RECOMMENDED_WITH_CONDITIONS]:
    'Recommended with Conditions',
  [InspectionVerdict.NOT_RECOMMENDED]: 'Not Recommended',
};

const VERDICT_TONE: Record<InspectionVerdict, Tone> = {
  [InspectionVerdict.RECOMMENDED]: 'good',
  [InspectionVerdict.RECOMMENDED_WITH_CONDITIONS]: 'fair',
  [InspectionVerdict.NOT_RECOMMENDED]: 'poor',
};

const STATUS_LABEL: Record<InspectionItemStatus, string> = {
  [InspectionItemStatus.NORMAL]: 'Normal',
  [InspectionItemStatus.WARNING]: 'Warning',
  [InspectionItemStatus.CRITICAL]: 'Critical',
  [InspectionItemStatus.REPAINTED]: 'Repainted',
  [InspectionItemStatus.REPLACED]: 'Replaced',
  [InspectionItemStatus.DAMAGED]: 'Damaged',
  [InspectionItemStatus.NOT_CHECKED]: 'Not Checked',
};

const STATUS_TONE: Record<InspectionItemStatus, Tone> = {
  [InspectionItemStatus.NORMAL]: 'good',
  [InspectionItemStatus.WARNING]: 'fair',
  [InspectionItemStatus.CRITICAL]: 'poor',
  [InspectionItemStatus.REPAINTED]: 'fair',
  [InspectionItemStatus.REPLACED]: 'fair',
  [InspectionItemStatus.DAMAGED]: 'poor',
  [InspectionItemStatus.NOT_CHECKED]: 'neutral',
};

function scoreTone(score: number | null): Tone {
  if (score === null) return 'neutral';
  if (score >= 80) return 'good';
  if (score >= 60) return 'fair';
  return 'poor';
}

function formatDate(date: Date | string | null | undefined): string | null {
  if (!date) return null;
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const TONE_LABEL: Record<Tone, string> = {
  good: 'GOOD',
  fair: 'FAIR',
  poor: 'NEEDS ATTENTION',
  neutral: 'NOT SCORED',
};

// Statuses that mean "something to look at" in a section summary.
const ATTENTION_STATUSES = new Set<InspectionItemStatus>([
  InspectionItemStatus.WARNING,
  InspectionItemStatus.CRITICAL,
  InspectionItemStatus.DAMAGED,
  InspectionItemStatus.REPAINTED,
  InspectionItemStatus.REPLACED,
]);

// First line of the cover title, by inspection type.
function coverTitleFor(templateName: string): string {
  const name = templateName.toLowerCase();
  if (name.includes('comprehensive')) return 'Comprehensive';
  if (name.includes('pdi')) return 'Pre-Delivery';
  if (name.includes('obd')) return 'OBD Diagnostic';
  if (name.includes('fleet')) return 'Fleet';
  return 'Detailed';
}

// One plain-language line per section, built only from what the inspector
// recorded — e.g. "All 18 checks passed — no issues found."
function summariseSection(
  items: Array<{ label: string; status?: InspectionItemStatus }>,
): string {
  const statusItems = items.filter((i) => i.status);
  const checked = statusItems.filter(
    (i) => i.status !== InspectionItemStatus.NOT_CHECKED,
  );
  const flagged = checked.filter((i) => ATTENTION_STATUSES.has(i.status!));
  if (statusItems.length === 0) {
    return `${items.length} measurement${items.length === 1 ? '' : 's'} recorded — see the detailed checklist.`;
  }
  if (checked.length === 0) return 'Not inspected during this visit.';
  if (flagged.length === 0) {
    return `All ${checked.length} checks passed — no issues found.`;
  }
  const names = flagged
    .slice(0, 3)
    .map((i) => `${i.label} (${STATUS_LABEL[i.status!].toLowerCase()})`)
    .join(', ');
  const more = flagged.length > 3 ? ` and ${flagged.length - 3} more` : '';
  return `${checked.length} checks done; ${flagged.length} need${flagged.length === 1 ? 's' : ''} attention: ${names}${more}.`;
}

function recommendationFor(
  verdict: InspectionVerdict | null,
  issueCount: number,
): string {
  switch (verdict) {
    case InspectionVerdict.RECOMMENDED:
      return issueCount > 0
        ? 'Based on this inspection the vehicle is in sound overall condition and is recommended. The minor points below are worth addressing.'
        : 'Based on this inspection the vehicle is in sound overall condition and is recommended. No issues needing attention were found.';
    case InspectionVerdict.RECOMMENDED_WITH_CONDITIONS:
      return 'The vehicle is recommended on the condition that the issues below are fixed, or factored into the price, before you proceed.';
    case InspectionVerdict.NOT_RECOMMENDED:
      return 'The vehicle is not recommended in its current condition. Please review the issues below carefully before making a decision.';
    default:
      return 'The final verdict for this inspection is pending review.';
  }
}

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);
  private readonly template = Handlebars.compile(INSPECTION_REPORT_TEMPLATE);

  constructor(
    @InjectModel(Report.name)
    private readonly reportModel: Model<ReportDocument>,
    @InjectModel(Inspection.name)
    private readonly inspectionModel: Model<InspectionDocument>,
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    @InjectQueue(REPORTS_QUEUE) private readonly reportsQueue: Queue,
    private readonly uploadsService: UploadsService,
    private readonly reportNumberGenerator: ReportNumberGeneratorService,
  ) {}

  // --- Inspector / admin ---

  // Creates (or reuses) the Report record for a completed inspection and
  // enqueues the actual render — called right after InspectionsService
  // scores and completes an inspection, and also exposed for a manual
  // retry if the original job failed.
  async requestGeneration(inspectionId: string): Promise<ReportDocument> {
    let report = await this.reportModel
      .findOne({ inspection: inspectionId })
      .exec();
    if (!report) {
      const [reportNumber, shareToken] = await Promise.all([
        this.reportNumberGenerator.generate(),
        this.reportNumberGenerator.generateShareToken(),
      ]);
      report = await this.reportModel.create({
        inspection: inspectionId,
        booking: (await this.getInspectionOrThrow(inspectionId)).booking,
        reportNumber,
        shareToken,
        status: ReportStatus.DRAFT,
      });
    } else if (report.status === ReportStatus.GENERATED) {
      // Already generated — a caller that wants a fresh render after
      // correcting data should delete/regenerate explicitly, not have a
      // routine re-request silently redo work.
      return report;
    }

    await this.reportsQueue.add('generate', { reportId: String(report._id) });
    return report;
  }

  async getById(id: string, caller?: Caller): Promise<ReportDocument> {
    const report = await this.reportModel.findById(id).exec();
    if (!report) throw new NotFoundException('Report not found');
    if (caller) await this.assertInspectorCanAccess(caller, report);
    return report;
  }

  async getByInspection(
    inspectionId: string,
    caller?: Caller,
  ): Promise<ReportDocument> {
    const report = await this.reportModel
      .findOne({ inspection: inspectionId })
      .exec();
    if (!report)
      throw new NotFoundException('No report exists for this inspection yet');
    if (caller) await this.assertInspectorCanAccess(caller, report);
    return report;
  }

  async getDownloadUrl(id: string, caller?: Caller): Promise<{ url: string }> {
    const report = await this.getById(id, caller);
    return this.presignedDownload(report);
  }

  // Used by the admin CRM's review page, which navigates from a booking
  // row and doesn't otherwise know the report's own id or its inspection.
  async getByBooking(
    bookingId: string,
    caller?: Caller,
  ): Promise<ReportDocument> {
    const report = await this.reportModel
      .findOne({ booking: bookingId })
      .exec();
    if (!report)
      throw new NotFoundException('No report exists for this booking yet');
    if (caller) await this.assertInspectorCanAccess(caller, report);
    return report;
  }

  // Same rich data the customer view and the PDF are built from, exposed
  // here for the inspector/admin side (e.g. the CRM's report review page).
  async getViewData(id: string, caller?: Caller): Promise<ReportViewData> {
    const report = await this.getById(id, caller);
    if (report.status !== ReportStatus.GENERATED) {
      throw new NotFoundException('Report is not ready yet');
    }
    return this.buildViewData(String(report.inspection), report);
  }

  // Called by ReportsProcessor (the BullMQ worker) — does the actual
  // Puppeteer render. Kept as a plain service method (not private to the
  // processor) so a failed job and a manual "regenerate" admin action can
  // both drive the same code path.
  async generate(reportId: string): Promise<void> {
    const report = await this.getById(reportId);
    report.status = ReportStatus.GENERATING;
    await report.save();

    try {
      const viewData = await this.buildViewData(
        String(report.inspection),
        report,
      );
      const html = this.template(
        await this.inlinePhotos(this.toHandlebarsData(viewData)),
      );
      const pdfBuffer = await this.renderPdf(html, report.reportNumber);

      const upload = await this.uploadsService.uploadBuffer(
        pdfBuffer,
        `${report.reportNumber}.pdf`,
        'application/pdf',
        UploadCategory.REPORT,
      );

      report.reportKey = upload.key;
      report.status = ReportStatus.GENERATED;
      report.generatedAt = new Date();
      report.errorMessage = undefined;
      await report.save();
    } catch (err) {
      const message = this.describeError(err);
      this.logger.error(
        `Report ${report.reportNumber} generation failed: ${message}`,
      );
      report.status = ReportStatus.FAILED;
      report.errorMessage = message;
      await report.save();
      throw err;
    }
  }

  // --- Customer (own bookings only) ---

  async listForCustomer(customerId: string): Promise<ReportListEntry[]> {
    const bookings = await this.bookingModel
      .find({ customer: customerId })
      .select('_id')
      .exec();
    const bookingIds = bookings.map((b) => b._id);

    const reports = await this.reportModel
      .find({ booking: { $in: bookingIds }, status: ReportStatus.GENERATED })
      .sort({ createdAt: -1 })
      .populate({ path: 'inspection', select: 'scoring completedAt' })
      .populate({
        path: 'booking',
        select: 'vehicle',
        populate: {
          path: 'vehicle',
          select: 'brandId modelId year registrationNumber',
          populate: [
            { path: 'brandId', select: 'name' },
            { path: 'modelId', select: 'name' },
          ],
        },
      })
      .exec();

    return reports.map((r) => {
      const inspection = r.inspection as unknown as {
        scoring: InspectionDocument['scoring'];
        completedAt?: Date;
      };
      const booking = r.booking as unknown as {
        _id: unknown;
        vehicle?: {
          brandId?: { name?: string };
          modelId?: { name?: string };
          year?: number;
        };
      };
      const vehicle = booking.vehicle;
      return {
        id: String(r._id),
        bookingId: String(booking._id),
        shareToken: r.shareToken,
        vehicleTitle: [
          vehicle?.brandId?.name,
          vehicle?.modelId?.name,
          vehicle?.year,
        ]
          .filter(Boolean)
          .join(' '),
        inspectionDate: formatDate(inspection.completedAt),
        overallScore: inspection.scoring.overallScore,
        rating: inspection.scoring.rating ?? null,
        verdict: inspection.scoring.verdict ?? null,
      };
    });
  }

  // Lightweight lookup — used by the booking detail page to decide
  // whether/how to show a "View Report" link, without pulling the full
  // view data just to answer "does one exist and what's its id".
  async getByBookingForCustomer(
    customerId: string,
    bookingId: string,
  ): Promise<ReportDocument> {
    await this.assertCustomerOwnsBooking(customerId, bookingId);
    const report = await this.reportModel
      .findOne({ booking: bookingId })
      .exec();
    if (!report)
      throw new NotFoundException('No report exists for this booking yet');
    return report;
  }

  async getViewDataForCustomer(
    customerId: string,
    reportId: string,
  ): Promise<ReportViewData> {
    const report = await this.reportModel.findById(reportId).exec();
    if (!report) throw new NotFoundException('Report not found');
    await this.assertCustomerOwnsBooking(customerId, String(report.booking));
    if (report.status !== ReportStatus.GENERATED) {
      throw new NotFoundException('Report is not ready yet');
    }
    return this.buildViewData(String(report.inspection), report);
  }

  async getDownloadUrlForCustomer(
    customerId: string,
    reportId: string,
  ): Promise<{ url: string }> {
    const report = await this.reportModel.findById(reportId).exec();
    if (!report) throw new NotFoundException('Report not found');
    await this.assertCustomerOwnsBooking(customerId, String(report.booking));
    return this.presignedDownload(report);
  }

  // --- Public (no auth — gated by the unguessable shareToken alone) ---

  async getPublicViewData(shareToken: string): Promise<ReportViewData> {
    const report = await this.reportModel.findOne({ shareToken }).exec();
    if (!report || report.status !== ReportStatus.GENERATED) {
      throw new NotFoundException('Report not found');
    }
    return this.buildViewData(String(report.inspection), report);
  }

  async getPublicDownloadUrl(shareToken: string): Promise<{ url: string }> {
    const report = await this.reportModel.findOne({ shareToken }).exec();
    if (!report) throw new NotFoundException('Report not found');
    return this.presignedDownload(report);
  }

  // --- Shared internals ---

  private async presignedDownload(
    report: ReportDocument,
  ): Promise<{ url: string }> {
    if (report.status !== ReportStatus.GENERATED || !report.reportKey) {
      throw new NotFoundException('Report is not ready yet');
    }
    return { url: await this.uploadsService.getPresignedUrl(report.reportKey) };
  }

  // Inspectors may only reach their own reports — admins/super_admins see
  // any. Reports carry no inspector field of their own, so this checks
  // back against the owning Inspection.
  private async assertInspectorCanAccess(
    caller: Caller,
    report: ReportDocument,
  ): Promise<void> {
    if (caller.role !== UserRole.INSPECTOR) return;
    const inspection = await this.inspectionModel
      .findById(report.inspection)
      .select('inspector')
      .exec();
    if (!inspection || String(inspection.inspector) !== caller.userId) {
      throw new ForbiddenException('Not your report');
    }
  }

  private async assertCustomerOwnsBooking(
    customerId: string,
    bookingId: string,
  ): Promise<void> {
    const booking = await this.bookingModel
      .findById(bookingId)
      .select('customer')
      .exec();
    if (!booking || String(booking.customer) !== customerId) {
      throw new ForbiddenException('Not your booking');
    }
  }

  // Phone photos are several MB each, and Chromium embeds them in the PDF
  // at full size — a 20-photo report came out at ~35 MB. Each photo is
  // fetched once, shrunk to what its slot actually needs, and inlined as a
  // JPEG data URI. A photo that can't be fetched keeps its URL, so it still
  // renders (just unoptimised) instead of breaking the report.
  private async inlinePhotos(
    data: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const cache = new Map<string, Promise<string>>();
    const shrink = (url: string, maxWidth: number): Promise<string> => {
      if (!url) return Promise.resolve(url);
      const key = `${maxWidth}|${url}`;
      let pending = cache.get(key);
      if (!pending) {
        pending = (async () => {
          try {
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const jpeg = await sharp(Buffer.from(await res.arrayBuffer()))
              .rotate() // honour the phone's EXIF orientation
              .resize({ width: maxWidth, withoutEnlargement: true })
              .jpeg({ quality: 72, mozjpeg: true })
              .toBuffer();
            return `data:image/jpeg;base64,${jpeg.toString('base64')}`;
          } catch (err) {
            this.logger.warn(
              `Report photo not optimised (${this.describeError(err)})`,
            );
            return url;
          }
        })();
        cache.set(key, pending);
      }
      return pending;
    };

    type Issue = { photoUrl: string };
    type Section = { items: Array<{ photoUrls: string[] }> };
    const issues = data.issues as Issue[];
    const sections = data.sections as Section[];

    const [coverPhotoUrl, issuePhotos, sectionPhotos] = await Promise.all([
      shrink(data.coverPhotoUrl as string, 1600),
      Promise.all(issues.map((i) => shrink(i.photoUrl, 1200))),
      Promise.all(
        sections.map((sec) =>
          Promise.all(
            sec.items.map((item) =>
              Promise.all(item.photoUrls.map((u) => shrink(u, 600))),
            ),
          ),
        ),
      ),
    ]);

    return {
      ...data,
      coverPhotoUrl,
      issues: issues.map((i, n) => ({ ...i, photoUrl: issuePhotos[n] })),
      sections: sections.map((sec, a) => ({
        ...sec,
        items: sec.items.map((item, b) => ({
          ...item,
          photoUrls: sectionPhotos[a][b],
        })),
      })),
    };
  }

  private async renderPdf(html: string, reportNumber: string): Promise<Buffer> {
    // Container Chromium can't use its sandbox or the tiny default /dev/shm.
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'load' });
      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '28px', bottom: '40px', left: '28px', right: '28px' },
        displayHeaderFooter: true,
        headerTemplate: '<div></div>',
        footerTemplate: `
          <div style="width:100%;font-size:9px;color:#6B7280;padding:0 28px;display:flex;justify-content:space-between;font-family:Inter,system-ui,sans-serif">
            <span>Report ${reportNumber}</span>
            <span><span class="pageNumber"></span> / <span class="totalPages"></span></span>
          </div>
        `,
      });
      return Buffer.from(pdf);
    } finally {
      await browser.close();
    }
  }

  // A plain `.message` isn't reliable for every thrown value — Node's
  // network errors (e.g. MinIO being unreachable) surface as an
  // AggregateError with an empty top-level message and the useful detail
  // sitting on `.code`/`.name` instead. Without this, a connection refusal
  // got recorded as an empty-string errorMessage — a diagnostic field with
  // nothing diagnostic in it.
  private describeError(err: unknown): string {
    if (err instanceof Error) {
      const code = (err as NodeJS.ErrnoException).code;
      const parts = [err.message, code ? `code=${code}` : '', err.name]
        .filter(Boolean)
        .join(' ');
      return parts || err.toString();
    }
    return String(err);
  }

  private async getInspectionOrThrow(
    inspectionId: string,
  ): Promise<InspectionDocument> {
    const inspection = await this.inspectionModel.findById(inspectionId).exec();
    if (!inspection) throw new NotFoundException('Inspection not found');
    return inspection;
  }

  // Pure data assembly, reused by both the PDF renderer and the JSON view
  // endpoints — presentation (display strings, tones, labels) is layered
  // on top by each consumer, not baked in here.
  private async buildViewData(
    inspectionId: string,
    report: ReportDocument,
  ): Promise<ReportViewData> {
    const inspection = await this.inspectionModel
      .findById(inspectionId)
      .populate('inspector', 'fullName')
      .populate('template', 'name')
      .exec();
    if (!inspection) throw new NotFoundException('Inspection not found');

    const booking = await this.bookingModel
      .findById(inspection.booking)
      .populate({
        path: 'vehicle',
        populate: [
          { path: 'brandId', select: 'name' },
          { path: 'modelId', select: 'name' },
        ],
      })
      .populate('cityId', 'name')
      .exec();
    if (!booking) throw new NotFoundException('Booking not found');

    const vehicle = booking.vehicle as unknown as {
      brandId?: { name?: string };
      modelId?: { name?: string };
      year?: number;
      variant?: string;
      color?: string;
      vin?: string;
      odometer?: number;
      registrationNumber?: string;
      fuelType?: string;
      transmissionType?: string;
    };
    const city = booking.cityId as unknown as { name?: string } | undefined;
    const inspector = inspection.inspector as unknown as
      { fullName?: string } | undefined;
    const template = inspection.template as unknown as
      { name?: string } | undefined;

    const responseByItemId = new Map(
      inspection.responses.map((r) => [r.itemId, r]),
    );

    // Resolved in parallel up front — a 150-point comprehensive inspection
    // can have 50+ photos, and presigning them one at a time would be the
    // slowest part of the whole render.
    const allPhotoKeys = Array.from(
      new Set(inspection.responses.flatMap((r) => r.photoKeys)),
    );
    const urlByKey = new Map(
      await Promise.all(
        allPhotoKeys.map(
          async (key) =>
            [key, await this.uploadsService.getPresignedUrl(key)] as const,
        ),
      ),
    );

    const sectionScoreById = new Map(
      inspection.scoring.sectionScores.map((s) => [s.sectionId, s]),
    );

    const sections = inspection.structure.sections.map((section) => {
      const sectionScore = sectionScoreById.get(section.id) ?? null;
      return {
        id: section.id,
        name: section.name,
        score: sectionScore?.score ?? null,
        items: section.items.map((item) => {
          const response = responseByItemId.get(item.id);
          const subItemRows = item.subItems
            .map((sub) => {
              const value = response?.subItemValues?.[sub.id];
              return value === undefined
                ? null
                : { label: sub.label, value: String(value) };
            })
            .filter(
              (row): row is { label: string; value: string } => row !== null,
            );

          return {
            id: item.id,
            label: item.label,
            guidance: item.guidance,
            type: item.type,
            status: response?.status,
            numberValue: response?.numberValue,
            textValue: response?.textValue,
            subItemRows,
            note: response?.note,
            photoUrls: (response?.photoKeys ?? [])
              .map((k) => urlByKey.get(k))
              .filter((u): u is string => !!u),
          };
        }),
      };
    });

    const firstPhotoOf = (itemId: string): string | null => {
      for (const s of sections) {
        const item = s.items.find((i) => i.id === itemId);
        if (item?.photoUrls.length) return item.photoUrls[0];
      }
      return null;
    };
    const coverPhotoUrl =
      firstPhotoOf(COVER_PHOTO_ITEM_ID) ??
      firstPhotoOf('front-bumper') ??
      sections[0]?.items.find((i) => i.photoUrls.length)?.photoUrls[0] ??
      null;

    return {
      reportNumber: report.reportNumber,
      shareToken: report.shareToken,
      generatedAt: report.generatedAt ? report.generatedAt.toISOString() : null,
      inspectionDate: inspection.completedAt
        ? inspection.completedAt.toISOString()
        : null,
      inspectorName: inspector?.fullName ?? 'Unknown',
      templateName: template?.name ?? '',
      vehicle: {
        title: [vehicle.brandId?.name, vehicle.modelId?.name, vehicle.year]
          .filter(Boolean)
          .join(' '),
        brand: vehicle.brandId?.name ?? '',
        model: vehicle.modelId?.name ?? '',
        year: vehicle.year ?? null,
        variant: vehicle.variant ?? '',
        color: vehicle.color ?? '',
        vin: vehicle.vin ?? '',
        odometerKm: vehicle.odometer ?? null,
        registrationNumber: vehicle.registrationNumber ?? '',
        fuelType: vehicle.fuelType ?? '',
        transmissionType: vehicle.transmissionType ?? '',
      },
      cityName: city?.name ?? '',
      coverPhotoUrl,
      overallScore: inspection.scoring.overallScore,
      rating: inspection.scoring.rating ?? null,
      verdict: inspection.scoring.verdict ?? null,
      sectionScores: inspection.scoring.sectionScores,
      keyFindings: inspection.scoring.keyFindings,
      sections,
    };
  }

  // PDF-specific presentation layer: raw ReportViewData -> the
  // display-string/tone shape the Handlebars template expects.
  private toHandlebarsData(view: ReportViewData): Record<string, unknown> {
    const { vehicle } = view;
    // The cover photo item is shown on the cover, not as a checklist row,
    // and isn't an inspection "check".
    const checkSections = view.sections
      .map((section) => ({
        ...section,
        items: section.items.filter((i) => i.type !== InspectionItemType.PHOTO),
      }))
      .filter((section) => section.items.length > 0);

    const totalChecks = checkSections.reduce((n, s) => n + s.items.length, 0);
    const photoCount = view.sections.reduce(
      (n, s) => n + s.items.reduce((m, i) => m + i.photoUrls.length, 0),
      0,
    );

    const itemById = new Map(
      view.sections.flatMap((s) =>
        s.items.map((i) => [`${s.id}::${i.id}`, { item: i, section: s }]),
      ),
    );
    const issues = view.keyFindings.map((f) => {
      const found = itemById.get(`${f.sectionId}::${f.itemId}`);
      return {
        label: f.label,
        sectionName: found?.section.name ?? '',
        statusLabel: STATUS_LABEL[f.status],
        tone: STATUS_TONE[f.status],
        note: f.note ?? '',
        photoUrl: found?.item.photoUrls[0] ?? '',
      };
    });

    const verdictLabel = view.verdict
      ? VERDICT_LABEL[view.verdict]
      : 'Pending Review';
    const odometer =
      vehicle.odometerKm === null
        ? ''
        : `${vehicle.odometerKm.toLocaleString('en-IN')} km`;
    const detailRows = [
      ['Vehicle Name', vehicle.model],
      ['Manufacturer', vehicle.brand],
      ['Variant', vehicle.variant],
      ['Model Year', vehicle.year ? String(vehicle.year) : ''],
      ['Registration No.', vehicle.registrationNumber],
      ['VIN Number', vehicle.vin],
      ['Fuel Type', vehicle.fuelType],
      ['Transmission', vehicle.transmissionType],
      ['Odometer Reading', odometer],
      ['Colour', vehicle.color],
      ['Inspection Location', view.cityName],
      ['Date of Inspection', formatDate(view.inspectionDate) ?? ''],
      ['Inspection Type', view.templateName],
      ['Name of the Inspector', view.inspectorName],
    ]
      .filter(([, value]) => !!value)
      .map(([label, value]) => ({ label, value }));

    return {
      reportNumber: view.reportNumber,
      generatedAtFormatted: formatDate(view.generatedAt ?? new Date()),
      inspectionDateFormatted: formatDate(view.inspectionDate ?? new Date()),
      inspectorName: view.inspectorName,
      templateName: view.templateName,
      vehicleTitle: vehicle.title,
      coverTitleTop: coverTitleFor(view.templateName),
      coverSubtitle: [
        vehicle.registrationNumber,
        vehicle.fuelType,
        vehicle.transmissionType,
      ]
        .filter(Boolean)
        .join(' · ')
        .toUpperCase(),
      coverPhotoUrl: view.coverPhotoUrl ?? '',
      totalChecks,
      photoCount,
      detailRows,
      overallScoreDisplay:
        view.overallScore === null ? '—' : String(view.overallScore),
      scoreTone: scoreTone(view.overallScore),
      ratingLabel: view.rating ? RATING_LABEL[view.rating] : 'Unscored',
      verdictLabel,
      verdictTone: view.verdict ? VERDICT_TONE[view.verdict] : 'neutral',
      verdictFontSize: verdictLabel.length > 16 ? 18 : 30,
      recommendationText: recommendationFor(view.verdict, issues.length),
      sectionSummaries: checkSections.map((section) => ({
        name: section.name,
        scoreDisplay: section.score === null ? '—' : `${section.score}`,
        tone: scoreTone(section.score),
        toneLabel: TONE_LABEL[scoreTone(section.score)],
        summary: summariseSection(section.items),
      })),
      issues,
      sections: checkSections.map((section) => ({
        name: section.name,
        scoreDisplay:
          section.score === null ? 'Not scored' : `${section.score} / 100`,
        items: section.items.map((item) => ({
          label: item.label,
          guidance: item.guidance ?? '',
          statusLabel: item.status ? STATUS_LABEL[item.status] : '',
          tone: item.status ? STATUS_TONE[item.status] : 'neutral',
          numberDisplay:
            item.numberValue !== undefined ? String(item.numberValue) : '',
          textValue: item.textValue ?? '',
          subItemRows: item.subItemRows,
          note: item.note ?? '',
          photoUrls: item.photoUrls,
        })),
      })),
    };
  }
}
