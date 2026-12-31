# SmartDine design system

The rules for every screen. A file in `pages/` overrides this one for its setting: `guest.md`, `staff.md` or `kitchen.md`.

`ui-ux-pro-max` generated the first version. Its red-on-pink palette and Playfair small caps were replaced, because they look like any restaurant template. Its accessibility and interaction rules were kept.

## The idea

**The floor plan is the product.** Guests choose a table on it, staff work from it, and owners draw it. The interface borrows from an architect's plan: thin wall lines, furniture seen from above, compact lettering, and the navy ink of a blueprint. Everything else is quiet, so that food photos and the plan carry the page.

One rule links all three settings: **paprika marks the choice being made.** The selected table, the selected time and the button that confirms them share the color. Nothing else uses it.

## Logo

A crossed knife and fork: Lucide's `utensils-crossed`. One color, no gradient, clear at 16 px. In the interface it is `ink`; only the browser and app icons are paprika. The wordmark is Archivo at width 112, weight 650: "SmartDine".

## Color

Components use only these tokens. A raw color in a component is a mistake.

| Token | Light | Dark | Kitchen | Use |
| --- | --- | --- | --- | --- |
| `bg` | `#F3F6FC` | `#0D1530` | `#11204A` | Page |
| `on-bg` | `ink` | `ink` | `#FFFFFF` | Text placed directly on the page |
| `on-bg-muted` | `muted` | `muted` | `#C2CDE8` | Secondary text on the page |
| `surface` | `#FFFFFF` | `#162147` | `#FFFFFF` | Sheets, tickets, the floor |
| `sunken` | `#E4EAF6` | `#091026` | `#E4EAF6` | Wells |
| `ink` | `#11204A` | `#EDF1FB` | `#0A1330` | Text, secondary buttons |
| `muted` | `#4C5A80` | `#A9B6D8` | `#36436B` | Secondary text |
| `line` | `#C9D3E8` | `#304072` | `#A3B0CF` | Dividers, skeletons |
| `wall` | `#5871AD` | `#7F94CC` | `#36436B` | Walls, input borders, free tables |
| `accent` | `#D2311B` | `#FF7A5E` | `#FFD05C` | The current choice and its button |
| `accent-hover` | `accent-ink` | `accent-ink` | `#FFE094` | Primary button on hover |
| `on-accent` | `#FFFFFF` | `#2B0700` | `#2A1C00` | Text on accent |
| `accent-soft` | `#FFE3DC` | `#4D1F22` | `#FFF0C9` | Background of a choice |
| `accent-ink` | `#AB2210` | `#FFA592` | `#5C4000` | Accent as text |
| `reserved` | `#FFD05C` | `#F2C653` | `#FFD05C` | Reserved |
| `on-reserved` | `#3A2800` | `#2B2100` | `#2A1C00` | |
| `seated` | `#11204A` | `#C3D0F5` | `#0A6B4E` | Seated, ready |
| `on-seated` | `#FFFFFF` | `#0B1638` | `#FFFFFF` | |
| `paying` | `#0B7A75` | `#4FCFC2` | `#1F4FB8` | Waiting to pay |
| `on-paying` | `#FFFFFF` | `#032825` | `#FFFFFF` | |
| `danger` | `#A3123A` | `#FF8FB0` | `#B3141E` | Errors, destructive actions |
| `on-danger` | `#FFFFFF` | `#3A0214` | `#FFFFFF` | |
| `ok` | `#0A6B4E` | `#63D3A4` | `#0A6B4E` | Success text |

In the kitchen theme, only `on-bg` text and the primary button stand on the page. Everything else goes on a `surface`.

All text pairs reach at least 4.5:1, body text 7:1, and walls and controls 3:1.

### Table status

Status is never color alone. Every table shows its label, and each status has its own fill pattern and icon.

| Status | Fill | Second signal |
| --- | --- | --- |
| Free | `surface`, `wall` outline | Label only |
| Reserved | `reserved` | Clock and time |
| Seated | `seated` | People and count |
| Waiting to pay | `paying` | Receipt |
| Not available (guest view) | `sunken` with diagonal hatching | Struck chairs, not selectable |
| Selected | `accent`, 3 px outer ring | Check mark |

## Type

One variable family, **Archivo**, through `next/font` with the `wdth` axis, subsets `latin` and `latin-ext`. Width does the work a second family would do.

| Role | Width | Weight | Size and line height |
| --- | --- | --- | --- |
| Display | 112 | 650 | `clamp(2.25rem, 1.5rem + 3.2vw, 4.25rem)` / 1.02, tracking -0.02em |
| Heading | 108 | 620 | 1.5rem to 2rem / 1.15 |
| Title | 100 | 600 | 1.125rem / 1.3 |
| Body | 100 | 400 | 1rem / 1.5 |
| Small | 100 | 450 | 0.875rem / 1.45, the smallest size anywhere |
| Label on a plan or ticket | 80 | 600 | Set by the drawing |
| Kitchen | 78 | 600 to 700 | See `kitchen.md` |

- Prices, times and counts use `font-variant-numeric: tabular-nums`.
- Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`, at most 65 characters a line.
- Sentence case everywhere. No all-caps labels.

## Shape, line and space

- Radii: `sm` 4 px for tags, `md` 8 px for controls, `lg` 14 px for sheets and photos, full only for round tables and avatars.
- Lines are 1 px `line`, and 2 px `wall` for walls and input borders.
- Separate content with space first, then a line, and a surface last. Never put a card inside a card.
- Shadow only on things that really float: sheets, menus and dialogs. One shadow token.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 72, 112 px. Sections differ in height according to their content.
- Page width: 1200 px, with 16, 24 and 40 px margins.

## Controls

- Height 48 px for guests and staff, 40 px only for dense desktop tables. Targets are at least 44 px with 8 px between them.
- Primary button: `accent`. One per view. Secondary: `ink` outline. Quiet: text with an underline on hover. Destructive: `danger`.
- Every control has default, hover, focus, pressed, disabled, loading and, where it applies, error and selected states.
- Focus: a 3 px `ink` ring with a 2 px offset, never removed. It is drawn inside menu items and stepper buttons. On the kitchen page background it is `accent`.
- Loading keeps the button's width and its label. Skeletons have the shape of the real layout.
- A chart or list without data says so in one sentence, never with empty axes or zeros.
- Errors sit under the field, start with an icon, and say what to do next.
- Icons: Lucide, 20 px, 1.75 stroke. An icon alone needs an accessible name.

## Motion

Motion says where a thing came from, or that it changed. Nothing else moves.

- Feedback comes on press, in 120 ms. Color and opacity change in 200 ms.
- Only `transform` and `opacity` are animated. A photo that grows into its page is the one exception, because the browser's view transition does it.
- Whatever a finger can move uses the spring in `apps/web/src/lib/spring.ts`. It follows the finger exactly, keeps its speed when let go, and can be caught again at any moment. It doesn't bounce.
- Things that get pulled past their edge resist and come back.
- A tap never waits for an animation, and a page never animates its content when it loads.
- With `prefers-reduced-motion`, things jump to their place with a short fade.

## Never

- Near-black background with one blue accent, gradients, glow or glass.
- A small badge above a headline, a headline in two colors, or three equal feature cards.
- Cards inside cards, or a page made entirely of rounded boxes.
- Emoji as icons, invented reviews or statistics, or stock photos of smiling people.
- Text under 14 px, placeholder text as the only label, or hover as the only way to find something.

## Checklist

- 390, 768 and 1440 px, light and dark, English and Hungarian, with long names and empty lists.
- Keyboard only, visible focus, 200% zoom, no horizontal scrolling of the page.
- Contrast measured, not judged by eye.
