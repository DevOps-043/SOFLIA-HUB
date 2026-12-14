/** Iconos del editor de notas (trazo de 24 px, mismo estilo que `LiveIcon`). */
const paths = {
  bold: <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />,
  italic: <path d="M14 5h-4M14 19h-4M14 5l-4 14M18 5h-4M10 19H6" />,
  underline: <path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14" />,
  strike: <path d="M5 12h14M16 6.5A4 4 0 0 0 12.5 5h-1.2A3.3 3.3 0 0 0 8 8.3c0 1.5 1 2.6 2.4 3M8 17.5a4 4 0 0 0 3.5 1.5h1.2a3.3 3.3 0 0 0 3.3-3.3c0-.6-.2-1.2-.5-1.7" />,
  highlight: <><path d="m9 11-6 6v3h9l3-3" /><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" /></>,
  h2: <path d="M4 6v12M12 6v12M4 12h8M16 11a2.5 2.5 0 0 1 5 .5c0 1.6-1.2 2.4-2.3 3.4L16 18h5" />,
  h3: <path d="M4 6v12M12 6v12M4 12h8M16 7.5A2.3 2.3 0 0 1 20.5 8c0 1.4-1.2 2-2.5 2 1.4 0 2.8.7 2.8 2.3a2.5 2.5 0 0 1-4.8 1" />,
  bullets: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  numbers: <path d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M4 9h3M4 14.5a1.5 1.5 0 0 1 3 .2c0 .9-3 2.3-3 3.3h3" />,
  tasks: <path d="m3 6 1.5 1.5L7 5M3 13l1.5 1.5L7 12M11 6h10M11 13h10M11 19h10M4 19h3" />,
  quote: <path d="M7 7H4v6h3l-1 4M17 7h-3v6h3l-1 4" />,
  code: <path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  alignLeft: <path d="M4 6h16M4 10h10M4 14h16M4 18h10" />,
  alignCenter: <path d="M4 6h16M7 10h10M4 14h16M7 18h10" />,
  alignRight: <path d="M4 6h16M10 10h10M4 14h16M10 18h10" />,
  undo: <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />,
  redo: <path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  tag: <><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z" /><circle cx="7.5" cy="7.5" r="1.2" /></>,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  cloudOff: <path d="m3 3 18 18M8 6.5A6 6 0 0 1 17.7 10H18a4 4 0 0 1 2.4 7.2M16 19H7a5 5 0 0 1-2.4-9.4" />,
  wand: <path d="m15 4 1.5 1.5M19 8l1.5 1.5M17 3v2M21 7h-2M4 20 15 9l-2-2L2 18z" />,
};
export type NoteIconName = keyof typeof paths;
export function NoteIcon({ name, className }: { name: NoteIconName; className?: string }) {
  return <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
