// Stands in for another site. It counts every request a page sends to it.
// GET /hits returns the count. POST /reset sets it to zero.
let hits = 0;

Bun.serve({
  hostname: "127.0.0.1",
  port: 4399,
  fetch(request) {
    const { pathname } = new URL(request.url);
    if (pathname === "/hits") return new Response(String(hits));
    if (pathname === "/reset") {
      hits = 0;
      return new Response("ok");
    }
    hits += 1;
    return new Response("", { headers: { "Access-Control-Allow-Origin": "*" } });
  },
});
