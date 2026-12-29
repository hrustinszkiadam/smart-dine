# Kitchen screen

**Situation:** on a wall screen, 2 meters away, with wet hands. **Needs:** very large text, high contrast, no hover, the whole ticket is the target.

One theme, whatever the visitor chose. Everything here overrides `MASTER.md`.

- White tickets on deep green, like paper on a rail. Tickets are the only surfaces.
- Oldest first, from the left, filling the height in columns. The order never changes by itself.
- Sizes for a 1080p screen: table label 56 px, dish 34 px, quantity 34 px and heavier, note 26 px, age 34 px. Width 78 keeps long Hungarian names on one or two lines. Never cut a dish name or a note with an ellipsis.
- A ticket's head shows the table, the round and its age in minutes. It is white under 10 minutes, `reserved` yellow with "slow" from 10, and `danger` with "late" from 20.
- Notes and allergies stand on `accent-soft` with an icon, because missing one is the most expensive mistake.
- Pressing anywhere on a ticket moves the whole ticket forward: queued, preparing, ready. The next step is written at the bottom of the ticket. Undo stays available for 8 seconds in a 72 px button.
- Pressing and holding is never needed. Targets are at least 72 px.
- A narrow line at the top: counts by state, the local time and the connection. No menus.
- Empty: "No orders waiting" in large text, with the time of the last one.
- Offline: a full-width bar in `danger` that says the screen may be out of date, with the time of the last update.
- On a phone or small tablet, one column with the same order and proportions.
- Dish names are in the restaurant's main language.
