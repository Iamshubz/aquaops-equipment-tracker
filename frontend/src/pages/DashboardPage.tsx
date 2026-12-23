import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Plus,
  RefreshCw,
  Search,
  SearchX,
  ServerCrash,
  Table2,
  WifiOff,
  X,
  Box,
} from 'lucide-react';
import { extractApiError } from '../api/client';
import {
  createEquipment,
  deleteEquipment,
  fetchMissedEvents,
  getEquipmentById,
  listEquipment,
  updateEquipment,
  updateEquipmentStatus,
} from '../api/equipment';
import { DeleteEquipmentModal } from '../components/DeleteEquipmentModal';
import { EquipmentCards } from '../components/EquipmentCards';
import { EquipmentDrawer } from '../components/EquipmentDrawer';
import { EquipmentTable } from '../components/EquipmentTable';
import { SummaryStrip } from '../components/SummaryStrip';
import { useAuth } from '../hooks/useAuth';
import { useEquipmentSocket } from '../hooks/useEquipmentSocket';
import { useToast } from '../hooks/useToast';
import { AppHeader } from '../layouts/AppHeader';
import type {
  CreateEquipmentPayload,
  Equipment,
  EquipmentEventMessage,
  EquipmentStatus,
  EquipmentSummaryCounts,
  UpdateEquipmentPayload,
} from '../types/equipment';
import { formatStatusLabel, STATUS_OPTIONS } from '../utils/format';

const PAGE_LIMIT = 20;

const EMPTY_SUMMARY: EquipmentSummaryCounts = {
  total: 0,
  available: 0,
  inUse: 0,
  maintenance: 0,
};

function matchesFilters(
  item: Equipment,
  search: string,
  typeFilter: string,
  statusFilter: EquipmentStatus | 'ALL',
): boolean {
  if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
  if (
    typeFilter !== 'ALL' &&
    item.type.toLowerCase() !== typeFilter.toLowerCase()
  ) {
    return false;
  }
  const q = search.trim().toLowerCase();
  if (q) {
    const matches =
      item.name.toLowerCase().includes(q) ||
      item.equipmentCode.toLowerCase().includes(q) ||
      item.type.toLowerCase().includes(q);
    if (!matches) return false;
  }
  return true;
}

function adjustSummaryForTransition(
  prev: EquipmentSummaryCounts,
  fromStatus: EquipmentStatus | null,
  toStatus: EquipmentStatus | null,
): EquipmentSummaryCounts {
  const next = { ...prev };
  if (fromStatus === toStatus) return next;
  if (fromStatus === 'AVAILABLE')
    next.available = Math.max(0, next.available - 1);
  if (fromStatus === 'IN_USE') next.inUse = Math.max(0, next.inUse - 1);
  if (fromStatus === 'MAINTENANCE') {
    next.maintenance = Math.max(0, next.maintenance - 1);
  }
  if (fromStatus !== null) next.total = Math.max(0, next.total - 1);

  if (toStatus === 'AVAILABLE') next.available += 1;
  if (toStatus === 'IN_USE') next.inUse += 1;
  if (toStatus === 'MAINTENANCE') next.maintenance += 1;
  if (toStatus !== null) next.total += 1;
  return next;
}

export function DashboardPage() {
  const { user, token, isAdmin, logout } = useAuth();
  const { pushToast } = useToast();

  const [items, setItems] = useState<Equipment[]>([]);
  const [summary, setSummary] = useState<EquipmentSummaryCounts>(EMPTY_SUMMARY);
  const [availableTypes, setAvailableTypes] = useState<string[]>([]);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [page, setPage] = useState(1);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<EquipmentStatus | 'ALL'>(
    'ALL',
  );
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'create' | 'edit'>('create');
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(
    null,
  );
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [remoteEditNotice, setRemoteEditNotice] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Equipment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [updatingStatusIds, setUpdatingStatusIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [highlightedIds, setHighlightedIds] = useState<Record<string, string>>(
    {},
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  const lastEventIdRef = useRef<string>('0');
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const filtersRef = useRef({ searchQuery, typeFilter, statusFilter, page });
  const highlightTimersRef = useRef<Record<string, number>>({});
  const localMutationIdsRef = useRef<Set<string>>(new Set());
  const editingEquipmentRef = useRef<Equipment | null>(null);

  useEffect(() => {
    filtersRef.current = { searchQuery, typeFilter, statusFilter, page };
  }, [searchQuery, typeFilter, statusFilter, page]);

  useEffect(() => {
    editingEquipmentRef.current = editingEquipment;
  }, [editingEquipment]);

  // Keep relative timestamps fresh every 30 seconds without faking any data.
  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  // Clean up highlight timers on unmount.
  useEffect(() => {
    const timers = highlightTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  // Debounce search input cleanly.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const flashRow = useCallback((id: string, actorName: string) => {
    const existingTimer = highlightTimersRef.current[id];
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }
    setHighlightedIds((prev) => ({ ...prev, [id]: actorName }));
    highlightTimersRef.current[id] = window.setTimeout(() => {
      setHighlightedIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      delete highlightTimersRef.current[id];
    }, 2800);
  }, []);

  const fetchInventory = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false;
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const res = await listEquipment({
          q: searchQuery || undefined,
          type: typeFilter === 'ALL' ? undefined : typeFilter,
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          sortBy: 'updatedAt',
          sortDir: 'desc',
          page,
          limit: PAGE_LIMIT,
        });
        setItems(res.data);
        setTotalFiltered(res.total);
        setSummary(res.summary);
        setAvailableTypes(res.types);
        if (BigInt(res.latestEventId) > BigInt(lastEventIdRef.current)) {
          lastEventIdRef.current = res.latestEventId;
        }
        setNowMs(Date.now());
      } catch (error) {
        const parsed = extractApiError(
          error,
          'Unable to load equipment inventory.',
        );
        setLoadError(parsed.message);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [page, searchQuery, statusFilter, typeFilter],
  );

  useEffect(() => {
    void fetchInventory({ silent: items.length > 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, typeFilter, statusFilter, page]);

  const recordAppliedEvent = useCallback((eventId: string): boolean => {
    if (seenEventIdsRef.current.has(eventId)) return false;
    seenEventIdsRef.current.add(eventId);
    if (seenEventIdsRef.current.size > 1000) {
      const first = seenEventIdsRef.current.values().next().value;
      if (first !== undefined) seenEventIdsRef.current.delete(first);
    }
    try {
      if (BigInt(eventId) > BigInt(lastEventIdRef.current)) {
        lastEventIdRef.current = eventId;
      }
    } catch {
      // Ignore malformed cursor.
    }
    return true;
  }, []);

  const handleRealtimeEvent = useCallback(
    (event: EquipmentEventMessage) => {
      if (!recordAppliedEvent(event.id)) return;

      const {
        searchQuery: activeSearch,
        typeFilter: activeType,
        statusFilter: activeStatus,
      } = filtersRef.current;

      const actorName = event.payload.actor?.name ?? 'Another operator';
      const isSelfAction =
        Boolean(
          event.payload.actor?.id && user?.id === event.payload.actor.id,
        ) && localMutationIdsRef.current.has(event.equipmentId);

      if (isSelfAction) {
        localMutationIdsRef.current.delete(event.equipmentId);
      }

      if (event.type === 'equipment:deleted') {
        const deletedId = event.equipmentId;
        setItems((prev) => {
          const existing = prev.find((item) => item.id === deletedId);
          if (existing) {
            setSummary((s) =>
              adjustSummaryForTransition(s, existing.status, null),
            );
            setTotalFiltered((t) => Math.max(0, t - 1));
          } else {
            // Item may be on another page — refresh counts accurately.
            void fetchInventory({ silent: true });
          }
          return prev.filter((item) => item.id !== deletedId);
        });

        if (editingEquipmentRef.current?.id === deletedId) {
          setRemoteEditNotice(
            'This equipment was deleted by another user while you were editing it.',
          );
        }
        setDeleteTarget((target) => (target?.id === deletedId ? null : target));

        if (!isSelfAction) {
          pushToast({
            tone: 'info',
            title: `${event.payload.equipmentCode ?? 'Equipment'} removed`,
            description: `Deleted by ${actorName}`,
          });
        }
        setNowMs(Date.now());
        return;
      }

      const incoming = event.payload.equipment;
      if (!incoming) {
        void fetchInventory({ silent: true });
        return;
      }

      // Ensure type dropdown includes newly added types immediately.
      setAvailableTypes((prev) =>
        prev.includes(incoming.type)
          ? prev
          : [...prev, incoming.type].sort((a, b) => a.localeCompare(b)),
      );

      const previousStatus = event.payload.previousStatus ?? null;
      if (event.type === 'equipment:created') {
        setSummary((prev) =>
          adjustSummaryForTransition(prev, null, incoming.status),
        );
      } else if (previousStatus && previousStatus !== incoming.status) {
        setSummary((prev) =>
          adjustSummaryForTransition(prev, previousStatus, incoming.status),
        );
      }

      const matches = matchesFilters(
        incoming,
        activeSearch,
        activeType,
        activeStatus,
      );

      setItems((prev) => {
        const existsIndex = prev.findIndex((item) => item.id === incoming.id);
        if (existsIndex >= 0) {
          if (!matches) {
            setTotalFiltered((t) => Math.max(0, t - 1));
            return prev.filter((item) => item.id !== incoming.id);
          }
          const copy = [...prev];
          copy[existsIndex] = incoming;
          // Move recently updated item to top when sorting by updatedAt desc.
          copy.sort(
            (a, b) =>
              Date.parse(b.updatedAt) - Date.parse(a.updatedAt) ||
              a.id.localeCompare(b.id),
          );
          return copy;
        }
        if (matches && filtersRef.current.page === 1) {
          setTotalFiltered((t) => t + 1);
          return [incoming, ...prev].slice(0, PAGE_LIMIT);
        }
        if (matches) {
          setTotalFiltered((t) => t + 1);
        }
        return prev;
      });

      if (
        editingEquipmentRef.current &&
        editingEquipmentRef.current.id === incoming.id &&
        editingEquipmentRef.current.updatedAt !== incoming.updatedAt &&
        !isSelfAction
      ) {
        setRemoteEditNotice(
          `Updated by ${actorName} while this form was open. Load latest values before saving.`,
        );
      }

      flashRow(incoming.id, actorName);
      setNowMs(Date.now());

      if (!isSelfAction) {
        if (event.type === 'equipment:created') {
          pushToast({
            tone: 'info',
            title: `${incoming.equipmentCode} added`,
            description: `${incoming.name} · Added by ${actorName}`,
          });
        } else if (event.type === 'equipment:statusChanged') {
          pushToast({
            tone: 'info',
            title: `${incoming.equipmentCode} updated to ${formatStatusLabel(incoming.status)}`,
            description: `Synced from ${actorName}`,
          });
        } else {
          pushToast({
            tone: 'info',
            title: `${incoming.equipmentCode} updated`,
            description: `${incoming.name} · Updated by ${actorName}`,
          });
        }
      }
    },
    [fetchInventory, flashRow, pushToast, recordAppliedEvent, user?.id],
  );

  const handleSyncComplete = useCallback(
    async (cursor: string, hasMore: boolean) => {
      if (hasMore) {
        try {
          let nextCursor = cursor;
          let keepReading = true;
          let safety = 0;
          while (keepReading && safety < 10) {
            safety += 1;
            const pageRes = await fetchMissedEvents(nextCursor, 200);
            for (const event of pageRes.data) {
              handleRealtimeEvent(event);
            }
            nextCursor = pageRes.nextCursor;
            keepReading = pageRes.hasMore;
          }
        } catch {
          // Fall back to full database state sync below.
        }
      }
      // Always synchronize counts & current page with authoritative DB state after reconnect.
      void fetchInventory({ silent: true });
    },
    [fetchInventory, handleRealtimeEvent],
  );

  const handleSyncError = useCallback(() => {
    void fetchInventory({ silent: true });
  }, [fetchInventory]);

  const handleSocketAuthError = useCallback(() => {
    void logout();
  }, [logout]);

  const connectionState = useEquipmentSocket({
    token,
    lastEventIdRef,
    onEvent: handleRealtimeEvent,
    onSyncComplete: (cursor, hasMore) =>
      void handleSyncComplete(cursor, hasMore),
    onSyncError: handleSyncError,
    onAuthError: handleSocketAuthError,
  });

  const openCreateDrawer = () => {
    setDrawerMode('create');
    setEditingEquipment(null);
    setDrawerError(null);
    setRemoteEditNotice(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: Equipment) => {
    setDrawerMode('edit');
    setEditingEquipment(item);
    setDrawerError(null);
    setRemoteEditNotice(null);
    setDrawerOpen(true);
  };

  const reloadLatestForEdit = async () => {
    if (!editingEquipment) return;
    try {
      const latest = await getEquipmentById(editingEquipment.id);
      setEditingEquipment(latest);
      setRemoteEditNotice(null);
      setDrawerError(null);
    } catch (error) {
      const parsed = extractApiError(
        error,
        'Unable to reload the latest equipment details.',
      );
      setDrawerError(parsed.message);
    }
  };

  const handleCreate = async (payload: CreateEquipmentPayload) => {
    setDrawerError(null);
    try {
      const created = await createEquipment(payload);
      localMutationIdsRef.current.add(created.id);
      setDrawerOpen(false);
      pushToast({
        tone: 'success',
        title: `${created.equipmentCode} added`,
        description: `${created.name} is now tracked in the shared inventory.`,
      });
      await fetchInventory({ silent: true });
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to add equipment.');
      setDrawerError(parsed.message);
      pushToast({
        tone: 'error',
        title: 'Failed to add equipment',
        description: parsed.message,
      });
    }
  };

  const handleUpdate = async (id: string, payload: UpdateEquipmentPayload) => {
    setDrawerError(null);
    try {
      localMutationIdsRef.current.add(id);
      const updated = await updateEquipment(id, payload);
      setDrawerOpen(false);
      setEditingEquipment(null);
      setRemoteEditNotice(null);
      pushToast({
        tone: 'success',
        title: `${updated.equipmentCode} updated`,
        description: `Saved changes to ${updated.name}.`,
      });
      await fetchInventory({ silent: true });
    } catch (error) {
      localMutationIdsRef.current.delete(id);
      const parsed = extractApiError(error, 'Failed to update equipment.');
      if (parsed.code === 'EQUIPMENT_CONFLICT') {
        setRemoteEditNotice(
          'This unit was modified by another user. Click "Load latest values" to review before saving.',
        );
      } else {
        setDrawerError(parsed.message);
      }
      pushToast({
        tone: 'error',
        title: 'Update failed',
        description: parsed.message,
      });
    }
  };

  const handleStatusChange = async (
    item: Equipment,
    nextStatus: EquipmentStatus,
  ) => {
    if (item.status === nextStatus) return;

    const previousItem = item;
    setUpdatingStatusIds((prev) => new Set(prev).add(item.id));
    localMutationIdsRef.current.add(item.id);

    // Optimistic UI update that safely rolls back if the request fails.
    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, status: nextStatus } : row,
      ),
    );
    setSummary((prev) =>
      adjustSummaryForTransition(prev, previousItem.status, nextStatus),
    );

    try {
      const updated = await updateEquipmentStatus(item.id, nextStatus);
      setItems((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
      flashRow(updated.id, updated.updatedBy?.name ?? user?.name ?? 'You');
      pushToast({
        tone: 'success',
        title: `${updated.equipmentCode} set to ${formatStatusLabel(updated.status)}`,
        description: updated.name,
      });
    } catch (error) {
      localMutationIdsRef.current.delete(item.id);
      // Roll back optimistic state immediately.
      setItems((prev) =>
        prev.map((row) => (row.id === previousItem.id ? previousItem : row)),
      );
      setSummary((prev) =>
        adjustSummaryForTransition(prev, nextStatus, previousItem.status),
      );
      const parsed = extractApiError(
        error,
        `Status reverted to ${formatStatusLabel(previousItem.status)}.`,
      );
      pushToast({
        tone: 'error',
        title: `Failed to update ${previousItem.equipmentCode}`,
        description: parsed.message,
        actionLabel: 'Retry',
        onAction: () => void handleStatusChange(previousItem, nextStatus),
      });
    } finally {
      setUpdatingStatusIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    const target = deleteTarget;
    localMutationIdsRef.current.add(target.id);
    try {
      await deleteEquipment(target.id);
      setDeleteTarget(null);
      pushToast({
        tone: 'success',
        title: `${target.equipmentCode} deleted`,
        description: `${target.name} was removed from inventory.`,
      });
      await fetchInventory({ silent: true });
    } catch (error) {
      localMutationIdsRef.current.delete(target.id);
      const parsed = extractApiError(error, 'Failed to delete equipment.');
      setDeleteError(parsed.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const hasActiveFilters =
    searchInput.trim().length > 0 ||
    typeFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const clearFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_LIMIT));

  if (!user) return null;

  return (
    <div className="min-h-screen bg-canvas">
      <AppHeader
        user={user}
        connectionState={connectionState}
        onLogout={logout}
      />

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8">
        {/* Connection interruption notice */}
        {connectionState !== 'live' ? (
          <div
            role="status"
            className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-[13px] ${
              connectionState === 'reconnecting'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-red-200 bg-red-50 text-danger-ink'
            }`}
          >
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {connectionState === 'reconnecting'
                  ? 'Live sync interrupted — reconnecting. Displayed data may be temporarily outdated.'
                  : 'You appear to be offline. Real-time updates will resume automatically when connectivity returns.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void fetchInventory({ silent: true })}
              className="rounded-lg border border-current/25 bg-white/80 px-2.5 py-1 text-xs font-medium hover:bg-white"
            >
              Refresh now
            </button>
          </div>
        ) : null}

        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              Equipment Inventory
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Monitor operational readiness, update unit status, and manage
              shared subsea assets.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateDrawer}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-accent/40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Equipment
          </button>
        </div>

        {/* Summary Strip */}
        <div className="mt-5">
          <SummaryStrip
            summary={summary}
            activeStatus={statusFilter}
            onSelectStatus={(next) => {
              setStatusFilter(next);
              setPage(1);
            }}
          />
        </div>

        {/* Main Workspace Card */}
        <section
          aria-label="Equipment list"
          className="mt-4 overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(16,42,58,0.04)]"
        >
          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search by name or ID..."
                  aria-label="Search equipment by name or ID"
                  className="h-9 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-[13px] text-ink placeholder:text-slate-400 transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Filter by equipment type"
                  value={typeFilter}
                  onChange={(event) => {
                    setTypeFilter(event.target.value);
                    setPage(1);
                  }}
                  className="h-9 flex-1 rounded-lg border border-line bg-white px-3 text-[13px] text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 sm:flex-initial"
                >
                  <option value="ALL">All types</option>
                  {availableTypes.map((typeOption) => (
                    <option key={typeOption} value={typeOption}>
                      {typeOption}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by equipment status"
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(
                      event.target.value as EquipmentStatus | 'ALL',
                    );
                    setPage(1);
                  }}
                  className="h-9 flex-1 rounded-lg border border-line bg-white px-3 text-[13px] text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 sm:flex-initial"
                >
                  <option value="ALL">All statuses</option>
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink-muted hover:bg-surface-hover hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Clear</span>
                  </button>
                ) : null}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <div
                role="group"
                aria-label="View layout"
                className="hidden items-center rounded-lg border border-line bg-surface-subtle p-0.5 md:inline-flex"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-pressed={viewMode === 'table'}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    viewMode === 'table'
                      ? 'bg-white text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-white text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  Grid
                </button>
              </div>

              <button
                type="button"
                onClick={() => void fetchInventory({ silent: true })}
                disabled={isRefreshing || isLoading}
                title="Refresh inventory"
                aria-label="Refresh inventory"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-white text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>

          {/* Content States */}
          {isLoading ? (
            <div className="space-y-3 p-5" aria-label="Loading equipment">
              {Array.from({ length: 6 }).map((_, index) => (
                <div
                  key={index}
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
                Server unavailable
              </h2>
              <p className="mt-1 max-w-sm text-[13px] text-ink-muted">
                {loadError}
              </p>
              <button
                type="button"
                onClick={() => void fetchInventory()}
                className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
              >
                <RefreshCw className="h-4 w-4" />
                Retry connection
              </button>
            </div>
          ) : items.length === 0 ? (
            hasActiveFilters ? (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-subtle text-ink-muted">
                  <SearchX className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-ink">
                  No matching equipment
                </h2>
                <p className="mt-1 max-w-sm text-[13px] text-ink-muted">
                  No assets matched your current search or filter criteria.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-5 h-9 rounded-lg border border-line bg-white px-4 text-sm font-medium text-ink hover:bg-surface-hover"
                >
                  Clear search &amp; filters
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-subtle text-primary">
                  <Box className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-ink">
                  No equipment registered
                </h2>
                <p className="mt-1 max-w-sm text-[13px] text-ink-muted">
                  Your team inventory is empty. Add your first ROV, camera, or
                  sonar unit to begin tracking operational status.
                </p>
                <button
                  type="button"
                  onClick={openCreateDrawer}
                  className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover"
                >
                  <Plus className="h-4 w-4" />
                  Add first equipment
                </button>
              </div>
            )
          ) : (
            <>
              {/* Desktop table or grid */}
              <div className="hidden md:block">
                {viewMode === 'table' ? (
                  <EquipmentTable
                    items={items}
                    highlightedIds={highlightedIds}
                    updatingStatusIds={updatingStatusIds}
                    nowMs={nowMs}
                    canDelete={isAdmin}
                    onStatusChange={handleStatusChange}
                    onEdit={openEditDrawer}
                    onDelete={(item) => {
                      setDeleteError(null);
                      setDeleteTarget(item);
                    }}
                  />
                ) : (
                  <EquipmentCards
                    items={items}
                    highlightedIds={highlightedIds}
                    updatingStatusIds={updatingStatusIds}
                    nowMs={nowMs}
                    variant="grid"
                    canDelete={isAdmin}
                    onStatusChange={handleStatusChange}
                    onEdit={openEditDrawer}
                    onDelete={(item) => {
                      setDeleteError(null);
                      setDeleteTarget(item);
                    }}
                  />
                )}
              </div>

              {/* Mobile card layout */}
              <div className="md:hidden">
                <EquipmentCards
                  items={items}
                  highlightedIds={highlightedIds}
                  updatingStatusIds={updatingStatusIds}
                  nowMs={nowMs}
                  variant="mobile"
                  canDelete={isAdmin}
                  onStatusChange={handleStatusChange}
                  onEdit={openEditDrawer}
                  onDelete={(item) => {
                    setDeleteError(null);
                    setDeleteTarget(item);
                  }}
                />
              </div>

              {/* Footer with count & pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-hover/50 px-5 py-3 text-xs text-ink-muted">
                <span className="tabular-nums">
                  Showing {items.length} of {totalFiltered} item
                  {totalFiltered === 1 ? '' : 's'}
                </span>

                {totalPages > 1 ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-white px-2 font-medium text-ink hover:bg-surface-hover disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    <span className="tabular-nums">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-white px-2 font-medium text-ink hover:bg-surface-hover disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </section>
      </main>

      <EquipmentDrawer
        isOpen={drawerOpen}
        mode={drawerMode}
        equipment={editingEquipment}
        availableTypes={availableTypes}
        remoteUpdateNotice={remoteEditNotice}
        serverError={drawerError}
        onReloadLatest={
          drawerMode === 'edit' ? () => void reloadLatestForEdit() : undefined
        }
        onClose={() => {
          setDrawerOpen(false);
          setEditingEquipment(null);
          setRemoteEditNotice(null);
          setDrawerError(null);
        }}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />

      <DeleteEquipmentModal
        equipment={deleteTarget}
        isDeleting={isDeleting}
        errorMessage={deleteError}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
