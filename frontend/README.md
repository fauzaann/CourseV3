# LearnHub frontend

The React/Vite application replaces the previous static HTML frontend. It uses
the Spring Boot API and can be run in either development or production mode.

## Source structure

- `src/components/` contains reusable UI components.
- `src/context/` contains shared React context, including authentication state.
- `src/layouts/` contains page layouts.
- `src/lib/` contains API access and shared utilities.
- `src/pages/` contains the landing, authentication, and dashboard pages.
- `src/main.jsx` mounts the React application. Vite still requires the root
  `index.html` as its HTML entry document.

## Development

```sh
cd frontend
npm install
npm run dev
```

Vite serves the frontend on port 5173 and proxies `/api` requests to
`http://localhost:8080`.

## Production

```sh
cd frontend
npm run build
```

The build is written to `src/main/resources/static`, where Spring Boot serves
the React application and its generated assets.
