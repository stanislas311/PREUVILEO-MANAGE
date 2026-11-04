import React from 'react';

export type BadgeVariant =
  | 'solde'
  | 'partiel'
  | 'retard'
  | 'a_echoir'
  | 'neutre'
  | 'actif'
  | 'a_verser'
  | 'verse'
  | 'relance'
  | 'sommation'
  | 'mise_en_demeure'
  | 'huissier'
  | 'issue';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

const VARIANT_STYLES: Record<BadgeVariant, { bg: string; text: string; border?: string }> = {
  solde: { bg: '#EAF3ED', text: '#1A6B3E' },
  actif: { bg: '#EAF3ED', text: '#1A6B3E' },
  verse: { bg: '#EAF3ED', text: '#1A6B3E' },
  partiel: { bg: '#F5EEDF', text: '#806240' },
  a_verser: { bg: '#F5EEDF', text: '#806240' },
  relance: { bg: '#F5EEDF', text: '#806240' },
  retard: { bg: '#FAECE8', text: '#B83A2E' },
  sommation: { bg: '#FAECE8', text: '#B83A2E' },
  mise_en_demeure: { bg: '#FDE8E8', text: '#9B1C1C' },
  huissier: { bg: '#F3E8FF', text: '#6B21A8' },
  issue: { bg: '#E0E7FF', text: '#3730A3' },
  a_echoir: { bg: '#EAF0FB', text: '#1565C0' },
  neutre: { bg: '#F1F3F8', text: '#5A6A85' },
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutre',
  children,
  icon,
  style,
}) => {
  const v = VARIANT_STYLES[variant] || VARIANT_STYLES.neutre;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: '3px 10px',
        borderRadius: '9999px',
        fontSize: '12px',
        fontWeight: 600,
        backgroundColor: v.bg,
        color: v.text,
        border: v.border ? `1px solid ${v.border}` : 'none',
        whiteSpace: 'nowrap',
        lineHeight: 1.3,
        ...style,
      }}
    >
      {icon}
      {children}
    </span>
  );
};
