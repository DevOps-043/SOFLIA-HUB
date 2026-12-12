import type { SVGProps } from 'react';
type Props = SVGProps<SVGSVGElement> & { size?: number };
const icon = (drawing: string) => function Icon({ size = 16, ...props }: Props) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d={drawing} /></svg>;
};
export const Users = icon('M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M22 21v-2a4 4 0 0 0-3-3.87 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M16 3a4 4 0 0 1 0 8');
export const Activity = icon('M2 12h4l3-8 6 16 3-8h4');
export const Check = icon('m5 12 4 4L19 6');
export const ChevronDown = icon('m6 9 6 6 6-6');
export const ChevronUp = icon('m6 15 6-6 6 6');
export const Circle = icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18');
export const Clock3 = icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5h5');
export const X = icon('m6 6 12 12 M6 18 18 6');
export const FileText = icon('M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z M14 2v6h6 M8 13h8 M8 17h6');
export const FolderOpen = icon('M3 18V6h7l2 2h8v3M3 18h16l3-7H6z');
export const Search = icon('M15.5 15.5 21 21M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0');
export const ArrowUpRight = icon('M7 17 17 7 M7 7h10v10');
