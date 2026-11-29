# LearnHub frontend

The React/Vite application replaces the previous static HTML frontend. It uses
the Spring Boot API and can be run in either development or production mode.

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
