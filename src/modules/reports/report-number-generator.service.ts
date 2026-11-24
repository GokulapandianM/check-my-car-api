import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'crypto';
import { Model } from 'mongoose';
import { Report, ReportDocument } from '../../schemas/report.schema';

const PREFIX = 'RPT';
const SUFFIX_LENGTH = 8;
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I, easier to read aloud
const MAX_ATTEMPTS = 5;
const SHARE_TOKEN_BYTES = 24; // ~192 bits — this gates a public, unauthenticated link

@Injectable()
export class ReportNumberGeneratorService {
  constructor(
    @InjectModel(Report.name)
    private readonly reportModel: Model<ReportDocument>,
  ) {}

  async generate(): Promise<string> {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const candidate = `${PREFIX}-${this.randomSuffix()}`;
      const existing = await this.reportModel
        .findOne({ reportNumber: candidate })
        .exec();
      if (!existing) {
        return candidate;
      }
    }
    throw new Error('Failed to generate a unique report number');
  }

  async generateShareToken(): Promise<string> {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const candidate = randomBytes(SHARE_TOKEN_BYTES).toString('base64url');
      const existing = await this.reportModel
        .findOne({ shareToken: candidate })
        .exec();
      if (!existing) {
        return candidate;
      }
    }
    throw new Error('Failed to generate a unique share token');
  }

  private randomSuffix(): string {
    let result = '';
    for (let i = 0; i < SUFFIX_LENGTH; i++) {
      result += CHARS[Math.floor(Math.random() * CHARS.length)];
    }
    return result;
  }
}
