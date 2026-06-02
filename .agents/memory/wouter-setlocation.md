---
name: Wouter setLocation in render
description: Never call setLocation directly during React component render — causes setState-in-render error
---

`setLocation()` from wouter must be called inside `useEffect`, not directly in the component body during render.

**Why:** Calling `setLocation()` directly during render triggers React's "Cannot update a component while rendering a different component" error. This is a React rule — side effects (including navigation) must happen in effects, not during render.

**How to apply:**
```tsx
// Wrong — causes React error:
if (user) { setLocation("/dashboard"); return null; }

// Correct:
useEffect(() => {
  if (user) setLocation("/dashboard");
}, [user, setLocation]);
```

This applies anywhere in the app where a logged-in user should be redirected (e.g., LoginPage redirecting authenticated users).
