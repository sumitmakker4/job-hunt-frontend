# Job Hunt: frontend

The web app for Job Hunt, a self-hosted job search dashboard for any kind of job, anywhere in the world. Search job boards and company career
sites for the roles you want in several cities at once, see the **big companies first**, check how well each job
matches your resume, and download a resume tailored to each job, in your own resume's layout.

Free and open source (MIT). It has two parts, each in its own repo:

| Repo | What | Local address |
|---|---|---|
| [job-hunt-backend](https://github.com/sumitmakker4/job-hunt-backend) | Python API (FastAPI) + Postgres | http://localhost:8010 |
| [job-hunt-frontend](https://github.com/sumitmakker4/job-hunt-frontend) | React app (Vite) | http://localhost:5180 |

See the [backend repo](https://github.com/sumitmakker4/job-hunt-backend) for the full feature list, accounts and API keys.

## Quick start (Docker)

Start the [backend](https://github.com/sumitmakker4/job-hunt-backend) first (it runs on port 8010), then:

```bash
git clone https://github.com/sumitmakker4/job-hunt-frontend.git
cd job-hunt-frontend
docker compose up                 # http://localhost:5180
```

Code changes show up instantly. Log in with an account made on the backend (`python -m app.manage create-user`).

### Without Docker

Node.js 20+.

```bash
npm install
npm run dev                       # http://localhost:5180
```

## Which backend it talks to

The app calls `/api/...`, and that's forwarded to the backend set in **`API_PROXY_TARGET`**:

| Where | How to set it | Default |
|---|---|---|
| `npm run dev` | shell, or `.env.local` (copy `.env.example`) | `http://localhost:8010` |
| `docker compose up` (dev) | `docker-compose.yml` | the backend on this machine, port 8010 |
| Production Docker image | `-e API_PROXY_TARGET=...` | required |

## Deploy

### Render (free static site)

Deploy the [backend](https://github.com/sumitmakker4/job-hunt-backend) first and copy its address (e.g.
`https://my-job-hunt-api.onrender.com`). Then on Render, **New + → Static Site** → pick this repo:

| Field | Value |
|---|---|
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |

When it's created, open the site's **Redirects/Rewrites** settings and add these two rules, in this order:

| Source | Destination | Action |
|---|---|---|
| `/api/*` | `https://<your-backend>.onrender.com/api/*` | Rewrite |
| `/*` | `/index.html` | Rewrite |

The destination must end in `/api/*`. (Using **New + → Blueprint** instead? Put your backend's address in
`render.yaml` first.) The static site never sleeps.

### Your own server

The `Dockerfile` builds the app and serves it with nginx, which forwards `/api` to the backend:

```bash
docker build -t job-hunt-web .
docker run -d -p 80:80 -e API_PROXY_TARGET=https://your-backend.example.com job-hunt-web
```

## Development

React 19 + Vite + Tailwind CSS, plain JavaScript.

| What | Where |
|---|---|
| Pages and layout | `src/App.jsx`, `src/components/` |
| Find jobs dialog | `src/components/SearchDialog.jsx` |
| Filters and sorting | `src/lib/filters.js`, `src/components/FiltersPanel.jsx` |
| API calls | `src/api.js` |

Run `npm run build` before committing to catch build errors.

## License

[MIT](LICENSE)
