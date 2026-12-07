import { Dropdown } from 'primereact/dropdown';
export function ConditionFields({
  value,
  onChange,
  options,
  disabled = false,
  errors = {},
  prefix = 'condition',
}) {
  return (
    <div className="request-form-grid">
      {[
        ['impactRuleId', 'Dampak penundaan', 'impacts'],
        ['substituteRuleId', 'Kondisi pengganti', 'substitutes'],
      ].map(([key, label, list]) => {
        const choices = options?.[list] || [],
          selected = choices.find((choice) => choice.id === value[key]);
        return (
          <div className="request-field" key={key}>
            <label htmlFor={prefix + '-' + key}>{label} *</label>
            <Dropdown
              inputId={prefix + '-' + key}
              value={value[key]}
              options={choices}
              optionLabel="label"
              optionValue="id"
              placeholder={'Pilih ' + label.toLowerCase()}
              onChange={(e) => onChange(key, e.value)}
              filter
              disabled={disabled}
              aria-required="true"
              aria-invalid={!!errors[key]}
            />
            {selected?.description && (
              <small className="muted">{selected.description}</small>
            )}
            {!choices.length && (
              <small className="p-error">
                Belum ada pilihan aktif. Hubungi Administrator untuk mengatur
                master.
              </small>
            )}
            {value[key] && !selected && (
              <small className="p-error">
                Pilihan sebelumnya tidak tersedia. Pilih kembali dari master
                aktif.
              </small>
            )}
            {errors[key] && <small className="p-error">{errors[key]}</small>}
          </div>
        );
      })}
    </div>
  );
}
