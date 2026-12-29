// Which steps of a lesson have been done. A step is also marked when it is done again on a later day,
// because getting it right an hour after reading it shows little.
export const STEPS = ['predict', 'trace', 'order', 'write', 'twist'];
export const NAMES = { predict: 'predict', trace: 'trace', order: 'order', write: 'write', twist: 'variation' };

// `fresh` is false when the answer was already on the screen, such as code kept from an earlier day.
export function afterStep(record, day, fresh = true) {
  if (!record?.first) return { first: day };
  if (record.later || day <= record.first || !fresh) return record;
  return { ...record, later: day };
}

export function summary(lesson) {
  const steps = lesson?.steps ?? {};
  // A function written before steps were recorded left only its review dates. The second problem
  // moves the same dates, so once it has been solved they say nothing about the first one.
  const written = steps.again ? 0 : lesson?.review?.times ?? 0;
  const done = STEPS.filter((step) => steps[step]?.first || (step === 'write' && written > 0));
  const later = STEPS.filter((step) => steps[step]?.later || (step === 'write' && written > 1));
  return { done: done.map((step) => NAMES[step]), later: later.map((step) => NAMES[step]) };
}
