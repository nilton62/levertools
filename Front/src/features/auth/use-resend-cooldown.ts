import { useCallback, useEffect, useState } from "react";

export function useResendCooldown(initialSeconds = 0) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.floor(initialSeconds)),
  );

  useEffect(() => {
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => {
      setRemaining((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  const start = useCallback((seconds = 60) => {
    setRemaining(Math.max(0, Math.floor(seconds)));
  }, []);

  return { remaining, start };
}
