import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { request } from "../api/client";
import AdminAccounts from "../components/admin/AdminAccounts";
import AdminActionDialog from "../components/admin/AdminActionDialog";
import AdminList from "../components/admin/AdminList";
import AdminStorePicker from "../components/admin/AdminStorePicker";
import { activeLabel, dateLabel, displayId } from "../components/admin/adminListData";

const merchantFilters = [
  { name: "q", label: "Email starts with", type: "search", maxLength: 190 },
];
const merchantColumns = [
  { label: "Merchant ID", value: (merchant) => displayId(merchant.id) },
  { label: "Email", value: (merchant) => merchant.email || "Unavailable" },
  { label: "Status", value: (merchant) => activeLabel(merchant.is_active) },
  { label: "Created (local time)", value: (merchant) => dateLabel(merchant.created_at) },
  {
    label: "Store assignments",
    value: (merchant) => (
      <Link className="va-admin-text-link" to={`/admin/merchants/${encodeURIComponent(merchant.id)}/assignments`}>
        View assignments
      </Link>
    ),
  },
];
const assignmentColumns = [
  { label: "Store ID", value: (assignment) => displayId(assignment.store_id) },
  { label: "Store", value: (assignment) => assignment.store_name || "Unavailable" },
  { label: "Store slug", value: (assignment) => assignment.store_slug || "Unavailable" },
  { label: "Tenant ID", value: (assignment) => displayId(assignment.tenant_id) },
];

export default function AdminMerchants() {
  return (
    <AdminAccounts
      merchantOnly
      title="Merchants"
      description="Merchant accounts and their store assignments."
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
        Remove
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
            <button className="va-admin-button" type="button" onClick={() => open({})}>Assign store</button>
            {feedback.message && <p role="status">{feedback.message}</p>}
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
          submit={submit}
          onDismiss={() => setAction(null)}
          onSuccess={(message) => {
            setAction(null);
            setFeedback((previous) => ({ message, revision: previous.revision + 1 }));
          }}
        >
          {!action.assignment && <AdminStorePicker />}
        </AdminActionDialog>
      )}
    </>
  );
}
