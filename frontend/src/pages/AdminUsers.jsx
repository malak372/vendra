import AdminAccounts from "../components/admin/AdminAccounts";
import { ActiveBadge, Avatar, RecordCell, RoleBadge } from "../components/admin/AdminUI";
import { dateLabel, displayId } from "../components/admin/adminListData";
import { userFilters } from "../components/admin/adminFilterFields";

const roleTones = { admin: "violet", merchant: "emerald", customer: "blue" };

const columns = [
  { label: "Account", value: (user) => <RecordCell title={user.email || "Unavailable"}
    detail={`User ID ${displayId(user.id)}`} leading={<Avatar email={user.email} tone={roleTones[user.role] || "neutral"} />} /> },
  { label: "Role", value: (user) => <RoleBadge role={user.role} /> },
  { label: "Status", value: (user) => <ActiveBadge value={user.is_active} /> },
  { label: "Created (local time)", value: (user) => dateLabel(user.created_at) },
];

export default function AdminUsers() {
  return (
    <AdminAccounts
      title="Users"
      description="Platform accounts, roles, and account status."
      endpoint="/admin/users"
      columns={columns}
      filters={userFilters}
    />
  );
}
