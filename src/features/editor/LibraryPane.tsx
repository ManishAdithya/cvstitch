"use client";

import { memo, useState } from "react";
import { newBullet, newId, newItem, newProfile } from "@/domain/factory";
import { displayUrl } from "@/domain/links";
import { dateRange, getProfile, itemDetail, itemTitle, liveBullets, liveItems } from "@/domain/queries";
import { hasBullets as takesBullets, idsOf, libraryTitle, listSections } from "@/domain/sections";
import type { ResumeDocument } from "@/domain/resolveResume";
import { PROFILE_ID } from "@/domain/types";
import type { AppState, Id, ListKind, Version } from "@/domain/types";
import { ItemPanel } from "@/features/library/ItemPanel";
import { dispatch, store, useApp } from "@/state/store";
import { Button, DropLine, Grip, MoveButtons, TextButton } from "@/ui/controls";
import { focusLater } from "@/ui/focus";
import { Reorder } from "@/ui/Reorder";
import { useDragOrder } from "@/ui/useDragOrder";
import type { Drag, DragType } from "@/ui/useDragOrder";
import { JobMatch } from "./JobMatch";
import { BulletRow, DeletedRow, HELD } from "./BulletRow";

export type Tab = "profile" | "job" | ListKind;
const ADD: Partial<Record<ListKind, string>> = { experience: "Add a job", project: "Add a project", skill: "Add a skill", education: "Add education", certification: "Add a certification" };
const NONE: Id[] = [];

interface PaneProps {
  version: Version;
  /** The data and page as last drawn, for comparing with a job post. */
  state: AppState;
  doc: ResumeDocument;
  tab: Tab;
  onTab: (tab: Tab) => void;
  selected?: Id;
  onSelect: (id: Id | undefined) => void;
  onPlace: (type: DragType, id: string, before: string | undefined) => void;
}

export function LibraryPane({ version, state, doc, tab: chosen, onTab, selected, onSelect, onPlace }: PaneProps) {
  const items = useApp((s) => s.items);
  const [editing, setEditing] = useState<Id>();
  const found = editing ? items[editing] : undefined;
  const current = found?.kind === "settings" ? undefined : found;
  const sections = listSections(items);
  const tabs: Tab[] = [...sections, "profile", "job"];
  // Undo can take away the section that is open.
  const tab = tabs.includes(chosen) ? chosen : (tabs[0] ?? "profile");
  const nameOf = (option: Tab) => (option === "job" ? "Match a job post" : libraryTitle(items, option === "profile" ? "summary" : option));
  const isGone = (id: Id) => !items[id] || !!items[id].deletedAt;
  const goneFrom = sections.filter((kind) => idsOf(version, kind).some((id) => isGone(id) || version.bullets[id]?.some(isGone)));

  if (current && !current.deletedAt)
    return (
      <div className="appear p-5">
        <ItemPanel
          key={current.id}
          item={current}
          onClose={() => {
            setEditing(undefined);
            focusLater(`open-${current.id}`);
          }}
          onSelect={setEditing}
          onAddAnother={current.kind === "skill" ? () => addItem(version.id, "skill", setEditing) : undefined}
        />
      </div>
    );
  return (
    <>
      <nav aria-label="Library sections" className="sticky top-0 z-[5] border-b border-line bg-panel p-3">
        <ul className="grid grid-cols-3 gap-1.5">
          {tabs.map((option) => (
            <li key={option} className={option === "job" ? "col-span-3" : ""}>
              <button
                type="button"
                aria-current={tab === option ? "true" : undefined}
                className={`min-h-11 w-full rounded-full px-1 text-[14px] font-semibold transition-colors duration-150 [overflow-wrap:anywhere] desk:min-h-9 ${tab === option ? "bg-ink text-paper" : "hover:bg-tint"} ${option === "job" && tab !== option ? "border border-ink" : ""}`}
                onClick={() => onTab(option)}
              >
                {nameOf(option)}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {goneFrom.map((kind) =>
        kind === tab ? null : (
          <div key={kind} className="mx-4 mt-4 flex items-center justify-between gap-3 border-l-4 border-alert bg-paper px-3 py-1.5">
            <p className="text-[14px]">Something this resume used in {libraryTitle(items, kind)} was deleted.</p>
            <TextButton onClick={() => onTab(kind)}>Show</TextButton>
          </div>
        ),
      )}
      <div key={tab} className="appear px-4 pb-10 pt-2">
        {tab === "job" ? (
          <JobMatch version={version} state={state} doc={doc} onEdit={setEditing} />
        ) : tab === "profile" ? (
          <ProfileTab version={version} onEdit={() => setEditing(PROFILE_ID)} />
        ) : (
          <ItemsTab version={version} kind={tab} selected={selected} onSelect={onSelect} onEdit={setEditing} onPlace={onPlace} />
        )}
      </div>
    </>
  );
}

/** A new item is also ticked for this resume, since that is why it is being added here. */
function addItem(versionId: Id, kind: ListKind, onEdit: (id: Id) => void) {
  const item = newItem(kind);
  const last = liveItems(store.state.items, kind).at(-1);
  if (item.kind === "skill" && last?.kind === "skill") item.group = last.group;
  dispatch({ type: "item/add", item });
  dispatch({ type: "version/toggleItem", id: versionId, itemId: item.id, on: true });
  onEdit(item.id);
}

function ProfileTab({ version, onEdit }: { version: Version; onEdit: () => void }) {
  const items = useApp((s) => s.items);
  const profile = getProfile(items);
  const edit = () => {
    if (!store.state.items[PROFILE_ID]) dispatch({ type: "item/add", item: newProfile() });
    onEdit();
  };
  if (!profile)
    return (
      <div className="px-1 py-5">
        <h2 className="heading text-[22px]">Start with your name and contact details</h2>
        <p className="mb-5 mt-2 text-quiet">They appear at the top of every resume, so you only type them once.</p>
        <Button onClick={edit}>Add your details</Button>
      </div>
    );
  return (
    <div className="px-1 py-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="heading pt-1 text-[20px]">{profile.name || "No name yet"}</h2>
        <TextButton id={`open-${PROFILE_ID}`} onClick={edit}>
          Edit details
        </TextButton>
      </div>
      <p className="text-[15px] text-quiet [overflow-wrap:anywhere]">{[profile.headline, profile.location, profile.phone, profile.email].filter((part) => part.trim()).join(", ")}</p>
      <h3 className="mt-6 text-[15px] font-semibold">{libraryTitle(items, "summary")}</h3>
      {profile.summary.trim() ? (
        <div className="mt-2 flex items-start gap-3">
          <input id="show-summary" type="checkbox" className="check mt-0.5" checked={version.showSummary} onChange={(event) => dispatch({ type: "version/toggleSummary", id: version.id, on: event.target.checked })} />
          <label htmlFor="show-summary" className={`min-w-0 [overflow-wrap:anywhere] ${version.showSummary ? "" : "text-quiet"}`}>
            {profile.summary}
          </label>
        </div>
      ) : (
        <p className="mt-1 text-quiet">Nothing here yet. Add a short introduction with Edit details.</p>
      )}
      <h3 className="mt-6 text-[15px] font-semibold">Website links</h3>
      <ul className="mt-1 text-[15px] text-quiet [overflow-wrap:anywhere]">
        {profile.links.map((link) => (
          <li key={link.id}>{link.label.trim() || displayUrl(link.url) || "Empty link"}</li>
        ))}
      </ul>
      <TextButton
        onClick={() => {
          dispatch({ type: "item/update", id: PROFILE_ID, patch: { links: [...profile.links, { id: newId(), label: "", url: "" }] } });
          onEdit();
        }}
      >
        Add a website link
      </TextButton>
    </div>
  );
}

interface ItemsProps {
  onPlace: PaneProps["onPlace"];
  version: Version;
  kind: ListKind;
  selected?: Id;
  onSelect: (id: Id | undefined) => void;
  onEdit: (id: Id) => void;
}

/** What this resume uses comes first, in resume order. Everything else in the library follows. */
function ItemsTab({ version, kind, selected, onSelect, onEdit, onPlace }: ItemsProps) {
  const { drag, handlers } = useDragOrder(onPlace);
  const items = useApp((s) => s.items);
  const live = useApp((s) => liveItems(s.items, kind));
  const chosen = idsOf(version, kind);
  const ids = [...chosen, ...live.filter((item) => !chosen.includes(item.id)).map((item) => item.id)];
  const owner = selected ? items[selected] : undefined;
  const openIn = owner?.kind === "bullet" ? owner.parentId : undefined;
  return (
    <>
      {!ids.length && <p className="px-1 pb-1 pt-4 text-quiet">Nothing here yet. What you add is saved to your library, so other resumes can use it too.</p>}
      <div className={`relative select-none ${drag ? "arranging" : ""}`} {...handlers}>
      <Reorder order={ids.join()}>
        {ids.map((id) => (
          <Entry key={id} versionId={version.id} itemId={id} index={chosen.indexOf(id)} count={chosen.length} drag={drag && (drag.id === id || drag.parent === id) ? drag : undefined} selected={openIn === id ? selected : undefined} onSelect={onSelect} onEdit={onEdit} />
        ))}
      </Reorder>
      {drag && <DropLine at={drag.line} />}
      </div>
      <Button tone="line" className="mt-4" onClick={() => addItem(version.id, kind, onEdit)}>
        {ADD[kind] ?? "Add an entry"}
      </Button>
    </>
  );
}

interface EntryProps {
  /** Set while this item, or one of its bullets, is being dragged. */
  drag?: Drag;
  versionId: Id;
  itemId: Id;
  /** Position on this resume, or -1 when it is not included. */
  index: number;
  count: number;
  selected?: Id;
  onSelect: (id: Id | undefined) => void;
  onEdit: (id: Id) => void;
}

const Entry = memo(function Entry({ versionId, itemId, index, count, drag, selected, onSelect, onEdit }: EntryProps) {
  const item = useApp((s) => s.items[itemId]);
  const chosen = useApp((s) => s.versions[versionId]?.bullets[itemId]) ?? NONE;
  const live = useApp((s) => liveBullets(s.items, itemId));
  const [added, setAdded] = useState<Id>();
  if (!item || item.deletedAt)
    return (
      <li data-flip={itemId}>
        <DeletedRow versionId={versionId} itemId={itemId} title={item ? itemTitle(item) : "This item"} canRestore={!!item} />
      </li>
    );
  const on = index >= 0;
  const held = drag?.id === itemId;
  const title = itemTitle(item);
  const hasBullets = takesBullets(item);
  const detail = item.kind === "experience" ? [item.role, dateRange(item)].filter(Boolean).join(", ") : itemDetail(item);
  const bulletIds = [...chosen, ...live.filter((bullet) => !chosen.includes(bullet.id)).map((bullet) => bullet.id)];

  return (
    <li
      data-flip={itemId}
      {...(on ? { "data-drag": "item", "data-drag-id": itemId } : {})}
      className={`border-b border-line ${hasBullets ? "py-3" : "py-1"} ${held ? HELD : ""}`}
      style={held ? { transform: `translateY(${drag?.by}px)` } : undefined}
    >
      <div className="relative flex items-start gap-3">
        {on && count > 1 && <Grip className="absolute -left-4 top-0 w-4 text-quiet desk:h-8" />}
        <span className="grid h-11 place-items-center desk:h-8">
          <input
            id={`item-${itemId}`}
            type="checkbox"
            className="check"
            checked={on}
            onChange={(event) => {
              dispatch({ type: "version/toggleItem", id: versionId, itemId, on: event.target.checked });
              focusLater(`item-${itemId}`);
            }}
          />
        </span>
        <label htmlFor={`item-${itemId}`} className="min-w-0 flex-1 py-2.5 leading-snug [overflow-wrap:anywhere] desk:py-1">
          <span className={hasBullets ? "heading text-[17px]" : "font-semibold"}>{title}</span>
          {detail && <span className="block text-[14px] text-quiet">{detail}</span>}
        </label>
        {on && <MoveButtons id={itemId} name={title} index={index} count={count} onMove={(direction) => dispatch({ type: "version/moveItem", id: versionId, itemId, direction })} />}
        <TextButton id={`open-${itemId}`} aria-label={`Edit ${title}`} onClick={() => onEdit(itemId)}>
          Edit
        </TextButton>
      </div>
      {hasBullets && on && (
        <>
          <Reorder order={bulletIds.join()} className="mt-1">
            {bulletIds.map((id) => (
              <BulletRow key={id} versionId={versionId} parentId={itemId} bulletId={id} index={chosen.indexOf(id)} count={chosen.length} by={drag?.id === id ? drag.by : undefined} open={selected === id} isNew={added === id} onSelect={onSelect} />
            ))}
          </Reorder>
          <TextButton
            className="ml-8"
            aria-label={`Add a bullet to ${title}`}
            onClick={() => {
              const bullet = newBullet(itemId);
              setAdded(bullet.id);
              dispatch({ type: "item/add", item: bullet });
              dispatch({ type: "version/toggleBullet", id: versionId, bulletId: bullet.id, on: true });
              onSelect(bullet.id);
            }}
          >
            Add a bullet
          </TextButton>
          {item.kind === "project" && (
            <TextButton className="ml-6" aria-label={`${item.url || item.website ? "Edit" : "Add"} links for ${title}`} onClick={() => onEdit(itemId)}>
              {item.url || item.website ? "Edit links" : "Add links"}
            </TextButton>
          )}
        </>
      )}
      {hasBullets && !on && live.length > 0 && (
        <p className="pb-1 pl-8 text-[14px] text-quiet">
          {live.length} {live.length === 1 ? "bullet" : "bullets"}
        </p>
      )}
    </li>
  );
});
