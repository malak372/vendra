import { useRef, useState } from "react";
import { request } from "../../api/client";
import AdminList from "./AdminList";
import AdminActionDialog from "./AdminActionDialog";
import { Icon } from "./AdminUI";

export default function AdminAccounts({ merchantOnly = false, columns, ...listProps }) {
  const [action, setAction] = useState(null);
  const [feedback, setFeedback] = useState({ message: "", revision: 0 });
  const createButton = useRef(null);
  const createLabel = merchantOnly ? "Create merchant" : "Create account";

  function open(nextAction) {
    setFeedback((previous) => ({ ...previous, message: "" }));
    setAction(nextAction);
  }

  function success(message) {
    setAction(null);
    setFeedback((previous) => ({ message, revision: previous.revision + 1 }));
    createButton.current?.focus();
  }

  async function create(fields) {
    const password = fields.get("password");
    if (password !== password.trim() || new TextEncoder().encode(password).length > 72) {
      throw new Error("Use a password of at most 72 UTF-8 bytes with no surrounding spaces.");
    }
    await request("/admin/users", {
      method: "POST",
      body: { email: fields.get("email"), password, role: merchantOnly ? "merchant" : fields.get("role") },
    });
    return merchantOnly ? "Merchant account created." : "Account created.";
  }

  async function setActive() {
    await request(`/admin/users/${encodeURIComponent(action.user.id)}`, {
      method: "PATCH",
      body: { isActive: action.active },
    });
    return action.active ? "Account is active." : "Account is inactive.";
  }

  const accountActions = {
    label: "Account actions",
    value: (user) => {
      const active = user.is_active === 1 || user.is_active === true;
      const inactive = user.is_active === 0 || user.is_active === false;
      if (!["customer", "merchant"].includes(user.role) || !(active || inactive)) return "Unavailable";
      return (
        <button
          className="va-admin-button va-admin-button-outline"
          type="button"
          aria-label={`${active ? "Deactivate" : "Activate"} account ${user.email}`}
          onClick={() => open({ user, active: !active })}
        >
          <Icon name={active ? "person-dash" : "person-check"} />{active ? "Deactivate" : "Activate"}
        </button>
      );
    },
  };

  return (
    <>
      <AdminList
        {...listProps}
        columns={[...columns, accountActions]}
        refreshKey={feedback.revision}
        actions={(
          <div className="va-admin-action-bar">
            <button ref={createButton} className="va-admin-button" type="button" onClick={() => open({ create: true })}>
              <Icon name="person-plus" />{createLabel}
            </button>
            {feedback.message && <p role="status"><Icon name="check-circle" /> {feedback.message}</p>}
          </div>
        )}
      />
      {action?.create && (
        <AdminActionDialog title={createLabel} icon="person-plus" submitLabel={createLabel} submit={create} onDismiss={() => setAction(null)} onSuccess={success}>
          <label className="va-admin-list-search">
            Email
            <input name="email" type="email" autoComplete="off" maxLength={190} required />
          </label>
          <label className="va-admin-list-search">
            Password
            <input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required />
            <small>At least 10 characters and at most 72 UTF-8 bytes.</small>
          </label>
          {!merchantOnly && (
            <label className="va-admin-list-search">
              Role
              <select name="role" defaultValue="customer">
                <option value="customer">Customer</option>
                <option value="merchant">Merchant</option>
              </select>
            </label>
          )}
        </AdminActionDialog>
      )}
      {action?.user && (
        <AdminActionDialog
          title={action.active ? "Activate account" : "Deactivate account"}
          prompt={action.active ? `Allow ${action.user.email} to sign in again?` : `Disable sign-in for ${action.user.email} and revoke their sessions?`}
          submitLabel={action.active ? "Activate" : "Deactivate"}
          destructive={!action.active}
          icon={action.active ? "person-check" : "person-dash"}
          submit={setActive}
          onDismiss={() => setAction(null)}
          onSuccess={success}
        />
      )}
    </>
  );
}
