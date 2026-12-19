import { Check } from 'lucide-react';
import type { WizardStep } from '../../shared/types.ts';

interface WizardStepperProps {
  currentStep: WizardStep;
  maxReachedStep: WizardStep;
  onSelectStep: (step: WizardStep) => void;
}

const STEPS: Array<{ step: WizardStep; label: string }> = [
  { step: 1, label: 'Footage' },
  { step: 2, label: 'Script' },
  { step: 3, label: 'Voice & Style' },
  { step: 4, label: 'Cards & Mix' },
];

export function WizardStepper({ currentStep, maxReachedStep, onSelectStep }: WizardStepperProps) {
  return (
    <div className="mb-6 grid grid-cols-4 gap-2 sm:gap-3" role="tablist" aria-label="Creation steps">
      {STEPS.map(({ step, label }) => {
        const isCompleted = step < currentStep;
        const isActive = step === currentStep;
        const isReachable = step <= maxReachedStep || isCompleted || isActive;

        return (
          <button
            key={step}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => isReachable && onSelectStep(step)}
            className={`group flex flex-col gap-2 text-left transition-opacity ${
              isReachable ? 'cursor-pointer' : 'cursor-default opacity-50'
            }`}
          >
            <div className="h-1 w-full overflow-hidden rounded-full bg-[#26262C]">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  isCompleted
                    ? 'w-full bg-[#FF6844]'
                    : isActive
                      ? 'w-full bg-gradient-to-r from-[#FF6844] to-[#FF9B7A]'
                      : 'w-0'
                }`}
              />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              {isCompleted && (
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#34D399]/15 text-[#34D399]">
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                </span>
              )}
              <span
                className={`truncate text-xs font-semibold sm:text-[13px] ${
                  isActive
                    ? 'text-[#F5F5F7]'
                    : isCompleted
                      ? 'text-[#C8C8D2]'
                      : 'text-[#6E6E79]'
                }`}
              >
                <span className={isCompleted ? 'hidden sm:inline' : ''}>{step}. </span>
                {label}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
