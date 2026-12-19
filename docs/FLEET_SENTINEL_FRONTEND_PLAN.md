# Fleet Sentinel frontend implementation plan

The live Figma Make preview opens on Fleet Registry. The eight screens share a
sidebar with an independently scrolling navigation area, fixed language and
theme controls, and a floating Help button. The desktop rail uses 240 px
expanded and 72 px collapsed. The phone rail uses 64 px.

[Fleet Sentinel in Figma Make](https://www.figma.com/make/FwrVkBOhffCIWKpeno7BbJ/Reorder-Sidebar-Icons)

| Step | Screen | Work |
| --- | --- | --- |
| 1 | Shared shell and sign-in | Build the sidebar, page header, dialogs, preferences, and Help. Put account and existing operations tools in the sidebar so the workspace has no top bar. Use the existing auth API for sign-in, session lookup, and sign-out. |
| 2 | Fleet Registry | Recreate the truck illustration, KPI cards, searchable vehicle list and dialogs. Use the existing vehicle API and supported metadata updates. Use Fleet Registry as the workspace entry once it replaces the sample fleet screen. |
| 3 | Dashboard | Match the fleet snapshot and history charts for speed, risk, and V2V. Populate the risk assessment from saved records and label simulated data. |
| 4 | Notifications | Match rural hazard cards and corridor advisories. Resolve or acknowledge hazards through the existing API and link to the selected map location. |
| 5 | Live Feed | Match the camera monitor and analysis panel. Preserve local camera preview and wire clip submission to the existing analysis endpoint. Label simulated sources and use available detection statistics. |
| 6 | Live Map | Preserve corridor filters, selection, and the directions link. Use road geometry and available vehicle and hazard coordinates. |
| 7 | Driver Messages | Preserve the history and compose layout. Share a selected hazard with eligible nearby vehicles using the existing V2V contract. |
| 8 | Profile and Settings | Complete the profile editor for the supported display-name field. Show account email as read-only. Reuse the preferences introduced in step 1. |

The floating AI Help matches the guided dialog shown in the preview using
predefined page-specific answers. Sign-in and the Operations tools menu extend
the reference sidebar for FleetGuard's existing workflows. During the rollout,
Notifications links to the existing hazard and speed views, and Profile exposes
account and session controls.

Check loading, empty, permission, failure, and success states as each screen is
connected. Run the frontend type check and production build, then compare the
shell and each completed screen with the live preview at desktop, tablet, and
phone widths. Exercise signed-in workflows against a local FleetGuard API.
