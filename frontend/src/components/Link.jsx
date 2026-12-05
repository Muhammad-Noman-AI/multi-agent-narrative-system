import { useCallback } from 'react';
import { navigate } from '../lib/router';

// <a> that navigates client-side but stays a real link (middle-click, copy link).
export default function Link({ to, className, children, onClick, ...rest }) {
  const handle = useCallback((e) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  }, [to, onClick]);
  return <a href={to} className={className} onClick={handle} {...rest}>{children}</a>;
}
