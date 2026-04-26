import { CreateUserSchema } from "@sel/schemas";
import { Elysia } from "elysia";
import { createUser, listUsers } from "@/services/users";

export const usersRoute = new Elysia({ prefix: "/users" })
  .get("/", () => listUsers())
  .post("/", async ({ body }) => {
    const input = CreateUserSchema.parse(body);
    return createUser(input);
  });
