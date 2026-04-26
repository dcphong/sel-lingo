import type { CreateUserInput } from "@sel/schemas";

export async function listUsers() {
  return [];
}

export async function createUser(input: CreateUserInput) {
  return { id: crypto.randomUUID(), ...input };
}
