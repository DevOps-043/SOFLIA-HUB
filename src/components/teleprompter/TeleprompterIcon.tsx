const paths = {
  settings: <><path d="M3 7h3m6 0h9M3 17h9m6 0h3" /><circle cx="9" cy="7" r="3" /><circle cx="15" cy="17" r="3" /></>,
  keyboard: <><rect x="2" y="5" width="20" height="14" rx="3" /><path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M9 15h6" /></>,
  play: <path d="M8 5.5v13l11-6.5-11-6.5Z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  previous: <path d="M18 6 10 12l8 6V6ZM6 6v12" />,
  next: <path d="m6 6 8 6-8 6V6ZM18 6v12" />,
  restart: <><path d="M4 4v6h6" /><path d="M5.5 15a7.5 7.5 0 1 0 1.8-7.8L4 10" /></>,
  minus: <path d="M5 12h14" />,
  plus: <path d="M12 5v14M5 12h14" />,
  mirror: <path d="M12 3v18M8 7 3 12l5 5V7ZM16 7l5 5-5 5V7Z" />,
  focus: <path d="M3 12h18M3 8h4M17 8h4M3 16h4M17 16h4" />,
  ghost: <path d="M6 20V10a6 6 0 0 1 12 0v10l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 20ZM10 10h.01M14 10h.01" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  shield: <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" />,
  text: <path d="M4 7V5h16v2M9 19h6M12 5v14" />,
};

export type TeleprompterIconName = keyof typeof paths;

export function TeleprompterIcon({ name }: { name: TeleprompterIconName }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  );
}
