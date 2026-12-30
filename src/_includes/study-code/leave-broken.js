function accountStatus(account) {
  const gone = account.deleteAskedAt != null;
  const cancelled = account.cancelledAt != null;
  return {
    state: gone ? 'erased' : 'active',
    premium: !gone && !cancelled,
    nextCharge: gone ? null : account.paidUntil,
    undoUntil: null,
    cancelInStore: false,
  };
}
