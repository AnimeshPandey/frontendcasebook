import { useEffect, useState } from 'react';
import { watchClipped } from './index.js';

export function useIsClipped() {
  const [el, setEl] = useState(null);
  const [clipped, setClipped] = useState(false);
  useEffect(() => (el ? watchClipped(el, setClipped) : setClipped(false)), [el]);
  return [setEl, clipped];
}
