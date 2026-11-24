import { BrandCategory } from '../../common/enums/brand-category.enum';
import { VehicleBodyCategory } from '../../common/enums/vehicle-body-category.enum';
import { FuelType, TransmissionType } from '../../common/enums/vehicle.enum';

export interface SeedModelData {
  name: string;
  category: VehicleBodyCategory;
  fuelTypes?: FuelType[];
  transmissionTypes?: TransmissionType[];
}

export interface SeedBrandData {
  name: string;
  country: string;
  category: BrandCategory;
  displayOrder: number;
  defaultFuelTypes: FuelType[];
  defaultTransmissionTypes: TransmissionType[];
  models: SeedModelData[];
}

// Uniform range across every seeded model — real per-model launch-year
// data isn't available here, and a fabricated precise range per model
// would be worse than an honest uniform default; easily corrected later
// through real data entry once an update endpoint exists. `to` tracks
// the current year at seed time rather than a hardcoded year, so it
// doesn't go stale.
export const SEED_YEARS_AVAILABLE = {
  from: 2008,
  to: new Date().getFullYear(),
};

const MASS_MARKET_DEFAULTS = {
  category: BrandCategory.MASS_MARKET,
  defaultFuelTypes: [FuelType.PETROL, FuelType.DIESEL],
  defaultTransmissionTypes: [
    TransmissionType.MANUAL,
    TransmissionType.AUTOMATIC,
  ],
};

const PREMIUM_DEFAULTS = {
  category: BrandCategory.PREMIUM,
  // The Indian luxury market is overwhelmingly automatic-only in practice.
  defaultFuelTypes: [FuelType.PETROL, FuelType.DIESEL],
  defaultTransmissionTypes: [TransmissionType.AUTOMATIC],
};

export const SEED_VEHICLE_BRANDS: SeedBrandData[] = [
  {
    name: 'Maruti Suzuki',
    country: 'India',
    displayOrder: 1,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'Swift', category: VehicleBodyCategory.HATCHBACK },
      {
        name: 'Alto',
        category: VehicleBodyCategory.HATCHBACK,
        transmissionTypes: [TransmissionType.MANUAL],
      },
      { name: 'Baleno', category: VehicleBodyCategory.HATCHBACK },
      { name: 'Dzire', category: VehicleBodyCategory.SEDAN },
      { name: 'Ertiga', category: VehicleBodyCategory.MUV },
      { name: 'Wagon R', category: VehicleBodyCategory.HATCHBACK },
      { name: 'Vitara Brezza', category: VehicleBodyCategory.SUV },
      { name: 'Ciaz', category: VehicleBodyCategory.SEDAN },
      {
        name: 'S-Presso',
        category: VehicleBodyCategory.HATCHBACK,
        transmissionTypes: [TransmissionType.MANUAL],
      },
      { name: 'Ignis', category: VehicleBodyCategory.HATCHBACK },
      { name: 'XL6', category: VehicleBodyCategory.MUV },
      { name: 'Grand Vitara', category: VehicleBodyCategory.SUV },
    ],
  },
  {
    name: 'Hyundai',
    country: 'South Korea',
    displayOrder: 2,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'i10', category: VehicleBodyCategory.HATCHBACK },
      { name: 'i20', category: VehicleBodyCategory.HATCHBACK },
      { name: 'Verna', category: VehicleBodyCategory.SEDAN },
      { name: 'Creta', category: VehicleBodyCategory.SUV },
      { name: 'Venue', category: VehicleBodyCategory.SUV },
      { name: 'Alcazar', category: VehicleBodyCategory.SUV },
      { name: 'Aura', category: VehicleBodyCategory.SEDAN },
      { name: 'Grand i10 Nios', category: VehicleBodyCategory.HATCHBACK },
      { name: 'Tucson', category: VehicleBodyCategory.SUV },
      {
        name: 'Kona',
        category: VehicleBodyCategory.SUV,
        fuelTypes: [FuelType.ELECTRIC],
        transmissionTypes: [TransmissionType.AUTOMATIC],
      },
    ],
  },
  {
    name: 'Tata',
    country: 'India',
    displayOrder: 3,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'Nexon', category: VehicleBodyCategory.SUV },
      { name: 'Punch', category: VehicleBodyCategory.SUV },
      { name: 'Tiago', category: VehicleBodyCategory.HATCHBACK },
      { name: 'Tigor', category: VehicleBodyCategory.SEDAN },
      { name: 'Altroz', category: VehicleBodyCategory.HATCHBACK },
      { name: 'Harrier', category: VehicleBodyCategory.SUV },
      { name: 'Safari', category: VehicleBodyCategory.SUV },
      {
        name: 'Nano',
        category: VehicleBodyCategory.HATCHBACK,
        transmissionTypes: [TransmissionType.MANUAL],
      },
    ],
  },
  {
    name: 'Mahindra',
    country: 'India',
    displayOrder: 4,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'Scorpio', category: VehicleBodyCategory.SUV },
      { name: 'XUV700', category: VehicleBodyCategory.SUV },
      { name: 'Thar', category: VehicleBodyCategory.SUV },
      { name: 'XUV300', category: VehicleBodyCategory.SUV },
      { name: 'Bolero', category: VehicleBodyCategory.SUV },
      { name: 'XUV500', category: VehicleBodyCategory.SUV },
      { name: 'KUV100', category: VehicleBodyCategory.SUV },
      { name: 'Marazzo', category: VehicleBodyCategory.MUV },
    ],
  },
  {
    name: 'Honda',
    country: 'Japan',
    displayOrder: 5,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'City', category: VehicleBodyCategory.SEDAN },
      { name: 'Amaze', category: VehicleBodyCategory.SEDAN },
      { name: 'WR-V', category: VehicleBodyCategory.SUV },
      { name: 'Jazz', category: VehicleBodyCategory.HATCHBACK },
      { name: 'CR-V', category: VehicleBodyCategory.SUV },
      { name: 'Elevate', category: VehicleBodyCategory.SUV },
    ],
  },
  {
    name: 'Toyota',
    country: 'Japan',
    displayOrder: 6,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'Innova Crysta', category: VehicleBodyCategory.MUV },
      { name: 'Fortuner', category: VehicleBodyCategory.SUV },
      {
        name: 'Camry',
        category: VehicleBodyCategory.SEDAN,
        fuelTypes: [FuelType.PETROL, FuelType.HYBRID],
        transmissionTypes: [TransmissionType.AUTOMATIC],
      },
      { name: 'Corolla', category: VehicleBodyCategory.SEDAN },
      { name: 'Urban Cruiser', category: VehicleBodyCategory.SUV },
      { name: 'Glanza', category: VehicleBodyCategory.HATCHBACK },
      {
        name: 'Vellfire',
        category: VehicleBodyCategory.MUV,
        transmissionTypes: [TransmissionType.AUTOMATIC],
      },
    ],
  },
  {
    name: 'Kia',
    country: 'South Korea',
    displayOrder: 7,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'Seltos', category: VehicleBodyCategory.SUV },
      { name: 'Sonet', category: VehicleBodyCategory.SUV },
      {
        name: 'Carnival',
        category: VehicleBodyCategory.MUV,
        transmissionTypes: [TransmissionType.AUTOMATIC],
      },
      {
        name: 'EV6',
        category: VehicleBodyCategory.SUV,
        fuelTypes: [FuelType.ELECTRIC],
        transmissionTypes: [TransmissionType.AUTOMATIC],
      },
      { name: 'Carens', category: VehicleBodyCategory.MUV },
    ],
  },
  {
    name: 'Renault',
    country: 'France',
    displayOrder: 8,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'Kwid', category: VehicleBodyCategory.HATCHBACK },
      { name: 'Triber', category: VehicleBodyCategory.MUV },
      { name: 'Kiger', category: VehicleBodyCategory.SUV },
      { name: 'Duster', category: VehicleBodyCategory.SUV },
    ],
  },
  {
    name: 'Nissan',
    country: 'Japan',
    displayOrder: 9,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'Magnite', category: VehicleBodyCategory.SUV },
      { name: 'Kicks', category: VehicleBodyCategory.SUV },
      { name: 'Sunny', category: VehicleBodyCategory.SEDAN },
    ],
  },
  {
    name: 'Ford',
    country: 'United States',
    displayOrder: 10,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'EcoSport', category: VehicleBodyCategory.SUV },
      { name: 'Endeavour', category: VehicleBodyCategory.SUV },
      { name: 'Figo', category: VehicleBodyCategory.HATCHBACK },
      { name: 'Aspire', category: VehicleBodyCategory.SEDAN },
      { name: 'Freestyle', category: VehicleBodyCategory.HATCHBACK },
    ],
  },
  {
    name: 'Volkswagen',
    country: 'Germany',
    displayOrder: 11,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'Polo', category: VehicleBodyCategory.HATCHBACK },
      { name: 'Vento', category: VehicleBodyCategory.SEDAN },
      { name: 'Virtus', category: VehicleBodyCategory.SEDAN },
      { name: 'Taigun', category: VehicleBodyCategory.SUV },
      {
        name: 'Tiguan',
        category: VehicleBodyCategory.SUV,
        transmissionTypes: [TransmissionType.AUTOMATIC],
      },
    ],
  },
  {
    name: 'Skoda',
    country: 'Czech Republic',
    displayOrder: 12,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'Rapid', category: VehicleBodyCategory.SEDAN },
      {
        name: 'Superb',
        category: VehicleBodyCategory.SEDAN,
        transmissionTypes: [TransmissionType.AUTOMATIC],
      },
      { name: 'Slavia', category: VehicleBodyCategory.SEDAN },
      { name: 'Kushaq', category: VehicleBodyCategory.SUV },
      {
        name: 'Kodiaq',
        category: VehicleBodyCategory.SUV,
        transmissionTypes: [TransmissionType.AUTOMATIC],
      },
    ],
  },
  {
    name: 'MG',
    country: 'China',
    displayOrder: 13,
    ...MASS_MARKET_DEFAULTS,
    models: [
      { name: 'Hector', category: VehicleBodyCategory.SUV },
      { name: 'Astor', category: VehicleBodyCategory.SUV },
      {
        name: 'Gloster',
        category: VehicleBodyCategory.SUV,
        transmissionTypes: [TransmissionType.AUTOMATIC],
      },
      {
        name: 'ZS EV',
        category: VehicleBodyCategory.SUV,
        fuelTypes: [FuelType.ELECTRIC],
        transmissionTypes: [TransmissionType.AUTOMATIC],
      },
    ],
  },
  {
    name: 'BMW',
    country: 'Germany',
    displayOrder: 14,
    ...PREMIUM_DEFAULTS,
    models: [
      { name: '3 Series', category: VehicleBodyCategory.SEDAN },
      { name: '5 Series', category: VehicleBodyCategory.SEDAN },
      { name: 'X1', category: VehicleBodyCategory.SUV },
      { name: 'X3', category: VehicleBodyCategory.SUV },
      { name: 'X5', category: VehicleBodyCategory.SUV },
      { name: 'X7', category: VehicleBodyCategory.SUV },
      { name: 'Z4', category: VehicleBodyCategory.CONVERTIBLE },
      {
        name: 'i7',
        category: VehicleBodyCategory.SEDAN,
        fuelTypes: [FuelType.ELECTRIC],
      },
    ],
  },
  {
    name: 'Mercedes-Benz',
    country: 'Germany',
    displayOrder: 15,
    ...PREMIUM_DEFAULTS,
    models: [
      { name: 'A-Class', category: VehicleBodyCategory.HATCHBACK },
      { name: 'C-Class', category: VehicleBodyCategory.SEDAN },
      { name: 'E-Class', category: VehicleBodyCategory.SEDAN },
      { name: 'GLA', category: VehicleBodyCategory.SUV },
      { name: 'GLC', category: VehicleBodyCategory.SUV },
      { name: 'GLE', category: VehicleBodyCategory.SUV },
      { name: 'GLS', category: VehicleBodyCategory.SUV },
      { name: 'S-Class', category: VehicleBodyCategory.SEDAN },
    ],
  },
  {
    name: 'Audi',
    country: 'Germany',
    displayOrder: 16,
    ...PREMIUM_DEFAULTS,
    models: [
      { name: 'A3', category: VehicleBodyCategory.SEDAN },
      { name: 'A4', category: VehicleBodyCategory.SEDAN },
      { name: 'A6', category: VehicleBodyCategory.SEDAN },
      { name: 'A8', category: VehicleBodyCategory.SEDAN },
      { name: 'Q3', category: VehicleBodyCategory.SUV },
      { name: 'Q5', category: VehicleBodyCategory.SUV },
      { name: 'Q7', category: VehicleBodyCategory.SUV },
      { name: 'Q8', category: VehicleBodyCategory.SUV },
      {
        name: 'e-tron',
        category: VehicleBodyCategory.SUV,
        fuelTypes: [FuelType.ELECTRIC],
      },
    ],
  },
  {
    name: 'Volvo',
    country: 'Sweden',
    displayOrder: 17,
    ...PREMIUM_DEFAULTS,
    models: [
      { name: 'XC40', category: VehicleBodyCategory.SUV },
      { name: 'XC60', category: VehicleBodyCategory.SUV },
      { name: 'XC90', category: VehicleBodyCategory.SUV },
      { name: 'S90', category: VehicleBodyCategory.SEDAN },
      { name: 'V90', category: VehicleBodyCategory.MUV },
    ],
  },
  {
    name: 'Jaguar',
    country: 'United Kingdom',
    displayOrder: 18,
    ...PREMIUM_DEFAULTS,
    models: [
      { name: 'F-Pace', category: VehicleBodyCategory.SUV },
      { name: 'XE', category: VehicleBodyCategory.SEDAN },
      { name: 'XF', category: VehicleBodyCategory.SEDAN },
    ],
  },
  {
    name: 'Land Rover',
    country: 'United Kingdom',
    displayOrder: 19,
    ...PREMIUM_DEFAULTS,
    models: [
      { name: 'Discovery', category: VehicleBodyCategory.SUV },
      { name: 'Defender', category: VehicleBodyCategory.SUV },
      { name: 'Range Rover', category: VehicleBodyCategory.SUV },
    ],
  },
];
