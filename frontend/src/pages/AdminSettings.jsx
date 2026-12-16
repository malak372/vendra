import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Avatar, Badge, Icon, PageHeading, RoleBadge } from "../components/admin/AdminUI";
import { displayId } from "../components/admin/adminListData";

const densityOptions = [
  { value: "comfortable", label: "Comfortable", description: "More space between rows" },
  { value: "compact", label: "Compact", description: "More rows in view" },
];

export default function AdminSettings() {
  const { admin, tableDensity, updateTableDensity } = useOutletContext();
  const [feedback, setFeedback] = useState("");

  function handleDensityChange(event) {
    const saved = updateTableDensity(event.target.value);
    setFeedback(saved ? "Preference saved in this browser." : "Preference applied for this visit. Browser storage is unavailable.");
  }

  return (
    <section aria-labelledby="admin-settings-title">
      <PageHeading id="admin-settings-title" title="Settings" description="View your administrator profile and customize how tables appear in this browser." />
      <div className="va-admin-settings-grid">
        <section className="va-admin-panel va-admin-profile" aria-labelledby="admin-account-title">
          <h2 className="va-admin-detail-heading" id="admin-account-title">Administrator account</h2>
          <div className="va-admin-profile-banner"><Avatar email={admin.email} /></div>
          <dl className="va-admin-account-details">
            <div><dt>Account ID</dt><dd>{displayId(admin.id)}</dd></div>
            <div><dt>Email</dt><dd>{admin.email || "Unavailable"}</dd></div>
            <div><dt>Role</dt><dd><RoleBadge role={admin.role} /></dd></div>
          </dl>
          <p className="va-admin-settings-note"><Icon name="shield-lock" /> Account details are managed by the server.</p>
        </section>

        <section className="va-admin-panel" aria-labelledby="admin-preferences-title">
          <div className="va-admin-preferences-header">
            <h2 className="va-admin-detail-heading" id="admin-preferences-title">Interface preferences</h2>
            <Badge tone="blue" icon="laptop">This browser</Badge>
          </div>
          <p className="va-admin-settings-note" id="admin-density-description">
            This preference changes row spacing in administrator tables on this browser.
          </p>
          <fieldset className="va-admin-density" aria-describedby="admin-density-description">
            <legend>Table density</legend>
            <div className="va-admin-density-options">
              {densityOptions.map(({ value, label, description }) => (
                <label className="va-admin-density-option" key={value}>
                  <span className="va-admin-density-label"><input type="radio" name="density" value={value} checked={value === tableDensity} onChange={handleDensityChange} />{label}</span>
                  <span className="va-admin-density-preview" data-density={value} aria-hidden="true">
                    <span /><span /><span /><span />
                  </span>
                  <small>{description}</small>
                </label>
              ))}
            </div>
          </fieldset>
          {feedback && <p className="va-admin-settings-note" role="status">{feedback}</p>}
        </section>
      </div>
    </section>
  );
}
