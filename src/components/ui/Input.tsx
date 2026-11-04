import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  helper?: string;
  prefixIcon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  helper,
  prefixIcon,
  style,
  id,
  ...props
}) => {
  const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
  const displayedHelper = helper || helperText;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      {label && (
        <label
          htmlFor={inputId}
          style={{
            fontSize: '13px',
            fontWeight: 600,
            color: '#0D204C',
          }}
        >
          {label}
        </label>
      )}

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        {prefixIcon && (
          <div
            style={{
              position: 'absolute',
              left: '12px',
              display: 'flex',
              alignItems: 'center',
              color: '#8FA4CC',
              pointerEvents: 'none',
            }}
          >
            {prefixIcon}
          </div>
        )}

        <input
          id={inputId}
          style={{
            width: '100%',
            height: '42px',
            padding: prefixIcon ? '8px 12px 8px 38px' : '8px 14px',
            backgroundColor: '#F2F5FA',
            border: error ? '1px solid #B83A2E' : '1px solid #DDE3F0',
            borderRadius: '8px',
            fontSize: '14px',
            color: '#1E293B',
            outline: 'none',
            transition: 'border-color 0.15s ease',
            ...style,
          }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = '#1565C0';
            e.currentTarget.style.backgroundColor = '#FFFFFF';
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = error ? '#B83A2E' : '#DDE3F0';
            e.currentTarget.style.backgroundColor = '#F2F5FA';
          }}
          {...props}
        />
      </div>

      {error ? (
        <span style={{ fontSize: '12px', color: '#B83A2E', fontWeight: 500 }}>{error}</span>
      ) : displayedHelper ? (
        <span style={{ fontSize: '12px', color: '#5A6A85' }}>{displayedHelper}</span>
      ) : null}
    </div>
  );
};
