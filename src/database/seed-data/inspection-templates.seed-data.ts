import { ServiceType } from '../../common/enums/service-type.enum';
import { TemplateVehicleCategory } from '../../common/enums/template-vehicle-category.enum';
import { InspectionItemType } from '../../common/enums/inspection-item-type.enum';
import { InspectionItemStatus } from '../../common/enums/inspection-item-status.enum';
import {
  CreateInspectionTemplateDto,
  TemplateItemDto,
  TemplateSectionDto,
  TemplateSubItemDto,
} from '../../modules/inspection-templates/dto/create-inspection-template.dto';

// Item-level `weight` and section-level `weight` are two different scales:
// section.weight is a 0-100 percentage of the overall score (every
// template's sections sum to exactly 100), while item.weight is a small
// multiplier (1-3) for how much a single item matters within its own
// section — e.g. a brake pad reading counts for more than a trim clip.
const STATUS_BASIC = [
  InspectionItemStatus.NORMAL,
  InspectionItemStatus.WARNING,
  InspectionItemStatus.CRITICAL,
  InspectionItemStatus.NOT_CHECKED,
];
const STATUS_COSMETIC = [
  InspectionItemStatus.NORMAL,
  InspectionItemStatus.WARNING,
  InspectionItemStatus.CRITICAL,
  InspectionItemStatus.REPAINTED,
  InspectionItemStatus.REPLACED,
  InspectionItemStatus.NOT_CHECKED,
];
const STATUS_GLASS_LAMP = [
  InspectionItemStatus.NORMAL,
  InspectionItemStatus.WARNING,
  InspectionItemStatus.CRITICAL,
  InspectionItemStatus.DAMAGED,
  InspectionItemStatus.REPLACED,
  InspectionItemStatus.NOT_CHECKED,
];

interface ItemDef {
  label: string;
  type?: InspectionItemType;
  guidance?: string;
  photoRequired?: boolean;
  photoCountMin?: number;
  allowedStatuses?: InspectionItemStatus[];
  weight?: number;
  subItems?: TemplateSubItemDto[];
}

// Pulls a subset of a pool, in the given order, turning each ItemDef into
// a full TemplateItemDto with sane defaults — this is what keeps 465
// checklist items across 5 templates from becoming 465 hand-written
// literals: every item's real guidance text is authored once in its pool.
function pick(
  pool: Record<string, ItemDef>,
  ids: string[],
  overrides?: Record<string, Partial<ItemDef>>,
): TemplateItemDto[] {
  return ids.map((id) => {
    const def = pool[id];
    if (!def) {
      throw new Error(`Unknown inspection item id "${id}" — check the pool`);
    }
    const merged = { ...def, ...overrides?.[id] };
    return {
      id,
      label: merged.label,
      type: merged.type ?? InspectionItemType.STATUS_SELECT,
      required: true,
      photoRequired: merged.photoRequired ?? false,
      photoCountMin: merged.photoCountMin ?? (merged.photoRequired ? 1 : 0),
      allowedStatuses:
        merged.type === InspectionItemType.NUMBER_INPUT ||
        merged.type === InspectionItemType.TEXT_AREA ||
        merged.type === InspectionItemType.COMPOSITE ||
        merged.type === InspectionItemType.PHOTO
          ? []
          : (merged.allowedStatuses ?? STATUS_BASIC),
      guidance: merged.guidance,
      weight: merged.weight ?? 1,
      subItems: merged.subItems,
    };
  });
}

function section(
  id: string,
  name: string,
  icon: string,
  weight: number,
  items: TemplateItemDto[],
): TemplateSectionDto {
  return { id, name, icon, weight, items };
}

// ---------------------------------------------------------------------------
// Used-car pools (shared by Standard, Comprehensive, and Fleet)
// ---------------------------------------------------------------------------

const EXTERIOR_POOL: Record<string, ItemDef> = {
  'front-bumper': {
    label: 'Front Bumper',
    guidance:
      'Check for cracks, scratches, paint mismatch, and loose mounting clips.',
    photoRequired: true,
    allowedStatuses: STATUS_COSMETIC,
  },
  'rear-bumper': {
    label: 'Rear Bumper',
    guidance:
      'Check for cracks, scratches, paint mismatch, and parking-dent history.',
    photoRequired: true,
    allowedStatuses: STATUS_COSMETIC,
  },
  bonnet: {
    label: 'Bonnet / Hood',
    guidance:
      'Check for dents, paint overspray, and panel gap alignment with the fenders.',
    photoRequired: true,
    allowedStatuses: STATUS_COSMETIC,
  },
  roof: {
    label: 'Roof Panel',
    guidance:
      'Check for dents, hail damage, and paint consistency with the rest of the body.',
    photoRequired: true,
    allowedStatuses: STATUS_COSMETIC,
  },
  'front-windshield': {
    label: 'Front Windshield',
    guidance:
      'Check for cracks, chips, deep wiper-arc scratches, and tint film condition.',
    photoRequired: true,
    allowedStatuses: STATUS_GLASS_LAMP,
    weight: 2,
  },
  'rear-windshield': {
    label: 'Rear Windshield',
    guidance: 'Check for cracks, chips, and defogger grid continuity.',
    allowedStatuses: STATUS_GLASS_LAMP,
  },
  'front-left-door': {
    label: 'Front Left Door',
    guidance:
      'Check panel condition, hinge sag, and door-close sound for looseness.',
    photoRequired: true,
    allowedStatuses: STATUS_COSMETIC,
  },
  'front-right-door': {
    label: 'Front Right Door',
    guidance:
      'Check panel condition, hinge sag, and door-close sound for looseness.',
    photoRequired: true,
    allowedStatuses: STATUS_COSMETIC,
  },
  'rear-left-door': {
    label: 'Rear Left Door',
    guidance:
      'Check panel condition, hinge sag, and door-close sound for looseness.',
    photoRequired: true,
    allowedStatuses: STATUS_COSMETIC,
  },
  'rear-right-door': {
    label: 'Rear Right Door',
    guidance:
      'Check panel condition, hinge sag, and door-close sound for looseness.',
    photoRequired: true,
    allowedStatuses: STATUS_COSMETIC,
  },
  'left-fender-front': {
    label: 'Left Front Fender',
    guidance:
      'Check for dents, rust at the wheel-arch seam, and paint mismatch.',
    allowedStatuses: STATUS_COSMETIC,
  },
  'right-fender-front': {
    label: 'Right Front Fender',
    guidance:
      'Check for dents, rust at the wheel-arch seam, and paint mismatch.',
    allowedStatuses: STATUS_COSMETIC,
  },
  'left-quarter-panel': {
    label: 'Left Rear Quarter Panel',
    guidance:
      'Check for dents, rust, and paint mismatch — a common accident-repair giveaway.',
    allowedStatuses: STATUS_COSMETIC,
  },
  'right-quarter-panel': {
    label: 'Right Rear Quarter Panel',
    guidance:
      'Check for dents, rust, and paint mismatch — a common accident-repair giveaway.',
    allowedStatuses: STATUS_COSMETIC,
  },
  'boot-lid': {
    label: 'Boot Lid / Tailgate',
    guidance:
      'Check panel alignment, rubber seal condition, and latch operation.',
    photoRequired: true,
    allowedStatuses: STATUS_COSMETIC,
  },
  'left-orvm': {
    label: 'Left Side Mirror (ORVM)',
    guidance:
      'Check housing condition, glass crack, fold/power function, and indicator repeater.',
    allowedStatuses: STATUS_GLASS_LAMP,
  },
  'right-orvm': {
    label: 'Right Side Mirror (ORVM)',
    guidance:
      'Check housing condition, glass crack, fold/power function, and indicator repeater.',
    allowedStatuses: STATUS_GLASS_LAMP,
  },
  'headlamp-left': {
    label: 'Left Headlamp',
    guidance:
      'Check lens clarity, internal fogging/moisture, and housing crack or yellowing.',
    allowedStatuses: STATUS_GLASS_LAMP,
  },
  'headlamp-right': {
    label: 'Right Headlamp',
    guidance:
      'Check lens clarity, internal fogging/moisture, and housing crack or yellowing.',
    allowedStatuses: STATUS_GLASS_LAMP,
  },
  'taillamp-left': {
    label: 'Left Tail Lamp',
    guidance: 'Check lens crack, moisture ingress, and lamp housing fitment.',
    allowedStatuses: STATUS_GLASS_LAMP,
  },
  'taillamp-right': {
    label: 'Right Tail Lamp',
    guidance: 'Check lens crack, moisture ingress, and lamp housing fitment.',
    allowedStatuses: STATUS_GLASS_LAMP,
  },
  'front-grille': {
    label: 'Front Grille',
    guidance:
      'Check for broken slats, missing badge, and clip damage from past removal.',
    allowedStatuses: STATUS_COSMETIC,
  },
  'roof-rails': {
    label: 'Roof Rails / Antenna',
    guidance: 'Check mounting security, corrosion, and antenna base seal.',
  },
  'underbody-paint': {
    label: 'Underbody & Paint Thickness',
    type: InspectionItemType.COMPOSITE,
    guidance:
      'Run a paint-thickness gauge across each panel to flag hidden repaint/filler work.',
    weight: 3,
    subItems: [
      {
        id: 'reading-bonnet',
        label: 'Bonnet (microns)',
        type: InspectionItemType.NUMBER_INPUT,
        options: [],
      },
      {
        id: 'reading-roof',
        label: 'Roof (microns)',
        type: InspectionItemType.NUMBER_INPUT,
        options: [],
      },
      {
        id: 'reading-doors',
        label: 'Doors Avg (microns)',
        type: InspectionItemType.NUMBER_INPUT,
        options: [],
      },
      {
        id: 'underbody-condition',
        label: 'Underbody Rust/Coating',
        type: InspectionItemType.STATUS_SELECT,
        options: ['normal', 'surface_rust', 'structural_rust', 'recoated'],
      },
    ],
  },
  'panel-gaps': {
    label: 'Panel Gap & Alignment Check',
    guidance:
      'Sight down each body line for uneven gaps — a strong indicator of past accident repair.',
    weight: 2,
  },
};

const ENGINE_POOL: Record<string, ItemDef> = {
  'engine-oil-level': {
    label: 'Engine Oil Level',
    guidance:
      'Check dipstick level is between min/max marks with the engine cold and on level ground.',
  },
  'engine-oil-condition': {
    label: 'Engine Oil Condition',
    guidance:
      'Check oil colour and texture on the dipstick — milky or gritty oil signals a deeper problem.',
    weight: 2,
  },
  'coolant-level': {
    label: 'Coolant Level',
    guidance:
      'Check the coolant reservoir is between min/max marks and colour is not rusty brown.',
  },
  'coolant-condition': {
    label: 'Coolant Condition',
    guidance:
      'Check for oil-in-coolant contamination, a sign of a failing head gasket.',
    weight: 2,
  },
  'brake-fluid-level': {
    label: 'Brake Fluid Level',
    guidance:
      'Check the reservoir is between min/max and fluid is not dark brown.',
  },
  'power-steering-fluid': {
    label: 'Power Steering Fluid',
    guidance:
      'Check fluid level and look for leaks around the reservoir cap and pump.',
  },
  'battery-terminals': {
    label: 'Battery Terminals',
    guidance: 'Check for corrosion buildup and terminal clamp tightness.',
  },
  'battery-health': {
    label: 'Battery Health',
    type: InspectionItemType.COMPOSITE,
    guidance:
      'Load-test the battery and record voltage and manufacture date from the case label.',
    weight: 2,
    subItems: [
      {
        id: 'voltage',
        label: 'Resting Voltage (V)',
        type: InspectionItemType.NUMBER_INPUT,
        options: [],
      },
      {
        id: 'age-years',
        label: 'Battery Age (Years)',
        type: InspectionItemType.NUMBER_INPUT,
        options: [],
      },
      {
        id: 'case-condition',
        label: 'Case/Terminal Condition',
        type: InspectionItemType.STATUS_SELECT,
        options: ['normal', 'corroded', 'swollen', 'leaking'],
      },
    ],
  },
  'battery-tray-corrosion': {
    label: 'Battery Tray & Hold-down',
    guidance:
      'Check the tray and clamp for acid corrosion and secure hold-down fitment.',
  },
  'radiator-condition': {
    label: 'Radiator Condition',
    guidance:
      'Check fins for damage/blockage and look for weeping at the end tanks.',
  },
  'radiator-fan': {
    label: 'Radiator Fan & Shroud',
    guidance:
      'Check blade cracks, shroud fitment, and that the fan clutch/motor engages correctly.',
  },
  'drive-belts': {
    label: 'Drive Belts',
    guidance:
      'Check for cracking, fraying, and correct tension on the serpentine/accessory belts.',
    weight: 2,
  },
  'timing-belt-cover': {
    label: 'Timing Belt/Chain Cover',
    guidance:
      'Check cover seal for oil seepage and confirm last replacement interval from service history.',
    weight: 2,
  },
  'hoses-pipes': {
    label: 'Hoses & Pipes',
    guidance:
      'Check coolant and vacuum hoses for cracking, swelling, and clamp security.',
  },
  'engine-mounts': {
    label: 'Engine Mounts',
    guidance:
      'Check for excessive engine shift under load and torn/perished rubber mounts.',
    weight: 2,
  },
  'oil-leaks': {
    label: 'Oil Leaks',
    guidance:
      'Inspect the sump, valve cover, and front/rear crank seals for active seepage.',
    photoRequired: true,
    weight: 2,
  },
  'coolant-leaks': {
    label: 'Coolant Leaks',
    guidance:
      'Inspect hose joints, radiator, and water pump weep hole for active leaks.',
    photoRequired: true,
    weight: 2,
  },
  'air-filter-condition': {
    label: 'Air Filter Condition',
    guidance:
      'Open the air box and check for dust loading, debris, or rodent damage.',
  },
  'engine-bay-wiring': {
    label: 'Engine Bay Wiring',
    guidance:
      'Check for loose connectors, exposed/taped wiring, and rodent-bite damage on harnesses.',
  },
  'spark-plugs-condition': {
    label: 'Spark Plugs',
    guidance:
      'Where accessible, check electrode wear and deposit colour for combustion health.',
  },
  'fuel-injector-lines': {
    label: 'Fuel Lines & Injector Rail',
    guidance:
      'Check for fuel odour, weeping at banjo fittings, and line chafing.',
    weight: 2,
  },
  'exhaust-manifold': {
    label: 'Exhaust Manifold & Downpipe',
    guidance:
      'Check for cracked manifold, blown gasket (ticking noise), and corroded downpipe.',
  },
  'turbo-unit-condition': {
    label: 'Turbocharger Unit',
    guidance:
      'Where fitted, check for oil at the inlet pipe, boost-hose cracking, and shaft play.',
  },
  'engine-noise-idle': {
    label: 'Engine Noise at Idle',
    guidance:
      'Listen for knocking, ticking, or whining with the engine warm and idling.',
    weight: 2,
  },
  'engine-vibration-idle': {
    label: 'Engine Vibration at Idle',
    guidance:
      'Check for excessive shake at idle, which can indicate misfire or a failing mount.',
  },
  'engine-bay-cleanliness': {
    label: 'Engine Bay Cleanliness',
    guidance:
      'Excessive fresh cleaning right before sale can mask leaks — note if the bay looks unusually fresh.',
  },
  'ac-compressor': {
    label: 'AC Compressor',
    guidance:
      'Check pulley/clutch engagement, belt noise, and refrigerant line frosting.',
  },
  'alternator-condition': {
    label: 'Alternator',
    guidance:
      'Check belt tension, bearing noise, and mounting bracket security.',
  },
  'starter-motor-condition': {
    label: 'Starter Motor',
    guidance:
      'Listen for grinding or slow crank on start, which indicates starter or ring-gear wear.',
  },
  'fuel-pump-condition': {
    label: 'Fuel Pump Condition',
    guidance:
      'Listen for excessive whine from the tank and check for consistent fuel pressure on start.',
  },
};

const INTERIOR_POOL: Record<string, ItemDef> = {
  'dashboard-condition': {
    label: 'Dashboard Condition',
    guidance:
      'Check for cracks, sun fade, loose trim, and warning-light cluster behind the panel.',
  },
  'instrument-cluster-function': {
    label: 'Instrument Cluster',
    guidance:
      'Check all gauges respond correctly and the display is free of flicker or dead pixels.',
  },
  'warning-lights-check': {
    label: 'Dashboard Warning Lights',
    guidance:
      'Confirm all warning lights illuminate on key-on self-test and clear after engine start.',
    weight: 2,
  },
  'infotainment-system': {
    label: 'Infotainment System',
    guidance:
      'Check touchscreen response, Bluetooth pairing, and reverse-camera feed if fitted.',
  },
  'steering-wheel-condition': {
    label: 'Steering Wheel',
    guidance:
      'Check wheel-cover wear, tilt/telescope adjustment, and mounted control buttons.',
  },
  'horn-function': {
    label: 'Horn',
    guidance:
      'Check horn sounds clearly on both the wheel pad and any secondary button.',
  },
  'seats-front-condition': {
    label: 'Front Seats Condition',
    guidance:
      'Check upholstery wear, seat rail/recline mechanism, and bolster cracking.',
    photoRequired: true,
  },
  'seats-rear-condition': {
    label: 'Rear Seats Condition',
    guidance:
      'Check upholstery wear, fold/split function, and headrest condition.',
  },
  'seatbelts-function': {
    label: 'Seatbelts',
    guidance:
      'Check retractor action, buckle click, and webbing for fraying on every seating position.',
    weight: 2,
  },
  'upholstery-condition': {
    label: 'Upholstery & Trim',
    guidance:
      'Check door cards, pillar trims, and carpet for tears, stains, or water-damage odour.',
  },
  'headliner-condition': {
    label: 'Headliner Condition',
    guidance:
      'Check for sagging, staining, or adhesive failure, especially above the sunroof.',
  },
  'door-trims-condition': {
    label: 'Door Trims',
    guidance:
      'Check armrest, window switch panel, and speaker grille fitment on all doors.',
  },
  'power-windows-function': {
    label: 'Power Windows',
    guidance:
      'Check every window for smooth travel, one-touch auto-up/down, and anti-pinch function.',
  },
  'central-locking-function': {
    label: 'Central Locking',
    guidance:
      'Check remote lock/unlock range and that every door locks and unlocks together.',
  },
  'ac-cooling-performance': {
    label: 'AC Cooling Performance',
    guidance:
      'Run AC at max for 5 minutes and check vent temperature drop and blower noise.',
    weight: 2,
  },
  'ac-heating-performance': {
    label: 'Heater Performance',
    guidance: 'Check heater output and blend-door operation across fan speeds.',
  },
  'interior-lights-function': {
    label: 'Interior Lights',
    guidance:
      'Check dome, map, boot, and glovebox lights, including door-open trigger.',
  },
  'odometer-reading': {
    label: 'Odometer Reading',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'Record the exact displayed odometer reading (km) and photograph it as evidence.',
    photoRequired: true,
    weight: 2,
  },
  'interior-odor-check': {
    label: 'Interior Odour Check',
    guidance:
      'Check for mould, smoke, or flood-damage smell, especially under seats and carpet edges.',
  },
  'sunroof-function': {
    label: 'Sunroof Function',
    guidance:
      'Where fitted, check open/close/tilt operation and drain-tube/seal condition.',
  },
};

const ELECTRICAL_POOL: Record<string, ItemDef> = {
  'headlamp-function': {
    label: 'Headlamp Function (Low/High Beam)',
    guidance: 'Check both beams on both sides for correct operation and aim.',
  },
  'taillamp-function': {
    label: 'Tail Lamp Function',
    guidance: 'Check running lights and brake-light bulbs on both sides.',
  },
  'indicator-front': {
    label: 'Front Indicators',
    guidance: 'Check flash rate and bulb brightness on both front indicators.',
  },
  'indicator-rear': {
    label: 'Rear Indicators',
    guidance: 'Check flash rate and bulb brightness on both rear indicators.',
  },
  'brake-light-function': {
    label: 'Brake Light Function',
    guidance:
      'Check all brake lamps (including high-mount stop lamp) activate on pedal press.',
    weight: 2,
  },
  'reverse-light-function': {
    label: 'Reverse Light Function',
    guidance:
      'Check reverse lamps activate correctly when shifted into reverse.',
  },
  'fog-lamp-function': {
    label: 'Fog Lamp Function',
    guidance:
      'Where fitted, check front/rear fog lamp operation and lens condition.',
  },
  'wiper-motor-function': {
    label: 'Wiper Motor & Blades',
    guidance:
      'Check all wiper speeds, intermittent setting, and blade smear/chatter.',
  },
  'washer-pump-function': {
    label: 'Washer Pump & Jets',
    guidance:
      'Check washer fluid sprays correctly from front (and rear, if fitted) jets.',
  },
  'power-socket-function': {
    label: 'Power Sockets / USB',
    guidance: 'Check 12V socket and USB ports deliver power to a test device.',
  },
  'battery-charging-voltage': {
    label: 'Charging Voltage (Engine Running)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'With the engine running, record alternator output — healthy range is roughly 13.5-14.8V.',
    weight: 2,
  },
  'alternator-output': {
    label: 'Alternator Output Stability',
    guidance:
      'Check for voltage fluctuation under electrical load (headlights + AC + blower on).',
  },
  'central-ecu-warning-check': {
    label: 'ECU Fault Memory Check',
    guidance:
      'Connect an OBD scanner and check for stored fault codes across major systems.',
    weight: 2,
  },
  'horn-relay': {
    label: 'Horn Relay & Fuse',
    guidance:
      'Check the horn relay clicks and the corresponding fuse is intact.',
  },
  'interior-fuse-box-condition': {
    label: 'Fuse Box Condition',
    guidance:
      'Check for blown fuses, melted sockets, or non-standard fuse ratings.',
  },
};

const SUSPENSION_POOL: Record<string, ItemDef> = {
  'front-shock-absorbers': {
    label: 'Front Shock Absorbers',
    guidance:
      'Check for oil leakage on the shaft and bounce-test for excessive rebound.',
    weight: 2,
  },
  'rear-shock-absorbers': {
    label: 'Rear Shock Absorbers',
    guidance:
      'Check for oil leakage on the shaft and bounce-test for excessive rebound.',
    weight: 2,
  },
  'front-suspension-bushings': {
    label: 'Front Suspension Bushings',
    guidance:
      'Check control-arm bushings for cracking, perishing, or excessive play.',
  },
  'rear-suspension-bushings': {
    label: 'Rear Suspension Bushings',
    guidance:
      'Check trailing-arm/control-arm bushings for cracking or excessive play.',
  },
  'steering-rack': {
    label: 'Steering Rack',
    guidance:
      'Check rack boots for tears and for fluid leakage at the rack ends.',
    weight: 2,
  },
  'power-steering-pump': {
    label: 'Power Steering Pump',
    guidance:
      'Check for whining noise on full-lock turns and leaks around the pump seal.',
  },
  'wheel-alignment': {
    label: 'Wheel Alignment',
    guidance:
      'Check for uneven tyre wear pattern and steering pull indicating misalignment.',
    weight: 2,
  },
  'wheel-balancing': {
    label: 'Wheel Balancing',
    guidance:
      'Check for vibration through the steering wheel at highway speed.',
  },
  'ball-joints': {
    label: 'Ball Joints',
    guidance:
      'Jack up and check for vertical play in the upper/lower ball joints.',
    weight: 2,
  },
  'tie-rod-ends': {
    label: 'Tie Rod Ends',
    guidance:
      'Check for play by rocking the wheel at the 3-and-9 o’clock position.',
    weight: 2,
  },
  'anti-roll-bar-links': {
    label: 'Anti-roll Bar Links',
    guidance: 'Check sway-bar end links for play and bushing wear.',
  },
  'front-lower-arms': {
    label: 'Front Lower Control Arms',
    guidance:
      'Check for bent arms, worn bushings, and corrosion at mounting points.',
  },
  'rear-lower-arms': {
    label: 'Rear Lower Control Arms',
    guidance:
      'Check for bent arms, worn bushings, and corrosion at mounting points.',
  },
  'suspension-noise-test': {
    label: 'Suspension Noise Test',
    guidance:
      'Drive over a speed bump and listen for knocking or clunking from any corner.',
  },
  'steering-play-check': {
    label: 'Steering Free Play',
    guidance:
      'Check how far the wheel turns before the front wheels respond — excess play signals rack/linkage wear.',
    weight: 2,
  },
};

const BRAKES_POOL: Record<string, ItemDef> = {
  'front-brake-pads': {
    label: 'Front Brake Pads',
    guidance:
      'Check remaining pad thickness through the caliper window — flag anything under 3mm.',
    photoRequired: true,
    weight: 2,
  },
  'rear-brake-pads': {
    label: 'Rear Brake Pads / Shoes',
    guidance: 'Check remaining pad/shoe thickness — flag anything under 3mm.',
    photoRequired: true,
    weight: 2,
  },
  'front-brake-discs': {
    label: 'Front Brake Discs',
    guidance:
      'Check for scoring, cracking, and lip wear (ridge at the disc edge).',
    weight: 2,
  },
  'rear-brake-discs': {
    label: 'Rear Brake Discs / Drums',
    guidance: 'Check for scoring, cracking, or drum glazing.',
  },
  'brake-fluid-condition': {
    label: 'Brake Fluid Condition',
    guidance:
      'Check fluid colour and moisture content — dark fluid should be flagged for a flush.',
  },
  'brake-lines-hoses': {
    label: 'Brake Lines & Hoses',
    guidance:
      'Check for corrosion on metal lines and cracking/bulging on flexible hoses.',
    weight: 2,
  },
  'handbrake-function': {
    label: 'Handbrake Function',
    guidance:
      'Check handbrake holds the vehicle on a slope within a reasonable lever-click range.',
  },
  'brake-pedal-feel': {
    label: 'Brake Pedal Feel',
    guidance:
      'Check for sponginess, excessive travel, or pulsation under firm pedal pressure.',
    weight: 2,
  },
  'abs-warning-check': {
    label: 'ABS Warning Light Check',
    guidance:
      'Confirm the ABS light self-tests on key-on and extinguishes after start.',
    weight: 2,
  },
  'brake-booster-function': {
    label: 'Brake Booster (Vacuum Assist)',
    guidance:
      'Check pedal firms up correctly and listen for hissing from the booster.',
  },
  'caliper-condition': {
    label: 'Caliper Condition',
    guidance:
      'Check for seized slide pins, fluid seepage, and uneven pad wear from a sticking caliper.',
  },
  'brake-noise-test': {
    label: 'Brake Noise Test',
    guidance:
      'Listen for squealing, grinding, or clicking while braking at low speed.',
  },
};

const TYRES_POOL: Record<string, ItemDef> = {
  'tyre-fl-tread': {
    label: 'Front Left Tyre Tread',
    guidance:
      'Measure tread depth at 3 points and check for uneven/cupped wear.',
    photoRequired: true,
    weight: 2,
  },
  'tyre-fr-tread': {
    label: 'Front Right Tyre Tread',
    guidance:
      'Measure tread depth at 3 points and check for uneven/cupped wear.',
    photoRequired: true,
    weight: 2,
  },
  'tyre-rl-tread': {
    label: 'Rear Left Tyre Tread',
    guidance:
      'Measure tread depth at 3 points and check for uneven/cupped wear.',
    photoRequired: true,
    weight: 2,
  },
  'tyre-rr-tread': {
    label: 'Rear Right Tyre Tread',
    guidance:
      'Measure tread depth at 3 points and check for uneven/cupped wear.',
    photoRequired: true,
    weight: 2,
  },
  'spare-tyre-condition': {
    label: 'Spare Tyre Condition',
    guidance:
      'Check spare tyre age, pressure, and tread — including space-saver spares.',
  },
  'tyre-fl-pressure': {
    label: 'Front Left Tyre Pressure (PSI)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'Record cold tyre pressure and compare against the door-jamb placard spec.',
  },
  'tyre-fr-pressure': {
    label: 'Front Right Tyre Pressure (PSI)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'Record cold tyre pressure and compare against the door-jamb placard spec.',
  },
  'tyre-rl-pressure': {
    label: 'Rear Left Tyre Pressure (PSI)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'Record cold tyre pressure and compare against the door-jamb placard spec.',
  },
  'tyre-rr-pressure': {
    label: 'Rear Right Tyre Pressure (PSI)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'Record cold tyre pressure and compare against the door-jamb placard spec.',
  },
  'wheel-rims-condition': {
    label: 'Wheel Rims Condition',
    guidance: 'Check for bends, cracks, and kerb-rash on all four rims.',
  },
  'wheel-cap-condition': {
    label: 'Wheel Cap / Hub Cap',
    guidance: 'Check all caps are present, correctly fitted, and undamaged.',
  },
  'tyre-manufacture-date': {
    label: 'Tyre Manufacture Date (DOT Code)',
    guidance:
      'Read the 4-digit DOT week/year code on the sidewall on all four tyres.',
  },
  'tyre-brand-match': {
    label: 'Tyre Brand/Size Uniformity',
    guidance:
      'Check all four tyres match in brand and size, or flag any mismatch.',
  },
};

const TESTDRIVE_POOL: Record<string, ItemDef> = {
  'engine-start-behavior': {
    label: 'Engine Start Behaviour',
    guidance:
      'Check for hesitation, excessive cranking, or unusual smoke on a cold start.',
    weight: 2,
  },
  'idle-stability': {
    label: 'Idle Stability',
    guidance:
      'Check for hunting or stalling RPM at idle, in gear and in neutral.',
  },
  'acceleration-response': {
    label: 'Acceleration Response',
    guidance:
      'Check for hesitation, flat spots, or turbo lag under moderate throttle.',
  },
  'gear-shift-smoothness': {
    label: 'Gear Shift Smoothness',
    guidance:
      'Check for grinding, hard engagement, or missed shifts across all gears.',
    weight: 2,
  },
  'clutch-engagement': {
    label: 'Clutch Engagement',
    guidance:
      'Check bite point, slip under load, and pedal effort on manual transmissions.',
  },
  'automatic-transmission-shift': {
    label: 'Automatic Transmission Shift Quality',
    guidance:
      'Check for shift shock, slipping, or delayed engagement across the gear range.',
    weight: 2,
  },
  'braking-performance': {
    label: 'Braking Performance',
    guidance:
      'Check for straight-line stopping, pulling to one side, or pedal pulsation.',
    weight: 2,
  },
  'steering-response': {
    label: 'Steering Response',
    guidance:
      'Check for play, pulling, or vibration while driving straight and turning.',
  },
  'suspension-feel-bumps': {
    label: 'Suspension Feel Over Bumps',
    guidance:
      'Check for excessive body bounce, harshness, or knocking over rough patches.',
  },
  'noise-vibration-harshness': {
    label: 'Noise, Vibration & Harshness (NVH)',
    guidance:
      'Check for abnormal cabin noise or vibration across the speed range.',
  },
  'ac-performance-drive': {
    label: 'AC Performance While Driving',
    guidance:
      'Check cooling consistency under moving-traffic conditions, not just idling.',
  },
  'engine-sound-abnormal': {
    label: 'Engine Sound Under Load',
    guidance:
      'Listen for knocking, whining, or rattling under acceleration load.',
  },
  'exhaust-smoke-check': {
    label: 'Exhaust Smoke Check',
    guidance:
      'Check exhaust colour under hard acceleration — blue (oil), white (coolant), black (fuel).',
    weight: 2,
  },
  'fuel-gauge-accuracy': {
    label: 'Fuel Gauge Accuracy',
    guidance:
      'Cross-check the fuel gauge reading against a known refuel/consumption estimate.',
  },
  'speedometer-function': {
    label: 'Speedometer Function',
    guidance:
      'Check the speedometer needle/display moves smoothly without lag or flicker.',
  },
  'cruise-control-function': {
    label: 'Cruise Control Function',
    guidance: 'Where fitted, check engage, resume, and set-speed adjustment.',
  },
  'parking-sensors-function': {
    label: 'Parking Sensors',
    guidance:
      'Check audible/visual alert distance accuracy on all fitted sensors.',
  },
  'reverse-camera-function': {
    label: 'Reverse Camera',
    guidance:
      'Check image clarity, guideline overlay, and activation on shifting to reverse.',
  },
  'overall-drivability': {
    label: 'Overall Drivability',
    type: InspectionItemType.TEXT_AREA,
    guidance:
      'Summarize overall drive impression and any concern not captured by a specific item above.',
  },
  'highway-stability-test': {
    label: 'Highway Stability Test',
    guidance:
      'Check for wandering, pull, or vibration at sustained highway speed.',
  },
};

// ---------------------------------------------------------------------------
// New Car PDI pools
// ---------------------------------------------------------------------------

const PDI_EXTERIOR_POOL: Record<string, ItemDef> = {
  'paint-finish-uniformity': {
    label: 'Paint Finish Uniformity',
    guidance:
      'Check gloss and colour consistency panel-to-panel under direct light.',
    weight: 2,
  },
  'panel-gap-symmetry': {
    label: 'Panel Gap Symmetry',
    guidance:
      'Compare gap width left-to-right on bonnet, doors, and boot for factory consistency.',
    weight: 2,
  },
  'dent-scratch-check-bonnet': {
    label: 'Bonnet — Dent/Scratch Check',
    guidance:
      'New vehicles can still pick up transit damage — check closely under raking light.',
    photoRequired: true,
  },
  'dent-scratch-check-doors': {
    label: 'Doors — Dent/Scratch Check',
    guidance: 'Check all four doors for transit scuffs or handling dents.',
    photoRequired: true,
  },
  'dent-scratch-check-bumpers': {
    label: 'Bumpers — Dent/Scratch Check',
    guidance:
      'Check both bumpers, a common spot for dealer-yard handling damage.',
    photoRequired: true,
  },
  'dent-scratch-check-roof': {
    label: 'Roof — Dent/Scratch Check',
    guidance: 'Check roof for hail or transit-strap damage.',
  },
  'dent-scratch-check-boot': {
    label: 'Boot Lid — Dent/Scratch Check',
    guidance:
      'Check boot lid for dents and alignment with the rear bumper and quarter panels.',
  },
  'windshield-scratch-check': {
    label: 'Windshield Scratch Check',
    guidance:
      'Check for wiper-fitment scratches that can occur even before first use.',
  },
  'headlamp-clarity': {
    label: 'Headlamp Clarity',
    guidance:
      'Check for factory fogging/moisture and correct beam-pattern alignment.',
  },
  'taillamp-clarity': {
    label: 'Tail Lamp Clarity',
    guidance: 'Check for moisture ingress and correct lens seating.',
  },
  'chrome-trim-condition': {
    label: 'Chrome/Trim Condition',
    guidance:
      'Check window and door trims for scratches or peeling from protective film removal.',
  },
  'orvm-condition': {
    label: 'ORVM Condition',
    guidance:
      'Check mirror glass, housing, and fold/power function on both sides.',
  },
  'wheel-arch-cladding': {
    label: 'Wheel Arch Cladding',
    guidance:
      'Check cladding is fully clipped in with no gaps or missing fasteners.',
  },
  'underbody-coating': {
    label: 'Underbody Coating',
    guidance:
      'Check factory underbody coating is even and free of transit scrapes.',
  },
  'tyre-dot-freshness': {
    label: 'Tyre Manufacture Date (DOT Code)',
    guidance:
      'Check all four tyres were manufactured within the last 6 months — stale stock is a red flag.',
    weight: 2,
  },
  'transport-damage-check': {
    label: 'Transport/Carrier Damage Check',
    guidance:
      'Check for scuff marks from carrier straps or loading-ramp contact on lower panels.',
  },
  'badge-emblem-alignment': {
    label: 'Badge & Emblem Alignment',
    guidance: 'Check all badges are straight, centred, and securely fixed.',
  },
  'door-weatherstrip-fitment': {
    label: 'Door Weatherstrip Fitment',
    guidance:
      'Check all door and boot rubber seals are fully seated with no gaps.',
  },
  'sunroof-seal-fitment': {
    label: 'Sunroof Seal Fitment',
    guidance:
      'Where fitted, check the seal sits flush with no visible gap when closed.',
  },
  'paint-thickness-reading': {
    label: 'Paint Thickness Reading (microns)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'Record a baseline paint-thickness reading — useful reference if the car is resold later.',
  },
};

const PDI_INTERIOR_POOL: Record<string, ItemDef> = {
  'new-car-smell-plastic-wrap-removed': {
    label: 'Protective Wraps Fully Removed',
    guidance:
      'Check all factory plastic film/wrap has been removed from seats, panels, and screens.',
  },
  'seat-covers-condition': {
    label: 'Seat Upholstery Condition',
    guidance:
      'Check for stitching defects, stains, or shipping-induced creasing.',
    photoRequired: true,
  },
  'seatbelt-warning-tags-removed': {
    label: 'Seatbelt Warning Tags Removed',
    guidance:
      'Check temporary warning tags/zip-ties have been removed from all seatbelts.',
  },
  'dashboard-fitment': {
    label: 'Dashboard Fitment',
    guidance: 'Check for panel gaps, rattles, or loose trim clips.',
  },
  'infotainment-first-boot': {
    label: 'Infotainment First Boot',
    guidance:
      'Check the system boots correctly and prompts for correct region/language/date-time.',
  },
  'music-system-speakers': {
    label: 'Speakers & Sound System',
    guidance:
      'Check every speaker channel plays cleanly with no distortion or rattle.',
  },
  'ac-vents-fitment': {
    label: 'AC Vent Fitment',
    guidance:
      'Check all vents open/close/swivel smoothly and sit flush with the dashboard.',
  },
  'floor-mats-present': {
    label: 'Floor Mats Present',
    guidance:
      'Check all floor mats listed in the invoice are present and correctly sized.',
  },
  'spare-key-present': {
    label: 'Spare Key Present',
    guidance:
      'Check the spare key is present and functions for lock/unlock/start.',
  },
  'owner-manual-present': {
    label: "Owner's Manual Present",
    guidance:
      'Check the manual is present in the glovebox and matches the vehicle variant.',
  },
  'service-booklet-present': {
    label: 'Service Booklet Present',
    guidance:
      'Check the service booklet/warranty card is present and blank (unused).',
  },
  'toolkit-present': {
    label: 'Toolkit Present',
    guidance:
      'Check the boot toolkit (wheel spanner, screwdriver etc.) is complete.',
  },
  'jack-handle-present': {
    label: 'Jack & Handle Present',
    guidance: 'Check the jack and jack handle are present and undamaged.',
  },
  'first-aid-kit-present': {
    label: 'First Aid Kit Present',
    guidance:
      'Where applicable for the variant/market, check the first aid kit is present.',
  },
  'fire-extinguisher-present': {
    label: 'Fire Extinguisher Present',
    guidance:
      'For commercial-registered variants, check a valid fire extinguisher is fitted.',
  },
  'interior-fit-finish': {
    label: 'Overall Interior Fit & Finish',
    guidance:
      'Check for squeaks, rattles, or misaligned trim across the cabin.',
  },
  'glovebox-function': {
    label: 'Glovebox Function',
    guidance: 'Check latch, damper, and interior light operation.',
  },
  'sun-visor-function': {
    label: 'Sun Visor Function',
    guidance:
      'Check both visors flip down, extend, and mirror covers (if fitted) function.',
  },
  'interior-lights-function': {
    label: 'Interior Lights Function',
    guidance:
      'Check dome, map, and footwell lights on all trims that include them.',
  },
  'upholstery-smell-check': {
    label: 'Interior Odour Check',
    guidance:
      'Check for unusual chemical or mildew smell beyond normal new-car odour.',
  },
};

const PDI_ENGINE_POOL: Record<string, ItemDef> = {
  'engine-oil-level-new': {
    label: 'Engine Oil Level',
    guidance: 'Check factory-filled oil level is correct before first start.',
  },
  'coolant-level-new': {
    label: 'Coolant Level',
    guidance: 'Check coolant is topped to the correct factory level.',
  },
  'brake-fluid-level-new': {
    label: 'Brake Fluid Level',
    guidance: 'Check brake fluid reservoir is filled to spec.',
  },
  'power-steering-fluid-new': {
    label: 'Power Steering Fluid',
    guidance: 'Check fluid level where the vehicle uses a hydraulic system.',
  },
  'windshield-washer-fluid-new': {
    label: 'Washer Fluid Level',
    guidance: 'Check washer reservoir is filled and jets are unobstructed.',
  },
  'battery-terminal-tightness': {
    label: 'Battery Terminal Tightness',
    guidance:
      'Check terminals are clean and torqued, with no shipping-protector residue.',
  },
  'battery-charge-level': {
    label: 'Battery Charge Level',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'Record resting voltage — a new battery that has sat in stock can arrive under-charged.',
    weight: 2,
  },
  'engine-bay-cleanliness-new': {
    label: 'Engine Bay Cleanliness',
    guidance:
      'Check for leftover factory debris, zip ties, or shipping protectors.',
  },
  'radiator-hose-fitment': {
    label: 'Radiator Hose Fitment',
    guidance:
      'Check all clamps are seated and no hose shows kinking from transit.',
  },
  'belt-tension-new': {
    label: 'Belt Tension',
    guidance: 'Check accessory belt tension and routing is correct.',
  },
  'engine-cover-fitment': {
    label: 'Engine Cover Fitment',
    guidance: 'Check the plastic engine cover is fully clipped down.',
  },
  'fluid-leak-check-new': {
    label: 'Fluid Leak Check',
    guidance:
      'Check under the vehicle and around the engine for any leak on a brand-new car.',
    photoRequired: true,
    weight: 2,
  },
  'engine-mount-fitment': {
    label: 'Engine Mount Fitment',
    guidance: 'Check mounts are torqued and free of shipping-brace residue.',
  },
  'air-filter-box-seal': {
    label: 'Air Filter Box Seal',
    guidance:
      'Check the air box clips are fully seated with no gap at the seam.',
  },
  'odometer-reading-new': {
    label: 'Odometer Reading (km)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'Record the odometer reading — should only reflect factory/yard test-drive distance.',
    photoRequired: true,
    weight: 2,
  },
};

const PDI_ELECTRICAL_POOL: Record<string, ItemDef> = {
  'headlamp-function-new': {
    label: 'Headlamp Function',
    guidance:
      'Check low/high beam on both sides and daytime running lights if fitted.',
  },
  'taillamp-function-new': {
    label: 'Tail Lamp Function',
    guidance: 'Check running and brake lamp function on both sides.',
  },
  'indicator-function-new': {
    label: 'Indicator Function',
    guidance: 'Check all four indicators and hazard function.',
  },
  'fog-lamp-function-new': {
    label: 'Fog Lamp Function',
    guidance: 'Where fitted, check front/rear fog lamp operation.',
  },
  'horn-function-new': {
    label: 'Horn Function',
    guidance: 'Check horn sounds correctly.',
  },
  'wiper-washer-function-new': {
    label: 'Wiper & Washer Function',
    guidance: 'Check all wiper speeds and washer spray pattern.',
  },
  'power-window-function-new': {
    label: 'Power Window Function',
    guidance:
      'Check every window for smooth travel and auto-up/down where fitted.',
  },
  'central-locking-function-new': {
    label: 'Central Locking Function',
    guidance: 'Check remote and manual lock/unlock on every door.',
  },
  'remote-key-function': {
    label: 'Remote Key / Smart Key Function',
    guidance:
      'Check range, button response, and immobilizer pairing on both supplied keys.',
    weight: 2,
  },
  'reverse-camera-function-new': {
    label: 'Reverse Camera Function',
    guidance:
      'Check feed clarity and guideline overlay on shifting to reverse.',
  },
  'parking-sensor-function-new': {
    label: 'Parking Sensor Function',
    guidance:
      'Check all fitted sensors trigger the correct audible/visual alert.',
  },
  'instrument-cluster-function-new': {
    label: 'Instrument Cluster Function',
    guidance: 'Check all gauges and the trip computer function correctly.',
  },
  'warning-light-selftest': {
    label: 'Warning Light Self-test',
    guidance:
      'Confirm every warning light illuminates on key-on and clears after engine start.',
    weight: 2,
  },
  'ac-function-new': {
    label: 'AC Function',
    guidance:
      'Check cooling, airflow across all vents, and blower speed control.',
  },
  'battery-ecu-reset-check': {
    label: 'ECU/Infotainment Reset Check',
    guidance:
      'Check no stray fault codes exist from factory pre-delivery testing.',
  },
};

const PDI_TYRES_POOL: Record<string, ItemDef> = {
  'tyre-fl-pressure-new': {
    label: 'Front Left Tyre Pressure (PSI)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance: 'Set to the door-jamb placard spec, not just a round number.',
  },
  'tyre-fr-pressure-new': {
    label: 'Front Right Tyre Pressure (PSI)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance: 'Set to the door-jamb placard spec, not just a round number.',
  },
  'tyre-rl-pressure-new': {
    label: 'Rear Left Tyre Pressure (PSI)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance: 'Set to the door-jamb placard spec, not just a round number.',
  },
  'tyre-rr-pressure-new': {
    label: 'Rear Right Tyre Pressure (PSI)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance: 'Set to the door-jamb placard spec, not just a round number.',
  },
  'spare-tyre-pressure': {
    label: 'Spare Tyre Pressure (PSI)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'Spare/space-saver tyres usually need a higher pressure than road tyres — check the placard.',
  },
  'tyre-brand-uniformity': {
    label: 'Tyre Brand/Size Uniformity',
    guidance: 'Check all four tyres match the invoice spec in brand and size.',
  },
  'wheel-rim-cosmetic-check': {
    label: 'Wheel Rim Cosmetic Check',
    guidance:
      'Check for shipping scuffs or kerb-rash that shouldn’t exist on a new vehicle.',
    photoRequired: true,
  },
  'wheel-cap-fitment': {
    label: 'Wheel Cap / Centre Cap Fitment',
    guidance: 'Check all caps are present and fully seated.',
  },
  'jack-kit-function': {
    label: 'Jack Kit Function',
    guidance:
      'Check the jack lifts and holds correctly, and the wheel spanner fits the wheel nuts.',
  },
  'tyre-valve-cap-present': {
    label: 'Tyre Valve Caps Present',
    guidance: 'Check all four (plus spare) valve caps are fitted.',
  },
};

const PDI_DOCS_POOL: Record<string, ItemDef> = {
  'invoice-match-vin': {
    label: 'Invoice VIN/Engine Number Match',
    guidance:
      'Cross-check the chassis and engine numbers stamped on the vehicle against the invoice.',
    weight: 2,
  },
  'rc-temp-registration-check': {
    label: 'Temporary Registration Check',
    guidance:
      'Check the temporary registration slip is correctly issued and matches the vehicle.',
    weight: 2,
  },
  'insurance-copy-present': {
    label: 'Insurance Copy Present',
    guidance:
      'Check a valid insurance copy is provided covering the delivery date.',
  },
  'pdi-checklist-dealer-signoff': {
    label: "Dealer's Own PDI Sign-off",
    guidance:
      "Check the dealer's own pre-delivery checklist is signed and attached, if provided.",
  },
  'accessories-invoice-match': {
    label: 'Accessories Invoice Match',
    guidance:
      'Check every paid accessory (mats, cover, etc.) is physically present and matches the invoice.',
  },
  'extended-warranty-card': {
    label: 'Extended Warranty Card',
    guidance:
      'Where purchased, check the extended warranty card/certificate is included.',
  },
  'roadside-assistance-card': {
    label: 'Roadside Assistance Card',
    guidance:
      'Check the RSA card/number is included if part of the purchase package.',
  },
  'number-plate-fitment': {
    label: 'Number Plate Fitment',
    guidance:
      'Check plates are correctly fitted, legible, and match the registration document.',
  },
  'fastag-fitment': {
    label: 'FASTag Fitment & Activation',
    guidance:
      'Check FASTag is affixed correctly and active if issued at delivery.',
  },
  'puc-certificate-present': {
    label: 'PUC Certificate Present',
    guidance:
      'Check a valid Pollution Under Control certificate is issued for the new vehicle.',
  },
};

const PDI_TESTDRIVE_POOL: Record<string, ItemDef> = {
  'engine-start-behavior-new': {
    label: 'Engine Start Behaviour',
    guidance: 'Check for smooth, immediate start with no unusual smoke.',
  },
  'idle-stability-new': {
    label: 'Idle Stability',
    guidance: 'Check for steady idle RPM with no hunting.',
  },
  'gear-shift-smoothness-new': {
    label: 'Gear Shift Smoothness',
    guidance: 'Check smooth engagement across all gears, manual or automatic.',
  },
  'braking-performance-new': {
    label: 'Braking Performance',
    guidance: 'Check straight-line stopping with no pull or pedal pulsation.',
    weight: 2,
  },
  'steering-centering': {
    label: 'Steering Centering',
    guidance:
      'Check the steering wheel sits straight when travelling in a straight line.',
  },
  'suspension-noise-new': {
    label: 'Suspension Noise Check',
    guidance:
      'Check for any knock or rattle over bumps on a brand-new suspension.',
  },
  'unusual-vibration-new': {
    label: 'Unusual Vibration Check',
    guidance:
      'Check for vibration through the seat, wheel, or pedals at speed.',
  },
  'exhaust-smoke-new': {
    label: 'Exhaust Smoke Check',
    guidance:
      'Check exhaust for any smoke under acceleration — should be none on a new vehicle.',
    weight: 2,
  },
  'speedometer-accuracy-new': {
    label: 'Speedometer Accuracy',
    guidance: 'Cross-check against a GPS speed reference if available.',
  },
  'overall-drivability-new': {
    label: 'Overall Drivability',
    type: InspectionItemType.TEXT_AREA,
    guidance:
      'Summarize the test-drive impression and flag anything not captured above.',
  },
};

// ---------------------------------------------------------------------------
// OBD-only pool
// ---------------------------------------------------------------------------

const OBD_POOL: Record<string, ItemDef> = {
  'obd-connector-check': {
    label: 'OBD-II Connector Check',
    guidance:
      'Check the diagnostic port is undamaged and communicates with the scan tool.',
  },
  'dtc-codes-read': {
    label: 'Diagnostic Trouble Codes (DTC)',
    type: InspectionItemType.TEXT_AREA,
    guidance: 'List every stored DTC with its code and description.',
    weight: 3,
  },
  'check-engine-light-status': {
    label: 'Check Engine Light Status',
    guidance:
      'Check whether the MIL is currently illuminated and whether it matches stored codes.',
    weight: 2,
  },
  'engine-system-scan': {
    label: 'Engine Control Module Scan',
    guidance: 'Scan the ECM for powertrain-related codes and readiness status.',
    weight: 2,
  },
  'transmission-system-scan': {
    label: 'Transmission Control Module Scan',
    guidance: 'Scan the TCM for shift-quality and solenoid-related codes.',
  },
  'abs-system-scan': {
    label: 'ABS Module Scan',
    guidance: 'Scan the ABS/EBD module for wheel-speed-sensor and valve codes.',
  },
  'airbag-srs-scan': {
    label: 'Airbag (SRS) Module Scan',
    guidance: 'Scan the SRS module for any crash-data or sensor-fault codes.',
    weight: 2,
  },
  'live-data-rpm': {
    label: 'Live Data — Engine RPM',
    type: InspectionItemType.NUMBER_INPUT,
    guidance: 'Record live idle RPM from the scan tool stream.',
  },
  'live-data-coolant-temp': {
    label: 'Live Data — Coolant Temperature',
    type: InspectionItemType.NUMBER_INPUT,
    guidance: 'Record live coolant temperature once warmed up.',
  },
  'live-data-fuel-trim': {
    label: 'Live Data — Fuel Trim',
    type: InspectionItemType.TEXT_AREA,
    guidance:
      'Record short/long-term fuel trim values — large deviations hint at a vacuum leak or sensor fault.',
  },
  'oxygen-sensor-readings': {
    label: 'Oxygen Sensor Readings',
    guidance:
      'Check O2 sensor voltage response is active and within normal switching range.',
  },
  'misfire-data-check': {
    label: 'Misfire Counter Check',
    guidance:
      'Check per-cylinder misfire counters for any cylinder showing abnormal counts.',
    weight: 2,
  },
  'freeze-frame-data': {
    label: 'Freeze Frame Data',
    type: InspectionItemType.TEXT_AREA,
    guidance:
      'Record freeze-frame snapshot data captured at the moment of the most recent fault.',
  },
  'emission-readiness-monitors': {
    label: 'Emission Readiness Monitors',
    guidance:
      'Check whether all OBD readiness monitors report "complete" or "incomplete".',
  },
  'battery-voltage-obd': {
    label: 'Battery Voltage (via OBD)',
    type: InspectionItemType.NUMBER_INPUT,
    guidance:
      'Record the voltage reported by the scan tool through the OBD port.',
  },
  'pending-codes-check': {
    label: 'Pending Codes Check',
    guidance:
      'Check for pending codes that haven’t yet matured into a confirmed DTC.',
  },
  'permanent-codes-check': {
    label: 'Permanent Codes Check',
    guidance:
      'Check for permanent codes that can’t be cleared until the fault condition is resolved.',
  },
  'manufacturer-specific-codes': {
    label: 'Manufacturer-Specific Codes',
    guidance:
      'Check for OEM-specific (P1xxx/P3xxx) codes not covered by the generic code list.',
  },
  'ecu-software-version-check': {
    label: 'ECU Software/Calibration Version',
    guidance:
      'Record the current ECU calibration ID to check against the latest manufacturer update.',
  },
  'obd-overall-health-summary': {
    label: 'Overall Diagnostic Summary',
    type: InspectionItemType.TEXT_AREA,
    guidance:
      'Summarize overall system health and recommended next steps based on the full scan.',
    weight: 2,
  },
};

// ---------------------------------------------------------------------------
// Fleet-specific compliance pool
// ---------------------------------------------------------------------------

const FLEET_COMPLIANCE_POOL: Record<string, ItemDef> = {
  'fitness-certificate-validity': {
    label: 'Fitness Certificate Validity',
    guidance:
      'Check the RTO fitness certificate is valid and not nearing expiry.',
    weight: 2,
  },
  'permit-validity-check': {
    label: 'Permit Validity (National/State)',
    guidance:
      'Check the commercial permit is valid for the routes the vehicle operates on.',
    weight: 2,
  },
  'insurance-validity-check': {
    label: 'Insurance Validity',
    guidance:
      'Check the commercial insurance policy is active and covers the correct vehicle use.',
  },
  'puc-certificate-validity': {
    label: 'PUC Certificate Validity',
    guidance: 'Check the Pollution Under Control certificate is current.',
  },
  'registration-certificate-check': {
    label: 'Registration Certificate Check',
    guidance:
      'Check RC details match the vehicle’s chassis/engine number and ownership record.',
  },
  'gps-tracking-device-function': {
    label: 'GPS Tracking Device Function',
    guidance:
      'Check the fitted tracking device reports location correctly to the fleet dashboard.',
  },
  'speed-governor-function': {
    label: 'Speed Governor Function',
    guidance:
      'Check the speed-limiting device is calibrated and sealed per regulation.',
    weight: 2,
  },
  'fire-extinguisher-presence': {
    label: 'Fire Extinguisher Presence',
    guidance:
      'Check a valid, in-date fire extinguisher is mounted and accessible.',
  },
  'first-aid-kit-presence': {
    label: 'First Aid Kit Presence',
    guidance:
      'Check a stocked first aid kit is present as required for commercial vehicles.',
  },
  'reflective-tape-condition': {
    label: 'Reflective Tape Condition',
    guidance:
      'Check mandatory reflective tape/markings are intact and visible.',
  },
  'load-body-condition': {
    label: 'Load Body Condition',
    guidance:
      'Where applicable, check the cargo body floor, walls, and tie-down points for damage.',
  },
  'tarpaulin-condition': {
    label: 'Tarpaulin / Cover Condition',
    guidance:
      'Where fitted, check the tarpaulin is free of tears and secures the load properly.',
  },
  'driver-cabin-ergonomics': {
    label: 'Driver Cabin Ergonomics',
    guidance:
      'Check seat, mirrors, and controls are in good working order for extended duty use.',
  },
  'seatbelt-compliance-all-seats': {
    label: 'Seatbelt Compliance (All Seats)',
    guidance:
      'Check every seating position has a functioning seatbelt as required by regulation.',
  },
  'overloading-indicator-check': {
    label: 'Overloading Indicator Check',
    guidance:
      'Check axle load/suspension sag for signs of habitual overloading.',
    weight: 2,
  },
  'logbook-maintenance-record-check': {
    label: 'Logbook / Maintenance Record Check',
    guidance:
      'Check the vehicle’s maintenance logbook is up to date with recent service entries.',
  },
};

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

const usedCarStandard: CreateInspectionTemplateDto = {
  name: 'Used Car - Standard',
  slug: 'used-car-standard',
  serviceType: ServiceType.USED_CAR,
  vehicleCategory: TemplateVehicleCategory.ALL,
  isActive: true,
  isDefault: true,
  structure: {
    sections: [
      section(
        'exterior',
        'Exterior Body',
        'car',
        18,
        pick(EXTERIOR_POOL, [
          'front-bumper',
          'rear-bumper',
          'bonnet',
          'roof',
          'front-windshield',
          'rear-windshield',
          'front-left-door',
          'front-right-door',
          'rear-left-door',
          'rear-right-door',
          'left-fender-front',
          'right-fender-front',
          'left-orvm',
          'right-orvm',
          'panel-gaps',
        ]),
      ),
      section(
        'engine',
        'Engine Bay',
        'engine',
        22,
        pick(ENGINE_POOL, [
          'engine-oil-level',
          'engine-oil-condition',
          'coolant-level',
          'coolant-condition',
          'brake-fluid-level',
          'battery-terminals',
          'battery-health',
          'radiator-condition',
          'drive-belts',
          'hoses-pipes',
          'engine-mounts',
          'oil-leaks',
          'coolant-leaks',
          'air-filter-condition',
          'engine-noise-idle',
        ]),
      ),
      section(
        'interior',
        'Interior & Dashboard',
        'armchair',
        10,
        pick(INTERIOR_POOL, [
          'dashboard-condition',
          'instrument-cluster-function',
          'warning-lights-check',
          'steering-wheel-condition',
          'horn-function',
          'seats-front-condition',
          'seatbelts-function',
          'power-windows-function',
          'central-locking-function',
          'ac-cooling-performance',
        ]),
      ),
      section(
        'electricals',
        'Electricals',
        'zap',
        8,
        pick(ELECTRICAL_POOL, [
          'headlamp-function',
          'taillamp-function',
          'indicator-front',
          'indicator-rear',
          'brake-light-function',
          'reverse-light-function',
          'wiper-motor-function',
          'battery-charging-voltage',
        ]),
      ),
      section(
        'suspension',
        'Suspension & Steering',
        'move',
        12,
        pick(SUSPENSION_POOL, [
          'front-shock-absorbers',
          'rear-shock-absorbers',
          'front-suspension-bushings',
          'rear-suspension-bushings',
          'wheel-alignment',
          'ball-joints',
          'tie-rod-ends',
          'suspension-noise-test',
        ]),
      ),
      section(
        'brakes',
        'Brakes',
        'disc',
        15,
        pick(BRAKES_POOL, [
          'front-brake-pads',
          'rear-brake-pads',
          'front-brake-discs',
          'rear-brake-discs',
          'brake-fluid-condition',
          'handbrake-function',
          'brake-pedal-feel',
          'brake-noise-test',
        ]),
      ),
      section(
        'tyres',
        'Tyres & Wheels',
        'circle',
        8,
        pick(TYRES_POOL, [
          'tyre-fl-tread',
          'tyre-fr-tread',
          'tyre-rl-tread',
          'tyre-rr-tread',
          'spare-tyre-condition',
          'wheel-rims-condition',
        ]),
      ),
      section(
        'test-drive',
        'Test Drive',
        'road',
        7,
        pick(TESTDRIVE_POOL, [
          'engine-start-behavior',
          'acceleration-response',
          'braking-performance',
          'steering-response',
          'overall-drivability',
        ]),
      ),
    ],
  },
};

const usedCarComprehensive: CreateInspectionTemplateDto = {
  name: 'Used Car - Comprehensive',
  slug: 'used-car-comprehensive',
  serviceType: ServiceType.USED_CAR,
  vehicleCategory: TemplateVehicleCategory.ALL,
  isActive: true,
  isDefault: false,
  structure: {
    sections: [
      section(
        'exterior',
        'Exterior Body',
        'car',
        20,
        pick(EXTERIOR_POOL, [
          'front-bumper',
          'rear-bumper',
          'bonnet',
          'roof',
          'front-windshield',
          'rear-windshield',
          'front-left-door',
          'front-right-door',
          'rear-left-door',
          'rear-right-door',
          'left-fender-front',
          'right-fender-front',
          'left-quarter-panel',
          'right-quarter-panel',
          'boot-lid',
          'left-orvm',
          'right-orvm',
          'headlamp-left',
          'headlamp-right',
          'taillamp-left',
          'taillamp-right',
          'front-grille',
          'roof-rails',
          'underbody-paint',
          'panel-gaps',
        ]),
      ),
      section(
        'engine',
        'Engine Bay',
        'engine',
        25,
        pick(
          ENGINE_POOL,
          [
            'engine-oil-level',
            'engine-oil-condition',
            'coolant-level',
            'coolant-condition',
            'brake-fluid-level',
            'power-steering-fluid',
            'battery-terminals',
            'battery-health',
            'battery-tray-corrosion',
            'radiator-condition',
            'radiator-fan',
            'drive-belts',
            'timing-belt-cover',
            'hoses-pipes',
            'engine-mounts',
            'oil-leaks',
            'coolant-leaks',
            'air-filter-condition',
            'engine-bay-wiring',
            'spark-plugs-condition',
            'fuel-injector-lines',
            'exhaust-manifold',
            'turbo-unit-condition',
            'engine-noise-idle',
            'engine-vibration-idle',
            'engine-bay-cleanliness',
            'ac-compressor',
            'alternator-condition',
            'starter-motor-condition',
            'fuel-pump-condition',
          ],
          {
            'turbo-unit-condition': {
              label: 'Turbocharger Unit (Skip if Non-turbo)',
            },
          },
        ),
      ),
      section(
        'interior',
        'Interior & Dashboard',
        'armchair',
        8,
        pick(INTERIOR_POOL, [
          'dashboard-condition',
          'instrument-cluster-function',
          'warning-lights-check',
          'infotainment-system',
          'steering-wheel-condition',
          'horn-function',
          'seats-front-condition',
          'seats-rear-condition',
          'seatbelts-function',
          'upholstery-condition',
          'headliner-condition',
          'door-trims-condition',
          'power-windows-function',
          'central-locking-function',
          'ac-cooling-performance',
          'ac-heating-performance',
          'interior-lights-function',
          'odometer-reading',
          'interior-odor-check',
          'sunroof-function',
        ]),
      ),
      section(
        'electricals',
        'Electricals',
        'zap',
        7,
        pick(ELECTRICAL_POOL, [
          'headlamp-function',
          'taillamp-function',
          'indicator-front',
          'indicator-rear',
          'brake-light-function',
          'reverse-light-function',
          'fog-lamp-function',
          'wiper-motor-function',
          'washer-pump-function',
          'power-socket-function',
          'battery-charging-voltage',
          'alternator-output',
          'central-ecu-warning-check',
          'horn-relay',
          'interior-fuse-box-condition',
        ]),
      ),
      section(
        'suspension',
        'Suspension & Steering',
        'move',
        12,
        pick(SUSPENSION_POOL, [
          'front-shock-absorbers',
          'rear-shock-absorbers',
          'front-suspension-bushings',
          'rear-suspension-bushings',
          'steering-rack',
          'power-steering-pump',
          'wheel-alignment',
          'wheel-balancing',
          'ball-joints',
          'tie-rod-ends',
          'anti-roll-bar-links',
          'front-lower-arms',
          'rear-lower-arms',
          'suspension-noise-test',
          'steering-play-check',
        ]),
      ),
      section(
        'brakes',
        'Brakes',
        'disc',
        13,
        pick(BRAKES_POOL, [
          'front-brake-pads',
          'rear-brake-pads',
          'front-brake-discs',
          'rear-brake-discs',
          'brake-fluid-condition',
          'brake-lines-hoses',
          'handbrake-function',
          'brake-pedal-feel',
          'abs-warning-check',
          'brake-booster-function',
          'caliper-condition',
          'brake-noise-test',
        ]),
      ),
      section(
        'tyres',
        'Tyres & Wheels',
        'circle',
        5,
        pick(TYRES_POOL, [
          'tyre-fl-tread',
          'tyre-fr-tread',
          'tyre-rl-tread',
          'tyre-rr-tread',
          'spare-tyre-condition',
          'tyre-fl-pressure',
          'tyre-fr-pressure',
          'tyre-rl-pressure',
          'tyre-rr-pressure',
          'wheel-rims-condition',
          'wheel-cap-condition',
          'tyre-manufacture-date',
          'tyre-brand-match',
        ]),
      ),
      section(
        'test-drive',
        'Test Drive',
        'road',
        10,
        pick(TESTDRIVE_POOL, [
          'engine-start-behavior',
          'idle-stability',
          'acceleration-response',
          'gear-shift-smoothness',
          'clutch-engagement',
          'automatic-transmission-shift',
          'braking-performance',
          'steering-response',
          'suspension-feel-bumps',
          'noise-vibration-harshness',
          'ac-performance-drive',
          'engine-sound-abnormal',
          'exhaust-smoke-check',
          'fuel-gauge-accuracy',
          'speedometer-function',
          'cruise-control-function',
          'parking-sensors-function',
          'reverse-camera-function',
          'overall-drivability',
          'highway-stability-test',
        ]),
      ),
    ],
  },
};

const newCarPdi: CreateInspectionTemplateDto = {
  name: 'New Car PDI',
  slug: 'new-car-pdi',
  serviceType: ServiceType.PDI,
  vehicleCategory: TemplateVehicleCategory.ALL,
  isActive: true,
  isDefault: true,
  structure: {
    sections: [
      section(
        'exterior',
        'Exterior Finish & Paint',
        'car',
        15,
        pick(PDI_EXTERIOR_POOL, [
          'paint-finish-uniformity',
          'panel-gap-symmetry',
          'dent-scratch-check-bonnet',
          'dent-scratch-check-doors',
          'dent-scratch-check-bumpers',
          'dent-scratch-check-roof',
          'dent-scratch-check-boot',
          'windshield-scratch-check',
          'headlamp-clarity',
          'taillamp-clarity',
          'chrome-trim-condition',
          'orvm-condition',
          'wheel-arch-cladding',
          'underbody-coating',
          'tyre-dot-freshness',
          'transport-damage-check',
          'badge-emblem-alignment',
          'door-weatherstrip-fitment',
          'sunroof-seal-fitment',
          'paint-thickness-reading',
        ]),
      ),
      section(
        'interior',
        'Interior & Accessories',
        'armchair',
        15,
        pick(PDI_INTERIOR_POOL, [
          'new-car-smell-plastic-wrap-removed',
          'seat-covers-condition',
          'seatbelt-warning-tags-removed',
          'dashboard-fitment',
          'infotainment-first-boot',
          'music-system-speakers',
          'ac-vents-fitment',
          'floor-mats-present',
          'spare-key-present',
          'owner-manual-present',
          'service-booklet-present',
          'toolkit-present',
          'jack-handle-present',
          'first-aid-kit-present',
          'fire-extinguisher-present',
          'interior-fit-finish',
          'glovebox-function',
          'sun-visor-function',
          'interior-lights-function',
          'upholstery-smell-check',
        ]),
      ),
      section(
        'engine',
        'Engine Bay & Fluids',
        'engine',
        15,
        pick(PDI_ENGINE_POOL, [
          'engine-oil-level-new',
          'coolant-level-new',
          'brake-fluid-level-new',
          'power-steering-fluid-new',
          'windshield-washer-fluid-new',
          'battery-terminal-tightness',
          'battery-charge-level',
          'engine-bay-cleanliness-new',
          'radiator-hose-fitment',
          'belt-tension-new',
          'engine-cover-fitment',
          'fluid-leak-check-new',
          'engine-mount-fitment',
          'air-filter-box-seal',
          'odometer-reading-new',
        ]),
      ),
      section(
        'electricals',
        'Electricals & Electronics',
        'zap',
        15,
        pick(PDI_ELECTRICAL_POOL, [
          'headlamp-function-new',
          'taillamp-function-new',
          'indicator-function-new',
          'fog-lamp-function-new',
          'horn-function-new',
          'wiper-washer-function-new',
          'power-window-function-new',
          'central-locking-function-new',
          'remote-key-function',
          'reverse-camera-function-new',
          'parking-sensor-function-new',
          'instrument-cluster-function-new',
          'warning-light-selftest',
          'ac-function-new',
          'battery-ecu-reset-check',
        ]),
      ),
      section(
        'tyres',
        'Tyres & Spare Kit',
        'circle',
        10,
        pick(PDI_TYRES_POOL, [
          'tyre-fl-pressure-new',
          'tyre-fr-pressure-new',
          'tyre-rl-pressure-new',
          'tyre-rr-pressure-new',
          'spare-tyre-pressure',
          'tyre-brand-uniformity',
          'wheel-rim-cosmetic-check',
          'wheel-cap-fitment',
          'jack-kit-function',
          'tyre-valve-cap-present',
        ]),
      ),
      section(
        'documentation',
        'Documentation & Accessories Checklist',
        'file-text',
        15,
        pick(PDI_DOCS_POOL, [
          'invoice-match-vin',
          'rc-temp-registration-check',
          'insurance-copy-present',
          'pdi-checklist-dealer-signoff',
          'accessories-invoice-match',
          'extended-warranty-card',
          'roadside-assistance-card',
          'number-plate-fitment',
          'fastag-fitment',
          'puc-certificate-present',
        ]),
      ),
      section(
        'test-drive',
        'Test Drive',
        'road',
        15,
        pick(PDI_TESTDRIVE_POOL, [
          'engine-start-behavior-new',
          'idle-stability-new',
          'gear-shift-smoothness-new',
          'braking-performance-new',
          'steering-centering',
          'suspension-noise-new',
          'unusual-vibration-new',
          'exhaust-smoke-new',
          'speedometer-accuracy-new',
          'overall-drivability-new',
        ]),
      ),
    ],
  },
};

const obdDiagnostic: CreateInspectionTemplateDto = {
  name: 'OBD Diagnostic Only',
  slug: 'obd-diagnostic-only',
  serviceType: ServiceType.OBD,
  vehicleCategory: TemplateVehicleCategory.ALL,
  isActive: true,
  isDefault: true,
  structure: {
    sections: [
      section(
        'obd-scan',
        'OBD-II Diagnostic Scan',
        'cpu',
        100,
        pick(OBD_POOL, [
          'obd-connector-check',
          'dtc-codes-read',
          'check-engine-light-status',
          'engine-system-scan',
          'transmission-system-scan',
          'abs-system-scan',
          'airbag-srs-scan',
          'live-data-rpm',
          'live-data-coolant-temp',
          'live-data-fuel-trim',
          'oxygen-sensor-readings',
          'misfire-data-check',
          'freeze-frame-data',
          'emission-readiness-monitors',
          'battery-voltage-obd',
          'pending-codes-check',
          'permanent-codes-check',
          'manufacturer-specific-codes',
          'ecu-software-version-check',
          'obd-overall-health-summary',
        ]),
      ),
    ],
  },
};

const fleetInspection: CreateInspectionTemplateDto = {
  name: 'Fleet Inspection',
  slug: 'fleet-inspection',
  serviceType: ServiceType.FLEET,
  vehicleCategory: TemplateVehicleCategory.ALL,
  isActive: true,
  isDefault: true,
  structure: {
    sections: [
      section(
        'exterior',
        'Exterior Body',
        'car',
        15,
        pick(EXTERIOR_POOL, [
          'front-bumper',
          'rear-bumper',
          'bonnet',
          'roof',
          'front-windshield',
          'rear-windshield',
          'front-left-door',
          'front-right-door',
          'rear-left-door',
          'rear-right-door',
          'left-fender-front',
          'right-fender-front',
          'left-quarter-panel',
          'right-quarter-panel',
          'boot-lid',
          'left-orvm',
          'right-orvm',
          'headlamp-left',
        ]),
      ),
      section(
        'engine',
        'Engine Bay',
        'engine',
        20,
        pick(ENGINE_POOL, [
          'engine-oil-level',
          'engine-oil-condition',
          'coolant-level',
          'coolant-condition',
          'brake-fluid-level',
          'power-steering-fluid',
          'battery-terminals',
          'battery-health',
          'battery-tray-corrosion',
          'radiator-condition',
          'radiator-fan',
          'drive-belts',
          'timing-belt-cover',
          'hoses-pipes',
          'engine-mounts',
          'oil-leaks',
          'coolant-leaks',
          'air-filter-condition',
          'engine-bay-wiring',
          'exhaust-manifold',
          'engine-noise-idle',
          'alternator-condition',
        ]),
      ),
      section(
        'interior',
        'Interior & Cabin',
        'armchair',
        8,
        pick(INTERIOR_POOL, [
          'dashboard-condition',
          'instrument-cluster-function',
          'warning-lights-check',
          'steering-wheel-condition',
          'horn-function',
          'seats-front-condition',
          'seatbelts-function',
          'power-windows-function',
          'ac-cooling-performance',
          'odometer-reading',
        ]),
      ),
      section(
        'electricals',
        'Electricals',
        'zap',
        8,
        pick(ELECTRICAL_POOL, [
          'headlamp-function',
          'taillamp-function',
          'indicator-front',
          'indicator-rear',
          'brake-light-function',
          'reverse-light-function',
          'fog-lamp-function',
          'wiper-motor-function',
          'battery-charging-voltage',
          'interior-fuse-box-condition',
        ]),
      ),
      section(
        'suspension',
        'Suspension & Steering',
        'move',
        12,
        pick(SUSPENSION_POOL, [
          'front-shock-absorbers',
          'rear-shock-absorbers',
          'front-suspension-bushings',
          'rear-suspension-bushings',
          'steering-rack',
          'wheel-alignment',
          'wheel-balancing',
          'ball-joints',
          'tie-rod-ends',
          'anti-roll-bar-links',
          'suspension-noise-test',
          'steering-play-check',
        ]),
      ),
      section(
        'brakes',
        'Brakes',
        'disc',
        12,
        pick(BRAKES_POOL, [
          'front-brake-pads',
          'rear-brake-pads',
          'front-brake-discs',
          'rear-brake-discs',
          'brake-fluid-condition',
          'brake-lines-hoses',
          'handbrake-function',
          'brake-pedal-feel',
          'abs-warning-check',
          'brake-booster-function',
          'caliper-condition',
          'brake-noise-test',
        ]),
      ),
      section(
        'tyres',
        'Tyres & Wheels',
        'circle',
        8,
        pick(TYRES_POOL, [
          'tyre-fl-tread',
          'tyre-fr-tread',
          'tyre-rl-tread',
          'tyre-rr-tread',
          'spare-tyre-condition',
          'tyre-fl-pressure',
          'tyre-fr-pressure',
          'tyre-rl-pressure',
          'tyre-rr-pressure',
          'wheel-rims-condition',
        ]),
      ),
      section(
        'compliance',
        'Fleet Compliance & Documentation',
        'clipboard-check',
        12,
        pick(FLEET_COMPLIANCE_POOL, [
          'fitness-certificate-validity',
          'permit-validity-check',
          'insurance-validity-check',
          'puc-certificate-validity',
          'registration-certificate-check',
          'gps-tracking-device-function',
          'speed-governor-function',
          'fire-extinguisher-presence',
          'first-aid-kit-presence',
          'reflective-tape-condition',
          'load-body-condition',
          'tarpaulin-condition',
          'driver-cabin-ergonomics',
          'seatbelt-compliance-all-seats',
          'overloading-indicator-check',
          'logbook-maintenance-record-check',
        ]),
      ),
      section(
        'test-drive',
        'Test Drive',
        'road',
        5,
        pick(TESTDRIVE_POOL, [
          'engine-start-behavior',
          'idle-stability',
          'acceleration-response',
          'gear-shift-smoothness',
          'braking-performance',
          'steering-response',
          'suspension-feel-bumps',
          'noise-vibration-harshness',
          'exhaust-smoke-check',
          'overall-drivability',
        ]),
      ),
    ],
  },
};

// The report's cover photo. A photo-only item (never scored, not counted as
// a check point), placed first in every template so the inspector captures
// it before anything else. Shared with the migration that adds it to
// templates already in the database.
export const VEHICLE_FRONT_VIEW_ITEM: TemplateItemDto = {
  id: 'vehicle-front-view',
  label: 'Full Front View of the Car',
  type: InspectionItemType.PHOTO,
  required: true,
  photoRequired: true,
  photoCountMin: 1,
  allowedStatuses: [],
  guidance:
    'Stand 3–4 metres in front of the car and capture the whole car — bumper, grille, headlights and roof — in one landscape photo. This becomes the report cover.',
  weight: 0,
  subItems: [],
};

function withFrontViewPhoto(
  template: CreateInspectionTemplateDto,
): CreateInspectionTemplateDto {
  const [first, ...rest] = template.structure.sections;
  return {
    ...template,
    structure: {
      sections: [
        { ...first, items: [VEHICLE_FRONT_VIEW_ITEM, ...first.items] },
        ...rest,
      ],
    },
  };
}

export const SEED_INSPECTION_TEMPLATES: CreateInspectionTemplateDto[] = [
  usedCarStandard,
  usedCarComprehensive,
  newCarPdi,
  obdDiagnostic,
  fleetInspection,
].map(withFrontViewPhoto);
