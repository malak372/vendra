import { useId, useRef, useState } from "react";
import { Icon } from "./AdminUI";

function rangeError(values) {
  const { from, to, min_total, max_total, min_price, max_price, min_stock, max_stock } = values;
  if (from && to && from > to) return "Choose a through date on or after the from date.";
  if ((min_total || max_total) && !values.id && !values.store_id) return "Enter a store ID or order ID to filter by total.";
  if (min_total && max_total && Number(min_total) > Number(max_total)) return "Minimum total must be at most maximum total.";
  if (min_price && max_price && Number(min_price) > Number(max_price)) return "Minimum price must be at most maximum price.";
  if (min_stock && max_stock && Number(min_stock) > Number(max_stock)) return "Minimum stock must be at most maximum stock.";
  return "";
}

export default function AdminFilters({ fields, values, onApply, note }) {
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggle = useRef(null);
  const active = fields.filter(({ name }) => Object.hasOwn(values, name));
  const filterCount = active.filter(({ name }) => name !== "sort").length;

  function apply(next) {
    const message = rangeError(next);
    setError(message);
    if (message) return false;
    onApply(next);
    return true;
  }

  function submit(event) {
    event.preventDefault();
    const next = Object.fromEntries([...new FormData(event.currentTarget)]
      .map(([key, value]) => [key, value.trim()]).filter(([, value]) => value !== ""));
    if (apply(next)) {
      setOpen(false);
      toggle.current?.focus();
    }
  }

  function remove(name) {
    const next = { ...values };
    delete next[name];
    if (apply(next)) toggle.current?.focus();
    else setOpen(true);
  }

  return (
    <div className="va-admin-toolbar va-admin-filter-toolbar">
      <div className="va-admin-filter-header">
        <button type="button" ref={toggle} className="va-admin-button va-admin-button-outline va-admin-filter-toggle"
          aria-controls={panelId} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          <Icon name="sliders" /> Filters and sorting <Icon name="chevron-down" />
        </button>
        <div className="va-admin-filter-state">
          <p role="status">{filterCount ? `Filtered results · ${filterCount} active ${filterCount === 1 ? "filter" : "filters"}` : "Unfiltered results"}</p>
          {active.length > 0 && <button type="button" className="va-admin-button va-admin-button-outline" onClick={() => {
            setError("");
            onApply({});
            toggle.current?.focus();
          }}>Clear all</button>}
        </div>
      </div>
      {active.length > 0 && (
        <ul className="va-admin-filter-chips" aria-label="Applied filters and sorting">
          {active.map(({ name, label, options }) => {
            const value = options?.find(([key]) => key === values[name])?.[1] ?? values[name];
            return <li key={name}><button type="button" onClick={() => remove(name)} aria-label={`Remove ${label}: ${value}`}>
              <span>{label}: {value}</span><Icon name="x-lg" />
            </button></li>;
          })}
        </ul>
      )}
      <div id={panelId} hidden={!open}>
        <form className="va-admin-filters va-admin-advanced-filters" key={JSON.stringify(values)} onSubmit={submit} onChange={() => error && setError("")}>
          {note && <p className="va-admin-filter-note">{note}</p>}
          {fields.map(({ name, label, options, ...attributes }) => (
            <label className="va-admin-list-search" key={name}>
              <span>{label}</span>
              {options ? (
                <select name={name} defaultValue={values[name] ?? ""}>
                  {options.map(([value, text]) => <option value={value} key={value}>{text}</option>)}
                </select>
              ) : (
                <span className="va-admin-input-wrap">
                  {attributes.type === "search" && <Icon name="search" />}
                  <input name={name} {...attributes} defaultValue={values[name] ?? ""} />
                </span>
              )}
            </label>
          ))}
          <div className="va-admin-filter-actions">
            <button className="va-admin-button" type="submit">Apply filters</button>
            <button className="va-admin-button va-admin-button-outline" type="reset" onClick={() => setError("")}>Undo edits</button>
          </div>
          {error && <p className="va-admin-filter-note va-admin-filter-error" role="alert">{error}</p>}
        </form>
      </div>
    </div>
  );
}
