# OuterMind

OuterMind is an interactive design prototype for collecting references, organizing knowledge links, and creating and reviewing prototypes with a simulated AI assistant. The Library and Community run in the browser, and workspace changes are stored locally.

## Local preview

Run `python3 -m http.server 8000 --directory dist` from the repository root. Open `http://localhost:8000/` for the workspace or `http://localhost:8000/community.html` for the template gallery.

## Vercel

Import this GitHub repository into Vercel. Use the repository root (`.`) and set `main` as the production branch. The checked-in configuration serves `dist` directly. The site requires no installation, build command, or environment variables.

Once the Git integration is connected, successful deployments from `main` update the production URL. Other branches get preview deployments.
