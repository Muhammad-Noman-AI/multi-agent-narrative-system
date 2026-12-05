import Link from '../components/Link';

export default function Logo({ to = '/' }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 font-display font-extrabold tracking-tight text-bone">
      <img src="/brand/icon-192.png" alt="" width="26" height="26" className="size-[26px] rounded-md" />
      <span className="whitespace-nowrap text-[0.95rem] sm:text-base">Unscripted</span>
    </Link>
  );
}
