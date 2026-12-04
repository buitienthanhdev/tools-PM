# SONXIT — macOS-Inspired Design System

## 1. Visual Language
- **Default Theme**: Light Workspace (`data-theme="light"`), with full Dark Mode (`data-theme="dark"`) support via centralized CSS semantic tokens.
- **Surfaces (Light)**:
  - `--bg-app`: `#F5F5F7` (canvas)
  - `--bg-surface`: `#FFFFFF` (primary panels, workspace)
  - `--bg-surface-secondary`: `#F2F3F5` (sidebar, secondary fills)
  - `--bg-surface-tertiary`: `#EAEAED` (hover fills, subtle badges)
  - `--bg-glass`: `rgba(255, 255, 255, 0.82)` with `backdrop-filter: saturate(180%) blur(20px)`
- **Text (Light)**:
  - `--text-primary`: `#1D1D1F`
  - `--text-secondary`: `#6E6E73`
  - `--text-muted`: `#86868B`
- **Borders & Separators**:
  - `--border-primary`: `#E5E5EA`
  - `--border-subtle`: `#EDEDF0`
  - `--border-focus`: `rgba(36, 99, 235, 0.45)`
- **Accents & Status**:
  - `--accent-primary`: `#2463EB` (hover `#1D4ED8`, tint `rgba(36, 99, 235, 0.10)`)
  - `--status-success`: `#248A52`
  - `--status-warning`: `#D18B22`
  - `--status-error`: `#D94848`
- **Legacy Token Mapping**: All existing module tokens (`--primary`, `--bg-card`, `--bg-input`, `--text-main`, `--text-muted`, `--text-dim`, `--border-color`, `--rose`, `--amber`, `--success`) map directly onto the new semantic tokens so all 12 existing modules seamlessly adopt both Light and Dark themes without breaking!

## 2. Typography
- Font stack: `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Inter", "Plus Jakarta Sans", "Segoe UI", Roboto, sans-serif`
- Mono stack: `"SF Mono", "JetBrains Mono", ui-monospace, monospace`
- Scale: Display `32–40px`, Page `24–28px`, Section `18–20px`, Card `15–16px`, Body `14px`, Secondary `13px`, Metadata `11.5–12px`.

## 3. Concentric Radius & Elevation
- `--radius-xs: 6px`, `--radius-sm: 8px`, `--radius-md: 12px`, `--radius-lg: 16px`, `--radius-xl: 20px`, `--radius-full: 9999px`
- Soft natural shadows: `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-dock`.
- Motion: Fast `120ms`, Normal `180ms`, Complex `260ms`, `cubic-bezier(0.22, 1, 0.36, 1)`, respecting `prefers-reduced-motion: reduce`.
