# Voisin

The notice board for your street. Ask a neighbor for a hand, or offer yours.

Built for the Plus Mobile Hackathon.

**Live demo:** https://voisin-sooty.vercel.app

## What it does

- **Join in ten seconds.** A first name and a street. No account, no password.
- **One board, two colors.** Yellow notes ask for help, green notes offer it.
- **Step in with one tap.** "I can help" tells the author you are in.
- **Agree on the details.** A short reply thread sits under every note.
- **Close the loop.** The author marks the note as done and helpers receive a thank-you.
- **For everybody.** English and French, a large-text setting, a typeface designed
  for low-vision readers, large touch targets, full keyboard and screen-reader support.

## Run it

There is no build step. Open `index.html` through any static server, for example:

```
npx serve .
```

## Deploy it

Import the repository in Vercel or Netlify. Framework preset: **Other**. No build
command, output directory is the repository root.

## How it is built

| File | Role |
| --- | --- |
| `index.html` | Page shell |
| `styles.css` | Design system and layout, mobile first |
| `i18n.js` | English and French interface text |
| `config.js` | Shared board settings (empty = device-only demo) |
| `store.js` | Data layer: local storage or Supabase |
| `supabase/schema.sql` | Database tables, rules and sample data |
| `app.js` | Views, hash routing, actions |

Plain HTML, CSS and JavaScript. No framework and no dependencies, so the app loads
fast on a slow connection and an old phone.

## Shared board (optional)

Out of the box, notes stay on the device, pre-filled with sample neighbors. To give
every phone the same board:

1. Create a free project on [Supabase](https://supabase.com).
2. Open **SQL Editor**, paste `supabase/schema.sql` and run it.
3. In **Project Settings > API**, copy the project URL and the public key
   (named `anon` or `publishable`). Never use the `service_role` / secret key.
4. Paste both values in `config.js` and redeploy.

The app keeps an in-memory copy of the board, applies your changes at once, sends
them to Supabase over its REST API, and checks for neighbors' changes every few seconds.

## Known limits

- The shared board is an open demo. There are no accounts, so anyone with the link
  can post, reply and remove notes. A real deployment would need sign-in and
  per-author rules.
- No push notifications yet: the board refreshes while it is open.

## License

MIT. See [LICENSE](LICENSE).
