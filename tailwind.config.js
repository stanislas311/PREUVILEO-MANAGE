/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Palette extraite du logo officiel RAMIA GROUP
        brand: {
          50: '#F0F7FF',
          100: '#E0EFFE',
          200: '#BAE0FD',
          300: '#7DC4FB',
          400: '#38A4F8',
          500: '#0071D7', // Couleur Primaire Royale du logo
          600: '#0062C0',
          700: '#004DA0',
          800: '#003978',
          900: '#002654',
          950: '#001636',
        },
        // Couleur d'accent (Flamme / Soleil du logo)
        accent: {
          50: '#FFF5F0',
          100: '#FFE8DC',
          200: '#FFCEB8',
          300: '#FFAA85',
          400: '#FF7C47',
          500: '#FC5A0F', // Orange Flamme vif du logo
          600: '#E9351C', // Rouge-orangé dynamique
          700: '#C42010',
          800: '#9E190D',
          900: '#7E170E',
        },
        // Système sémantique shadcn/ui
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        // États financiers métier
        success: {
          DEFAULT: '#16A34A',
          light: '#F0FDF4',
          border: '#DCFCE7',
          foreground: '#15803D',
        },
        warning: {
          DEFAULT: '#F59E0B',
          light: '#FFFBEB',
          border: '#FEF3C7',
          foreground: '#B45309',
        },
        danger: {
          DEFAULT: '#DC2626',
          light: '#FEF2F2',
          border: '#FEE2E2',
          foreground: '#B91C1C',
        },
        info: {
          DEFAULT: '#0284C7',
          light: '#F0F9FF',
          border: '#E0F2FE',
          foreground: '#0369A1',
        },
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'soft': '0 2px 10px rgba(0, 38, 84, 0.04), 0 8px 30px rgba(0, 38, 84, 0.06)',
        'float': '0 10px 40px -10px rgba(0, 38, 84, 0.12), 0 20px 25px -5px rgba(0, 38, 84, 0.08)',
        'modal': '0 25px 60px -15px rgba(0, 22, 54, 0.25)',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-out forwards',
        'slide-in-right': 'slideInRight 0.2s ease-out forwards',
        'float-slow': 'floatSlow 14s ease-in-out infinite alternate',
        'float-reverse': 'floatReverse 18s ease-in-out infinite alternate',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        floatSlow: {
          '0%': { transform: 'translate(0px, 0px) scale(1)' },
          '50%': { transform: 'translate(15px, -18px) scale(1.02)' },
          '100%': { transform: 'translate(-10px, 12px) scale(0.98)' },
        },
        floatReverse: {
          '0%': { transform: 'translate(0px, 0px) scale(1)' },
          '50%': { transform: 'translate(-18px, 14px) scale(1.03)' },
          '100%': { transform: 'translate(12px, -10px) scale(0.97)' },
        },
      },
    },
  },
  plugins: [],
}
