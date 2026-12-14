import { ConflictException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as bcrypt from 'bcrypt';
import { AppModule } from '../app.module';
import { UsersService } from '../modules/users/users.service';
import { CitiesService } from '../modules/cities/cities.service';
import { CreateCityDto } from '../modules/cities/dto/create-city.dto';
import { VehicleMasterService } from '../modules/vehicle-master/vehicle-master.service';
import {
  SEED_VEHICLE_BRANDS,
  SEED_YEARS_AVAILABLE,
} from './seed-data/vehicle-master.seed-data';
import { CouponsService } from '../modules/coupons/coupons.service';
import { CreateCouponDto } from '../modules/coupons/dto/create-coupon.dto';
import { DiscountType } from '../common/enums/discount-type.enum';
import { ServiceType } from '../common/enums/service-type.enum';
import { UserRole } from '../schemas/user.schema';
import { InspectionTemplatesService } from '../modules/inspection-templates/inspection-templates.service';
import { SEED_INSPECTION_TEMPLATES } from './seed-data/inspection-templates.seed-data';

const BCRYPT_ROUNDS = 10;

interface SeedUser {
  email: string;
  phone: string;
  password: string;
  fullName: string;
  role: UserRole;
}

const SEED_USERS: SeedUser[] = [
  {
    email: 'superadmin@carboy.in',
    phone: '+919876500001',
    password: 'SuperAdmin@123',
    fullName: 'Super Admin',
    role: UserRole.SUPER_ADMIN,
  },
  {
    email: 'admin@carboy.in',
    phone: '+919876500002',
    password: 'Admin@123',
    fullName: 'Admin',
    role: UserRole.ADMIN,
  },
  {
    email: 'vijay@carboy.in',
    phone: '+919876500003',
    password: 'Inspector@123',
    fullName: 'Vijay Kumar',
    role: UserRole.INSPECTOR,
  },
  {
    email: 'rajan@carboy.in',
    phone: '+919876500004',
    password: 'Inspector@123',
    fullName: 'Rajan Mehta',
    role: UserRole.INSPECTOR,
  },
  {
    email: 'rahul@example.com',
    phone: '+919876543210',
    password: 'Customer@123',
    fullName: 'Rahul Sharma',
    role: UserRole.CUSTOMER,
  },
  {
    email: 'priya@example.com',
    phone: '+919876543211',
    password: 'Customer@123',
    fullName: 'Priya Patel',
    role: UserRole.CUSTOMER,
  },
];

const isProduction = process.env.NODE_ENV === 'production';

// Production never gets the demo accounts above (their passwords are public
// in this repo) — only one super admin whose credentials come from env.
function usersToSeed(): SeedUser[] {
  if (!isProduction) return SEED_USERS;
  const email = process.env.SEED_SUPERADMIN_EMAIL;
  const phone = process.env.SEED_SUPERADMIN_PHONE;
  const password = process.env.SEED_SUPERADMIN_PASSWORD;
  if (!email || !phone || !password) {
    throw new Error(
      'Set SEED_SUPERADMIN_EMAIL, SEED_SUPERADMIN_PHONE and SEED_SUPERADMIN_PASSWORD to seed production.',
    );
  }
  return [
    {
      email,
      phone,
      password,
      fullName: 'Super Admin',
      role: UserRole.SUPER_ADMIN,
    },
  ];
}

// Pincodes are a small representative sample per city, not exhaustive
// real coverage — enough to exercise check-serviceability, expandable
// later via the admin PATCH endpoint.
// Launching in Chennai only for now — every other city is seeded as
// inactive + coming-soon (not deleted, just dormant) so re-launching them
// later is a flag flip via the admin API, not a re-seed.
const SEED_CITIES: CreateCityDto[] = [
  {
    name: 'Chennai',
    state: 'Tamil Nadu',
    centerCoordinates: { lat: 13.0827, lng: 80.2707 },
    pincodes: ['600001', '600002', '600028', '600042'],
    launchedAt: '2024-01-15',
    // Matches the real number of active inspectors (Vijay Kumar, Rajan
    // Mehta) — once both are booked for a slot, it's genuinely full, not
    // an arbitrary cap. Bump this whenever a new inspector actually joins.
    maxBookingsPerSlot: 2,
  },
  {
    name: 'Coimbatore',
    state: 'Tamil Nadu',
    centerCoordinates: { lat: 11.0168, lng: 76.9558 },
    pincodes: ['641001', '641002', '641018'],
    launchedAt: '2024-02-01',
    isActive: false,
    isComingSoon: true,
  },
  {
    name: 'Bangalore',
    state: 'Karnataka',
    centerCoordinates: { lat: 12.9716, lng: 77.5946 },
    pincodes: ['560001', '560025', '560066', '560100'],
    launchedAt: '2024-01-15',
    isActive: false,
    isComingSoon: true,
  },
  {
    name: 'Mumbai',
    state: 'Maharashtra',
    centerCoordinates: { lat: 19.076, lng: 72.8777 },
    pincodes: ['400001', '400020', '400050', '400058'],
    launchedAt: '2024-01-15',
    isActive: false,
    isComingSoon: true,
  },
  {
    name: 'Delhi NCR',
    state: 'Delhi',
    centerCoordinates: { lat: 28.6139, lng: 77.209 },
    pincodes: ['110001', '110016', '110037', '122001'],
    launchedAt: '2024-03-01',
    isActive: false,
    isComingSoon: true,
  },
  {
    name: 'Pune',
    state: 'Maharashtra',
    centerCoordinates: { lat: 18.5204, lng: 73.8567 },
    pincodes: ['411001', '411014', '411045'],
    launchedAt: '2024-03-15',
    isActive: false,
    isComingSoon: true,
  },
  {
    name: 'Hyderabad',
    state: 'Telangana',
    centerCoordinates: { lat: 17.385, lng: 78.4867 },
    pincodes: ['500001', '500032', '500081'],
    launchedAt: '2024-04-01',
    isActive: false,
    isComingSoon: true,
  },
  {
    name: 'Ahmedabad',
    state: 'Gujarat',
    centerCoordinates: { lat: 23.0225, lng: 72.5714 },
    pincodes: ['380001', '380015'],
    isActive: false,
    isComingSoon: true,
  },
  {
    name: 'Kolkata',
    state: 'West Bengal',
    centerCoordinates: { lat: 22.5726, lng: 88.3639 },
    pincodes: ['700001', '700016', '700091'],
    isActive: false,
    isComingSoon: true,
  },
];

// Coupon codes only; applicableCities (Mumbai's id) is resolved at seed
// time below since it depends on the seeded city actually existing first.
const SEED_COUPONS: Array<
  Omit<CreateCouponDto, 'applicableCities'> & { cityName?: string }
> = [
  {
    code: 'WELCOME10',
    description: '10% off for first-time customers',
    discountType: DiscountType.PERCENTAGE,
    discountValue: 10,
    maxDiscountAmount: 200,
    isFirstTimeOnly: true,
    validFrom: '2024-01-01',
    validUntil: '2027-12-31',
  },
  {
    code: 'SAVE20',
    description: '20% off on all services',
    discountType: DiscountType.PERCENTAGE,
    discountValue: 20,
    maxDiscountAmount: 500,
    validFrom: '2024-01-01',
    validUntil: '2027-12-31',
  },
  {
    code: 'NEWUSER',
    description: '₹150 flat off for first-time customers',
    discountType: DiscountType.FLAT,
    discountValue: 150,
    isFirstTimeOnly: true,
    validFrom: '2024-01-01',
    validUntil: '2027-12-31',
  },
  {
    code: 'MUMBAI50',
    description: '₹50 off — Mumbai only',
    discountType: DiscountType.FLAT,
    discountValue: 50,
    cityName: 'Mumbai',
    validFrom: '2024-01-01',
    validUntil: '2027-12-31',
  },
  {
    code: 'PDI10',
    description: '10% off New Car PDI Inspection',
    discountType: DiscountType.PERCENTAGE,
    discountValue: 10,
    applicableServices: [ServiceType.PDI],
    validFrom: '2024-01-01',
    validUntil: '2027-12-31',
  },
];

// Boots the full app's DI container (no HTTP listener) so this reuses the
// exact same UsersService/schema/hashing the API itself runs — a raw
// second Mongoose connection here would risk drifting out of sync with
// real validation/defaults. Safe to re-run: existing emails are skipped,
// not duplicated or overwritten.
async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  const usersService = app.get(UsersService);
  const citiesService = app.get(CitiesService);
  const vehicleMasterService = app.get(VehicleMasterService);
  const couponsService = app.get(CouponsService);
  const inspectionTemplatesService = app.get(InspectionTemplatesService);

  const seedUsers = usersToSeed();
  for (const seedUser of seedUsers) {
    const existing = await usersService.findByEmail(seedUser.email);
    if (existing) {
      // eslint-disable-next-line no-console
      console.log(`SKIP    ${seedUser.email} (already exists)`);
      continue;
    }

    const hashedPassword = await bcrypt.hash(seedUser.password, BCRYPT_ROUNDS);
    await usersService.create({
      email: seedUser.email,
      phone: seedUser.phone,
      password: hashedPassword,
      fullName: seedUser.fullName,
      role: seedUser.role,
    });
    // eslint-disable-next-line no-console
    console.log(`CREATED ${seedUser.email} (${seedUser.role})`);
  }

  for (const seedCity of SEED_CITIES) {
    try {
      await citiesService.create(seedCity);
      // eslint-disable-next-line no-console
      console.log(`CREATED ${seedCity.name}`);
    } catch (err) {
      if (err instanceof ConflictException) {
        // eslint-disable-next-line no-console
        console.log(`SKIP    ${seedCity.name} (already exists)`);
        continue;
      }
      throw err;
    }
  }

  for (const seedBrand of SEED_VEHICLE_BRANDS) {
    let brand = await vehicleMasterService.findBrandByName(seedBrand.name);
    if (brand) {
      // eslint-disable-next-line no-console
      console.log(`SKIP    brand ${seedBrand.name} (already exists)`);
    } else {
      brand = await vehicleMasterService.createBrand({
        name: seedBrand.name,
        country: seedBrand.country,
        category: seedBrand.category,
        displayOrder: seedBrand.displayOrder,
      });
      // eslint-disable-next-line no-console
      console.log(`CREATED brand ${seedBrand.name}`);
    }

    let createdModels = 0;
    for (const seedModel of seedBrand.models) {
      try {
        await vehicleMasterService.createModel({
          brandId: String(brand._id),
          name: seedModel.name,
          category: seedModel.category,
          fuelTypes: seedModel.fuelTypes ?? seedBrand.defaultFuelTypes,
          transmissionTypes:
            seedModel.transmissionTypes ?? seedBrand.defaultTransmissionTypes,
          yearsAvailable: SEED_YEARS_AVAILABLE,
        });
        createdModels += 1;
      } catch (err) {
        if (err instanceof ConflictException) {
          continue;
        }
        throw err;
      }
    }
    // eslint-disable-next-line no-console
    console.log(
      `        -> ${createdModels}/${seedBrand.models.length} models created for ${seedBrand.name}`,
    );
  }

  const superAdminSeed = seedUsers.find((u) => u.role === UserRole.SUPER_ADMIN);
  const superAdmin = superAdminSeed
    ? await usersService.findByEmail(superAdminSeed.email)
    : null;
  // Demo coupons (e.g. SAVE20) are dev-only; real ones are created from the CRM.
  if (superAdmin && !isProduction) {
    for (const { cityName, ...seedCoupon } of SEED_COUPONS) {
      const existing = await couponsService.findByCode(seedCoupon.code);
      if (existing) {
        // eslint-disable-next-line no-console
        console.log(`SKIP    coupon ${seedCoupon.code} (already exists)`);
        continue;
      }
      let applicableCities: string[] | undefined;
      if (cityName) {
        const city = await citiesService.findBySlug(cityName.toLowerCase());
        // findBySlug's lean/JSON-normalized result has _id as a string,
        // just not declared on the City class's TS type.
        applicableCities = [(city as unknown as { _id: string })._id];
      }
      await couponsService.adminCreate(
        { ...seedCoupon, applicableCities },
        String(superAdmin._id),
      );
      // eslint-disable-next-line no-console
      console.log(`CREATED coupon ${seedCoupon.code}`);
    }
  }

  if (superAdmin) {
    for (const seedTemplate of SEED_INSPECTION_TEMPLATES) {
      try {
        await inspectionTemplatesService.adminCreate(
          seedTemplate,
          String(superAdmin._id),
        );
        // eslint-disable-next-line no-console
        console.log(`CREATED inspection template ${seedTemplate.slug}`);
      } catch (err) {
        if (err instanceof ConflictException) {
          // eslint-disable-next-line no-console
          console.log(
            `SKIP    inspection template ${seedTemplate.slug} (already exists)`,
          );
          continue;
        }
        throw err;
      }
    }
  }

  await app.close();
  // eslint-disable-next-line no-console
  console.log('Seed complete.');
}

seed().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Seed failed:', err);
  process.exit(1);
});
