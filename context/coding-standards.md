# Coding Standards

## TypeScript

- Strict mode enabled
- No `any` types — use proper typing or `unknown`
- Define interfaces for props, action results and data models
- Use type inference where obvious, explicit types where helpful

## React

- Functional components only
- Hooks for state and side effects; reusable logic goes in `src/hooks/`
- Keep components focused — one job per component

## Next.js

- Server Components by default; `'use client'` only for interactivity, hooks or browser APIs
- Server Components fetch data directly (Prisma, via `src/lib/`)
- Server Actions (`src/actions/`) for every form and mutation
- API routes only for things Server Actions can't do (today: only Auth.js at `src/app/api/auth`)
- Route protection lives in `src/proxy.ts`; every Server Action re-checks access itself with `src/lib/auth/access.ts` (`requireCompanyAccess`, `requireAdminAccess(permission)`, `requireSuperAdmin`), pages with `requirePageAccess(permission)`
- Multi-company: every query filters by `access.companyId` and every create sets it; a record of another company is answered as "not found". Never take a company id from the browser (the super admin's switcher cookie is read only for the super admin)
- A Server Component can't pass functions to a Client Component: pass the `locale` string and build the translator (`translate`) in the client
- Client Components must never import a `src/lib` module that imports Prisma (it would bundle `@prisma/client` into the browser). Keep pure logic in Prisma-free files (e.g. `revenue.ts`, `editable-record.ts`)

## Performance (every feature must feel instant)

- No server round trip for what the browser already has: filter, sort, search and switch views on the client from the props (e.g. the worker filter in `DashboardPanel`, notes search); keep the choice in the URL with `history.replaceState` if it should survive a reload
- Mutations update the screen first: `useOptimistic` for toggles, pins, ticks and deletes (see `NotesSection`); `useTransition` + a disabled button while an action runs
- Heavy re-renders (charts, long tables) follow a `useDeferredValue` copy of the input so buttons and chips answer at once; `useMemo` derived data that loops over every record
- Server: independent queries in one `Promise.all`; `select` only the fields used; never a query inside a loop (load once, group in memory); every new filter has a matching `@@index` in `prisma/schema.prisma`
- Pages stream: data under `<Suspense>` with a skeleton, so the shell paints first (Partial Prerendering)
- `revalidatePath` only the pages whose data changed
- Client bundles stay small: no new dependency for what a few lines do; heavy client-only pieces (charts) stay in their own components

## Tailwind CSS v4

- **Do not** create `tailwind.config.ts` / `tailwind.config.js` (that's v3)
- Theme and global styles live in `src/app/globals.css` (`@theme`, CSS custom properties)
- Tailwind classes for all styling; no inline styles
- Dark mode first, light mode supported
- Shared UI pieces live in `src/components/ui/` (no component library; SweetAlert2 is the one exception, for popups)

## File Organization

```
src/
  app/                 Pages (App Router); (panel)/ is the signed-in shell
  actions/             Server Actions, one file per feature, tests next to them
  components/[feature]/ComponentName.tsx
    admin/             users, grain-purchases, stock-purchases (shared), product-pricing
    landing/           public landing page sections
    sale-records/      Sale Records table, its cells, record forms
    sales-charts/      charts and the selected-day context
    layout/ ui/ auth/ account/ i18n/
  hooks/               Custom React hooks
  lib/                 Logic and data access
    auth/              password hashing, session/admin guards
    money/             prices, costs, revenue, net profit, seller pay
    i18n/              translations, server locale, error translation
  types/[feature].ts   Shared types
```

## Naming

- Components: PascalCase (`EditButton.tsx`)
- Other files: kebab-case (`seller-pay.ts`)
- Functions: camelCase; constants: SCREAMING_SNAKE_CASE; types/interfaces: PascalCase, no prefix

## Text and Languages

- Every UI string goes through `src/lib/i18n/translations.ts`, in both Spanish (default) and English
- Server Actions return English error messages; the UI shows them in the user's language via `localizeError` (`src/lib/i18n/errors.ts`). Add an `error.*` key for each new message — a test fails otherwise

## Database

- Prisma for all database access (`src/lib/prisma.ts`)
- MongoDB has no Prisma migrations: change `prisma/schema.prisma`, then `npx prisma db push`
- Optional fields or defaults for new fields, so existing documents still read
- Store values that must not change later (e.g. the sale price on a record) on the record itself

## Forms and Errors

- Validate every input with Zod in the Server Action
- `try/catch` in Server Actions; return `ActionState` (`src/types/actions.ts`), and end with `catch (error) { return authErrorState(error); }`
- Shared rules live in `src/lib/validation.ts`: check every id with `objectIdSchema` (or `OBJECT_ID`) before querying, including plain arguments like `deleteX(id)`, and check boolean arguments; show `firstIssue(parsed.error)`
- Forms use `useActionState` + `useSubmitWithoutReset` so fields keep their values when validation fails
- Popups go through `src/lib/alerts.ts` (SweetAlert2): `confirmAlert` before deleting or changing state (never `window.confirm`), `successToast` after every save/delete (`useSuccessToast` for `useActionState` forms), `errorAlert` when a button action fails (`actionErrorAlert` for a Server Action's `result.error`)
- Form validation errors stay inline under the fields; the sale record forms also show them in a popup (`useInvalidFormAlert` for empty/invalid fields, `useErrorAlert` for the action's error)

## Testing

- **Vitest**, Node environment (no DOM)
- Only Server Actions (`src/actions`) and utilities (`src/lib`) are unit tested; verify components in the browser
- Tests sit next to the code as `*.test.ts`
- Mock Prisma at the module boundary (`vi.mock("@/lib/prisma")`)
- `npm test` must pass before committing, along with `npm run lint` and `npm run build`

## Code Quality

- No commented-out code
- No unused imports, variables, files or translation keys
- Keep functions under ~50 lines when possible
