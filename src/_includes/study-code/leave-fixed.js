const GRACE = 7;

function accountStatus(account, now) {
  const { billing, paidUntil, cancelledAt = null, deleteAskedAt = null, erasedAt = null } = account;
  const undoUntil = deleteAskedAt === null ? null : deleteAskedAt + GRACE;
  let state = 'active';
  if (deleteAskedAt !== null) state = now < undoUntil ? 'closing' : 'erasing';
  if (erasedAt !== null && now >= erasedAt) state = 'erased';
  const stopped = cancelledAt !== null || (billing === 'own' && deleteAskedAt !== null);
  return {
    state,
    premium: (state === 'active' || state === 'closing') && now < paidUntil,
    nextCharge: stopped ? null : paidUntil,
    undoUntil: state === 'closing' ? undoUntil : null,
    cancelInStore: billing === 'store' && cancelledAt === null,
  };
}
