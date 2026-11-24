import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Booking, BookingDocument } from '../../schemas/booking.schema';

const PREFIX = 'CMC';
const SUFFIX_LENGTH = 8;
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I, easier to read aloud
const MAX_ATTEMPTS = 5;

@Injectable()
export class BookingIdGeneratorService {
  constructor(
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
  ) {}

  async generate(): Promise<string> {
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const candidate = `${PREFIX}-${this.randomSuffix()}`;
      const existing = await this.bookingModel
        .findOne({ bookingId: candidate })
        .exec();
      if (!existing) {
        return candidate;
      }
    }
    throw new Error('Failed to generate a unique booking id');
  }

  private randomSuffix(): string {
    let result = '';
    for (let i = 0; i < SUFFIX_LENGTH; i++) {
      result += CHARS[Math.floor(Math.random() * CHARS.length)];
    }
    return result;
  }
}
