import { cors } from "@elysiajs/cors";
import { jwt } from "@elysiajs/jwt";
import { swagger } from "@elysiajs/swagger";
import { Elysia } from "elysia";
import { usersRoute } from "@/routes/users";

export const app = new Elysia()
  .use(
    cors({
      origin: ["http://localhost:3000", "https://yourdomain.com"],
      credentials: true,
    }),
  )
  .use(swagger({ path: "/docs" }))
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET ?? "dev-secret-change-me",
    }),
  )
  .get("/health", () => ({ ok: true }))
  .use(usersRoute)
  .listen(3001);

console.log(`Elysia API: http://localhost:${app.server?.port}`);

export type App = typeof app;
