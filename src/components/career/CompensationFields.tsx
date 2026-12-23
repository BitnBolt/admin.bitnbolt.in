'use client';

export interface CompensationForm {
  compensationType: string;
  stipend: string;
  certificateFee: string;
}

export const COMPENSATION_LABELS: Record<string, string> = {
  unpaid: 'No payment',
  stipend: 'BitnBolt pays (stipend / salary)',
  paid_certificate: 'Intern pays for certificate',
};

export function CompensationFields({
  value,
  onChange,
  disabled = false,
}: {
  value: CompensationForm;
  onChange: (patch: Partial<CompensationForm>) => void;
  disabled?: boolean;
}) {
  const field = 'w-full rounded-lg border border-gray-200 px-3 py-2 disabled:bg-gray-100';
  return (
    <>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Payment type</label>
        <select
          value={value.compensationType}
          disabled={disabled}
          onChange={(e) => onChange({ compensationType: e.target.value })}
          className={field}
        >
          {Object.entries(COMPENSATION_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {value.compensationType === 'stipend' && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Stipend / salary *</label>
          <input
            value={value.stipend}
            disabled={disabled}
            onChange={(e) => onChange({ stipend: e.target.value })}
            placeholder="e.g. ₹10,000 / month"
            className={field}
          />
        </div>
      )}
      {value.compensationType === 'paid_certificate' && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Certificate fee (₹) *
          </label>
          <input
            type="number"
            min={1}
            value={value.certificateFee}
            disabled={disabled}
            onChange={(e) => onChange({ certificateFee: e.target.value })}
            className={field}
          />
          <p className="mt-1 text-xs text-gray-500">Paid right after the application form. Payment confirms the internship.</p>
        </div>
      )}
    </>
  );
}
