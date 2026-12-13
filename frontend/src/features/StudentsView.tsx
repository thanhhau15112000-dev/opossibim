import { useMemo, useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRightLeft,
  BedDouble,
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Eye,
  Filter,
  LogOut,
  MoreHorizontal,
  Phone,
  Plus,
  RotateCcw,
  UserCheck,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Avatar,
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  SearchInput,
  Select,
  type BadgeTone,
  type TableColumn,
} from '../components/ui';
import { localizeLabel } from '../i18n/localizeData';
import type {
  DormInvoice,
  DormRoom,
  InvoiceStatus,
  Resident,
  StayStatus,
} from '../types/student';
import './features.css';

export interface StudentsViewProps {
  residents: Resident[];
  rooms: DormRoom[];
  invoices: DormInvoice[];
  globalSearch: string;
  onAddResident: (resident: Omit<Resident, 'id'>) => void;
  onTransferResident: (id: string, building: string, roomCode: string, bedCode: string) => void;
  onCollectFee: (id: string) => void;
  onCheckoutResident: (id: string) => void;
}

const PAGE_SIZE = 6;

const stayToneMap: Record<StayStatus, BadgeTone> = {
  staying: 'success',
  pending_checkin: 'warning',
  checked_out: 'neutral',
};

const feeToneMap: Record<InvoiceStatus, BadgeTone> = {
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
};

const formatVnd = (amount: number) => `${amount.toLocaleString('vi-VN')}đ`;

const normalizeRoomShort = (roomCode: string) =>
  roomCode.replace(/^Phòng\s+/i, '').trim();

export function StudentsView({
  residents,
  rooms,
  invoices,
  globalSearch,
  onAddResident,
  onTransferResident,
  onCollectFee,
  onCheckoutResident,
}: StudentsViewProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';

  // Search & multi-criteria filter state
  const [query, setQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [buildingFilter, setBuildingFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StayStatus>('all');
  const [feeFilter, setFeeFilter] = useState<'all' | InvoiceStatus>('all');
  const [page, setPage] = useState(1);

  // Detail Drawer & Transfer Modal state
  const [detailResident, setDetailResident] = useState<Resident | null>(null);
  const [transferResident, setTransferResident] = useState<Resident | null>(null);
  const [transferBuilding, setTransferBuilding] = useState('Tòa A');
  const [transferRoom, setTransferRoom] = useState('A-102');
  const [transferBed, setTransferBed] = useState('G-03');

  // Add Resident Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [studentCode, setStudentCode] = useState('');
  const [phone, setPhone] = useState('');
  const [building, setBuilding] = useState('Tòa A');
  const [roomCode, setRoomCode] = useState('A-102');
  const [bedCode, setBedCode] = useState('G-03');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const buildingOptions = useMemo(() => {
    const unique = Array.from(
      new Set([...rooms.map((r) => r.building), ...residents.map((r) => r.building)]),
    );
    return [
      { value: 'all', label: t('rooms.allBuildings') },
      ...unique.map((b) => ({ value: b, label: localizeLabel(b, lang) })),
    ];
  }, [rooms, residents, t, lang]);

  const availableRoomOptionsByBuilding = useMemo(() => {
    const map: Record<string, { value: string; label: string; nextBed: string }[]> = {};
    for (const r of rooms) {
      if (r.status === 'maintenance') continue;
      const shortCode = normalizeRoomShort(r.roomCode);
      const freeBeds = Math.max(0, r.capacity - r.occupied);
      if (freeBeds === 0) continue;
      if (!map[r.building]) map[r.building] = [];
      map[r.building].push({
        value: shortCode,
        label: `${shortCode} (${freeBeds}/${r.capacity} ${t('residents.freeBedsShort')})`,
        nextBed: `G-0${Math.min(r.capacity, r.occupied + 1)}`,
      });
    }
    return map;
  }, [rooms, t]);

  const activeFilterCount =
    (buildingFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (feeFilter !== 'all' ? 1 : 0);

  const combinedQuery = (query || globalSearch).trim().toLowerCase();

  const filtered = useMemo(() => {
    return residents.filter((res) => {
      if (buildingFilter !== 'all' && res.building !== buildingFilter) return false;
      if (statusFilter !== 'all' && res.stayStatus !== statusFilter) return false;
      if (feeFilter !== 'all' && res.feeStatus !== feeFilter) return false;
      if (!combinedQuery) return true;
      return (
        res.name.toLowerCase().includes(combinedQuery) ||
        res.studentCode.toLowerCase().includes(combinedQuery) ||
        res.roomCode.toLowerCase().includes(combinedQuery) ||
        res.building.toLowerCase().includes(combinedQuery) ||
        res.phone.toLowerCase().includes(combinedQuery)
      );
    });
  }, [residents, buildingFilter, statusFilter, feeFilter, combinedQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  const handleResetFilters = () => {
    setBuildingFilter('all');
    setStatusFilter('all');
    setFeeFilter('all');
    setQuery('');
    setPage(1);
    toast.info(t('residents.toastFilterReset'));
  };

  const handleCopyText = (value: string, label: string) => {
    void navigator.clipboard?.writeText(value);
    toast.success(t('residents.toastCopied', { label, value }));
  };

  const handleOpenTransfer = (res: Resident) => {
    setTransferResident(res);
    const defaultBuilding = res.building;
    const availableInBuilding = availableRoomOptionsByBuilding[defaultBuilding] ?? [];
    setTransferBuilding(defaultBuilding);
    setTransferRoom(availableInBuilding[0]?.value ?? res.roomCode);
    setTransferBed(availableInBuilding[0]?.nextBed ?? 'G-03');
  };

  const handleConfirmTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferResident || !transferRoom.trim() || !transferBed.trim()) return;
    onTransferResident(
      transferResident.id,
      transferBuilding,
      transferRoom.trim(),
      transferBed.trim(),
    );
    toast.success(
      t('residents.toastTransferred', {
        name: transferResident.name,
        room: `${transferBuilding} • ${transferRoom.trim()} (${transferBed.trim()})`,
      }),
    );
    setTransferResident(null);
  };

  const handleCollectFeeAction = (res: Resident) => {
    if (res.feeStatus === 'paid') {
      toast.info(t('residents.toastAlreadyPaid', { name: res.name }));
      return;
    }
    onCollectFee(res.id);
    toast.success(t('residents.toastFeeCollected', { name: res.name }));
  };

  const handleCheckoutAction = (res: Resident) => {
    if (res.stayStatus === 'checked_out') {
      toast.info(t('residents.toastAlreadyCheckedOut', { name: res.name }));
      return;
    }
    // Edge Case #6: Block checkout if resident still has unpaid/partial debt
    if (res.feeStatus !== 'paid') {
      toast.error(t('residents.toastCheckoutBlockedDebt', { name: res.name }));
      return;
    }
    onCheckoutResident(res.id);
    toast.success(t('residents.toastCheckedOut', { name: res.name }));
  };

  const handleExportCsv = () => {
    const header = t('residents.csvHeader');
    const lines = filtered.map(
      (s) =>
        `"${s.studentCode}","${s.name}","${s.phone}","${s.building}","${s.roomCode}","${s.bedCode}","${t(`stayStatus.${s.stayStatus}`)}","${t(`invoiceStatus.${s.feeStatus}`)}"`,
    );
    const blob = new Blob([`\uFEFF${[header, ...lines].join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = t('residents.csvFilename');
    link.click();
    URL.revokeObjectURL(url);
    toast.success(t('residents.toastExported', { count: filtered.length }));
  };

  const handleBuildingChangeInAdd = (nextBuilding: string) => {
    setBuilding(nextBuilding);
    const options = availableRoomOptionsByBuilding[nextBuilding] ?? [];
    if (options.length > 0) {
      setRoomCode(options[0].value);
      setBedCode(options[0].nextBed);
    }
  };

  const handleSubmitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    const cleanName = name.trim();
    const cleanCode = studentCode.trim().toUpperCase();
    const cleanPhone = phone.trim();

    if (cleanName.length < 2) {
      errors.name = t('residents.errNameRequired');
    }
    if (cleanCode.length < 4) {
      errors.studentCode = t('residents.errCodeRequired');
    } else if (residents.some((r) => r.studentCode.toUpperCase() === cleanCode)) {
      errors.studentCode = t('residents.errCodeDuplicate');
    }
    if (cleanPhone && !/^(0|\+84)[0-9\s]{8,12}$/.test(cleanPhone)) {
      errors.phone = t('residents.errPhoneInvalid');
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    onAddResident({
      name: cleanName,
      studentCode: cleanCode,
      phone: cleanPhone || '0900 000 000',
      building,
      roomCode: roomCode.trim(),
      bedCode: bedCode.trim() || 'G-01',
      stayStatus: 'staying',
      feeStatus: 'unpaid',
    });

    toast.success(
      t('residents.toastAdded', {
        name: cleanName,
        room: `${building} • ${roomCode.trim()}`,
      }),
    );

    setName('');
    setStudentCode('');
    setPhone('');
    setFormErrors({});
    setModalOpen(false);
  };

  const columns: TableColumn<Resident>[] = [
    {
      key: 'name',
      header: t('residents.colResident'),
      render: (res) => (
        <div className="stack-row">
          <Avatar name={res.name} />
          <div className="stack-col">
            <button
              type="button"
              className="resident-name-btn"
              onClick={() => setDetailResident(res)}
            >
              {res.name}
            </button>
            <span className="copyable-cell tabular-nums">
              {res.studentCode}
              <button
                type="button"
                className="copyable-cell__btn"
                title={t('residents.copyCode')}
                onClick={() => handleCopyText(res.studentCode, t('residents.fieldCode'))}
              >
                <Copy size={12} />
              </button>
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'room',
      header: t('residents.colRoomBed'),
      render: (res) => (
        <div className="stack-col">
          <span className="cell-primary tabular-nums">
            {localizeLabel(res.building, lang)} • {res.roomCode}
          </span>
          <span className="cell-sub tabular-nums">
            {t('residents.bedPrefix')} {res.bedCode}
          </span>
        </div>
      ),
    },
    {
      key: 'phone',
      header: t('residents.colPhone'),
      render: (res) => (
        <span className="copyable-cell tabular-nums">
          {res.phone}
          <button
            type="button"
            className="copyable-cell__btn"
            title={t('residents.copyPhone')}
            onClick={() => handleCopyText(res.phone, t('residents.colPhone'))}
          >
            <Copy size={12} />
          </button>
        </span>
      ),
    },
    {
      key: 'stayStatus',
      header: t('residents.colStayStatus'),
      render: (res) => (
        <Badge tone={stayToneMap[res.stayStatus]}>
          <span className={`status-dot status-dot--${stayToneMap[res.stayStatus]}`} />
          {t(`stayStatus.${res.stayStatus}`)}
        </Badge>
      ),
    },
    {
      key: 'feeStatus',
      header: t('residents.colFee'),
      render: (res) => (
        <Badge tone={feeToneMap[res.feeStatus]}>
          <span className={`status-dot status-dot--${feeToneMap[res.feeStatus]}`} />
          {t(`invoiceStatus.${res.feeStatus}`)}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: t('residents.colActions'),
      align: 'right',
      render: (res) => (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="ghost" size="sm" aria-label={t('common.options')}>
              <MoreHorizontal size={16} />
            </Button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              className="radix-dropdown"
              align="end"
              sideOffset={6}
            >
              <DropdownMenu.Item
                className="radix-dropdown__item"
                onSelect={() => setDetailResident(res)}
              >
                <Eye size={14} />
                <span>{t('residents.actionViewProfile')}</span>
              </DropdownMenu.Item>

              <DropdownMenu.Item
                className="radix-dropdown__item"
                onSelect={() => handleOpenTransfer(res)}
              >
                <ArrowRightLeft size={14} />
                <span>{t('residents.actionTransfer')}</span>
              </DropdownMenu.Item>

              <DropdownMenu.Item
                className="radix-dropdown__item"
                disabled={res.feeStatus === 'paid'}
                onSelect={() => handleCollectFeeAction(res)}
              >
                <CreditCard size={14} />
                <span>{t('residents.actionCollectFee')}</span>
              </DropdownMenu.Item>

              <DropdownMenu.Separator className="radix-dropdown__sep" />

              <DropdownMenu.Item
                className="radix-dropdown__item radix-dropdown__item--danger"
                disabled={res.stayStatus === 'checked_out'}
                onSelect={() => handleCheckoutAction(res)}
              >
                <LogOut size={14} />
                <span>{t('residents.actionCheckout')}</span>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ),
    },
  ];

  const residentInvoices = useMemo(() => {
    if (!detailResident) return [];
    return invoices.filter(
      (inv) =>
        inv.studentName.toLowerCase() === detailResident.name.toLowerCase() ||
        inv.roomCode === detailResident.roomCode,
    );
  }, [detailResident, invoices]);

  const addRoomChoices = availableRoomOptionsByBuilding[building] ?? [];
  const transferRoomChoices = availableRoomOptionsByBuilding[transferBuilding] ?? [];

  return (
    <>
      <Card className="toolbar-card toolbar-card--stacked">
        <div className="toolbar-row">
          <SearchInput
            bordered
            style={{ width: 340, maxWidth: '100%' }}
            placeholder={t('residents.searchPlaceholder')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />

          <div className="toolbar-actions">
            <Button
              variant={filterOpen || activeFilterCount > 0 ? 'secondary' : 'outline'}
              icon={<Filter size={15} />}
              onClick={() => setFilterOpen((prev) => !prev)}
            >
              {t('residents.filter')}
              {activeFilterCount > 0 && (
                <span className="filter-count-pill tabular-nums">{activeFilterCount}</span>
              )}
            </Button>
            <Button variant="outline" icon={<Download size={15} />} onClick={handleExportCsv}>
              {t('residents.export')}
            </Button>
            <Button
              icon={<Plus size={15} />}
              onClick={() => {
                setFormErrors({});
                setModalOpen(true);
              }}
            >
              {t('residents.addResident')}
            </Button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {filterOpen && (
            <motion.div
              key="resident-filter-bar"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              style={{ overflow: 'hidden', width: '100%' }}
            >
              <div className="filter-bar">
                <div className="filter-bar__controls">
                  <Select
                    label={t('residents.fieldBuilding')}
                    value={buildingFilter}
                    onChange={(e) => {
                      setBuildingFilter(e.target.value);
                      setPage(1);
                    }}
                    options={buildingOptions}
                  />
                  <Select
                    label={t('residents.colStayStatus')}
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value as 'all' | StayStatus);
                      setPage(1);
                    }}
                    options={[
                      { value: 'all', label: t('residents.allStatuses') },
                      { value: 'staying', label: t('stayStatus.staying') },
                      { value: 'pending_checkin', label: t('stayStatus.pending_checkin') },
                      { value: 'checked_out', label: t('stayStatus.checked_out') },
                    ]}
                  />
                  <Select
                    label={t('residents.colFee')}
                    value={feeFilter}
                    onChange={(e) => {
                      setFeeFilter(e.target.value as 'all' | InvoiceStatus);
                      setPage(1);
                    }}
                    options={[
                      { value: 'all', label: t('residents.allFeeStatuses') },
                      { value: 'paid', label: t('invoiceStatus.paid') },
                      { value: 'partial', label: t('invoiceStatus.partial') },
                      { value: 'unpaid', label: t('invoiceStatus.unpaid') },
                    ]}
                  />
                </div>

                {activeFilterCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<RotateCcw size={14} />}
                    onClick={handleResetFilters}
                  >
                    {t('residents.resetFilters')}
                  </Button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>

      <DataTable
        columns={columns}
        rows={pagedRows}
        getRowKey={(s) => s.id}
        headerStyle="uppercase"
        summaryText={t('residents.summary', {
          shown: filtered.length,
          total: residents.length,
        })}
        page={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
      />

      {/* Animated Slide-over Drawer: Resident Profile Detail */}
      <AnimatePresence>
        {detailResident && (
          <motion.div
            key="resident-detail-drawer"
            className="ui-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setDetailResident(null)}
          >
            <motion.aside
              className="ui-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ui-drawer__header">
                <div className="stack-row">
                  <Avatar name={detailResident.name} size="md" />
                  <div className="stack-col">
                    <h3 className="ui-modal__title">{detailResident.name}</h3>
                    <span className="cell-sub tabular-nums">
                      {detailResident.studentCode}
                    </span>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDetailResident(null)}
                  aria-label={t('common.close')}
                >
                  <X size={16} />
                </Button>
              </div>

              <div className="ui-drawer__body">
                <div className="drawer-badges-row">
                  <Badge tone={stayToneMap[detailResident.stayStatus]}>
                    <span
                      className={`status-dot status-dot--${stayToneMap[detailResident.stayStatus]}`}
                    />
                    {t(`stayStatus.${detailResident.stayStatus}`)}
                  </Badge>
                  <Badge tone={feeToneMap[detailResident.feeStatus]}>
                    <span
                      className={`status-dot status-dot--${feeToneMap[detailResident.feeStatus]}`}
                    />
                    {t(`invoiceStatus.${detailResident.feeStatus}`)}
                  </Badge>
                </div>

                <div className="drawer-info-card">
                  <div className="drawer-info-row">
                    <span className="drawer-info-label">
                      <Building2 size={14} /> {t('residents.colRoomBed')}
                    </span>
                    <span className="cell-primary tabular-nums">
                      {localizeLabel(detailResident.building, lang)} •{' '}
                      {detailResident.roomCode} ({detailResident.bedCode})
                    </span>
                  </div>
                  <div className="drawer-info-row">
                    <span className="drawer-info-label">
                      <Phone size={14} /> {t('residents.colPhone')}
                    </span>
                    <span className="cell-primary tabular-nums">{detailResident.phone}</span>
                  </div>
                  <div className="drawer-info-row">
                    <span className="drawer-info-label">
                      <Calendar size={14} /> {t('residents.contractTerm')}
                    </span>
                    <span className="cell-primary">
                      {localizeLabel('HK1 2026–2027', lang)}
                    </span>
                  </div>
                  <div className="drawer-info-row">
                    <span className="drawer-info-label">
                      <BedDouble size={14} /> {t('residents.checkInDate')}
                    </span>
                    <span className="cell-primary tabular-nums">01/09/2026</span>
                  </div>
                </div>

                <div className="stack-col" style={{ gap: 10 }}>
                  <span className="class-reps__title">
                    {t('residents.paymentHistory')}
                  </span>
                  {residentInvoices.length === 0 ? (
                    <span className="cell-sub">{t('common.empty')}</span>
                  ) : (
                    residentInvoices.map((inv) => (
                      <div key={inv.id} className="drawer-invoice-row">
                        <div className="stack-col">
                          <span className="cell-primary tabular-nums">
                            {inv.invoiceCode}
                          </span>
                          <span className="cell-sub">
                            {t('billing.fieldPeriod')}: {inv.period}
                          </span>
                        </div>
                        <div className="stack-col" style={{ alignItems: 'flex-end' }}>
                          <span className="cell-primary tabular-nums">
                            {formatVnd(inv.totalAmount)}
                          </span>
                          <Badge tone={feeToneMap[inv.status]} variant="chip">
                            {t(`invoiceStatus.${inv.status}`)}
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="ui-drawer__footer">
                  <Button
                    variant="outline"
                    icon={<ArrowRightLeft size={14} />}
                    onClick={() => {
                      const target = detailResident;
                      setDetailResident(null);
                      handleOpenTransfer(target);
                    }}
                  >
                    {t('residents.actionTransfer')}
                  </Button>
                  {detailResident.feeStatus !== 'paid' && (
                    <Button
                      icon={<CheckCircle2 size={14} />}
                      onClick={() => {
                        handleCollectFeeAction(detailResident);
                        setDetailResident({ ...detailResident, feeStatus: 'paid' });
                      }}
                    >
                      {t('residents.actionCollectFee')}
                    </Button>
                  )}
                </div>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Transfer Room / Bed Modal */}
      <Modal
        open={Boolean(transferResident)}
        title={
          transferResident
            ? `${t('residents.actionTransfer')} — ${transferResident.name}`
            : ''
        }
        onClose={() => setTransferResident(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setTransferResident(null)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="transfer-resident-form">
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form
          id="transfer-resident-form"
          className="form-grid"
          onSubmit={handleConfirmTransfer}
        >
          <div className="settings-grid-2">
            <Select
              id="transfer-building"
              label={t('residents.fieldBuilding')}
              value={transferBuilding}
              onChange={(e) => {
                const nextB = e.target.value;
                setTransferBuilding(nextB);
                const opts = availableRoomOptionsByBuilding[nextB] ?? [];
                if (opts[0]) {
                  setTransferRoom(opts[0].value);
                  setTransferBed(opts[0].nextBed);
                }
              }}
              options={[
                { value: 'Tòa A', label: localizeLabel('Tòa A', lang) },
                { value: 'Tòa B', label: localizeLabel('Tòa B', lang) },
              ]}
            />
            {transferRoomChoices.length > 0 ? (
              <Select
                id="transfer-room"
                label={t('residents.fieldRoom')}
                value={transferRoom}
                onChange={(e) => {
                  const chosen = transferRoomChoices.find((o) => o.value === e.target.value);
                  setTransferRoom(e.target.value);
                  if (chosen) setTransferBed(chosen.nextBed);
                }}
                options={transferRoomChoices}
              />
            ) : (
              <Input
                id="transfer-room"
                label={t('residents.fieldRoom')}
                value={transferRoom}
                onChange={(e) => setTransferRoom(e.target.value)}
                required
              />
            )}
          </div>
          <Input
            id="transfer-bed"
            label={t('residents.fieldBed')}
            value={transferBed}
            onChange={(e) => setTransferBed(e.target.value)}
            required
          />
        </form>
      </Modal>

      {/* Add Resident 2-column Modal with validation + available room/bed picker */}
      <Modal
        open={modalOpen}
        title={t('residents.modalTitle')}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" form="add-resident-form" icon={<UserCheck size={15} />}>
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form id="add-resident-form" className="form-grid" onSubmit={handleSubmitAdd}>
          <div className="settings-grid-2">
            <div className="stack-col">
              <Input
                id="res-name"
                label={t('residents.fieldName')}
                placeholder={t('residents.fieldNamePlaceholder')}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: '' }));
                }}
                required
              />
              {formErrors.name && <span className="field-error">{formErrors.name}</span>}
            </div>

            <div className="stack-col">
              <Input
                id="res-code"
                label={t('residents.fieldCode')}
                placeholder={t('residents.fieldCodePlaceholder')}
                value={studentCode}
                onChange={(e) => {
                  setStudentCode(e.target.value);
                  if (formErrors.studentCode) {
                    setFormErrors((prev) => ({ ...prev, studentCode: '' }));
                  }
                }}
                required
              />
              {formErrors.studentCode && (
                <span className="field-error">{formErrors.studentCode}</span>
              )}
            </div>
          </div>

          <div className="settings-grid-2">
            <div className="stack-col">
              <Input
                id="res-phone"
                label={t('residents.fieldPhone')}
                placeholder={t('residents.fieldPhonePlaceholder')}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (formErrors.phone) setFormErrors((prev) => ({ ...prev, phone: '' }));
                }}
              />
              {formErrors.phone && <span className="field-error">{formErrors.phone}</span>}
            </div>

            <Select
              id="res-building"
              label={t('residents.fieldBuilding')}
              value={building}
              onChange={(e) => handleBuildingChangeInAdd(e.target.value)}
              options={[
                { value: 'Tòa A', label: localizeLabel('Tòa A', lang) },
                { value: 'Tòa B', label: localizeLabel('Tòa B', lang) },
              ]}
            />
          </div>

          <div className="settings-grid-2">
            {addRoomChoices.length > 0 ? (
              <Select
                id="res-room"
                label={t('residents.fieldRoom')}
                value={roomCode}
                onChange={(e) => {
                  const chosen = addRoomChoices.find((o) => o.value === e.target.value);
                  setRoomCode(e.target.value);
                  if (chosen) setBedCode(chosen.nextBed);
                }}
                options={addRoomChoices}
              />
            ) : (
              <Input
                id="res-room"
                label={t('residents.fieldRoom')}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value)}
                required
              />
            )}

            <Input
              id="res-bed"
              label={t('residents.fieldBed')}
              value={bedCode}
              onChange={(e) => setBedCode(e.target.value)}
              required
            />
          </div>
        </form>
      </Modal>
    </>
  );
}
