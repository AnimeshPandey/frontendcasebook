import tape from 'casebook-tape';
import { createAgent } from '@frontendcasebook/agent-tape';

const book = tape.agent ?? {};

export const { start, reconnect, resume, send } = createAgent(book, {
  variant: () => window.__casebookFrame?.cfg?.variant ?? book.variant,
  log: (window.__casebookAgent ??= []),
});
