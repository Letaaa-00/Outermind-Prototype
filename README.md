# OuterMind · Desktop version

OuterMind is an interactive design prototype for collecting references, organizing knowledge links, and creating and reviewing prototypes with a simulated AI assistant. The Library and Community run in the browser, and workspace changes are stored locally.

**Import → Phone** opens the bundled mobile capture prototype. When a phone capture includes a web or social post URL, Library displays the source beside the screenshot. The [standalone mobile version](https://github.com/Letaaa-00/Outermind-Prototype-mobile) is available in its own repository.

## Local preview

Run `python3 -m http.server 8000 --directory dist` from the repository root. Open `http://localhost:8000/` for the workspace or `http://localhost:8000/community.html` for the template gallery.

For a two-device demo, run `python3 tools/phone_preview.py --host YOUR_LAN_IP` and open the printed desktop address on the same Wi-Fi as the phone. In **Import → Phone**, scan the QR and save a photo, recording, or screenshot into **OuterMind / Inbox**. Click **Refresh phone inbox** in Library or reload the desktop page to see it. The preview server stores demo entries and thumbnails in its local SQLite database. The printed desktop address also accepts `?view=library` to open directly in Library.

With static hosting alone, the phone preview and desktop can share captures in two tabs of the same browser. Cross-device capture uses the preview server.

## Vercel

Import this GitHub repository into Vercel. Use the repository root (`.`) and set `main` as the production branch. The checked-in configuration serves `dist` directly. The site requires no installation, build command, or environment variables.

Once the Git integration is connected, successful deployments from `main` update the production URL. Other branches get preview deployments.
