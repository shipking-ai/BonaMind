import { useEffect, useState } from 'react';
import { getSchoologyStatus } from '../services/integrations/schoology';

/**
 * Whether to offer Schoology in Settings. False until the server has its
 * Schoology keys, so the row stays hidden rather than leading to a dead end.
 */
export function useSchoologyAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let live = true;
    getSchoologyStatus()
      .then((status) => { if (live) setAvailable(status.available); })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  return available;
}
