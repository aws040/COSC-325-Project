# Naming standard

## The rules

| What | Convention | Examples |
|---|---|---|
| **Folders** | PascalCase | `Features/`, `Components/`, `Lib/`, `CareTeam/`, `HealthHistory/`, `UI/` |
| **Files** | PascalCase. Lowercase suffixes such as `.types`, `.module`, `.test` are fine | `UsePets.ts`, `PetsApi.ts`, `Pet.types.ts`, `Button.module.css`, `Globals.css` |
| **Functions and methods** | camelCase | `usePets`, `listPets`, `getButtonClassName`, `handleReset` |

Other TypeScript habits the code already follows:
- React components are functions, but React requires them to start with a capital letter, so they are PascalCase: `function PetCard() {}`.
- Types, interfaces and classes are PascalCase (`Pet`, `ApiError`). Constants are UPPER_SNAKE_CASE (`ENDPOINTS`, `PET_CATEGORIES`). Variables are camelCase.

Names that tools need exactly as written stay as they are: the top-level folders `src` and `e2e`, and the files `index.ts`, `index.tsx`, `index.html`, `package.json`, `tsconfig.json`, `vite.config.ts` and `vite-env.d.ts`.

## Components

A component gets its own folder named after it. The folder holds the component, its styles, its tests and an `index.ts` barrel. Import the folder, not the file inside it.

```
Components/UI/Button/
  Button.tsx
  Button.module.css
  Button.test.tsx
  index.ts            export { Button } from "./Button";
```

```ts
import { Button } from "@/Components/UI/Button";
```

A component with its own `.module.css` or test file that is not in its own folder gets a **warning** from the checker. Styles shared by several components stay in the folder above them, with a PascalCase name (`PetsPage.module.css`).

## Tests

Tests mirror the source: `UsePets.test.ts` sits in the same folder as `UsePets.ts`. Playwright specs live in `e2e/` and are named like `PetsMessages.spec.ts`.

## Why exact casing matters

Windows and macOS ignore capital letters in file names; Linux, and therefore Docker, does not. An import such as `@/Lib/api/Clients` works on a Windows laptop and fails the build in the container if the folder is really `Api`. Two names that differ only by capitals (`Clients.ts` and `clients.ts`) can also overwrite each other on Windows.

## Checking it

From the project root:

```sh
node Scripts/CheckNaming.mjs
```

It reports:
- **Errors** (the command exits with an error): folder or file names that are not PascalCase, functions or methods that are not camelCase, a component folder without an `index.ts`, a test without its source file next to it, and names that differ only by capital letters.
- **Warnings**: components that have their own styles or tests but are not in their own folder. Add `--strict` to treat warnings as errors.

To run it with `npm run check:naming`, add `"check:naming": "node Scripts/CheckNaming.mjs"` to `scripts` in `package.json`.

It checks `src/`, `e2e/` and `Scripts/`. The Python backend is not covered: it keeps Python's own style (`snake_case` functions).

## Renaming on Windows

Changing only capital letters is invisible to Git on Windows. Do it in two steps, so Git records the change:

```sh
git config core.ignorecase false
git mv src/Lib/Utils/data.ts src/Lib/Utils/Data.tmp
git mv src/Lib/Utils/Data.tmp src/Lib/Utils/Data.ts
```

Then update the imports to match, and run the checker.
