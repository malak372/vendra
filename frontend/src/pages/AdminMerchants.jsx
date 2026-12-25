import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { request } from "../api/client";
import AdminAccounts from "../components/admin/AdminAccounts";
import AdminActionDialog from "../components/admin/AdminActionDialog";
import AdminList from "../components/admin/AdminList";
import AdminStorePicker from "../components/admin/AdminStorePicker";
import { ActiveBadge, Avatar, Icon, RecordCell } from "../components/admin/AdminUI";
import { dateLabel, displayId } from "../components/admin/adminListData";
import { merchantFilters } from "../components/admin/adminFilterFields";
const merchantColumns = [
  { label: "Merchant", value: (merchant) => <RecordCell title={merchant.email || "Unavailable"}
    detail={`Merchant ID ${displayId(merchant.id)}`} leading={<Avatar email={merchant.email} />} /> },
  { label: "Account access", value: (merchant) => <ActiveBadge value={merchant.is_active} /> },
  { label: "Created (local time)", value: (merchant) => dateLabel(merchant.created_at) },
  {
    label: "Store assignments",
    value: (merchant) => (
      <Link className="va-admin-text-link" to={`/admin/merchants/${encodeURIComponent(merchant.id)}/assignments`}>
        View assignments <Icon name="arrow-up-right" />
      </Link>
    ),
  },
];
const assignmentColumns = [
  { label: "Store", value: (assignment) => <RecordCell title={assignment.store_name || "Unavailable"}
    detail={assignment.store_slug || "Slug unavailable"} leading={<span className="va-admin-symbol" data-tone="emerald"><Icon name="shop" /></span>} /> },
  { label: "Store ID", value: (assignment) => <span className="va-admin-code">{displayId(assignment.store_id)}</span> },
  { label: "Tenant ID", value: (assignment) => <span className="va-admin-code">{displayId(assignment.tenant_id)}</span> },
];

export default function AdminMerchants() {
  return (
    <AdminAccounts
      merchantOnly
      title="Merchants"
      description="Manage sign-in access and store assignments. Merchant approval and rejection are unavailable."
      endpoint="/admin/merchants"
      columns={merchantColumns}
      filters={merchantFilters}
    />
  );
}

export function AdminMerchantAssignments() {
  const { id } = useParams();
  return <MerchantAssignments key={id} id={id} />;
}

function MerchantAssignments({ id }) {
  const [action, setAction] = useState(null);
  const [feedback, setFeedback] = useState({ message: "", revision: 0 });
  const assignButton = useRef(null);

  function open(next) {
    setFeedback((previous) => ({ ...previous, message: "" }));
    setAction(next);
  }

  async function submit(fields) {
    if (action.assignment) {
      await request(`/admin/merchant-assignments/${encodeURIComponent(id)}/${encodeURIComponent(action.assignment.store_id)}`, {
        method: "DELETE",
      });
      return "Store assignment removed.";
    }
    await request("/admin/merchant-assignments", { method: "POST", body: { userId: id, storeId: fields.get("storeId") } });
    return "Merchant assigned to store.";
  }

  const remove = {
    label: "Assignment actions",
    value: (assignment) => (
      <button
        className="va-admin-button va-admin-button-outline"
        type="button"
        aria-label={`Remove store ${assignment.store_name || assignment.store_id} assignment`}
        onClick={() => open({ assignment })}
      >
        <Icon name="link-45deg" /> Remove
      </button>
    ),
  };

  return (
    <>
      <AdminList
        title="Store assignments"
        description={`Merchant ID ${id}`}
        endpoint={`/admin/merchants/${encodeURIComponent(id)}/assignments`}
        columns={[...assignmentColumns, remove]}
        backTo={{ path: "/admin/merchants", label: "Back to merchants" }}
        refreshKey={feedback.revision}
        actions={(
          <div className="va-admin-action-bar">
            <button ref={assignButton} className="va-admin-button" type="button" onClick={() => open({})}><Icon name="plus-lg" /> Assign store</button>
            {feedback.message && <p role="status"><Icon name="check-circle" /> {feedback.message}</p>}
          </div>
        )}
      />
      {action && (
        <AdminActionDialog
          title={action.assignment ? "Remove store assignment" : "Assign store"}
          prompt={action.assignment
            ? `Remove this merchant’s access to ${action.assignment.store_name || `store ${action.assignment.store_id}`}?`
            : "Choose an existing store for this merchant."}
          submitLabel={action.assignment ? "Remove assignment" : "Assign store"}
          destructive={Boolean(action.assignment)}
          icon="shop"
          submit={submit}
          onDismiss={() => setAction(null)}
          onSuccess={(message) => {
            setAction(null);
            setFeedback((previous) => ({ message, revision: previous.revision + 1 }));
            assignButton.current?.focus();
          }}
        >
          {!action.assignment && <AdminStorePicker />}
        </AdminActionDialog>
      )}
    </>
  );
}
