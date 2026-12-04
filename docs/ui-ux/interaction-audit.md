# SONXIT — Interaction Audit

## Current Gaps
1. **Fragmented Navigation**: Home (`/`) uses a marketing header; tool pages use a separate top nav; sidebar is hidden with `!important`. Users lose spatial orientation when switching tools.
2. **No Keyboard-First Flow**: No `Cmd/Ctrl + K` Spotlight/Command Palette, no `Cmd/Ctrl + \` sidebar toggle, no `Cmd/Ctrl + I` inspector toggle, no menu bar keyboard navigation.
3. **No Unified AI Entry**: Users must know which of the 12 tools to pick before starting; there is no central AI command composer to ask questions, attach files, or dispatch to tools.
4. **No Persistent Workspace Context**: Conversations, projects, favorites, recent apps, and files are scattered or missing.
5. **High Visual Fatigue**: Heavy dark backgrounds with high-contrast coral-orange glow, oversized decorative hero banners (`padding: 160px 75px 96px`) pushing actual work below the fold.

## Target Interaction Model
- **Persistent macOS Application Shell**: Top Menu Bar (40px) + Collapsible Left Sidebar (248px) + Flexible Central Workspace + Collapsible Contextual Right Inspector (300px) + Floating Bottom Dock (desktop) / Bottom Tab Bar (mobile).
- **Compact Module Headers**: Replace 340px marketing heroes on tool pages with a crisp, scannable macOS toolbar/header strip so users immediately see their working controls.
- **Real Global Shortcuts**:
  - `Cmd/Ctrl + K`: Spotlight Command Palette
  - `Cmd/Ctrl + B` or `Cmd/Ctrl + \`: Toggle Sidebar
  - `Cmd/Ctrl + I`: Toggle Right Inspector
  - `Cmd/Ctrl + Shift + D`: Toggle Floating Dock
  - `Escape`: Close modals, menus, popovers, command palette
- **Honest Execution Feedback**: Real job progress from `jobTracker` / SSE, honest indeterminate states when Ollama is thinking, real error surfaces when offline.
