import type { ReactNode } from 'react';

export type Tab = 'home' | 'record' | 'areas' | 'history' | 'analysis';

interface NavProps {
  tab: Tab;
  onChange: (tab: Tab) => void;
}

const iconProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  {
    id: 'home',
    label: 'خانه',
    icon: (
      <svg {...iconProps}>
        <path d="M3 11.5 12 4l9 7.5" />
        <path d="M5.5 10.5V19h13v-8.5" />
        <path d="M10 19v-4.5h4V19" />
      </svg>
    ),
  },
  {
    id: 'record',
    label: 'ثبت',
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v8M8 12h8" />
      </svg>
    ),
  },
  {
    id: 'areas',
    label: 'زمینه‌ها',
    icon: (
      <svg {...iconProps}>
        <rect x="4" y="4" width="6.5" height="6.5" rx="2" />
        <rect x="13.5" y="4" width="6.5" height="6.5" rx="2" />
        <rect x="4" y="13.5" width="6.5" height="6.5" rx="2" />
        <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" />
      </svg>
    ),
  },
  {
    id: 'history',
    label: 'تاریخچه',
    icon: (
      <svg {...iconProps}>
        <path d="M4 20h16" />
        <path d="M7 16v-5M12 16V7M17 16v-8" />
      </svg>
    ),
  },
  {
    id: 'analysis',
    label: 'تحلیل',
    icon: (
      <svg {...iconProps}>
        <path d="M4 16l5-5 4 3 7-8" />
        <path d="M15 6h5v5" />
      </svg>
    ),
  },
];

export default function Nav({ tab, onChange }: NavProps) {
  return (
    <nav className="bottom-nav" aria-label="بخش‌های اپ">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          className={tab === t.id ? 'nav-item active' : 'nav-item'}
          aria-current={tab === t.id ? 'page' : undefined}
          onClick={() => onChange(t.id)}
        >
          {t.icon}
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
