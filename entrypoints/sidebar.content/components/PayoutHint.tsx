import { useEffect, type ReactNode } from 'react';
import type { PayoutRun } from '../../lib/groupCards/payoutChart';
import { hidePayoutTip, leavePayoutTip, showPayoutTip } from '../payoutTip';

/** A reward that shows its payout graph on hover. Turn `focusable` off inside a button. */
export function PayoutHint({ runs, focusable = true, className = '', children }: {
  runs: PayoutRun[];
  focusable?: boolean;
  className?: string;
  children: ReactNode;
}) {
  useEffect(() => hidePayoutTip, []);
  if (!runs.length) return <span className={className}>{children}</span>;
  return (
    <span
      tabIndex={focusable ? 0 : undefined}
      onMouseEnter={event => showPayoutTip(event.currentTarget, runs)}
      onMouseLeave={leavePayoutTip}
      onFocus={event => showPayoutTip(event.currentTarget, runs)}
      onBlur={leavePayoutTip}
      className={`cursor-help rounded underline decoration-dotted decoration-white/40 underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 ${className}`}
    >
      {children}
    </span>
  );
}
