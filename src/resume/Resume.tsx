import { Fragment, memo } from "react";
import type { ResumeDocument, ResumeSection, TextLink } from "@/domain/resolveResume";

const Linked = ({ link }: { link: TextLink }) => (link.href ? <a href={link.href}>{link.text}</a> : link.text);

/**
 * data-block marks a line or paragraph that is never split across pages.
 * data-keep marks a heading that must stay with the block after it.
 * Overflow detection reads the same markers that the print styles use.
 */
export const Resume = memo(function Resume({ doc }: { doc: ResumeDocument }) {
  return (
    <article className="resume">
      {doc.name && <h1 data-block="">{doc.name}</h1>}
      {doc.contact.length > 0 && (
        <p className="contact" data-block="">
          {doc.contact.map((link, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              <span>
                <Linked link={link} />
              </span>
            </Fragment>
          ))}
        </p>
      )}
      {doc.sections.map((section) => (
        <section key={section.kind}>
          <h2 data-block="" data-keep="">
            {section.title}
          </h2>
          <SectionBody section={section} />
        </section>
      ))}
    </article>
  );
});

function SectionBody({ section }: { section: ResumeSection }) {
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
        <div className="entry" key={entry.id}>
          <div className="entry-head" data-block="" data-keep={entry.bullets.length || entry.detail ? "" : undefined}>
            <h3>
              {entry.title}
              {entry.link && (
                <>
                  {" "}
                  <Linked link={entry.link} />
                </>
              )}
            </h3>
            {entry.aside && <span>{entry.aside}</span>}
          </div>
          {entry.detail && <p data-block="">{entry.detail}</p>}
          {entry.bullets.length > 0 && (
            <ul>
              {entry.bullets.map((bullet) => (
                <li key={bullet.id} data-block="">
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
