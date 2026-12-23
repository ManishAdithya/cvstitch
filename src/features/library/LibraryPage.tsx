"use client";

import { useSearchParams } from "next/navigation";
import { memo, useCallback, useDeferredValue, useState } from "react";
import { newBullet, newItem, newProfile } from "@/domain/factory";
import { bulletCount, itemDetail, itemTitle, liveBullets, liveItems, usedIn } from "@/domain/queries";
import { hasBullets as takesBullets, kindOf, libraryTitle, listSections } from "@/domain/sections";
import { PROFILE_ID } from "@/domain/types";
import type { AppState, Bullet, Id, ListItem, ListKind } from "@/domain/types";
import { dispatch, store, useApp } from "@/state/store";
import { Button, TextButton } from "@/ui/controls";
import { focusLater } from "@/ui/focus";
import { CountUp } from "@/ui/motion";
import { Page } from "@/ui/Shell";
import { Reorder } from "@/ui/Reorder";
import { Glide } from "@/ui/Glide";
import { Pencil } from "@/ui/icons";
import { DeleteEverything } from "./DeleteEverything";
import { ItemPanel } from "./ItemPanel";
import { SectionsEditor } from "./SectionsEditor";

type Tab = "profile" | "sections" | ListKind;
const ADD_LABEL: Partial<Record<ListKind, string>> = { experience: "Add a job", project: "Add a project", skill: "Add a skill", education: "Add education", certification: "Add a certification" };

function tabFor(state: AppState, id: Id | null, kind: string | null): Tab {
  const item = id ? state.items[id] : undefined;
  if (item?.kind === "bullet") return tabFor(state, item.parentId, null);
  if (item) return kindOf(item) ?? "profile";
  return listSections(state.items).find((tab) => tab === kind) ?? "profile";
}

export function LibraryPage() {
  const params = useSearchParams();
  const wanted = params.get("item");
  return <Library key={params.toString()} item={wanted} kind={params.get("kind")} />;
}

function Library({ item, kind }: { item: Id | null; kind: string | null }) {
  const [chosen, setTab] = useState<Tab>(() => tabFor(store.state, item, kind));
  const [selected, setSelected] = useState<Id | undefined>(() => (item && item !== PROFILE_ID && store.state.items[item] ? item : undefined));
  const [query, setQuery] = useState("");
  const items = useApp((s) => s.items);
  const sections = listSections(items);
  // Undo can take away the section that is open.
  const tab = chosen === "profile" || chosen === "sections" || sections.includes(chosen) ? chosen : "profile";
  const found = selected && !items[selected]?.deletedAt ? items[selected] : undefined;
  const current = found?.kind === "settings" ? undefined : found;
  const tabs = ["profile" as const, ...sections];
  const open = (next: Tab) => (setTab(next), setSelected(undefined), setQuery(""));
  const select = useCallback((id: Id) => setSelected(id), []);

  const ensureProfile = () => {
    if (!store.state.items[PROFILE_ID]) dispatch({ type: "item/add", item: newProfile() });
  };
  const addItem = (to: ListKind) => {
    const created = newItem(to);
    const last = liveItems(store.state.items, to).at(-1);
    // Skills are usually typed in runs that share a group.
    if (created.kind === "skill" && last?.kind === "skill") created.group = last.group;
    dispatch({ type: "item/add", item: created });
    setQuery("");
    setSelected(created.id);
  };
  const close = () => {
    const id = selected;
    setSelected(undefined);
    if (id) focusLater(`row-${id}`);
  };

  return (
    <Page>
      <div className="mx-auto grid max-w-[1360px] items-start gap-x-8 px-5 pb-16 split:grid-cols-[minmax(0,1fr)_minmax(340px,440px)] split:px-10">
        <div className={`min-w-0 ${current ? "max-split:hidden" : ""}`}>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 max-sm:pb-6">
          <h1 className="display rise pb-7 pt-9 text-[clamp(48px,8vw,88px)]">Library</h1>
          <Button tone={tab === "sections" ? "solid" : "line"} aria-pressed={tab === "sections"} onClick={() => open(tab === "sections" ? "profile" : "sections")}>
            <Pencil />
            Add or edit sections
          </Button>
          </div>
          <nav aria-label="Library sections" className="scroll overflow-x-auto">
            <Glide className="tabs w-max min-w-full" watch={`${tab} ${sections.join()}`}>
            <ul className="flex w-max gap-1">
              {tabs.map((option) => (
                <li key={option}>
                  <button
                    type="button"
                    data-glide=""
                    aria-current={tab === option ? "true" : undefined}
                    className="flex min-h-12 items-center whitespace-nowrap rounded-full px-4 text-[15px] font-semibold outline-offset-[-4px]"
                    onClick={() => open(option)}
                  >
                    {libraryTitle(items, option === "profile" ? "summary" : option)}
                    {option !== "profile" && <span className="ml-1.5 font-medium">{liveItems(items, option).length}</span>}
                  </button>
                </li>
              ))}
            </ul>
            </Glide>
          </nav>
          <div key={tab} className="on-light mt-3 rounded-[14px] p-5 sm:p-7">
            <div className="appear">
              {tab === "sections" ? <SectionsEditor items={items} onOpen={(kind) => open(kind === "summary" ? "profile" : kind)} /> : tab === "profile" ? <ProfileSection onStart={ensureProfile} /> : <ItemList tab={tab} items={items} query={query} onQuery={setQuery} selected={selected} onSelect={select} onAdd={() => addItem(tab)} />}
            </div>
            <DeleteEverything />
          </div>
        </div>
        <aside aria-label={current ? `Edit ${itemTitle(current).slice(0, 60)}` : "Details"} className={`split:sticky split:top-[92px] split:mt-9 ${current ? "max-split:mt-5" : "max-split:hidden"}`}>
          {current ? (
            <div key={current.id} className="on-light scroll appear rounded-[14px] p-5 sm:p-7 split:max-h-[calc(100dvh-116px)] split:overflow-y-auto">
              <ItemPanel item={current} onClose={close} onSelect={select} onAddAnother={current.kind === "skill" ? () => addItem("skill") : undefined} />
            </div>
          ) : (
            <Overview items={items} />
          )}
        </aside>
      </div>
    </Page>
  );
}

function ProfileSection({ onStart }: { onStart: () => void }) {
  const profile = useApp((s) => s.items[PROFILE_ID]);
  if (profile?.kind !== "profile")
    return (
      <div className="py-4">
        <h2 className="heading text-[28px]">Start with your name and contact details</h2>
        <p className="mb-6 mt-2 max-w-[52ch] text-quiet">They appear at the top of every resume, so you only type them once.</p>
        <Button onClick={onStart}>Add your details</Button>
      </div>
    );
  return <ItemPanel item={profile} />;
}

interface ListProps {
  tab: ListKind;
  items: AppState["items"];
  query: string;
  onQuery: (query: string) => void;
  selected?: Id;
  onSelect: (id: Id) => void;
  onAdd: () => void;
}

function ItemList({ tab, items, query, onQuery, selected, onSelect, onAdd }: ListProps) {
  const all = liveItems(items, tab);
  // The list is the largest thing on screen, so it follows typing at lower priority.
  const needle = useDeferredValue(query.trim().toLowerCase());
  const matches = (text: string) => text.toLowerCase().includes(needle);
  const shown = needle ? all.filter((item) => matches(`${itemTitle(item)} ${itemDetail(item)}`) || liveBullets(items, item.id).some((b) => matches(b.text))) : all;
  const title = libraryTitle(items, tab).toLowerCase();

  if (!all.length)
    return (
      <div className="py-4">
        <h2 className="heading text-[28px]">No {title} yet</h2>
        <p className="mb-6 mt-2 max-w-[52ch] text-quiet">Add everything you might ever use. Each resume picks only what it needs.</p>
        <Button onClick={onAdd}>{ADD_LABEL[tab] ?? "Add an entry"}</Button>
      </div>
    );
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-5 pb-6">
        <Button onClick={onAdd}>{ADD_LABEL[tab] ?? "Add an entry"}</Button>
        <label className="w-full max-w-[280px] text-[14px] font-semibold">
          Search {title}
          <input type="search" data-own-undo="" value={query} onChange={(event) => onQuery(event.target.value)} className="mt-1 block w-full rounded-[4px] border border-field bg-paper px-3 py-2 text-[16px] font-normal" />
        </label>
      </div>
      {!shown.length && <p className="border-t border-line py-6 text-quiet">Nothing matches “{query}”.</p>}
      <Reorder order={shown.map((item) => item.id).join()}>
        {shown.map((item) => (
          <ItemRow key={item.id} item={item} bullets={liveBullets(items, item.id)} selected={selected} onSelect={onSelect} />
        ))}
      </Reorder>
    </>
  );
}

const sameBullets = (a: Bullet[], b: Bullet[]) => a.length === b.length && a.every((bullet, i) => bullet === b[i]);

/** Re-renders only when this item, its bullets or its own selection changes. */
const ItemRow = memo(
  function ItemRow({ item, bullets, selected, onSelect }: { item: ListItem; bullets: Bullet[]; selected?: Id; onSelect: (id: Id) => void }) {
    const hasBullets = takesBullets(item);
    const active = selected === item.id;
    return (
      <li data-flip={item.id} className={`border-t border-line ${hasBullets ? "py-5 [contain-intrinsic-size:auto_300px] [content-visibility:auto]" : ""}`}>
        <button type="button" id={`row-${item.id}`} aria-pressed={active} onClick={() => onSelect(item.id)} className={`block w-full rounded-[4px] border-2 px-3 py-2 text-left transition-colors ${active ? "border-blue bg-tint" : "border-transparent hover:bg-tint"}`}>
          <span className={hasBullets ? "heading text-[21px]" : "font-semibold"}>{itemTitle(item)}</span>
          <span className={`${hasBullets ? "block text-[15px]" : "ml-2"} text-quiet`}>{itemDetail(item)}</span>
        </button>
        {hasBullets && (
          <>
            <Reorder order={bullets.map((bullet) => bullet.id).join()} className="mt-1">
              {bullets.map((bullet) => (
                <li key={bullet.id} data-flip={bullet.id}>
                  <button
                    type="button"
                    id={`row-${bullet.id}`}
                    aria-pressed={selected === bullet.id}
                    onClick={() => onSelect(bullet.id)}
                    className={`block min-h-11 w-full rounded-[4px] border-2 px-3 py-1.5 text-left transition-colors [overflow-wrap:anywhere] split:min-h-0 ${selected === bullet.id ? "border-blue bg-tint" : "border-transparent hover:bg-tint"}`}
                  >
                    {bullet.text || <em>Empty bullet</em>}
                  </button>
                </li>
              ))}
            </Reorder>
            <TextButton
              className="ml-3 mt-1"
              aria-label={`Add a bullet to ${itemTitle(item)}`}
              onClick={() => {
                const bullet = newBullet(item.id);
                dispatch({ type: "item/add", item: bullet });
                onSelect(bullet.id);
              }}
            >
              Add a bullet
            </TextButton>
          </>
        )}
      </li>
    );
  },
  (a, b) => {
    const owns = (props: typeof a) => props.selected === props.item.id || props.bullets.some((bullet) => bullet.id === props.selected);
    return a.item === b.item && a.onSelect === b.onSelect && sameBullets(a.bullets, b.bullets) && (a.selected === b.selected || (!owns(a) && !owns(b)));
  },
);

function Overview({ items }: { items: AppState["items"] }) {
  const versions = useApp((s) => s.versions);
  const unused = Object.values(items).filter((item) => item.kind === "bullet" && !item.deletedAt && !usedIn(versions, item.id).length).length;
  const bullets = bulletCount(items);
  return (
    <div className="split:pt-[124px]">
      <p className="display text-[120px]">
        <CountUp value={bullets} />
      </p>
      <p className="mt-3 text-[19px] font-semibold">{bullets === 1 ? "bullet" : "bullets"} in your library</p>
      <p className="mt-2 max-w-[38ch] text-quiet">
        {bullets === 0 ? "Add a job or a project, then write bullets for it." : unused ? `${unused} ${unused === 1 ? "is" : "are"} not on any resume yet. Choose an item to edit it.` : "Every one is on at least one resume. Choose an item to edit it."}
      </p>
    </div>
  );
}
