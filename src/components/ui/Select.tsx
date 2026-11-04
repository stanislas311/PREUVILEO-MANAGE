import React from 'react';

interface SelectOption {
  value: string | number;
  label: string;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  options,
  error,
  style,
  id,
  ...props
}) => {
  const selectId = id || (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      {label && (
        <label
          htmlFor={selectId}
          style={{
            fontSize: '13px',
            fontWeight: 600,
            color: '#0D204C',
          }}
        >
          {label}
        </label>
      )}

      <select
        id={selectId}
        style={{
          width: '100%',
          height: '42px',
          padding: '8px 14px',
          backgroundColor: '#F2F5FA',
          border: error ? '1px solid #B83A2E' : '1px solid #DDE3F0',
          borderRadius: '8px',
          fontSize: '14px',
          color: '#1E293B',
          outline: 'none',
          cursor: 'pointer',
          ...style,
        }}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      {error && <span style={{ fontSize: '12px', color: '#B83A2E' }}>{error}</span>}
    </div>
  );
};
