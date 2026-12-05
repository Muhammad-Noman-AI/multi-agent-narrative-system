import { useRoute } from './lib/router';
import Landing from './pages/Landing.jsx';
import Player from './pages/Player.jsx';
import Compare from './pages/Compare.jsx';
import Book from './pages/Book.jsx';
import Create from './pages/Create.jsx';

// The public site: home, player, story book, compare and write-your-own, with client-side routing.
// The Studio, the super-admin panel and the audience page are separate entries in main.jsx.
export default function Site() {
  const { path, params } = useRoute();
  if (path === '/studio' || path === '/admin') { window.location.reload(); return null; }
  if (path === '/play') return <Player key={`${params.scenario ?? ''}:${params.run ?? ''}`} params={params} />;
  if (path === '/compare') return <Compare params={params} />;
  if (path === '/create') return <Create params={params} />;
  if (path === '/book') return <Book params={params} />;
  return <Landing />;
}
