import type { IconName } from "../../types/landing";

interface BrandLogoProps {
  size?: number;
}

export function BrandLogo({ size = 34 }: BrandLogoProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
    >
      <defs>
        <linearGradient id="sv-brand-grad" x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#087f70" />
          <stop offset="100%" stopColor="#005046" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#sv-brand-grad)" />
      <rect x="8.5" y="16.5" width="3" height="7" rx="1.5" fill="#95f4e1" />
      <rect x="13.5" y="11.5" width="3" height="17" rx="1.5" fill="#ffffff" />
      <rect x="18.5" y="8" width="3" height="24" rx="1.5" fill="#70f9db" />
      <rect x="23.5" y="12.5" width="3" height="15" rx="1.5" fill="#ffffff" />
      <rect x="28.5" y="15.5" width="3" height="9" rx="1.5" fill="#95f4e1" />
    </svg>
  );
}

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

export function Icon({ name, size = 20, className }: IconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    className,
  };

  switch (name) {
    case "mic":
      return (
        <svg {...common}>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 10a7 7 0 0 0 14 0" />
          <path d="M12 17v4" />
          <path d="M8 21h8" />
        </svg>
      );
    case "arrow_downward":
      return (
        <svg {...common}>
          <path d="M12 5v14" />
          <path d="m19 12-7 7-7-7" />
        </svg>
      );
    case "east":
      return (
        <svg {...common}>
          <path d="M5 12h14" />
          <path d="m13 6 6 6-6 6" />
        </svg>
      );
    case "sync_alt":
      return (
        <svg {...common}>
          <path d="m7 7-4 4 4 4" />
          <path d="M3 11h13" />
          <path d="m17 17 4-4-4-4" />
          <path d="M21 13H8" />
        </svg>
      );
    case "swap_horiz":
      return (
        <svg {...common}>
          <path d="m16 3 4 4-4 4" />
          <path d="M20 7H8" />
          <path d="m8 21-4-4 4-4" />
          <path d="M4 17h12" />
        </svg>
      );
    case "volume_up":
      return (
        <svg {...common}>
          <path d="M11 5 6 9H3v6h3l5 4V5Z" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M18.5 5.5a9 9 0 0 1 0 13" />
        </svg>
      );
    case "play_arrow":
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M7.5 5.25a.75.75 0 0 1 1.13-.65l10.5 6.75a.75.75 0 0 1 0 1.26l-10.5 6.75A.75.75 0 0 1 7.5 18.75V5.25Z" />
        </svg>
      );
    case "autorenew":
      return (
        <svg
          {...common}
          className={
            className
              ? `${className} animate-spin motion-reduce:animate-none`
              : "animate-spin motion-reduce:animate-none"
          }
        >
          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
          <path d="M16 16h5v5" />
        </svg>
      );
    case "refresh":
      return (
        <svg {...common}>
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <path d="M21 3v6h-6" />
        </svg>
      );
    case "speed":
      return (
        <svg {...common}>
          <path d="M12 13l4-4" />
          <path d="M3.34 17a10 10 0 1 1 17.32 0" />
          <circle cx="12" cy="14" r="1.25" fill="currentColor" stroke="none" />
        </svg>
      );
    case "record_voice_over":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 20c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" />
          <path d="M16.5 6.5a4.5 4.5 0 0 1 0 6" />
          <path d="M19 4a8 8 0 0 1 0 11" />
        </svg>
      );
    case "graphic_eq":
      return (
        <svg {...common}>
          <path d="M12 3v18" />
          <path d="M8 7v10" />
          <path d="M16 7v10" />
          <path d="M4 10v4" />
          <path d="M20 10v4" />
        </svg>
      );
    case "psychology":
      return (
        <svg {...common}>
          <path d="M9.5 4a4.5 4.5 0 0 0-4.4 5.4A3.5 3.5 0 0 0 4 12a3.5 3.5 0 0 0 2 3.16V18a2 2 0 0 0 2 2h4v-7" />
          <path d="M14.5 4a4.5 4.5 0 0 1 4.4 5.4A3.5 3.5 0 0 1 20 12a3.5 3.5 0 0 1-2 3.16V18a2 2 0 0 1-2 2h-4" />
          <circle cx="12" cy="10" r="1.5" />
        </svg>
      );
    case "spatial_audio":
      return (
        <svg {...common}>
          <circle cx="9" cy="9" r="3.5" />
          <path d="M3 20c0-3 2.7-5 6-5s6 2 6 5" />
          <path d="M16.5 8.5a3 3 0 0 1 0 4" />
          <path d="M19 6a6.5 6.5 0 0 1 0 9" />
        </svg>
      );
    case "storefront":
      return (
        <svg {...common}>
          <path d="M4 9V6l2-2h12l2 2v3" />
          <path d="M3 9h18v1.5a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-5 0V9Z" />
          <path d="M5 13v7h14v-7" />
          <path d="M10 20v-5h4v5" />
        </svg>
      );
    case "commute":
      return (
        <svg {...common}>
          <rect x="5" y="4" width="14" height="12" rx="3" />
          <path d="M5 11h14" />
          <path d="M8 16v3" />
          <path d="M16 16v3" />
          <circle cx="8.5" cy="13.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="15.5" cy="13.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "medical_services":
      return (
        <svg {...common}>
          <rect x="3" y="7" width="18" height="13" rx="2.5" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          <path d="M12 10.5v6" />
          <path d="M9 13.5h6" />
        </svg>
      );
    case "badge":
      return (
        <svg {...common}>
          <rect x="4" y="6" width="16" height="14" rx="2" />
          <path d="M9 3h6v3H9z" />
          <circle cx="9.5" cy="12" r="1.5" />
          <path d="M7.5 16.5c.5-1.2 3.5-1.2 4 0" />
          <path d="M14 12h3" />
          <path d="M14 15h3" />
        </svg>
      );
    case "check_circle":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m8.75 12.25 2.25 2.25 4.25-4.75" />
        </svg>
      );
    case "verified":
      return (
        <svg {...common}>
          <path d="m12 3 2.1 1.6 2.6-.3.9 2.5 2.2 1.4-.4 2.6 1.1 2.4-1.6 2.1.3 2.6-2.5.9-1.4 2.2-2.6-.4-2.4 1.1-2.1-1.6-2.6.3-.9-2.5-2.2-1.4.4-2.6L3.5 11l1.6-2.1-.3-2.6 2.5-.9L8.7 3.2l2.6.4L12 3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "cancel":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m15 9-6 6" />
          <path d="m9 9 6 6" />
        </svg>
      );
    case "dark_mode":
      return (
        <svg {...common}>
          <path d="M20.354 15.354A8.5 8.5 0 0 1 8.646 3.646 8.5 8.5 0 1 0 20.354 15.354Z" />
        </svg>
      );
    case "light_mode":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v2" />
          <path d="M12 19v2" />
          <path d="m4.93 4.93 1.41 1.41" />
          <path d="m17.66 17.66 1.41 1.41" />
          <path d="M3 12h2" />
          <path d="M19 12h2" />
          <path d="m6.34 17.66-1.41 1.41" />
          <path d="m19.07 4.93-1.41 1.41" />
        </svg>
      );
    case "person":
      return (
        <svg {...common}>
          <circle cx="12" cy="8.5" r="3.5" />
          <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
        </svg>
      );
    case "menu":
      return (
        <svg {...common}>
          <path d="M4 7h16" />
          <path d="M4 12h16" />
          <path d="M4 17h16" />
        </svg>
      );
    case "close":
      return (
        <svg {...common}>
          <path d="M6 6l12 12" />
          <path d="M18 6 6 18" />
        </svg>
      );
    case "arrow_back":
      return (
        <svg {...common}>
          <path d="M19 12H5" />
          <path d="m12 19-7-7 7-7" />
        </svg>
      );
    case "content_paste":
      return (
        <svg {...common}>
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      );
    case "login":
      return (
        <svg {...common}>
          <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
          <path d="M10 17 15 12 10 7" />
          <path d="M15 12H3" />
        </svg>
      );
    case "add":
      return (
        <svg {...common}>
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </svg>
      );
    case "logout":
      return (
        <svg {...common}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <path d="M16 17 21 12 16 7" />
          <path d="M21 12H9" />
        </svg>
      );
    case "wifi":
      return (
        <svg {...common}>
          <path d="M5 13a10 10 0 0 1 14 0" />
          <path d="M8.5 13a6.5 6.5 0 0 1 7 0" />
          <path d="M12 13a2.5 2.5 0 0 1 0 5" />
        </svg>
      );
    case "person_add":
      return (
        <svg {...common}>
          <circle cx="12" cy="8.5" r="3.5" />
          <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
          <path d="M19 14v2a2 2 0 0 1-2 2h-2" />
          <path d="M21 14v2" />
        </svg>
      );
    case "devices":
      return (
        <svg {...common}>
          <rect x="4" y="4" width="8" height="14" rx="2" />
          <rect x="12" y="9" width="8" height="9" rx="1.5" />
          <path d="M8 18h8" />
          <path d="M12 18h8" />
        </svg>
      );
    case "phone_android":
      return (
        <svg {...common}>
          <rect x="5" y="2" width="14" height="20" rx="2" />
          <path d="M12 18h.01" />
        </svg>
      );
    case "location_on":
      return (
        <svg {...common}>
          <path d="M12 21s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10Z" />
          <circle cx="12" cy="11" r="2.4" />
        </svg>
      );
    case "edit":
      return (
        <svg {...common}>
          <path d="M4 20h4l10-10-4-4L4 16v4Z" />
          <path d="m13.5 6.5 4 4" />
        </svg>
      );
    case "check":
      return (
        <svg {...common}>
          <path d="M20 6 9 17l-5-5" />
        </svg>
      );
    case "language":
      return (
        <svg {...common}>
          <path d="M12 5a3 3 0 0 1 3 3 3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 0 1 3-3Z" />
          <path d="M4.5 19.5 10 14 5.5 9.5 10 14 14.5 9.5 20 14 15.5 9.5 11 14" />
        </svg>
      );
    case "content_copy":
      return (
        <svg {...common}>
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      );
    case "tune":
      return (
        <svg {...common}>
          <path d="M12 3v10.5" />
          <path d="M16 3v5.5" />
          <path d="M8 3v13.5" />
          <path d="M4 15.5h16" />
        </svg>
      );
    case "home":
      return (
        <svg {...common}>
          <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
        </svg>
      );
  }
}
