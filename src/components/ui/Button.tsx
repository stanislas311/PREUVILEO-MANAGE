import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  iconLeft,
  iconRight,
  children,
  style,
  disabled,
  ...props
}) => {
  // Styles de base
  const baseStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    borderRadius: '8px',
    fontWeight: 700, // Texte des boutons en gras
    fontSize: '16px', // 16 px minimum exigé par le CDC / Consignes
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'all 0.15s ease-in-out',
    border: 'none',
    userSelect: 'none',
    whiteSpace: 'nowrap',
    opacity: disabled ? 0.6 : 1,
  };

  // Tailles
  const sizeStyles: Record<ButtonSize, React.CSSProperties> = {
    sm: { padding: '8px 14px', fontSize: '16px' },
    md: { padding: '10px 20px', minHeight: '44px', fontSize: '16px' },
    lg: { padding: '14px 28px', minHeight: '50px', fontSize: '17px' },
  };

  // Variantes
  const variantStyles: Record<ButtonVariant, React.CSSProperties> = {
    primary: {
      backgroundColor: '#E8631A', // Orange CTA
      color: '#FFFFFF',
      boxShadow: '0 2px 6px rgba(232, 99, 26, 0.25)',
    },
    secondary: {
      backgroundColor: '#1565C0',
      color: '#FFFFFF',
    },
    outline: {
      backgroundColor: '#FFFFFF',
      color: '#1565C0',
      border: '1px solid #DDE3F0',
    },
    danger: {
      backgroundColor: '#B83A2E',
      color: '#FFFFFF',
    },
    ghost: {
      backgroundColor: 'transparent',
      color: '#5A6A85',
    },
  };

  const leadingIcon = iconLeft || icon;

  return (
    <button
      disabled={disabled}
      style={{
        ...baseStyle,
        ...sizeStyles[size],
        ...variantStyles[variant],
        ...style,
      }}
      {...props}
    >
      {leadingIcon}
      <span>{children}</span>
      {iconRight}
    </button>
  );
};
