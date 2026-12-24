"use client";

import Link from "next/link";
import { useState } from "react";
import { newBullet, newId } from "@/domain/factory";
import { safeHref } from "@/domain/links";
import { isBlank, itemTitle, liveBullets, usedIn } from "@/domain/queries";
import { hasBullets } from "@/domain/sections";
import type { ExtraField, Id, LibraryItem, Profile } from "@/domain/types";
import { dispatch, store, useApp } from "@/state/store";
import { Button, Field, TextButton } from "@/ui/controls";
import { Dialog } from "@/ui/Dialog";
import { announce } from "@/ui/focus";

interface FieldSpec {
  key: string;
  label: string;
  hint?: string;
  multiline?: boolean;
  type?: string;
}

type Editable = Exclude<LibraryItem, { kind: "settings" }>;

const FIELDS: Record<Editable["kind"], FieldSpec[]> = {
  profile: [
    { key: "name", label: "Full name" },
    { key: "headline", label: "Headline", hint: "Such as Frontend Engineer" },
    { key: "location", label: "Location" },
    { key: "email", label: "Email", type: "email" },
    { key: "phone", label: "Phone", type: "tel" },
    { key: "summary", label: "Profile", multiline: true, hint: "A short introduction in two or three sentences. Each resume can show or hide it." },
  ],
  experience: [
    { key: "organisation", label: "Company or organisation" },
    { key: "role", label: "Role" },
    { key: "start", label: "Start", hint: "Such as Mar 2023" },
    { key: "end", label: "End", hint: "Such as Present" },
    { key: "location", label: "Location", hint: "Shown under the company. Leave empty to hide it." },
  ],
  project: [
    { key: "name", label: "Project name" },
    { key: "tech", label: "Technologies" },
    { key: "date", label: "Date", hint: "Such as Nov 2025 – Present" },
    { key: "url", label: "Project link", type: "url", hint: "Such as the code on GitHub" },
    { key: "website", label: "Website link", type: "url", hint: "Such as the live site" },
  ],
  skill: [
    { key: "name", label: "Skill" },
    { key: "group", label: "Group", hint: "Skills with the same group share a line, such as Languages." },
  ],
  education: [
    { key: "qualification", label: "Qualification" },
    { key: "institution", label: "School or university" },
    { key: "start", label: "Start" },
    { key: "end", label: "End" },
    { key: "detail", label: "Detail", hint: "Such as a grade or thesis title" },
  ],
  certification: [
    { key: "name", label: "Certification" },
    { key: "issuer", label: "Issued by" },
    { key: "year", label: "Year" },
    { key: "url", label: "Link", type: "url" },
  ],
  own: [
    { key: "title", label: "Title", hint: "Such as an award, a language or a role" },
    { key: "detail", label: "Detail", hint: "Such as who gave it, or your level" },
    { key: "date", label: "Date" },
    { key: "url", label: "Link", type: "url" },
  ],
  bullet: [{ key: "text", label: "Bullet", multiline: true, hint: "What did you do, and what changed because of it?" }],
};

const HEADINGS: Record<Editable["kind"], string> = {
  profile: "Your details",
  experience: "Job",
  project: "Project",
  skill: "Skill",
  education: "Education",
  certification: "Certification",
  own: "Entry",
  bullet: "Bullet",
};

const linkError = (url: string) => (url.trim() && !safeHref(url) ? "This doesn't look like a web address, so it won't be clickable." : undefined);

interface Props {
  item: Editable;
  onClose?: () => void;
  onSelect?: (id: Id) => void;
  onAddAnother?: () => void;
}

/** Edits any library item. The profile is edited in the page itself; everything else in a panel beside the list. */
export function ItemPanel({ item, onClose, onSelect, onAddAnother }: Props) {
  const [deleting, setDeleting] = useState(false);
  const versions = useApp((s) => s.versions);
  const uses = usedIn(versions, item.id);
  const parent = useApp((s) => (item.kind === "bullet" ? s.items[item.parentId] : undefined));
  const bulletsLost = useApp((s) => liveBullets(s.items, item.id).length);
  const values = item as unknown as Record<string, string>;

  const remove = () => {
    dispatch({ type: "item/delete", id: item.id });
    announce("Deleted from your library");
    onClose?.();
  };
  const discardIfBlank = () => {
    if (item.kind !== "profile" && isBlank(item) && !bulletsLost && !store.takeBack(item.id)) dispatch({ type: "item/delete", id: item.id });
  };
  const done = () => {
    discardIfBlank();
    onClose?.();
  };

  const fields = FIELDS[item.kind].map((field, i) => (
    <div key={field.key} className={field.multiline ? "col-span-full" : ""}>
      <Field
        large={item.kind === "bullet"}
        autoFocus={item.kind !== "profile" && i === 0}
        label={field.label}
        type={field.type}
        multiline={field.multiline}
        hint={field.hint}
        error={field.type === "url" ? linkError(values[field.key] ?? "") : undefined}
        value={values[field.key] ?? ""}
        onChange={(value) => dispatch({ type: "item/update", id: item.id, patch: { [field.key]: value } })}
      />
    </div>
  ));

  if (item.kind === "profile")
    return (
      <div className="@container">
        {onClose && <PanelHeading title={HEADINGS.profile} onDone={onClose} />}
        <div className="grid gap-x-6 gap-y-5 @lg:grid-cols-2">
          {fields}
          <ExtraFields item={item} extra={item.extra} hint="Shown with your contact details, such as Nationality or Notice period." />
          <ProfileLinks profile={item} />
        </div>
      </div>
    );

  return (
    <div onKeyDown={(event) => event.key === "Escape" && !deleting && done()}>
      <PanelHeading title={HEADINGS[item.kind]} detail={parent && itemTitle(parent)} onDone={done} />
      <div>
        <div className="grid grid-cols-1 gap-y-5">
          {fields}
          {item.kind !== "skill" && item.kind !== "bullet" && <ExtraFields item={item} extra={item.extra} hint="Shown under the heading, such as Team size or Award." />}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-6">
          {hasBullets(item) && (
            <TextButton
              onClick={() => {
                const bullet = newBullet(item.id);
                dispatch({ type: "item/add", item: bullet });
                onSelect?.(bullet.id);
              }}
            >
              Add a bullet
            </TextButton>
          )}
          {onAddAnother && (
            <TextButton
              onClick={() => {
                discardIfBlank();
                onAddAnother();
              }}
            >
              Add another skill
            </TextButton>
          )}
          <TextButton onClick={() => (isBlank(item) && !bulletsLost ? remove() : setDeleting(true))}>Delete</TextButton>
        </div>
        <div className="mt-6 border-t border-line pt-4">
          <h3 className="text-[15px] font-semibold">{uses.length ? `Used in ${uses.length} ${uses.length === 1 ? "resume" : "resumes"}` : "Not used in any resume yet"}</h3>
          <ul className="mt-1">
            {uses.map((version) => (
              <li key={version.id} className="flex items-center justify-between gap-4 border-b border-line">
                <Link href={`/edit?v=${version.id}`} className="flex min-h-11 items-center underline-offset-4 [overflow-wrap:anywhere] hover:underline">
                  {version.name}
                </Link>
                {item.id in version.overrides && <span className="text-[14px] text-quiet">Has its own wording</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {deleting && (
        <Dialog
          title={`Delete this ${HEADINGS[item.kind].toLowerCase()}?`}
          onClose={() => setDeleting(false)}
          actions={
            <>
              <Button tone="danger" onClick={remove}>
                Delete
              </Button>
              <Button tone="line" onClick={() => setDeleting(false)}>
                Keep it
              </Button>
            </>
          }
        >
          <p className="[overflow-wrap:anywhere]">
            “{itemTitle(item).slice(0, 160)}”{bulletsLost > 0 && ` and its ${bulletsLost} ${bulletsLost === 1 ? "bullet" : "bullets"}`} will leave your library.
          </p>
          {uses.length > 0 && (
            <p>
              <strong>It is used in {uses.map((version) => version.name).join(", ")}.</strong> It will disappear from {uses.length === 1 ? "that resume" : "those resumes"}. You can restore it from the resume&rsquo;s editor.
            </p>
          )}
        </Dialog>
      )}
    </div>
  );
}

function PanelHeading({ title, detail, onDone }: { title: string; detail?: string; onDone: () => void }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="min-w-0 pt-1.5">
        <h2 className="heading text-[24px]">{title}</h2>
        {detail && <p className="mt-1 text-[15px] text-quiet [overflow-wrap:anywhere]">{detail}</p>}
      </div>
      <Button onClick={onDone}>Done</Button>
    </div>
  );
}

/** Fields the person makes up themselves: a name for the field and what goes in it. */
function ExtraFields({ item, extra = [], hint }: { item: Editable; extra?: ExtraField[]; hint: string }) {
  const [added, setAdded] = useState<Id>();
  const save = (next: ExtraField[]) => dispatch({ type: "item/update", id: item.id, patch: { extra: next } });
  const change = (id: Id, patch: Partial<ExtraField>) => save(extra.map((field) => (field.id === id ? { ...field, ...patch } : field)));
  return (
    <section aria-label="Added fields" className="col-span-full">
      <ul>
        {extra.map((field) => (
          <li key={field.id} className="appear mb-4 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 rounded-[8px] bg-tint p-3">
            <Field autoFocus={added === field.id} label="Field name" value={field.label} onChange={(label) => change(field.id, { label })} />
            <Field label="Text" value={field.value} onChange={(value) => change(field.id, { value })} />
            <TextButton className="col-span-2 justify-self-start" aria-label={`Remove field ${field.label || "without a name"}`} onClick={() => save(extra.filter((other) => other.id !== field.id))}>
              Remove field
            </TextButton>
          </li>
        ))}
      </ul>
      <TextButton
        onClick={() => {
          const id = newId();
          setAdded(id);
          save([...extra, { id, label: "", value: "" }]);
        }}
      >
        Add a field
      </TextButton>
      <p className="text-[14px] text-quiet">{hint}</p>
    </section>
  );
}

function ProfileLinks({ profile }: { profile: Profile }) {
  // A link that was just added is ready to type into.
  const [added, setAdded] = useState(() => profile.links.find((link) => !link.url && !link.label)?.id);
  const save = (links: Profile["links"]) => dispatch({ type: "item/update", id: profile.id, patch: { links } });
  const change = (id: Id, patch: { label?: string; url?: string }) => save(profile.links.map((link) => (link.id === id ? { ...link, ...patch } : link)));
  return (
    <section aria-labelledby="links-title" className="col-span-full mt-2 border-t border-line pt-4">
      <h2 id="links-title" className="text-[17px] font-semibold">
        Website links
      </h2>
      <ul>
        {profile.links.map((link) => (
          <li key={link.id} className="grid items-start gap-x-4 gap-y-3 border-b border-line py-5 @lg:grid-cols-[1fr_1fr_auto]">
            <Field autoFocus={added === link.id} label="Web address" type="url" value={link.url} error={linkError(link.url)} onChange={(url) => change(link.id, { url })} />
            <Field label="Text to show" hint="Such as Portfolio or LinkedIn. Leave empty to show the address." value={link.label} onChange={(label) => change(link.id, { label })} />
            <TextButton className="@lg:mt-7" aria-label={`Remove link ${link.label || link.url}`} onClick={() => save(profile.links.filter((other) => other.id !== link.id))}>
              Remove
            </TextButton>
          </li>
        ))}
      </ul>
      <TextButton
        className="mt-2"
        onClick={() => {
          const id = newId();
          setAdded(id);
          save([...profile.links, { id, label: "", url: "" }]);
        }}
      >
        Add a website link
      </TextButton>
    </section>
  );
}
