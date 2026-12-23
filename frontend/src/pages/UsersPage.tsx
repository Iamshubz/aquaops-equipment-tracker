import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  RefreshCw,
  ServerCrash,
  Trash2,
} from 'lucide-react';
import { extractApiError } from '../api/client';
import { deleteUser, listUsers, updateUserRole } from '../api/users';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { AppHeader } from '../layouts/AppHeader';
import type { ManagedUser, UserRole } from '../types/equipment';
import { formatAbsoluteTime, getInitials } from '../utils/format';

export function UsersPage() {
  const { user, logout } = useAuth();
  const { pushToast } = useToast();

  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingRoleIds, setUpdatingRoleIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await listUsers();
      setUsers(data);
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to load users.');
      setLoadError(parsed.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleRoleChange = async (target: ManagedUser, nextRole: UserRole) => {
    if (target.role === nextRole) return;
    setUpdatingRoleIds((prev) => new Set(prev).add(target.id));
    try {
      const updated = await updateUserRole(target.id, nextRole);
      setUsers((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
      pushToast({
        tone: 'success',
        title: `Updated role for ${updated.name}`,
        description: `Set to ${updated.role === 'ADMIN' ? 'Admin' : 'Operator'}.`,
      });
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to update user role.');
      pushToast({
        tone: 'error',
        title: 'Role update failed',
        description: parsed.message,
      });
    } finally {
      setUpdatingRoleIds((prev) => {
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteUser(deleteTarget.id);
      const removed = deleteTarget;
      setUsers((prev) => prev.filter((row) => row.id !== removed.id));
      setDeleteTarget(null);
      pushToast({
        tone: 'success',
        title: `Removed ${removed.name}`,
        description: 'Account and active sessions have been revoked.',
      });
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to remove user.');
      setDeleteError(parsed.message);
    } finally {
      setIsDeleting(false);
    }
  };

  if (!user) return null;

  const adminCount = users.filter((u) => u.role === 'ADMIN').length;

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader user={user} onLogout={logout} />

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Users
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Manage team access. Admins can delete equipment and manage user
              roles; operators can add, edit, and update status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={isLoading}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-white px-3 text-[13px] font-medium text-ink transition-colors hover:bg-surface-hover disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>

        <div className="mt-4 text-xs text-ink-muted tabular-nums">
          {users.length} total account{users.length === 1 ? '' : 's'} ·{' '}
          {adminCount} admin{adminCount === 1 ? '' : 's'}
        </div>

        <section
          aria-label="User directory"
          className="mt-3 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(16,42,58,0.04)]"
        >
          {isLoading ? (
            <div className="space-y-3 p-5">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-12 w-full animate-pulse rounded-lg bg-surface-subtle"
                />
              ))}
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-danger-bg text-danger">
                <ServerCrash className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-ink">
                Could not load users
              </h2>
              <p className="mt-1 max-w-sm text-[13px] text-ink-muted">
                {loadError}
              </p>
              <button
                type="button"
                onClick={() => void loadUsers()}
                className="mt-5 h-9 rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-surface-hover text-xs font-medium text-ink-muted">
                    <th className="py-3 pl-5 pr-3">Name</th>
                    <th className="px-3 py-3">Email</th>
                    <th className="px-3 py-3">Role</th>
                    <th className="px-3 py-3">Updates</th>
                    <th className="px-3 py-3">Joined</th>
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {users.map((entry) => {
                    const isSelf = entry.id === user.id;
                    const isUpdatingRole = updatingRoleIds.has(entry.id);
                    return (
                      <tr
                        key={entry.id}
                        className="bg-white transition-colors hover:bg-surface-hover"
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-tint text-xs font-semibold text-primary">
                              {getInitials(entry.name)}
                            </span>
                            <div>
                              <span className="text-sm font-semibold text-ink">
                                {entry.name}
                              </span>
                              {isSelf ? (
                                <span className="ml-2 text-xs text-ink-muted">
                                  (You)
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-[13px] text-ink-muted">
                          {entry.email}
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="inline-flex items-center gap-2">
                            <select
                              aria-label={`Role for ${entry.name}`}
                              value={entry.role}
                              disabled={isSelf || isUpdatingRole}
                              title={
                                isSelf
                                  ? 'You cannot change your own role'
                                  : undefined
                              }
                              onChange={(event) =>
                                void handleRoleChange(
                                  entry,
                                  event.target.value as UserRole,
                                )
                              }
                              className="h-8 rounded-md border border-line bg-white px-2.5 text-xs font-medium text-ink transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted"
                            >
                              <option value="ADMIN">Admin</option>
                              <option value="USER">Operator</option>
                            </select>
                            {isUpdatingRole ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-ink-muted" />
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                          {entry.updatedEquipmentCount}
                        </td>
                        <td className="px-3 py-3.5 font-mono text-xs text-ink-muted tabular-nums whitespace-nowrap">
                          {formatAbsoluteTime(entry.createdAt)}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right">
                          <button
                            type="button"
                            disabled={isSelf}
                            title={
                              isSelf
                                ? 'You cannot remove your own account'
                                : `Remove ${entry.name}`
                            }
                            aria-label={`Remove ${entry.name}`}
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(entry);
                            }}
                            className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-danger-bg hover:text-danger focus:outline-none focus:ring-2 focus:ring-danger/40 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-ink-muted"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {deleteTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-user-title"
        >
          <div
            className="fixed inset-0 bg-[#102A3A]/40"
            onClick={() => {
              if (!isDeleting) setDeleteTarget(null);
            }}
            aria-hidden="true"
          />
          <div className="modal-enter relative z-10 w-full max-w-md rounded-xl border border-line bg-surface p-6 shadow-[0_12px_32px_rgba(16,42,58,0.16)]">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2
                  id="delete-user-title"
                  className="text-base font-semibold text-ink"
                >
                  Remove user?
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {deleteTarget.email}
                </p>
                <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
                  This permanently deletes{' '}
                  <span className="font-semibold text-ink">
                    {deleteTarget.name}
                  </span>{' '}
                  and signs them out immediately. Equipment records they
                  previously updated will remain intact.
                </p>
                {deleteError ? (
                  <p
                    role="alert"
                    className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-danger-ink"
                  >
                    {deleteError}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="h-9 rounded-lg border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-surface-hover disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-danger px-4 text-sm font-medium text-white hover:bg-danger-hover disabled:opacity-70"
              >
                {isDeleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                Remove User
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
