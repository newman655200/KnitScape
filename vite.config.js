import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: { rollupOptions: { input: { editor: "index.html" } } },
  server: { watch: { ignored: ["**/Projects/**", "**/Yarns/**"] } },
  plugins: [{
    name: "knitscape-local-service",
    apply: "serve",
    configureServer(server) {
      let service;
      server.middlewares.use((req, res, next) => {
        let pathname;
        try { pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname).replaceAll("\\", "/"); }
        catch { return next(); }
        if (/^\/(Projects|Yarns)(?:\/|$)/i.test(pathname) || /^\/@fs\/.*\/(Projects|Yarns)(?:\/|$)/i.test(pathname)) {
          res.writeHead(404); res.end(); return;
        }
        if (!pathname.startsWith("/api/")) return next();
        service ??= import("./tools/local-service/service.mjs").then(({ createLocalService }) =>
          createLocalService({ repositoryRoot: server.config.root, httpServer: server.httpServer }))
          .catch(error => { service = undefined; throw error; });
        service.then(value => value.handle(req, res, next)).catch(error => {
          console.error(error); res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Local service could not start." } }));
        });
      });
    },
  }],
});
