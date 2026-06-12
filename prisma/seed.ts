/* eslint-disable no-console */
/**
 * Seed (task 1.10): a believable demo Operator -- "Westside Auto Rentals" --
 * with vehicles, drivers, policies, rentals, and payments in varied states,
 * plus a second org to demonstrate tenant isolation and org switching.
 *
 * Run: npm run db:seed   (or prisma migrate reset, which runs it automatically)
 */
import { createPrismaClient } from '../src/lib/db';
import { assertLegalPayment, platformFeeCents, type PaymentInput } from '../src/lib/money';
import { validateVin } from '../src/lib/vin';

const db = createPrismaClient();

const DAY = 24 * 60 * 60 * 1000;
const now = new Date();
const daysFromNow = (n: number) => new Date(now.getTime() + n * DAY);

async function payment(
  input: PaymentInput & { orgId: string; rentalId?: string; status: string; vendorRef?: string },
) {
  assertLegalPayment(input);
  return db.payment.create({
    data: {
      orgId: input.orgId,
      rentalId: input.rentalId ?? null,
      driverId: input.driverId ?? null,
      type: input.type,
      direction: input.direction,
      counterpartyType: input.counterpartyType,
      amountCents: input.amountCents,
      status: input.status,
      vendorRef: input.vendorRef ?? null,
    },
  });
}

async function main() {
  console.log('Clearing existing data...');
  await db.auditLog.deleteMany();
  await db.verificationEvent.deleteMany();
  await db.payment.deleteMany();
  await db.rental.deleteMany();
  await db.workOrder.deleteMany();
  await db.inspection.deleteMany();
  await db.policy.deleteMany();
  await db.driver.deleteMany();
  await db.vehicle.deleteMany();
  await db.invite.deleteMany();
  await db.session.deleteMany();
  await db.membership.deleteMany();
  await db.user.deleteMany();
  await db.organization.deleteMany();

  console.log('Creating organizations and users...');
  const westside = await db.organization.create({
    data: { name: 'Westside Auto Rentals', slug: 'westside-auto', brandColor: '#2563eb' },
  });
  const bayline = await db.organization.create({
    data: { name: 'Bayline Mobility', slug: 'bayline-mobility', brandColor: '#0d9488' },
  });

  const avery = await db.user.create({
    data: { email: 'avery@westside.demo', name: 'Avery Castillo' },
  });
  const morgan = await db.user.create({
    data: { email: 'morgan@westside.demo', name: 'Morgan Lee' },
  });
  const riley = await db.user.create({
    data: { email: 'riley@westside.demo', name: 'Riley Okafor' },
  });

  await db.membership.createMany({
    data: [
      { userId: avery.id, orgId: westside.id, role: 'owner' },
      { userId: morgan.id, orgId: westside.id, role: 'admin' },
      { userId: riley.id, orgId: westside.id, role: 'member' },
      { userId: avery.id, orgId: bayline.id, role: 'owner' },
    ],
  });

  console.log('Creating vehicles...');
  const vins = {
    accord: '1HGCM82633A004352',
    legend: 'JH4KA7561PC008269',
    f150: '1FTFW1ET9DFC10312',
    coach: '1M8GDM9AXKP042788',
  };
  for (const vin of Object.values(vins)) {
    const check = validateVin(vin);
    if (!check.valid) throw new Error(`Seed VIN ${vin} failed validation: ${check.error}`);
  }

  const accord = await db.vehicle.create({
    data: {
      orgId: westside.id,
      vin: vins.accord,
      make: 'Honda',
      model: 'Accord EX',
      year: 2003,
      color: 'Silver',
      licensePlate: '7TRX221',
      odometer: 88450,
      dailyRateCents: 5900,
      status: 'active',
    },
  });
  const legend = await db.vehicle.create({
    data: {
      orgId: westside.id,
      vin: vins.legend,
      make: 'Acura',
      model: 'Legend',
      year: 1993,
      color: 'Black',
      licensePlate: '4KLM903',
      odometer: 154200,
      dailyRateCents: 4500,
      status: 'active',
    },
  });
  const f150 = await db.vehicle.create({
    data: {
      orgId: westside.id,
      vin: vins.f150,
      make: 'Ford',
      model: 'F-150 XLT',
      year: 2013,
      color: 'Blue',
      licensePlate: '8PWD477',
      odometer: 121300,
      dailyRateCents: 8900,
      status: 'maintenance',
    },
  });
  const onboarding = await db.vehicle.create({
    data: {
      orgId: westside.id,
      vin: vins.coach,
      make: 'Motor Coach Industries',
      model: 'MCI 102',
      year: 1989,
      odometer: 412000,
      dailyRateCents: 19900,
      status: 'onboarding',
    },
  });

  console.log('Creating drivers (renters)...');
  const dana = await db.driver.create({
    data: {
      orgId: westside.id,
      name: 'Dana Whitfield',
      email: 'dana.whitfield@example.com',
      phone: '310-555-0148',
      licenseNumber: 'D7720451',
      licenseState: 'CA',
      licenseExpiry: daysFromNow(700),
      identityStatus: 'verified',
      identityVendorRef: 'mock_idv_seed_dana',
      identityConsentAt: daysFromNow(-40),
    },
  });
  const luis = await db.driver.create({
    data: {
      orgId: westside.id,
      name: 'Luis Romero',
      email: 'luis.romero@example.com',
      phone: '424-555-0192',
      licenseNumber: 'R4419820',
      licenseState: 'CA',
      licenseExpiry: daysFromNow(420),
      identityStatus: 'verified',
      identityVendorRef: 'mock_idv_seed_luis',
      identityConsentAt: daysFromNow(-15),
    },
  });
  const priya = await db.driver.create({
    data: {
      orgId: westside.id,
      name: 'Priya Natarajan',
      email: 'priya.n@example.com',
      phone: '213-555-0117',
      licenseNumber: 'N8830276',
      licenseState: 'CA',
      licenseExpiry: daysFromNow(21), // expiring soon -> needs attention
      identityStatus: 'pending',
    },
  });
  await db.driver.create({
    data: {
      orgId: westside.id,
      name: 'Sam Becker',
      email: 'sam.becker@example.com',
      identityStatus: 'unverified',
    },
  });

  console.log('Creating insurance policies...');
  const accordPolicy = await db.policy.create({
    data: {
      orgId: westside.id,
      vehicleId: accord.id,
      provider: 'State Farm Commercial',
      policyNumber: 'SF-99812245',
      coverageStart: daysFromNow(-180),
      coverageEnd: daysFromNow(185),
      status: 'verified',
      verifiedAt: daysFromNow(-2),
      vendorRef: 'mock_ins_SF-99812245',
    },
  });
  await db.policy.create({
    data: {
      orgId: westside.id,
      vehicleId: legend.id,
      provider: 'Progressive Commercial',
      policyNumber: 'PG-55120031',
      coverageStart: daysFromNow(-90),
      coverageEnd: daysFromNow(275),
      status: 'verified',
      verifiedAt: daysFromNow(-1),
      vendorRef: 'mock_ins_PG-55120031',
    },
  });
  await db.policy.create({
    data: {
      orgId: westside.id,
      vehicleId: f150.id,
      provider: 'GEICO Commercial',
      policyNumber: 'GE-30877754',
      coverageStart: daysFromNow(-400),
      coverageEnd: daysFromNow(-35), // lapsed -> needs attention
      status: 'lapsed',
    },
  });

  console.log('Creating inspections and work orders...');
  await db.inspection.create({
    data: {
      orgId: westside.id,
      vehicleId: accord.id,
      kind: 'safety',
      checklist: JSON.stringify({
        tires: 'pass',
        brakes: 'pass',
        lights: 'pass',
        fluids: 'pass',
        wipers: 'pass',
        horn: 'pass',
        seatbelts: 'pass',
        registration_present: 'pass',
      }),
      passed: true,
      inspectedBy: 'Morgan Lee',
    },
  });
  await db.inspection.create({
    data: {
      orgId: westside.id,
      vehicleId: f150.id,
      kind: 'safety',
      checklist: JSON.stringify({
        tires: 'pass',
        brakes: 'fail',
        lights: 'pass',
        fluids: 'pass',
        wipers: 'pass',
        horn: 'pass',
        seatbelts: 'pass',
        registration_present: 'pass',
      }),
      passed: false,
      notes: 'Rear brake pads below 2mm; pulled from service.',
      inspectedBy: 'Morgan Lee',
    },
  });
  await db.workOrder.create({
    data: {
      orgId: westside.id,
      vehicleId: f150.id,
      title: 'Replace rear brake pads and rotors',
      description: 'Failed safety inspection. Parts ordered from NAPA.',
      status: 'in_progress',
      costCents: 42000,
      dueAt: daysFromNow(3),
    },
  });
  await db.workOrder.create({
    data: {
      orgId: westside.id,
      vehicleId: legend.id,
      title: '60k-mile service interval',
      status: 'open',
      dueAt: daysFromNow(-4), // overdue -> needs attention
    },
  });
  await db.workOrder.create({
    data: {
      orgId: westside.id,
      vehicleId: accord.id,
      title: 'Oil change + tire rotation',
      status: 'done',
      costCents: 8900,
    },
  });

  console.log('Creating rentals...');
  // Active rental: Dana in the Accord, mid-trip.
  const activeRental = await db.rental.create({
    data: {
      orgId: westside.id,
      vehicleId: accord.id,
      driverId: dana.id,
      startsAt: daysFromNow(-2),
      endsAt: daysFromNow(5),
      status: 'active',
      rateCentsPerDay: 5900,
      depositCents: 30000,
      totalCents: 5900 * 7,
    },
  });
  await db.vehicle.update({ where: { id: accord.id }, data: { status: 'rented' } });

  // Completed rental: Luis had the Legend last month.
  const completedRental = await db.rental.create({
    data: {
      orgId: westside.id,
      vehicleId: legend.id,
      driverId: luis.id,
      startsAt: daysFromNow(-30),
      endsAt: daysFromNow(-26),
      status: 'completed',
      rateCentsPerDay: 4500,
      depositCents: 25000,
      totalCents: 4500 * 4,
    },
  });

  // Future booking: Luis books the Legend again.
  await db.rental.create({
    data: {
      orgId: westside.id,
      vehicleId: legend.id,
      driverId: luis.id,
      startsAt: daysFromNow(10),
      endsAt: daysFromNow(14),
      status: 'booked',
      rateCentsPerDay: 4500,
      depositCents: 25000,
      totalCents: 4500 * 4,
    },
  });

  console.log('Creating payments (money model: drivers pay in, operator gets payouts)...');
  // Active rental: charge collected, deposit held, fee retained.
  await payment({
    orgId: westside.id,
    rentalId: activeRental.id,
    driverId: dana.id,
    type: 'rental_charge',
    direction: 'in',
    counterpartyType: 'driver',
    amountCents: activeRental.totalCents,
    status: 'succeeded',
    vendorRef: 'mock_pi_active_1',
  });
  await payment({
    orgId: westside.id,
    rentalId: activeRental.id,
    driverId: dana.id,
    type: 'deposit_hold',
    direction: 'in',
    counterpartyType: 'driver',
    amountCents: activeRental.depositCents,
    status: 'held',
    vendorRef: 'mock_pi_active_dep',
  });
  await payment({
    orgId: westside.id,
    rentalId: activeRental.id,
    type: 'platform_fee',
    direction: 'in',
    counterpartyType: 'platform',
    amountCents: platformFeeCents(activeRental.totalCents),
    status: 'succeeded',
  });

  // Completed rental: full cycle including payout to the OPERATOR and the
  // deposit released back to the driver.
  const completedFee = platformFeeCents(completedRental.totalCents);
  await payment({
    orgId: westside.id,
    rentalId: completedRental.id,
    driverId: luis.id,
    type: 'rental_charge',
    direction: 'in',
    counterpartyType: 'driver',
    amountCents: completedRental.totalCents,
    status: 'succeeded',
    vendorRef: 'mock_pi_completed_1',
  });
  await payment({
    orgId: westside.id,
    rentalId: completedRental.id,
    type: 'platform_fee',
    direction: 'in',
    counterpartyType: 'platform',
    amountCents: completedFee,
    status: 'succeeded',
  });
  await payment({
    orgId: westside.id,
    rentalId: completedRental.id,
    type: 'operator_payout',
    direction: 'out',
    counterpartyType: 'operator',
    amountCents: completedRental.totalCents - completedFee,
    status: 'succeeded',
    vendorRef: 'mock_po_completed_1',
  });
  await payment({
    orgId: westside.id,
    rentalId: completedRental.id,
    driverId: luis.id,
    type: 'deposit_release',
    direction: 'out',
    counterpartyType: 'driver',
    amountCents: completedRental.depositCents,
    status: 'succeeded',
  });
  // Partial refund example (late pickup credit).
  await payment({
    orgId: westside.id,
    rentalId: completedRental.id,
    driverId: luis.id,
    type: 'refund',
    direction: 'out',
    counterpartyType: 'driver',
    amountCents: 2500,
    status: 'succeeded',
  });

  console.log('Creating verification events and audit log...');
  await db.verificationEvent.createMany({
    data: [
      {
        orgId: westside.id,
        kind: 'identity',
        subjectType: 'driver',
        subjectId: dana.id,
        driverId: dana.id,
        outcome: 'passed',
        vendor: 'mock',
        vendorRef: 'mock_idv_seed_dana',
        detail: 'License + live selfie matched (simulated).',
      },
      {
        orgId: westside.id,
        kind: 'identity',
        subjectType: 'driver',
        subjectId: luis.id,
        driverId: luis.id,
        outcome: 'passed',
        vendor: 'mock',
        vendorRef: 'mock_idv_seed_luis',
        detail: 'License + live selfie matched (simulated).',
      },
      {
        orgId: westside.id,
        kind: 'identity',
        subjectType: 'driver',
        subjectId: priya.id,
        driverId: priya.id,
        outcome: 'started',
        vendor: 'mock',
      },
      {
        orgId: westside.id,
        kind: 'insurance',
        subjectType: 'policy',
        subjectId: accordPolicy.id,
        outcome: 'passed',
        vendor: 'mock',
        vendorRef: 'mock_ins_SF-99812245',
        detail: 'Policy confirmed in force (simulated carrier check).',
      },
    ],
  });
  await db.auditLog.createMany({
    data: [
      {
        orgId: westside.id,
        actorId: avery.id,
        action: 'org.created',
        subjectType: 'organization',
        subjectId: westside.id,
      },
      {
        orgId: westside.id,
        actorId: morgan.id,
        action: 'driver.identity.verified',
        subjectType: 'driver',
        subjectId: dana.id,
      },
      {
        orgId: westside.id,
        actorId: morgan.id,
        action: 'rental.created',
        subjectType: 'rental',
        subjectId: activeRental.id,
      },
    ],
  });

  // Minimal data in the second org to prove isolation.
  await db.driver.create({
    data: {
      orgId: bayline.id,
      name: 'Bayline Test Driver',
      email: 'driver@bayline.demo',
      identityStatus: 'unverified',
    },
  });

  console.log('');
  console.log('Seed complete. Sign in as any of:');
  console.log('  avery@westside.demo   (owner, also owns Bayline Mobility)');
  console.log('  morgan@westside.demo  (admin / fleet manager)');
  console.log('  riley@westside.demo   (member)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
