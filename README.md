# OuterMind

Static prototype (vanilla HTML/CSS/JS, no build step) of OuterMind Studio: onboarding, workspace, library canvas, create/organize/maintain views, and a community page. A few small serverless routes in `api/` handle the real Pinterest and Notion imports.

## Run locally

    python3 serve.py

Then open http://localhost:8000. `/` is the desktop; click OuterMind in the dock to open the app with the welcome. The app on its own is `/app.html`. `serve.py` turns off browser caching so edits always show on refresh.

To try Pinterest and Notion imports locally, run the Node server instead, which also runs the `api/` routes the way Vercel does:

    node tools/dev-server.mjs 3000

For the two-device phone demo, run `python3 tools/phone_preview.py --host YOUR_LAN_IP`, open the printed desktop address on the same Wi-Fi as the phone, and go to Import → Phone.

## What's in it

- **Desktop start and welcome.** `/` shows the desktop. Opening OuterMind goes to a three-step welcome: Sign in, How OuterMind works (a looping animation, `how-it-works.html`), and Bring in your saves. The welcome shows once on a direct visit, and every time from the desktop. Files: `desktop-launch.js`, `welcome.js`, `welcome.css`.
- **Real imports.** Pinterest (a profile or board link, or an account with boards) and Notion (shared pages, with their images) sit under Connected sources on the Import page. Sources you keep in sync are checked each time the app opens. Files: `sources.js`, `api/`.
- **Details page.** How a reference reads to you, row by row: colour, mood, composition, light, texture, subject. Cross out what's wrong, add what's missing, or sample a part of the image. Each change is saved as a "look", so you can see how your reading changed. Also: written and voice notes, a cultural note (the team's audience readings), and "It feels like" from your library. Files: `details.js`, `details.css`, `traits-data.js` (traits for the sample references).
- **Styles.** A collection next to Skills. A skill is how to make something; a style is what it should look like. Each style is built from references and their traits (palette, keep, avoid) and downloads as a Markdown file an agent reads. File: `styles.js`.
- **Phone capture** (from the team repo): Import → Phone shows a QR code for the bundled `mobile-capture/` page.

## Deploy on Vercel

Import the repository with the root directory as `.` and no build command. The files in `api/` become serverless functions. Add environment variables for the sources you want, under Project → Settings → Environment Variables, then redeploy. Public Pinterest links need nothing.

**Notion, just your workspace (fastest).** Create an internal integration at notion.so/my-integrations with "Read content", put its secret in `NOTION_TOKEN`, then in Notion open each page you want and add the integration under ••• → Connections.

**Notion, anyone's workspace.** Create a public integration, set its redirect URI to `https://<your-domain>/api/notion-callback`, and put the client ID and secret in `NOTION_CLIENT_ID` and `NOTION_CLIENT_SECRET`.

**Pinterest account sign-in (optional).** Create an app at developers.pinterest.com (Pinterest reviews new apps), set the redirect URI to `https://<your-domain>/api/pinterest-callback`, and put the app ID and secret in `PINTEREST_APP_ID` and `PINTEREST_APP_SECRET`.

## Structure

- `index.html` (desktop), `app.html` (the app), `community.html`, `how-it-works.html`: entry pages
- `*.css`, `*.js`: styles and scripts per view
- `api/`: serverless routes for Pinterest, Notion and image reading
- `mobile-capture/`: the phone capture page
- `onboarding-assets/`, `library-assets/`, `outermind.png`: images

## Credits

Sidebar icons are from [Lucide](https://lucide.dev) (ISC license).
