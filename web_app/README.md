# Royal Pad Print: web app

The website version of the Android app in `mobile_app`: search customers, view their logos and plates, add imprints and edit them. It works on Android, iPhone and computers. It uses the same Supabase database and logins, and it doesn't depend on `web_interface`.

## Run it on your computer

1. Copy `.env.example` to `.env.local` and fill in the Supabase address and publishable key.
2. Run `npm install` (first time only), then `npm run dev`.
3. Open the address it shows, usually http://localhost:5173.

To try it on a phone on the same Wi-Fi, use `npm run dev -- --host` and open the "Network" address. Saving imprints needs `https`, so test saving on the computer or on the published site.

## Publish it

1. `npm run build` creates a `dist` folder with the finished site.
2. Upload `dist` to a web host with `https`, or connect the GitHub repository to one:
   - root folder: `web_app`
   - build command: `npm run build`
   - output folder: `dist`
   - environment variables: the two in `.env.example`

## Put it on a phone's home screen

- **iPhone:** open the site in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open the site in Chrome, tap the ⋮ menu, then **Add to Home screen**.

## Where things are

| Folder | What's in it |
|---|---|
| `src/pages` | One file per screen |
| `src/components` | Parts the screens share |
| `src/data` | Reading from and saving to Supabase, and shrinking photos |

The saving rules in `src/data/logos.js` are the same as in the Android app's `SaveCustomer.kt`. If a rule changes, change both.
