import { contactOptions, type ContactChannel } from "@/lib/educator-contact-options";

const icons: Record<ContactChannel, React.ReactNode> = {
  whatsapp: <>
    <path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.4-4.7a8.5 8.5 0 1 1 16.1-4.1Z" />
    <path d="M8.3 7.4c-.6.2-1 .9-.9 1.8.3 2.6 3.4 5.7 6.1 6.3 1 .2 1.8-.1 2.1-1l.3-.8-2.5-1.3-.9 1c-1.4-.6-2.3-1.5-2.9-2.9l.8-.9-1-2.3Z" fill="currentColor" strokeWidth=".5" />
  </>,
  website: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17" cy="7" r="1" fill="currentColor" stroke="none" /></>,
  facebook: <path d="M14 21v-8h3l.5-3H14V8c0-1 .4-1.6 1.7-1.6h2V3.7a19 19 0 0 0-2.6-.2c-2.7 0-4.6 1.7-4.6 4.7V10H8v3h2.5v8Z" fill="currentColor" stroke="none" />,
  tiktok: <path d="M15 3v11.5a5 5 0 1 1-5-5v3a2 2 0 1 0 2 2V3Zm0 0c.3 2.7 2 4.3 5 4.5v3a8 8 0 0 1-5-2.2Z" fill="currentColor" stroke="none" />,
  other: <path d="m10 13 4-4m-6 7-1 1a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m2 8a3.5 3.5 0 0 0 5 0l4-4a3.5 3.5 0 0 0-5-5l-1 1" />,
};

export default function EducatorFloatingContact({ channel, url, external }: {
  channel: ContactChannel | null; url: string; external: boolean;
}) {
  return <a className="educator-floating-contact" href={url}
    target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round">{icons[channel || "other"]}</svg>
    {channel ? contactOptions[channel].action : "יצירת קשר"}
  </a>;
}
