# SEL LingoLog — Development Guide

Tutorial dev project. Đọc 1 lần, làm tham chiếu sau.

---

## Quick Start

```bash
# Lần đầu clone
bun install

# Chạy cả Web + API
bun run dev

# Chỉ Web (http://localhost:3000)
bun run dev:web

# Chỉ API (http://localhost:3001, Swagger /docs)
bun run dev:api
```

---

## Project Structure

```
sel-lingolog/
├── apps/
│   ├── web/                  ← Next.js 16 (frontend cho user)
│   │   └── src/
│   │       ├── app/          ← routing (page, layout, route handlers)
│   │       ├── components/   ← UI components (tự tạo khi cần)
│   │       ├── hooks/        ← React hooks
│   │       └── lib/          ← utilities, API client
│   ├── api/                  ← Elysia (BE public cho web + mobile)
│   │   └── src/
│   │       ├── index.ts      ← entry, mount plugins, listen :3001
│   │       ├── routes/       ← per-resource Elysia plugins
│   │       └── services/     ← business logic, không biết HTTP
│   └── (mobile/)             ← slot Expo / React Native sau
├── packages/
│   └── schemas/              ← Zod schemas SHARED FE↔BE↔Mobile
│       └── src/index.ts
├── turbo.json                ← task graph
├── biome.json                ← lint + format config
├── tsconfig.base.json        ← TS config base
└── package.json              ← workspace root
```

**Rule of thumb:**

| Code biết về | Đặt ở |
|---|---|
| HTTP, Request/Response, Next.js, React | `apps/<app>/src/` |
| Domain logic, DB calls (không biết HTTP) | `apps/<app>/src/services/` |
| Shape data (Zod), không biết gì khác | `packages/schemas/src/` |
| Cả FE và BE đều cần | `packages/<name>/src/` |

---

## Tech Stack

| Layer | Tool | Version |
|---|---|---|
| Runtime | Bun | 1.3+ |
| Frontend | Next.js + React | 16.2 + 19.2 |
| Backend | Elysia (TypeScript Bun framework) | latest |
| Schema | Zod 4 | latest |
| UI | shadcn/ui (Radix) + Tailwind 4 | — |
| Data fetching | TanStack Query | latest |
| Tables | TanStack Table | latest |
| API client | `@elysiajs/eden` (Treaty, type-safe) | latest |
| Lint + format | Biome 2 | 2.2 |
| Build orchestrator | Turborepo | 2.9 |
| Package manager | Bun workspaces | — |

---

## Daily Workflow

### Mở 2 tab terminal

```bash
# Tab 1: API
bun run dev:api

# Tab 2: Web
bun run dev:web
```

Hoặc 1 lệnh duy nhất (Turbo chạy song song, log gộp):

```bash
bun run dev
```

### Trước khi commit

```bash
bun run lint:fix    # auto-fix Biome
bun run type-check  # tsc --noEmit toàn workspace
bun run build       # smoke test build OK
```

Cache Turbo: lần thứ 2 chạy nếu không đổi gì → `>>> FULL TURBO` (~200ms thay vì vài giây).

---

## Adding Things

### 1. Thêm trang mới (Web)

Tạo `apps/web/src/app/<route>/page.tsx`:

```tsx
// apps/web/src/app/dashboard/page.tsx
export default function DashboardPage() {
  return <div>Dashboard</div>;
}
```

→ Tự động có ở `http://localhost:3000/dashboard`.

Folder convention:
- `[id]/page.tsx` — dynamic segment
- `(group)/page.tsx` — route group, không thành URL
- `_private/` — Next.js bỏ qua
- `loading.tsx`, `error.tsx`, `not-found.tsx` — boundary files

### 2. Thêm shadcn component

```bash
cd apps/web
bunx shadcn@latest add button input form dialog table sonner
```

Component được copy vào `apps/web/src/components/ui/`. Dùng:

```tsx
import { Button } from "@/components/ui/button";
```

### 3. Thêm endpoint API (cho mobile + web cùng dùng)

**B1. Define schema ở `packages/schemas/src/index.ts`:**

```typescript
export const CreateLessonSchema = z.object({
  title: z.string().min(1),
  language: z.enum(["en", "vi", "ja"]),
});
export type CreateLessonInput = z.infer<typeof CreateLessonSchema>;
```

**B2. Service ở `apps/api/src/services/lessons.ts`:**

```typescript
import type { CreateLessonInput } from "@sel/schemas";

export async function createLesson(input: CreateLessonInput) {
  // TODO: db.lessons.create(...)
  return { id: crypto.randomUUID(), ...input };
}

export async function listLessons() {
  return [];
}
```

**B3. Route ở `apps/api/src/routes/lessons.ts`:**

```typescript
import { Elysia } from "elysia";
import { CreateLessonSchema } from "@sel/schemas";
import { createLesson, listLessons } from "@/services/lessons";

export const lessonsRoute = new Elysia({ prefix: "/lessons" })
  .get("/", () => listLessons())
  .post("/", async ({ body }) => {
    const input = CreateLessonSchema.parse(body);
    return createLesson(input);
  });
```

**B4. Mount vào `apps/api/src/index.ts`:**

```typescript
import { lessonsRoute } from "@/routes/lessons";

export const app = new Elysia()
  // ... existing
  .use(lessonsRoute);
```

→ Endpoint `POST /lessons` và `GET /lessons` live ngay.

### 4. Gọi API từ Web (type-safe qua Treaty)

**B1. Tạo client `apps/web/src/lib/api.ts` (1 lần):**

```typescript
import { treaty } from "@elysiajs/eden";
import type { App } from "@sel/api";  // type-only import

export const api = treaty<App>(
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001"
);
```

Thêm vào `apps/web/package.json` devDependencies (chỉ type, không runtime):
```json
"@sel/api": "workspace:*"
```

Rồi `bun install` lại từ root.

**B2. Setup TanStack Query provider (1 lần) ở `apps/web/src/app/providers.tsx`:**

```tsx
"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useState } from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
```

Rồi wrap trong `app/layout.tsx`:
```tsx
import { Providers } from "./providers";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
```

**B3. Dùng trong component:**

```tsx
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function LessonsList() {
  const { data, isLoading } = useQuery({
    queryKey: ["lessons"],
    queryFn: () => api.lessons.get(),
  });

  if (isLoading) return <p>Loading...</p>;
  return <ul>{data?.data?.map(l => <li key={l.id}>{l.title}</li>)}</ul>;
}
```

Mutation:
```tsx
const create = useMutation({
  mutationFn: (input) => api.lessons.post(input),
  onSuccess: () => queryClient.invalidateQueries({ queryKey: ["lessons"] }),
});
```

### 5. Form với Zod + React Hook Form + shadcn

```bash
cd apps/web
bun add react-hook-form @hookform/resolvers
bunx shadcn@latest add form input button
```

```tsx
"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CreateLessonSchema, type CreateLessonInput } from "@sel/schemas";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";

export function LessonForm() {
  const form = useForm<CreateLessonInput>({
    resolver: zodResolver(CreateLessonSchema),
    defaultValues: { title: "", language: "en" },
  });

  const create = useMutation({
    mutationFn: (input: CreateLessonInput) => api.lessons.post(input),
  });

  return (
    <form onSubmit={form.handleSubmit((data) => create.mutate(data))}>
      {/* ... shadcn Form fields ... */}
    </form>
  );
}
```

**Một schema, ba chỗ dùng**: form validation, API validation (qua Elysia route), DB layer types.

---

## Patterns Quan Trọng

### 1. One schema, many uses

```
packages/schemas/src/lessons.ts
       │
       ├─→ apps/web (form validation, types)
       ├─→ apps/api (route input validation, service input types)
       └─→ apps/mobile (form validation, types) [tương lai]
```

→ Đổi schema ở 1 chỗ, cả 3 nơi đồng bộ. End-to-end type safety không cần codegen.

### 2. Khi nào dùng route.ts của Next vs Elysia API

| Scenario | Đặt ở |
|---|---|
| Webhook (Stripe, GitHub...) chỉ web nhận | `apps/web/src/app/api/webhooks/*/route.ts` |
| API mobile + web cùng dùng | `apps/api/src/routes/` (Elysia) |
| Server Component fetch data | Gọi service trực tiếp, không cần endpoint |
| Form mutation đơn giản | Server Action (`'use server'`) trong `apps/web/` |
| Public REST cho third-party | `apps/api/` (Elysia) |

### 3. Service layer is pure

Service trong `apps/api/src/services/` **không biết HTTP**. Lý do:
- Test được bằng Vitest không cần spin Elysia.
- Tái sử dụng được nếu sau này muốn gọi từ CLI / cron / Server Component.
- Đổi transport (REST → tRPC → GraphQL) chỉ thay routes/, service giữ nguyên.

### 4. Aliases per package

| Trong | Alias `@/` map về |
|---|---|
| `apps/web/` | `apps/web/src/` |
| `apps/api/` | `apps/api/src/` |
| Cross-package | Dùng tên package: `@sel/schemas`, `@sel/api` |

---

## Commands Cheat Sheet

```bash
# Dev
bun run dev                              # cả web + api
bun run dev:web                          # chỉ web
bun run dev:api                          # chỉ api

# Build
bun run build                            # cả workspace
bun run build:web
bun run build:api

# Quality
bun run lint                             # check (no fix)
bun run lint:fix                         # auto-fix
bun run format                           # format only
bun run type-check                       # tsc --noEmit toàn workspace

# Cleanup
bun run clean                            # xóa .next, dist, .turbo

# Filter cụ thể
bunx turbo run lint --filter=@sel/api
bunx turbo run build --filter=@sel/web

# Add deps
cd apps/web && bun add <pkg>             # thêm vào @sel/web
cd apps/api && bun add <pkg>             # thêm vào @sel/api
cd packages/schemas && bun add <pkg>     # thêm vào @sel/schemas

# shadcn (luôn cd vào apps/web)
cd apps/web && bunx shadcn@latest add button input

# Turbo cache
bunx turbo run build --dry               # xem task graph
bunx turbo run build --force             # bỏ qua cache
rm -rf .turbo apps/*/.turbo packages/*/.turbo  # nuke cache
```

---

## Troubleshooting

### "Cannot find module" trong VSCode dù file có thật

TypeScript Server stale. `Ctrl+Shift+P` → `TypeScript: Restart TS Server`.

### Turborepo VSCode extension crash

Disable extension. CLI `bunx turbo` vẫn chạy bình thường, autocomplete `turbo.json` qua `$schema` field vẫn hoạt động.

### Bun install xong nhưng `@sel/schemas` không resolve

```bash
rm -rf node_modules apps/*/node_modules packages/*/node_modules bun.lock
bun install
```

### Elysia dev server không reload khi đổi schema

`bun --watch` chỉ watch file trong `apps/api/`, không follow workspace symlinks. Hai cách:
- Restart `bun run dev:api` sau khi đổi schema.
- Hoặc thêm flag `bun --watch --hot src/index.ts`.

### Port đụng nhau

- Web: 3000 (Next.js default)
- API: 3001 (set trong `apps/api/src/index.ts`)
- Đổi: sửa `.listen(3001)` trong API + `NEXT_PUBLIC_API_URL` env.

### Type error sau khi đổi schema package

`@sel/schemas` re-export TS source thẳng → đổi xong reload TS Server là đủ. Không cần build.

---

## Environment Variables

`.env` ở root sel-lingolog/:
```bash
# API
JWT_SECRET=change-me-in-prod

# Web (NEXT_PUBLIC_ = lộ ra browser)
NEXT_PUBLIC_API_URL=http://localhost:3001
```

Per-app override: `apps/web/.env.local`, `apps/api/.env`.

`.env*` đã trong `.gitignore` — không commit.

---

## Deploy

| App | Platform | Lý do |
|---|---|---|
| Web (`@sel/web`) | Vercel / Cloudflare Pages | Next.js native support, edge functions |
| API (`@sel/api`) | Railway / Fly.io / Cloud Run | Bun runtime, persistent process |
| Schemas (`@sel/schemas`) | Không deploy | Build-time dep, đi cùng web/api |

**Vercel cho Web**: trỏ root directory vào `apps/web`, build command `cd ../.. && bun run build:web`.

**Railway cho API**: build command `bun run build:api`, start command `cd apps/api && bun dist/index.js`.

CORS: nhớ thêm domain prod vào `apps/api/src/index.ts` `cors({ origin: [...] })`.

---

## Khi Cần Mở Rộng

| Tình huống | Hành động |
|---|---|
| Thêm DB | `bun add drizzle-orm` ở `apps/api/`, schema ở `packages/db/` (mới) |
| Thêm auth | `@elysiajs/jwt` đã cài, thêm `apps/api/src/lib/auth.ts` |
| Thêm mobile | `apps/mobile/` (Expo). Reuse `@sel/schemas`, gọi API qua `treaty<App>` |
| Cron jobs | Thêm `apps/cron/` riêng, hoặc dùng Elysia route + Vercel Cron / Railway Cron |
| Background jobs | `apps/worker/` riêng, BullMQ + Redis |
| Email | `react-email` package + Resend, đặt template ở `packages/emails/` |
| Tests | `apps/api/test/` cho Elysia (vitest), `apps/web/__tests__/` cho Next |

---

## Resources

- Next.js App Router: https://nextjs.org/docs/app
- Elysia: https://elysiajs.com/
- TanStack Query: https://tanstack.com/query/latest
- Zod 4: https://zod.dev/
- shadcn/ui: https://ui.shadcn.com/
- Turborepo: https://turborepo.com/docs
- Biome: https://biomejs.dev/
- Bun workspaces: https://bun.sh/docs/install/workspaces
