import type { ReactNode, SVGProps } from "react";

export type IconName =
  | "add"
  | "add-point"
  | "delete"
  | "draw"
  | "eye"
  | "folder"
  | "join"
  | "move"
  | "new"
  | "pause"
  | "play"
  | "save"
  | "select"
  | "split"
  | "stop";

const paths: Record<IconName, ReactNode> = {
  add: <path d="M12 5v14M5 12h14" />,
  "add-point": (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  delete: (
    <>
      <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13" />
      <path d="M10 11v5M14 11v5" />
    </>
  ),
  draw: (
    <>
      <path d="M5 18c2-7 4-10 7-10s3 4 7-2" />
      <circle cx="5" cy="18" r="1.5" />
      <circle cx="12" cy="8" r="1.5" />
      <circle cx="19" cy="6" r="1.5" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  folder: <path d="M3 7h7l2-2h9v14H3Z" />,
  join: (
    <>
      <circle cx="5" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
      <path d="M7 12h10M10 9l3 3-3 3M14 9l-3 3 3 3" />
    </>
  ),
  move: (
    <>
      <path d="M12 2v20M2 12h20" />
      <path d="m9 5 3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3" />
    </>
  ),
  new: (
    <>
      <path d="M6 3h8l4 4v14H6Z" />
      <path d="M14 3v5h5" />
    </>
  ),
  pause: (
    <>
      <path d="M8 5v14M16 5v14" />
    </>
  ),
  play: <path d="m8 5 11 7-11 7Z" />,
  save: (
    <>
      <path d="M4 3h14l2 2v16H4Z" />
      <path d="M8 3v6h8V3M8 21v-7h8v7" />
    </>
  ),
  select: (
    <>
      <path d="m6 3 11 9-6 1 3 7-3 1-3-7-4 4Z" />
    </>
  ),
  split: (
    <>
      <path d="M3 12h6M15 12h6" />
      <circle cx="11" cy="8" r="1.5" />
      <circle cx="11" cy="16" r="1.5" />
      <path d="m12.3 8.8 3.2 2.2M12.3 15.2l3.2-2.2" />
    </>
  ),
  stop: <rect x="6" y="6" width="12" height="12" rx="1" />,
};

export const Icon = ({
  name,
  ...props
}: { name: IconName } & SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    {paths[name]}
  </svg>
);
