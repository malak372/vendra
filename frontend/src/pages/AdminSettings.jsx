import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { displayId } from "../components/admin/adminListData";

export default function AdminSettings() {
  const { admin, tableDensity, updateTableDensity } = useOutletContext();
  const [feedback, setFeedback] = useState("");

  function handleDensityChange(event) {
    const saved = updateTableDensity(event.target.value);
    setFeedback(saved ? "Preference saved in this browser." : "Preference applied for this visit. Browser storage is unavailable.");
  }

  return (
    <section aria-labelledby="admin-settings-title">
      <div className="va-admin-dashboard-heading">
        <h1 id="admin-settings-title">Settings</h1>
      </div>
      <div className="va-admin-settings-grid">
        <section className="va-admin-panel" aria-labelledby="admin-account-title">
          <h2 className="va-admin-detail-heading" id="admin-account-title">Administrator account</h2>
          <dl className="va-admin-account-details">
            <div><dt>Account ID</dt><dd>{displayId(admin.id)}</dd></div>
            <div><dt>Email</dt><dd>{admin.email || "Unavailable"}</dd></div>
            <div><dt>Role</dt><dd>Platform Administrator</dd></div>
          </dl>
        </section>

        <section className="va-admin-panel" aria-labelledby="admin-preferences-title">
          <h2 className="va-admin-detail-heading" id="admin-preferences-title">Interface preferences</h2>
          <label className="va-admin-list-search">
            Table density
            <select value={tableDensity} onChange={handleDensityChange} aria-describedby="admin-density-description">
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </label>
          <p className="va-admin-settings-note" id="admin-density-description">
            Adjusts row spacing in administrator tables on this browser.
          </p>
          {feedback && <p className="va-admin-settings-note" role="status">{feedback}</p>}
        </section>
      </div>
    </section>
  );
}
