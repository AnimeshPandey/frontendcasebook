// Given. Facts about each tool, from the app, not the agent.
export const tools = {
  send_email: { label: 'Send an email', undo: null },
  refund: { label: 'Refund money', undo: null },
  add_note: { label: 'Add a note to the sailing', undo: 600 },
};

export const pounds = (pence) => '£' + (pence / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 });
