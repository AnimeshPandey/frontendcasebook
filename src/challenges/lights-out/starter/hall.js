export const rows = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export const perRow = 12;
// Seats 1 to 4, 5 to 8 and 9 to 12 are blocks, with an aisle after seats 4 and 8.
export const aisles = [4, 8];
export const pence = (row) => (row >= 'G' ? 1150 : 850);
export const sold = new Set(['A1', 'A2', 'C3', 'C4', 'C9', 'D5', 'D6', 'D7', 'E10', 'F1', 'H12']);
export const MAX = 6;
