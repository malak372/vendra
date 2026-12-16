import { useEffect, useId, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { request } from "../../api/client";
import { Icon, TableSkeleton } from "./AdminUI";
import { eventTypes } from "./adminFilterFields";

const categories = [
  { key: "all", label: "All" },
  { key: "products", label: "Products", icon: "box-seam" },
  { key: "orders", label: "Orders", icon: "receipt" },
  { key: "stores", label: "Stores", icon: "shop" },
  { key: "merchants", label: "Merchants", icon: "people" },
  { key: "users", label: "Users", icon: "person-circle" },
  { key: "activity", label: "Activity", icon: "activity" },
];

const searchGuidance = {
  orders: "Enter an exact order number or order ID.",
  activity: "Enter an event ID or a type such as product view.",
};

function resultPath(category, id) {
  const encoded = encodeURIComponent(id);
  return category === "orders" ? `/admin/orders/${encoded}` : `/admin/${category}?id=${encoded}`;
}

function SearchDialog({ sections, dismiss, selectPath }) {
  const [search, setSearch] = useState({ text: "", category: "all", revision: 0 });
  const [response, setResponse] = useState(null);
  const [selected, setSelected] = useState(null);
  const dialog = useRef(null);
  const input = useRef(null);
  const id = useId();
  const { category, revision } = search;
  const term = search.text.trim();
  const eligible = term.length >= 3 || /^\d+$/.test(term);
  const current = response?.revision === revision && eligible ? response : null;

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    input.current?.focus();
  }, []);

  useEffect(() => {
    if (!eligible) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await request("/admin/search", {
          query: { q: term, category: category === "all" ? undefined : category }, signal: controller.signal,
        });
        if (!controller.signal.aborted) setResponse({ revision, groups: data.groups });
      } catch (error) {
        if (!controller.signal.aborted) setResponse({ revision, error });
      }
    }, 280);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [category, eligible, revision, term]);

  const navigation = category === "all" ? sections.filter(({ label }) => label.toLowerCase().includes(term.toLowerCase())) : [];
  const groups = (current?.groups ?? []).map(({ category: group, results, unavailable }) => {
    const metadata = categories.find(({ key }) => key === group);
    return { key: group, label: metadata.label, unavailable, items: results.map(({ id: resultId, label, detail }) => ({
      key: `${group}-${resultId}`, label: group === "activity" ? eventTypes[label.replaceAll(" ", "_")]?.label ?? label : label,
      detail, icon: metadata.icon, path: resultPath(group, resultId), identifier: resultId,
    })) };
  });
  if (navigation.length) groups.unshift({
    key: "pages", label: "Pages", items: navigation.map((section) => ({ ...section, key: section.path })),
  });
  const items = groups.flatMap((group) => group.items);
  const active = items.find((item) => item.key === selected) ?? items[0];
  const optionId = (key) => `${id}-option-${key}`;

  function change(next) {
    setSelected(null);
    setSearch((previous) => ({ ...previous, ...next, revision: previous.revision + 1 }));
  }

  function close(nextPath) {
    dialog.current?.close();
    if (nextPath) selectPath(nextPath);
    else dismiss();
  }

  function onSearchKey(event) {
    if (event.nativeEvent.isComposing || !items.length) return;
    if (event.key === "Enter") {
      event.preventDefault();
      close(active.path);
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const index = selected ? items.indexOf(active) + step : step > 0 ? 0 : items.length - 1;
      const item = items[(index + items.length) % items.length];
      setSelected(item.key);
      document.getElementById(optionId(item.key))?.scrollIntoView({ block: "nearest" });
    }
  }

  function onTabKey(event) {
    const index = categories.findIndex(({ key }) => key === category);
    const indexes = { ArrowRight: (index + 1) % categories.length, ArrowLeft: (index + categories.length - 1) % categories.length,
      Home: 0, End: categories.length - 1 };
    if (!Object.hasOwn(indexes, event.key)) return;
    event.preventDefault();
    const key = categories[indexes[event.key]].key;
    change({ category: key });
    document.getElementById(`${id}-tab-${key}`)?.focus();
  }

  return (
    <dialog ref={dialog} className="va-admin-dialog va-admin-command" aria-labelledby={`${id}-title`}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          close();
        }
      }}
      onCancel={(event) => { event.preventDefault(); close(); }}>
      <header>
        <h2 id={`${id}-title`}>Search administration</h2>
        <button className="va-admin-button va-admin-button-outline" type="button" aria-label="Close search" onClick={() => close()}><Icon name="x-lg" /></button>
      </header>
      <div className="va-admin-command-input">
        <Icon name="search" />
        <input ref={input} type="search" role="combobox" aria-label="Search records or pages" aria-controls={`${id}-results`}
          aria-describedby={`${id}-hint`} aria-expanded={items.length > 0} aria-autocomplete="list"
          aria-activedescendant={active ? optionId(active.key) : undefined} maxLength={190} autoComplete="off"
          placeholder="Search records or pages…" value={search.text} onChange={(event) => change({ text: event.target.value })} onKeyDown={onSearchKey} />
      </div>
      <div role="tablist" aria-label="Search categories" className="va-admin-command-tabs" onKeyDown={onTabKey}>
        {categories.map(({ key, label }) => <button key={key} id={`${id}-tab-${key}`} type="button" role="tab"
          aria-selected={key === category} aria-controls={`${id}-panel`} tabIndex={key === category ? 0 : -1}
          onClick={() => { if (key !== category) change({ category: key }); }}>{label}</button>)}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${category}`} className="va-admin-command-panel">
        <p id={`${id}-hint`} className="va-admin-command-hint">{searchGuidance[category] || "Enter at least three characters or an exact numeric ID."}</p>
        {eligible && !current && <TableSkeleton label="Searching records" rows={3} />}
        {current?.error && <div className="va-admin-command-state">
          <p role="alert">{current.error.message}</p>
          <button className="va-admin-button va-admin-button-outline" type="button" onClick={() => change({})}>Retry search</button>
        </div>}
        {current?.groups && !groups.some(({ items, unavailable }) => items.length > 0 || unavailable) && (
          <p className="va-admin-command-state" role="status">No matching results.</p>
        )}
        {current?.groups && <span className="va-admin-sr-only" role="status">{items.length} results available</span>}
        {groups.filter(({ unavailable }) => unavailable).map(({ key, label }) => (
          <p className="va-admin-command-state" role="status" key={key}>{label} search exceeded the time limit. Try an exact ID.</p>
        ))}
        <div id={`${id}-results`} role="listbox" aria-label="Search results">
          {groups.filter(({ items }) => items.length > 0).map(({ key, label, items }) => (
            <div key={key} role="group" aria-labelledby={`${id}-group-${key}`} className="va-admin-command-group">
              <h3 id={`${id}-group-${key}`}>{label}</h3>
              {items.map((item) => <button key={item.key} id={optionId(item.key)} type="button" role="option" tabIndex={-1}
                aria-selected={item.key === active?.key} onMouseDown={(event) => event.preventDefault()} onClick={() => close(item.path)}>
                <span className="va-admin-symbol" data-tone="emerald"><Icon name={item.icon} /></span>
                <span><strong>{item.label || "Untitled record"}</strong>{item.detail && <small>{item.detail}</small>}</span>
                {item.identifier && <small className="va-admin-command-id">ID {item.identifier}</small>}
                <Icon name="arrow-up-right" />
              </button>)}
            </div>
          ))}
        </div>
      </div>
      <footer><span><kbd>↑</kbd><kbd>↓</kbd> Move</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></footer>
    </dialog>
  );
}

export default function AdminSearch({ sections }) {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K";

  useEffect(() => {
    function onShortcut(event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;
      if (event.repeat || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  return (
    <>
      <button type="button" ref={button} className="va-admin-button va-admin-button-outline va-admin-search-trigger"
        aria-label="Search administration" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={() => setOpen(true)}>
        <Icon name="search" /><span>Search</span><kbd>{shortcut}</kbd>
      </button>
      {open && <SearchDialog sections={sections} dismiss={() => { setOpen(false); button.current?.focus(); }}
        selectPath={(path) => {
          setOpen(false);
          if (path !== pathname + search) navigate(path);
          requestAnimationFrame(() => document.getElementById("admin-main")?.focus({ preventScroll: true }));
        }} />}
    </>
  );
}
