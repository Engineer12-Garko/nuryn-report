import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export function IconPlus() {
  return (
    <Icon>
      <path d="M8 3.25v9.5M3.25 8h9.5" />
    </Icon>
  );
}

export function IconPrint() {
  return (
    <Icon>
      <path d="M6 6.2V2.75h4v3.45" />
      <rect x="2.25" y="6.2" width="11.5" height="4.55" rx="1.15" />
      <path d="M5 9.55h6v3.7H5z" />
    </Icon>
  );
}

export function IconDownload() {
  return (
    <Icon>
      <path d="M8 2.7v7.15" />
      <path d="M5.05 7.3 8 10.25l2.95-2.95" />
      <path d="M3.2 13.25h9.6" />
    </Icon>
  );
}

export function IconUsers() {
  return (
    <Icon>
      <circle cx="6" cy="5.15" r="1.85" />
      <path d="M2.55 12.7v-.65a2.65 2.65 0 0 1 2.65-2.65H6.7a2.65 2.65 0 0 1 2.65 2.65v.65" />
      <circle cx="11.05" cy="5.55" r="1.4" />
      <path d="M10.15 9.5a2.35 2.35 0 0 1 1.9-1.05h.45A2.3 2.3 0 0 1 14.8 10.75v1.95" />
    </Icon>
  );
}

export function IconUndo() {
  return (
    <Icon>
      <path d="M6.2 6.15 3.2 8.9l3 2.75" />
      <path d="M3.55 8.9h6.05a3.1 3.1 0 0 1 0 6.2H8" />
    </Icon>
  );
}

export function IconSliders() {
  return (
    <Icon>
      <path d="M2.7 4.7h1.65M8.35 4.7h4.95" />
      <circle cx="6.15" cy="4.7" r="1.55" />
      <path d="M2.7 11.3h5.05M11.75 11.3h1.55" />
      <circle cx="10.1" cy="11.3" r="1.55" />
    </Icon>
  );
}

export function IconMoon() {
  return (
    <Icon>
      <path d="M12.85 9.55A4.85 4.85 0 1 1 6.7 2.9a3.85 3.85 0 0 0 6.15 6.65z" />
    </Icon>
  );
}

export function IconSun() {
  return (
    <Icon>
      <circle cx="8" cy="8" r="2.3" />
      <path d="M8 1.95v1.65M8 12.4v1.65M1.95 8h1.65M12.4 8h1.65M3.6 3.6l1.15 1.15M11.25 11.25l1.15 1.15M12.4 3.6 11.25 4.75M4.75 11.25 3.6 12.4" />
    </Icon>
  );
}

export function IconFile() {
  return (
    <Icon>
      <path d="M4.2 2.7h4.35L11.8 6.05v7.25H4.2z" />
      <path d="M8.45 2.7V6.1h3.35" />
    </Icon>
  );
}

export function IconTrash() {
  return (
    <Icon>
      <path d="M3.2 4.45h9.6" />
      <path d="M6.15 4.45V3.1h3.7v1.35" />
      <path d="M4.4 4.45l.55 8.2h6.1l.55-8.2" />
    </Icon>
  );
}

export function IconSearch() {
  return (
    <Icon>
      <circle cx="7.1" cy="7.1" r="3.65" />
      <path d="m10.05 10.05 3 3" />
    </Icon>
  );
}

export function IconClose() {
  return (
    <Icon>
      <path d="M4 4l8 8M12 4 4 12" />
    </Icon>
  );
}

export function IconFolder() {
  return (
    <Icon>
      <path d="M2.35 5.05A1.15 1.15 0 0 1 3.5 3.9h2.45l1.25 1.3h5.2A1.15 1.15 0 0 1 13.55 6.35v5.35a1.15 1.15 0 0 1-1.15 1.15H3.5a1.15 1.15 0 0 1-1.15-1.15z" />
    </Icon>
  );
}

export function IconRewind() {
  return (
    <Icon>
      <path d="M7.35 4.35 3.85 8l3.5 3.65" />
      <path d="M12.15 4.35 8.65 8l3.5 3.65" />
    </Icon>
  );
}
