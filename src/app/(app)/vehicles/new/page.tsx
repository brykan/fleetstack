'use client';

/**
 * Vehicle onboarding wizard (task 1.3): VIN decode -> photos -> registration
 * -> safety inspection. New vehicles enter the fleet in `onboarding` status.
 */
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { WizardShell } from '@/components/wizard';
import { Field, FormError, PageHeader, buttonClass, inputClass } from '@/components/ui';
import { CHECKLIST_ITEMS, checklistLabel } from '@/lib/checklist';
import {
  decodeVinAction,
  createVehicleFromWizard,
  type VinDecodeState,
} from '@/server/actions/vehicles';

const STEPS = ['VIN & specs', 'Photos', 'Registration', 'Inspection'];

export default function NewVehiclePage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  // Step 1
  const [vin, setVin] = useState('');
  const [decode, setDecode] = useState<VinDecodeState>({ status: 'idle' });
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [trim, setTrim] = useState('');
  // Step 2
  const [photos, setPhotos] = useState<File[]>([]);
  // Step 3
  const [registration, setRegistration] = useState<File | null>(null);
  const [color, setColor] = useState('');
  const [plate, setPlate] = useState('');
  const [odometer, setOdometer] = useState('0');
  const [dailyRate, setDailyRate] = useState('59');
  // Step 4
  const [checks, setChecks] = useState<Record<string, boolean>>({});

  function runDecode() {
    setError(undefined);
    startTransition(async () => {
      const result = await decodeVinAction(vin);
      setDecode(result);
      if (result.status === 'decoded') {
        setMake(result.decoded.make);
        setModel(result.decoded.model);
        setYear(result.decoded.year ? String(result.decoded.year) : '');
        setTrim(result.decoded.trim ?? '');
      }
    });
  }

  function submit() {
    setError(undefined);
    startTransition(async () => {
      const fd = new FormData();
      fd.set('vin', vin);
      fd.set('make', make);
      fd.set('model', model);
      fd.set('year', year);
      fd.set('trim', trim);
      fd.set('color', color);
      fd.set('licensePlate', plate);
      fd.set('odometer', odometer);
      fd.set('dailyRateCents', String(Math.round(Number(dailyRate) * 100)));
      const checklist: Record<string, string> = {};
      let passed = true;
      for (const item of CHECKLIST_ITEMS) {
        checklist[item] = checks[item] ? 'pass' : 'fail';
        if (!checks[item]) passed = false;
      }
      fd.set('checklist', JSON.stringify(checklist));
      fd.set('checklistPassed', String(passed));
      for (const photo of photos) fd.append('photos', photo);
      if (registration) fd.set('registration', registration);

      const result = await createVehicleFromWizard(fd);
      if (result.ok) {
        router.push(`/vehicles/${result.vehicleId}`);
      } else {
        setError(result.error);
      }
    });
  }

  const canLeaveStep1 = decode.status === 'decoded' && make && year;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Add a vehicle"
        subtitle="Four steps: VIN, photos, registration, inspection."
      />
      <WizardShell steps={STEPS} current={step}>
        {step === 0 && (
          <div className="space-y-4">
            <Field
              label="VIN"
              hint="17 characters. Check digit is validated, then decoded via the NHTSA vPIC database."
            >
              <div className="flex gap-2">
                <input
                  value={vin}
                  onChange={(e) => setVin(e.target.value.toUpperCase())}
                  maxLength={17}
                  className={`${inputClass} font-mono uppercase`}
                  placeholder="1HGCM82633A004352"
                />
                <button
                  type="button"
                  onClick={runDecode}
                  disabled={pending || vin.length !== 17}
                  className={buttonClass('primary')}
                >
                  {pending ? 'Decoding…' : 'Decode'}
                </button>
              </div>
            </Field>
            {decode.status === 'error' && <FormError error={decode.error} />}
            {decode.status === 'decoded' && (
              <>
                <p className="text-sm text-emerald-700">
                  VIN valid. Decoded via{' '}
                  {decode.decoded.source === 'nhtsa'
                    ? 'NHTSA vPIC'
                    : 'offline decoder (vPIC unreachable)'}
                  . Review and correct the specs below.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Make">
                    <input
                      value={make}
                      onChange={(e) => setMake(e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Model">
                    <input
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Year">
                    <input
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      type="number"
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Trim (optional)">
                    <input
                      value={trim}
                      onChange={(e) => setTrim(e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                </div>
              </>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!canLeaveStep1}
                onClick={() => setStep(1)}
                className={buttonClass('primary')}
              >
                Next: photos
              </button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <Field
              label="Exterior photos"
              hint="Front, rear, both sides. JPG/PNG/WebP up to 8MB each."
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={(e) => setPhotos(Array.from(e.target.files ?? []))}
                className="block w-full text-sm"
              />
            </Field>
            {photos.length > 0 && (
              <ul className="text-sm text-ink-muted">
                {photos.map((p) => (
                  <li key={p.name}>• {p.name}</li>
                ))}
              </ul>
            )}
            <div className="flex justify-between">
              <button type="button" onClick={() => setStep(0)} className={buttonClass('secondary')}>
                Back
              </button>
              <button type="button" onClick={() => setStep(2)} className={buttonClass('primary')}>
                Next: registration
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <Field label="Registration document" hint="PDF or photo of the current registration.">
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => setRegistration(e.target.files?.[0] ?? null)}
                className="block w-full text-sm"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="License plate">
                <input
                  value={plate}
                  onChange={(e) => setPlate(e.target.value.toUpperCase())}
                  className={inputClass}
                />
              </Field>
              <Field label="Color">
                <input
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="Odometer (miles)">
                <input
                  value={odometer}
                  onChange={(e) => setOdometer(e.target.value)}
                  type="number"
                  className={inputClass}
                />
              </Field>
              <Field label="Daily rate (USD)">
                <input
                  value={dailyRate}
                  onChange={(e) => setDailyRate(e.target.value)}
                  type="number"
                  className={inputClass}
                />
              </Field>
            </div>
            <div className="flex justify-between">
              <button type="button" onClick={() => setStep(1)} className={buttonClass('secondary')}>
                Back
              </button>
              <button type="button" onClick={() => setStep(3)} className={buttonClass('primary')}>
                Next: inspection
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-sm text-ink-muted">
              Safety inspection checklist. Unchecked items are recorded as failures; the vehicle
              still onboards but cannot be activated responsibly until issues are fixed.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {CHECKLIST_ITEMS.map((item) => (
                <label
                  key={item}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={checks[item] ?? false}
                    onChange={(e) => setChecks((c) => ({ ...c, [item]: e.target.checked }))}
                  />
                  {checklistLabel(item)}
                </label>
              ))}
            </div>
            <FormError error={error} />
            <div className="flex justify-between">
              <button type="button" onClick={() => setStep(2)} className={buttonClass('secondary')}>
                Back
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={pending}
                className={buttonClass('primary')}
              >
                {pending ? 'Creating…' : 'Finish onboarding'}
              </button>
            </div>
          </div>
        )}
      </WizardShell>
    </div>
  );
}
