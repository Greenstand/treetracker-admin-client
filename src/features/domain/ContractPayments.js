import React, { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Typography,
  List,
  ListItem,
  ListItemText,
} from '@material-ui/core';
import { Alert } from '@material-ui/lab';
import { useDomain, useDomainData } from './DomainContext';
import { domainRequest, errorMessage } from './api';
import { QueryState, Status, dateTime, shortId } from './shared';

function PaymentDetail({ id, organizationId, onClose, onChanged }) {
  const [eventPage, setEventPage] = useState(0);
  const detail = useDomainData(
    '/payments/' + id,
    { organizationId, page: eventPage, size: 25 },
    true,
    true
  );
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [reason, setReason] = useState('');
  const payment = detail.data?.payment;
  const change = async (status) => {
    setBusy(true);
    setError('');
    try {
      await domainRequest('/payments/' + id, {
        method: 'PATCH',
        data: {
          organizationId,
          status,
          expected_status: payment.status,
          reason,
          requestId: crypto.randomUUID(),
        },
      });
      await detail.refetch();
      onChanged();
      setReason('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const upload = async (file) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      if (file.size > 10485760) throw Error('Choose a file up to 10 MB');
      await domainRequest('/payments/' + id + '/evidence', {
        method: 'POST',
        params: { organizationId },
        data: file,
        headers: {
          'Content-Type': file.type,
          'X-File-Name': encodeURIComponent(file.name),
        },
      });
      await detail.refetch();
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const download = async (proof) => {
    setError('');
    try {
      const blob = await domainRequest(
        '/payments/' + id + '/evidence/' + proof.id,
        { params: { organizationId }, responseType: 'blob' }
      );
      const url = URL.createObjectURL(blob),
        link = document.createElement('a');
      link.href = url;
      link.download = proof.filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      await detail.refetch();
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return (
    <Dialog open fullWidth maxWidth="md" onClose={busy ? undefined : onClose}>
      <DialogTitle>Payment record</DialogTitle>
      <DialogContent dividers>
        <QueryState query={detail} />
        {error && <Alert severity="error">{error}</Alert>}
        {payment && (
          <>
            <Status value={payment.status} />
            <Typography>
              {payment.amount} {payment.currency} · {payment.method} ·{' '}
              {payment.provider}
            </Typography>
            <Typography>Reference: {payment.transaction_reference}</Typography>
            <Typography>
              External payment: {dateTime(payment.paid_at)} UTC
            </Typography>
            <Typography>
              Recipient: {payment.recipient_snapshot?.registered_name} ·{' '}
              {payment.recipient_snapshot?.account_reference}
            </Typography>
            <Box my={2}>
              <TextField
                id="payment-status-reason"
                fullWidth
                label="Reason / audit note"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              {(payment.status === 'recorded'
                ? ['confirmed', 'failed', 'voided']
                : payment.status === 'confirmed'
                ? ['reversed']
                : []
              ).map((status) => (
                <Button
                  key={status}
                  disabled={busy || !reason.trim()}
                  onClick={() => change(status)}
                >
                  {status === 'confirmed'
                    ? 'Confirm settlement'
                    : status === 'reversed'
                    ? 'Reverse confirmation'
                    : status === 'failed'
                    ? 'Mark failed'
                    : 'Void record'}
                </Button>
              ))}
            </Box>
            <Typography variant="h6">Proof of payment</Typography>
            <Typography color="textSecondary">
              Optional PDF, PNG or JPEG, up to 10 MB. Uploading proof does not
              confirm settlement.
            </Typography>
            <Button component="label" disabled={busy}>
              Upload proof
              <input
                hidden
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                onChange={(e) => {
                  upload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </Button>
            <List>
              {(detail.data.evidence || []).map((proof) => (
                <ListItem key={proof.id}>
                  <ListItemText
                    primary={proof.filename}
                    secondary={dateTime(proof.uploaded_at) + ' UTC'}
                  />
                  <Button onClick={() => download(proof)}>Download</Button>
                </ListItem>
              ))}
            </List>
            <Typography variant="h6">Audit history (latest first)</Typography>
            <List>
              {(detail.data.events || []).map((event) => (
                <ListItem key={event.id}>
                  <ListItemText
                    primary={
                      (event.event_type === 'status'
                        ? event.status
                        : event.event_type.replace(/_/g, ' ')) +
                      ' · ' +
                      event.reason
                    }
                    secondary={
                      dateTime(event.created_at) +
                      ' UTC · ' +
                      shortId(event.actor_id)
                    }
                  />
                </ListItem>
              ))}
            </List>
            <Button
              disabled={!eventPage || detail.isFetching}
              onClick={() => setEventPage((page) => page - 1)}
            >
              Previous events
            </Button>
            <Button
              disabled={!detail.data.eventsHasNext || detail.isFetching}
              onClick={() => setEventPage((page) => page + 1)}
            >
              Next events
            </Button>
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function ContractPayments({ contract }) {
  const domain = useDomain(),
    organizationId = contract.organization_id;
  const [selected, setSelected] = useState(null),
    [paymentPage, setPaymentPage] = useState(0),
    [earning, setEarning] = useState(''),
    [form, setForm] = useState({ method: 'mobile_money' }),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const liabilities = useDomainData(
    '/payments/liabilities',
    { organizationId, contractId: contract.id },
    domain.canManageBilling,
    true
  );
  const payments = useDomainData(
    '/payments',
    { organizationId, contractId: contract.id, page: paymentPage, size: 25 },
    domain.canManageBilling,
    true
  );
  if (!domain.canManageBilling) return null;
  const chosen = liabilities.data?.rows.find((row) => row.id === earning);
  const set = (name, value) =>
    setForm((current) => ({ ...current, [name]: value }));
  const refresh = () => {
    liabilities.refetch();
    payments.refetch();
  };
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await domainRequest('/payments', {
        method: 'POST',
        data: {
          ...form,
          organizationId,
          currency: chosen.currency,
          amount: form.amount,
          allocations: [{ earnings_id: chosen.id, amount: form.amount }],
          paid_at: new Date(form.paid_at).toISOString(),
          requestId: crypto.randomUUID(),
        },
      });
      setSelected(result.id);
      setPaymentPage(0);
      setEarning('');
      setForm({ method: 'mobile_money' });
      refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Box my={3}>
      <Typography variant="h6">Payments and settlement</Typography>
      <Typography color="textSecondary">
        Record money sent outside this application. Nothing here sends money.
        Capture quota and payment settlement are separate.
      </Typography>
      <QueryState query={liabilities} />
      <QueryState query={payments} />
      {error && <Alert severity="error">{error}</Alert>}
      {!!liabilities.data?.rows.length &&
        liabilities.data.rows.every((row) =>
          /^0(?:\.0+)?$/.test(row.outstanding)
        ) && (
          <Alert severity="success">
            Currently recorded earnings are settled. This does not calculate
            future earnings or close the contract.
          </Alert>
        )}
      {!liabilities.isFetching &&
        liabilities.data &&
        !liabilities.data.rows.length && (
          <Alert severity="info">
            No calculated earnings are linked to this contract yet. Capture
            allocation alone does not create a payable liability.
          </Alert>
        )}
      <List>
        {(liabilities.data?.rows || []).map((row) => (
          <ListItem key={row.id}>
            <ListItemText
              primary={
                row.outstanding +
                ' ' +
                row.currency +
                ' outstanding · ' +
                row.confirmed +
                ' confirmed · ' +
                row.available +
                ' available'
              }
              secondary={
                'Earning ' +
                shortId(row.id) +
                (row.recipient_linked
                  ? ''
                  : ' · Recipient identity needs reconciliation')
              }
            />
          </ListItem>
        ))}
      </List>
      {!!liabilities.data?.rows.length && (
        <Box my={2}>
          <TextField
            select
            id="payment-earning-selector"
            fullWidth
            label="Earning to settle"
            value={earning}
            onChange={(e) => {
              const row = liabilities.data.rows.find(
                (r) => r.id === e.target.value
              );
              setEarning(row.id);
              set('amount', row.available);
            }}
          >
            {liabilities.data.rows
              .filter(
                (row) => row.recipient_linked && Number(row.available) > 0
              )
              .map((row) => (
                <MenuItem key={row.id} value={row.id}>
                  {shortId(row.id)} · {row.available} {row.currency} available
                </MenuItem>
              ))}
          </TextField>
          {chosen && (
            <>
              <TextField
                id="payment-record-amount"
                fullWidth
                label={'Amount (' + chosen.currency + ')'}
                value={form.amount || ''}
                onChange={(e) => set('amount', e.target.value)}
              />
              <TextField
                select
                id="payment-method"
                fullWidth
                label="Payment method"
                value={form.method}
                onChange={(e) => set('method', e.target.value)}
              >
                {[
                  ['mobile_money', 'Mobile money'],
                  ['bank_transfer', 'Bank transfer'],
                  ['cash', 'Cash'],
                  ['wallet', 'Wallet'],
                ].map(([value, label]) => (
                  <MenuItem key={value} value={value}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
              {[
                ['provider', 'Provider / bank'],
                ['transaction_reference', 'Transaction / receipt reference'],
                ['registered_name', 'Registered recipient name'],
                ['account_reference', 'Recipient account / phone'],
                ['reason', 'Reason / audit note'],
              ].map(([name, label]) => (
                <TextField
                  key={name}
                  id={'payment-record-' + name}
                  fullWidth
                  label={label}
                  value={form[name] || ''}
                  onChange={(e) => set(name, e.target.value)}
                />
              ))}
              <TextField
                fullWidth
                type="datetime-local"
                id="payment-paid-at"
                label="External payment date"
                InputLabelProps={{ shrink: true }}
                value={form.paid_at || ''}
                onChange={(e) => set('paid_at', e.target.value)}
              />
              <Button
                disabled={
                  busy ||
                  ![
                    'amount',
                    'provider',
                    'transaction_reference',
                    'registered_name',
                    'account_reference',
                    'reason',
                    'paid_at',
                  ].every((name) => form[name]?.trim())
                }
                onClick={save}
              >
                Record manual payment
              </Button>
            </>
          )}
        </Box>
      )}
      <Button disabled={busy} onClick={refresh}>
        Refresh payments
      </Button>
      <List>
        {(payments.data?.rows || []).map((payment) => (
          <ListItem key={payment.id}>
            <ListItemText
              primary={
                payment.amount + ' ' + payment.currency + ' · ' + payment.status
              }
              secondary={
                payment.provider +
                ' · ' +
                payment.transaction_reference +
                ' · ' +
                payment.evidence_count +
                ' proof files'
              }
            />
            <Button onClick={() => setSelected(payment.id)}>View ledger</Button>
          </ListItem>
        ))}
      </List>
      <Button
        disabled={!paymentPage || payments.isFetching}
        onClick={() => setPaymentPage((page) => page - 1)}
      >
        Previous payments
      </Button>
      <Button
        disabled={!payments.data?.hasNext || payments.isFetching}
        onClick={() => setPaymentPage((page) => page + 1)}
      >
        Next payments
      </Button>
      {selected && (
        <PaymentDetail
          id={selected}
          organizationId={organizationId}
          onClose={() => setSelected(null)}
          onChanged={refresh}
        />
      )}
    </Box>
  );
}
