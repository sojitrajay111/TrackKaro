# TrackKaro Website: UI/UX Refresh Plan

> **Scope: `trackkaro-website/` only** (the Next.js website and web dashboard). The mobile app (`TrackKaro/`) and the backend (`TrackKaro-backend/`) are **not** part of this plan and won't be touched. All file paths below are inside `trackkaro-website/src/`.

**Goal:** give the website dashboard the calm, warm, premium feel of the Tendly demo (`demo.codeandchill.store/tendly`): a dark-green sidebar on a soft cream page, soft cards, round pills, a collapsible icon rail, a floating mobile tab bar and smooth motion. Apply it to our existing pages, forms and modals.

**Ground rule:** this is a **visual-only** update. Data, API calls, Redux/RTK Query, routes, form fields, validation, offline sync, notifications and every existing feature stay exactly as they are. Each step changes styling and markup around the logic, never the logic itself.

**Licensing:** Tendly is a paid template (all rights reserved). We take inspiration from its look and rebuild everything ourselves in TrackKaro's own design tokens. We copy none of its code, CSS, fonts, illustrations or text.

---

## Progress

**20 Nov 2026: Phases 1 and 2 done** (type check, lint and production build pass; not yet checked by eye in a browser).
- New warm cream page and card colours (light), card shadow, easing and duration tokens (`globals.css`).
- Every `shadow-xs` card now gets the soft long card shadow.
- Sidebar is deep green in light and dark (it already had the collapsible rail and sliding pill).
- Page blocks rise in with a short stagger; cards lift on hover; buttons press; all off with reduced motion.
- Floating mobile tab bar (Home, Expenses, Khata, Calendar, More → full menu); bottom toasts moved above it.
- Top bar shows "₹… left this month" (or "spent this month" without budgets) on wide screens.

**20 Nov 2026: Phase 3 done** (type check, lint and build pass).
- `components/ui/count-up.tsx`: KPI figures in every `StatTile` count up on first show and ease to new values when data changes (server-rendered text is the final value, so no hydration mismatch; off with reduced motion).
- Ticked checkboxes pop. Segmented controls already had a sliding selected pill; switches already slide.

**20 Nov 2026: Phase 4, Overview done** (type check, lint and build pass).
- New KPI row under the greeting: Balance, Spent this month, Income this month, Khata (to receive, with "you owe" note). Figures count up.
- Budget rows use theme pills and colours (no more hard-coded hex), and bars grow in.

**29 Dec 2026: status check.** No website commits since 3 Dec, so the phases above are still the latest work.

**Next:** Phase 4 — Expenses, then Calendar, Khata, Groups, Budgets, Bills/Subscriptions/Tasks, Deals, Assistant, Settings.

## 1. What we're taking from Tendly

Studied from its stylesheet and the saved Journal page (`trackkaro-website/UI_Reference.html`).

| Trait | Tendly | For TrackKaro |
|---|---|---|
| **Page & cards** | Warm cream page (`#fffbf8`), slightly darker cream cards, three card tints | Same idea with a light green-tinted cream, keeping emerald as the brand colour |
| **Sidebar** | Deep forest green, light text, full-height | Our sidebar becomes deep green (`#064e3b`-ish) in both themes |
| **Collapsed rail** | 236 px sidebar folds to an 88 px icon rail; tooltips on hover; counts become dots; auto-rail under 1280 px | Same behaviour for our sidebar, saved per browser |
| **Cards** | 18 px radius, soft long shadow plus a 1 px inset hairline, uppercase small labels | One shared `Card` style used by every page |
| **Shapes** | Buttons, chips, toasts, tabs fully round; icon buttons are circles; inputs 12 px radius | Same scale across buttons, chips, segmented controls and inputs |
| **Inputs** | 42 px tall, inset ring, 4 px soft halo on focus | Same for every form field (expenses, khata, bills, tasks, groups, settings) |
| **KPI tiles** | 4 across, 2 under 1280 px, ~128 px tall | Our `StatTile` rows on every page |
| **Mobile** | Sidebar hidden under 760 px; floating 5-item tab bar 10 px from the edges, rounded, dark green | Replace the current mobile nav with this |
| **Type** | Rounded geometric sans, tabular numbers, tight large page titles | Keep **Manrope** (already loaded) and tune sizes/weights to match the feel |
| **Accessibility** | Reduced motion, high contrast, forced colours, 44 px touch targets | Same, plus our existing reduced-motion rules |

**About motion:** Tendly's stylesheet has almost no animation (only a spinner and a highlight flash). Its movement comes from JavaScript we can't see. So the motion below is designed by us, to feel as smooth as the demo, using the CSS animations we already have (`tkPop`, `tkRise`, `tkDrawerIn`, `tkBarUp` and so on) plus a few new ones.

---

## 2. Motion system (designed by us)

One easing curve (`cubic-bezier(.22, 1, .36, 1)`) and three durations (fast 160 ms, base 260 ms, slow 420 ms), defined as tokens.

- **Page enter:** the header, then cards, rise and fade in a short stagger (40 ms apart).
- **Numbers:** totals and KPI values count up when they first appear and when they change.
- **Charts:** bars grow from the bottom, rings and progress bars fill from zero, in a stagger.
- **Lists:** new rows slide in; removed rows fade and collapse (khata entries, transactions, tasks, notifications).
- **Check-offs:** task done, bill paid and khata settled get a small tick-and-pop with a colour flash.
- **Drawers and modals:** slide or scale in from where they open; the scrim fades; closing reverses.
- **Sidebar rail:** width eases between full and rail, labels fade, the active pill slides between items.
- **Tabs and segmented controls:** the selected background slides to the new tab.
- **Hover and press:** cards lift 1–2 px with a deeper shadow; buttons dim slightly on press. Touch devices get a pressed colour instead of hover.
- **Skeletons:** soft shimmer in the card colour while data loads (we already have skeletons; they get the new shape).
- **Theme switch:** a gentle cross-fade instead of an instant swap.
- **Reduced motion:** everything above turns off (instant), as it does today.

---

## 3. Phases

Each phase ends with: type check, lint, a visual pass in light and dark at desktop, tablet and phone widths, and a click-through to confirm every button, form and drawer still works.

### Phase 0: Safety net (before any visual change)
- Take screenshots of every dashboard page in light and dark (desktop and phone) as the "before" record.
- Write a click-through checklist per page (add, edit, delete, settle, filter, search, export) to repeat after each phase.

### Phase 1: Design tokens and base styles (`globals.css`)
- New tokens: page/card/card-2/card-3 tints, sidebar green, radii (10/14/18/24), card and large shadows, easing and durations, spacing (18 px desktop gap, 12 px mobile).
- Light and dark values for each, plus high-contrast overrides.
- Base styles for card, button (primary/standard/ghost/icon), chip, pill, input, select, textarea, segmented control, table, toast.
- Existing class names keep working, so pages don't break while they're moved over one at a time.

### Phase 2: Shell (every page at once)
- **Sidebar:** deep green, new nav item style, sliding active pill, counts as badges.
- **Collapsed rail:** 88 px icon mode with tooltips, toggle button, remembered choice, automatic under 1280 px.
- **Top bar:** day/streak-style context line on the left (e.g. "October · ₹12,400 left this month"), search (collapses to an icon on narrow screens), "+ New", notifications, avatar.
- **Mobile:** floating rounded bottom tab bar (Home, Expenses, Khata, Calendar, More), safe-area aware.

### Phase 3: Shared components
- `PageHeader`, `StatTile` (KPI cards with count-up), `Card`, `Drawer`, `Modal`, `ConfirmDialog`, `Segmented`, `Skeleton`, `Illustration` frame, toasts, empty states.
- Every page uses these already, so most of the look changes here.

### Phase 4: Pages (one at a time, in this order)
1. **Overview**: KPI row, "This month" chart, cash bridge, Next two weeks, Khata card, budgets, deals.
2. **Expenses**: transaction list, filters, add/edit transaction modal, detail drawer, delete dialog.
3. **Calendar**: month grid fill animation, day agenda, hover previews.
4. **Khata**: people list, ledger drawer, add entry modal, statement.
5. **Split Groups**: group list, group page, balances, settle-up, confirmations.
6. **Budgets / Spending**: charts, budget cards, limit modal.
7. **Bills, Subscriptions, Tasks**: lists, check-off animations, forms.
8. **Deals**: search, grid, detail drawer.
9. **AI Assistant**: chat bubbles, prompts, voice button.
10. **Settings**: sticky section nav, rows, switches.

### Phase 5: Website sign-in pages and landing page
- Match the new tokens on `/auth/*` and the landing page so the whole site feels like one product.

### Phase 6: Polish and checks
- Reduced motion, high contrast, keyboard focus rings, 44 px touch targets.
- Performance: animations use only `transform` and `opacity`; no layout jank on long lists.
- Final screenshots against the Phase 0 set, plus the full click-through.

---

## 4. What stays exactly the same

- All data fetching, mutations, optimistic updates and cache tags (`src/store/**`).
- Routes and URLs (`/dashboard/...`, `?category=`, etc.).
- Form fields, validation and error messages (only their styling changes).
- Offline queue, desktop alerts, theme cookie, auth guard, welcome tour logic.
- The emerald brand identity and the TrackKaro logo.
- The mobile app (`TrackKaro/`) and the backend (`TrackKaro-backend/`): no files there change.

## 5. Decisions

Settled on 20 Nov 2026:

1. **Colours:** keep TrackKaro's **emerald** brand, on a soft cream page with a deep-green sidebar.
2. **Font:** keep **Manrope** (already loaded).
3. **Top bar context line:** add a small "this month" summary (e.g. "₹12,400 left this month") where Tendly shows its challenge day.
4. **`UI_Reference.html`:** keep it where it is as the visual reference. Don't import or ship anything from it.
