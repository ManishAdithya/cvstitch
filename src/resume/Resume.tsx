import { Fragment, memo } from "react";
import type { CSSProperties } from "react";
import type { LinkIcon } from "@/domain/links";
import type { Id } from "@/domain/types";
import type { ResumeDocument, ResumeSection, TextLink } from "@/domain/resolveResume";

const Linked = ({ link }: { link: TextLink }) => (link.href ? <a href={link.href}>{link.text}</a> : link.text);

/**
 * data-block marks a line or paragraph that is never split across pages.
 * data-keep marks a heading that must stay with the block after it.
 * Overflow detection reads the same markers that the print styles use.
 */
export const Resume = memo(function Resume({ doc, active }: { doc: ResumeDocument; active?: Id }) {
  return (
    <article className="resume" style={{ "--gap": `${doc.gap}pt` } as CSSProperties}>
      {doc.name && <h1 data-block="">{doc.name}</h1>}
      <ContactLine items={doc.contact} />
      <ContactLine items={doc.links} />
      {doc.sections.map((section) => (
        <section key={section.kind} data-section={section.kind} data-drag="section" data-drag-id={section.kind}>
          <h2 data-block="" data-keep="">
            {section.title}
          </h2>
          <SectionBody section={section} active={active} />
        </section>
      ))}
    </article>
  );
});

function ContactLine({ items }: { items: (TextLink & { icon?: LinkIcon })[] }) {
  if (!items.length) return null;
  return (
    <p className="contact" data-block="">
      {items.map((link, i) => (
        <Fragment key={i}>
          {i > 0 && " "}
          <span>
            {link.icon && <ContactIcon icon={link.icon} />}
            <Linked link={link} />
          </span>
        </Fragment>
      ))}
    </p>
  );
}

const ICONS: Record<LinkIcon, string> = {
  linkedin: "M2 0h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V2a2 2 0 0 1 2-2zM2.5 6v7.5h2.2V6zM3.6 2.4a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM6.2 6v7.5h2.2V9.6c0-1.1.6-1.8 1.5-1.8s1.4.6 1.4 1.8v3.9h2.2V9.1c0-2.1-1.1-3.3-2.8-3.3-1.1 0-1.9.5-2.3 1.2V6z",
  github:
    "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z",
  website:
    "M4.9 5.2C5.4 2.200 6.600 0 8 0s2.600 2.200 3.100 5.200zM4.700 6.300h6.600a16 16 0 0 1 0 3.400H4.700a16 16 0 0 1 0-3.400zM4.900 10.800h6.200C10.600 13.800 9.400 16 8 16s-2.600-2.200-3.100-5.200zM5.300.500C4.600 1.700 4.100 3.300 3.800 5.200H.500A8 8 0 0 1 5.300.500zM10.700.500a8 8 0 0 1 4.800 4.700h-3.300c-.3-1.900-.8-3.500-1.500-4.700zM.200 6.300h3.400a18 18 0 0 0 0 3.400H.200a8 8 0 0 1 0-3.400zM12.400 6.300h3.400a8 8 0 0 1 0 3.400h-3.400a18 18 0 0 0 0-3.400zM.500 10.800h3.300c.3 1.900.8 3.500 1.500 4.700A8 8 0 0 1 .500 10.800zM12.200 10.800h3.300a8 8 0 0 1-4.800 4.700c.7-1.200 1.200-2.800 1.500-4.700z",
};

/** Drawn as shapes, so software that reads the PDF sees only the link text. */
const ContactIcon = ({ icon }: { icon: LinkIcon }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" data-icon={icon}>
    <path fillRule="evenodd" d={ICONS[icon]} />
  </svg>
);

function SectionBody({ section, active }: { section: ResumeSection; active?: Id }) {
  if (section.text) return <p data-block="">{section.text}</p>;
  if (section.groups.length)
    return (
      <div>
        {section.groups.map((group) => (
          <p key={group.label} data-block="">
            {group.label && <b>{group.label}: </b>}
            {group.items.join(", ")}
          </p>
        ))}
      </div>
    );
  return (
    <div>
      {section.entries.map((entry) => (
        <div className="entry" key={entry.id} data-drag="item" data-drag-id={entry.id}>
          {(entry.title || entry.aside || entry.links.length > 0) && <div className="entry-head" data-block="" data-keep={entry.bullets.length || entry.detail ? "" : undefined}>
            <h3>
              {entry.title}
              {entry.links.map((link, i) => (
                <Fragment key={i}>
                  {i ? <i> | </i> : " "}
                  <Linked link={link} />
                </Fragment>
              ))}
            </h3>
            {entry.aside && <span>{entry.aside}</span>}
          </div>}
          {entry.detail && <p data-block="">{entry.detail}</p>}
          {entry.bullets.length > 0 && (
            <ul>
              {entry.bullets.map((bullet) => (
                <li key={bullet.id} data-block="" data-bullet={bullet.id} data-drag="bullet" data-drag-id={bullet.id} data-active={bullet.id === active ? "" : undefined}>
                  {bullet.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
