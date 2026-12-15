import AdminAccounts from "../components/admin/AdminAccounts";
import { dateLabel, displayId } from "../components/admin/adminListData";

function accountStatus(active) {
  if (active === 1 || active === true) return <span className="va-admin-status va-admin-status-active">Active</span>;
  if (active === 0 || active === false) return <span className="va-admin-status">Inactive</span>;
  return "Unavailable";
}

const columns = [
  { label: "User ID", value: (user) => displayId(user.id) },
  { label: "Email", value: (user) => user.email || "Unavailable" },
  { label: "Role", value: (user) => user.role || "Unavailable" },
  { label: "Status", value: (user) => accountStatus(user.is_active) },
  { label: "Created (local time)", value: (user) => dateLabel(user.created_at) },
];

export default function AdminUsers() {
  return (
    <AdminAccounts
      title="Users"
      description="Platform accounts, roles, and account status."
      endpoint="/admin/users"
      columns={columns}
    />
  );
}
