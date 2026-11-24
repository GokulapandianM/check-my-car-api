import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Booking, BookingDocument } from '../../schemas/booking.schema';
import { User, UserDocument, UserRole } from '../../schemas/user.schema';
import { City, CityDocument } from '../../schemas/city.schema';
import { BookingStatus } from '../../common/enums/booking-status.enum';

// Day/month boundaries are computed in UTC throughout this service so they
// line up exactly with Mongo's $dateToString, which defaults to UTC —
// mixing server-local boundaries with UTC aggregation would silently
// misalign "today" by several hours.
function startOfDayUTC(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}
function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 24 * 60 * 60 * 1000);
}

export interface AdminDashboardStats {
  bookings: {
    today: number;
    yesterday: number;
    pendingAssignment: number;
    inProgress: number;
    completedToday: number;
  };
  revenue: {
    today: number;
    yesterday: number;
    monthToDate: number;
    // null when the previous month's equivalent period had zero revenue —
    // a percent change against zero is undefined, not "+∞%" or "0%".
    monthToDatePercentChange: number | null;
  };
  inspectors: {
    total: number;
  };
  customers: {
    totalRegistered: number;
    newToday: number;
    activeCustomers: number;
  };
}

export interface RevenueTrendPoint {
  date: string;
  bookings: number;
  revenue: number;
}

export interface TopCity {
  cityId: string;
  name: string;
  bookings: number;
  revenue: number;
}

@Injectable()
export class AdminService {
  constructor(
    @InjectModel(Booking.name)
    private readonly bookingModel: Model<BookingDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(City.name) private readonly cityModel: Model<CityDocument>,
  ) {}

  // "Revenue" here means the amount of non-cancelled bookings, not money
  // actually collected — there's no payment gateway wired up yet, so
  // paymentStatus is 'pending' on almost every booking indefinitely.
  // Gating this on paymentStatus === 'paid' would make the dashboard show
  // ~zero everywhere, which is less useful than the honest "booked value"
  // reading used here.
  async dashboardStats(): Promise<AdminDashboardStats> {
    const now = new Date();
    const todayStart = startOfDayUTC(now);
    const tomorrowStart = addDays(todayStart, 1);
    const yesterdayStart = addDays(todayStart, -1);
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const prevMonthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
    );
    const prevMonthSameDay = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, now.getUTCDate()),
    );
    const thirtyDaysAgo = addDays(todayStart, -30);
    const nonCancelled = { status: { $ne: BookingStatus.CANCELLED } };

    const [
      bookingsToday,
      bookingsYesterday,
      pendingAssignment,
      inProgress,
      completedToday,
      revenueToday,
      revenueYesterday,
      revenueMtd,
      revenuePrevMtd,
      totalInspectors,
      totalCustomers,
      newCustomersToday,
      activeCustomerIds,
    ] = await Promise.all([
      this.bookingModel.countDocuments({
        createdAt: { $gte: todayStart, $lt: tomorrowStart },
      }),
      this.bookingModel.countDocuments({
        createdAt: { $gte: yesterdayStart, $lt: todayStart },
      }),
      this.bookingModel.countDocuments({ status: BookingStatus.PENDING }),
      this.bookingModel.countDocuments({ status: BookingStatus.IN_PROGRESS }),
      this.bookingModel.countDocuments({
        status: BookingStatus.COMPLETED,
        updatedAt: { $gte: todayStart, $lt: tomorrowStart },
      }),
      this.sumAmount({
        ...nonCancelled,
        createdAt: { $gte: todayStart, $lt: tomorrowStart },
      }),
      this.sumAmount({
        ...nonCancelled,
        createdAt: { $gte: yesterdayStart, $lt: todayStart },
      }),
      this.sumAmount({ ...nonCancelled, createdAt: { $gte: monthStart } }),
      this.sumAmount({
        ...nonCancelled,
        createdAt: { $gte: prevMonthStart, $lt: prevMonthSameDay },
      }),
      this.userModel.countDocuments({ role: UserRole.INSPECTOR }),
      this.userModel.countDocuments({ role: UserRole.CUSTOMER }),
      this.userModel.countDocuments({
        role: UserRole.CUSTOMER,
        createdAt: { $gte: todayStart, $lt: tomorrowStart },
      }),
      this.bookingModel.distinct('customer', {
        createdAt: { $gte: thirtyDaysAgo },
      }),
    ]);

    const monthToDatePercentChange =
      revenuePrevMtd > 0
        ? Math.round(((revenueMtd - revenuePrevMtd) / revenuePrevMtd) * 100)
        : null;

    return {
      bookings: {
        today: bookingsToday,
        yesterday: bookingsYesterday,
        pendingAssignment,
        inProgress,
        completedToday,
      },
      revenue: {
        today: revenueToday,
        yesterday: revenueYesterday,
        monthToDate: revenueMtd,
        monthToDatePercentChange,
      },
      inspectors: {
        total: totalInspectors,
      },
      customers: {
        totalRegistered: totalCustomers,
        newToday: newCustomersToday,
        activeCustomers: activeCustomerIds.length,
      },
    };
  }

  async revenueTrend(days: number): Promise<RevenueTrendPoint[]> {
    const todayStart = startOfDayUTC(new Date());
    const rangeStart = addDays(todayStart, -(days - 1));

    const rows = await this.bookingModel.aggregate<{
      _id: string;
      bookings: number;
      revenue: number;
    }>([
      {
        $match: {
          status: { $ne: BookingStatus.CANCELLED },
          createdAt: { $gte: rangeStart },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          bookings: { $sum: 1 },
          revenue: { $sum: '$amount' },
        },
      },
    ]);
    const byDate = new Map(rows.map((r) => [r._id, r]));

    const result: RevenueTrendPoint[] = [];
    for (let i = 0; i < days; i++) {
      const key = addDays(rangeStart, i).toISOString().slice(0, 10);
      const row = byDate.get(key);
      result.push({
        date: key,
        bookings: row?.bookings ?? 0,
        revenue: row?.revenue ?? 0,
      });
    }
    return result;
  }

  async topCities(limit: number): Promise<TopCity[]> {
    const rows = await this.bookingModel.aggregate<{
      _id: Types.ObjectId;
      bookings: number;
      revenue: number;
    }>([
      { $match: { status: { $ne: BookingStatus.CANCELLED } } },
      {
        $group: {
          _id: '$cityId',
          bookings: { $sum: 1 },
          revenue: { $sum: '$amount' },
        },
      },
      { $sort: { bookings: -1 } },
      { $limit: limit },
    ]);

    const cities = await this.cityModel
      .find({ _id: { $in: rows.map((r) => r._id) } })
      .select('name')
      .exec();
    const nameById = new Map(cities.map((c) => [String(c._id), c.name]));

    return rows.map((r) => ({
      cityId: String(r._id),
      name: nameById.get(String(r._id)) ?? 'Unknown',
      bookings: r.bookings,
      revenue: r.revenue,
    }));
  }

  private async sumAmount(filter: Record<string, unknown>): Promise<number> {
    const result = await this.bookingModel.aggregate<{ total: number }>([
      { $match: filter },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    return result[0]?.total ?? 0;
  }
}
