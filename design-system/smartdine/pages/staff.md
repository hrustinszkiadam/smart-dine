# Staff and owner screens

**Situation:** on a tablet, in a hurry, many tables. **Needs:** dense but readable, large targets, status visible at a glance.

Light and dark themes. Everything here overrides `MASTER.md`.

- The floor plan takes all the space it can get. The page itself doesn't scroll on a tablet.
- One narrow bar at the top: restaurant, local time, connection state, and the views: floor, cashier, kitchen. No sidebar of icons.
- Next to the plan, a panel with what comes next: arrivals in the next two hours, late guests first, then the waitlist. Choosing a table replaces it with that table's details and actions.
- The table's most likely next action is a full-width 56 px button at the bottom of the panel: seat, take order, close the bill. Other actions are quiet. Card and cash are the one pair of equal primary buttons, because either can be the next step.
- Counts for each status double as a legend and as filters.
- A table shows label, status icon and one number: time of the next reservation, guests, or minutes since the bill was requested. A bare count never stands without its icon, because it could be read as a second table number.
- Lateness is written, for example "12 min late", never shown only by color.
- Type: 1rem body, 80-width labels on the plan, tabular figures.
- Below 768 px, the plan and the list are two tabs, and the bar leaves out the time and shortens "Live" to its green dot. Every other connection state keeps its words.
- "Reconnecting" appears in the bar after 3 seconds and never covers the plan.
