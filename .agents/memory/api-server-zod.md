---
name: API Server Zod Import
description: How to import Zod in api-server routes — esbuild can't resolve zod/v4 subpath
---

Use `import { z } from "zod"` in api-server routes, NOT `import { z } from "zod/v4"`.

esbuild (which bundles the api-server) cannot resolve the `zod/v4` subpath export.

**Why:** The api-server uses esbuild for bundling. Subpath exports like `zod/v4` are not resolved correctly by esbuild unless the package explicitly declares them in its `exports` field in a way esbuild understands. `zod` itself works fine.

**How to apply:** 
1. In any new api-server route file, use `import { z } from "zod"` 
2. Ensure `zod: "catalog:"` is in `artifacts/api-server/package.json` dependencies (it was added)
3. Run `pnpm install` after adding the dependency
