'use client';

/**
 * Driver identity verification flow (task 1.5).
 *
 * Mirrors a hosted vendor flow (Stripe Identity / Persona): consent, license
 * capture, then a LIVE camera selfie with an active-liveness challenge. The
 * selfie step has no file input by design -- only getUserMedia frames count.
 *
 * Privacy: captured frames stay in the browser. With the mock adapter nothing
 * is uploaded; with a real vendor the frames go to the vendor's SDK directly.
 * FleetStack stores only pass/fail, a consent timestamp, and a vendor ref.
 */
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  startIdentityVerificationAction,
  completeIdentityVerificationAction,
} from '@/server/actions/drivers';
import { buttonClass, FormError } from '@/components/ui';

type Stage = 'consent' | 'license' | 'selfie' | 'submitted';

const LIVENESS_CHALLENGES = ['Turn your head slowly to the left', 'Blink twice', 'Smile'] as const;

export function IdentityVerificationFlow({
  driverId,
  driverName,
}: {
  driverId: string;
  driverName: string;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>('consent');
  const [consent, setConsent] = useState(false);
  const [licenseCaptured, setLicenseCaptured] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [outcome, setOutcome] = useState<'passed' | 'failed'>();

  // Camera state for the selfie step
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string>();
  const [challenge] = useState(
    () => LIVENESS_CHALLENGES[Math.floor(Math.random() * LIVENESS_CHALLENGES.length)],
  );
  const [selfieCaptured, setSelfieCaptured] = useState(false);

  useEffect(() => {
    if (stage !== 'selfie') return;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setCameraReady(true);
      })
      .catch(() => {
        setCameraError(
          'Camera access is required for the live selfie. There is no upload fallback -- ' +
            'that is the point of the liveness check.',
        );
      });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [stage]);

  function begin() {
    setError(undefined);
    startTransition(async () => {
      try {
        await startIdentityVerificationAction(driverId, consent);
        setStage('license');
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not start verification');
      }
    });
  }

  function finish(simulate: 'pass' | 'fail') {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await completeIdentityVerificationAction(driverId, simulate);
        setOutcome(result.outcome);
        setStage('submitted');
        streamRef.current?.getTracks().forEach((t) => t.stop());
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Verification failed to complete');
      }
    });
  }

  return (
    <div className="rounded-card border border-slate-200 bg-surface p-6 shadow-card">
      {stage === 'consent' && (
        <div className="space-y-4">
          <h2 className="font-semibold">Consent</h2>
          <p className="text-sm text-ink-muted">
            {driverName} must consent to identity verification. The verification vendor will process
            their driver&apos;s license and a live selfie to confirm they are who they say they are.
            FleetStack records only the outcome and a reference; biometric images are never stored
            by FleetStack.
          </p>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5"
            />
            The driver consents to identity and biometric verification for this rental relationship.
          </label>
          <FormError error={error} />
          <button onClick={begin} disabled={!consent || pending} className={buttonClass('primary')}>
            {pending ? 'Starting…' : 'Start verification'}
          </button>
        </div>
      )}

      {stage === 'license' && (
        <div className="space-y-4">
          <h2 className="font-semibold">Step 1: Driver&apos;s license</h2>
          <p className="text-sm text-ink-muted">
            Capture or upload the front of the license. (Document capture allows upload; the selfie
            that follows does not.)
          </p>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => setLicenseCaptured((e.target.files?.length ?? 0) > 0)}
            className="block w-full text-sm"
          />
          <button
            onClick={() => setStage('selfie')}
            disabled={!licenseCaptured}
            className={buttonClass('primary')}
          >
            Next: live selfie
          </button>
        </div>
      )}

      {stage === 'selfie' && (
        <div className="space-y-4">
          <h2 className="font-semibold">Step 2: Live selfie with liveness check</h2>
          <p className="text-sm text-ink-muted">
            Camera only -- there is intentionally no file input on this step, so a static photo
            cannot be substituted for a live person.
          </p>
          {cameraError ? (
            <FormError error={cameraError} />
          ) : (
            <>
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="aspect-video w-full rounded-lg bg-slate-900 object-cover"
              />
              {cameraReady && (
                <div className="rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm">
                  <p className="font-medium text-brand-700">Liveness challenge</p>
                  <p className="text-ink-muted">{challenge}, then capture.</p>
                </div>
              )}
              <button
                onClick={() => setSelfieCaptured(true)}
                disabled={!cameraReady || selfieCaptured}
                className={buttonClass('secondary')}
              >
                {selfieCaptured ? 'Selfie captured ✓' : 'Capture selfie'}
              </button>
            </>
          )}

          <div className="border-t border-slate-200 pt-4">
            <p className="mb-2 text-xs text-ink-faint">
              Mock adapter: simulate the vendor&apos;s decision. With Stripe Identity or Persona
              configured, the vendor returns this via webhook instead.
            </p>
            <FormError error={error} />
            <div className="flex gap-2">
              <button
                onClick={() => finish('pass')}
                disabled={pending || (!selfieCaptured && !cameraError)}
                className={buttonClass('primary')}
              >
                Submit (vendor passes)
              </button>
              <button
                onClick={() => finish('fail')}
                disabled={pending}
                className={buttonClass('danger')}
              >
                Simulate vendor failure
              </button>
            </div>
          </div>
        </div>
      )}

      {stage === 'submitted' && (
        <div className="space-y-3 text-center">
          <p className="text-3xl">{outcome === 'passed' ? '✅' : '❌'}</p>
          <h2 className="font-semibold">
            {outcome === 'passed' ? 'Identity verified' : 'Verification failed'}
          </h2>
          <p className="text-sm text-ink-muted">
            The outcome and a vendor reference were recorded in the verification trail.
          </p>
          <button
            onClick={() => router.push(`/drivers/${driverId}`)}
            className={buttonClass('primary')}
          >
            Back to driver
          </button>
        </div>
      )}
    </div>
  );
}
