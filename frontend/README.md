# Unscripted: frontend

The React app for [Unscripted](../README.md): the public site, the story player, Kirdaar Studio (`/studio`), the super-admin (`/admin`) and the audience page (`/live/<code>`).

**Stack:** React 19, Vite 7, Tailwind CSS 4, framer-motion. Pages are lazy-loaded chunks; there is no router library (`src/main.jsx` picks the entry from the URL path).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173, expects the API on http://localhost:8080
npm run build    # production build in dist/
npm run lint
```

`VITE_API_URL` sets the API address. In production the app is served from the same origin as the API, so it is left empty (see `deploy/`).

## Layout

| Path | What is in it |
|---|---|
| `src/Site.jsx`, `src/pages/` | The public site: landing, player, story book, compare, create |
| `src/components/` | Shared and page components (landing, player, UI) |
| `src/admin/` | Kirdaar Studio and the super-admin |
| `src/live/` | The live-audience screens (join page and crowd panel) |
| `src/hooks/`, `src/lib/` | Story stream, scenarios, text-to-speech, API helpers |
| `src/i18n/` | Website text in English, Roman Urdu and Hindi |
| `public/` | Brand files, character art (`landing/`) and scenario backgrounds (`background/`) |
