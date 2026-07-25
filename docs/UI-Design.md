# UI Design System & Aesthetics

[Back to Documentation Index](file:///c:/Mini-project_/AutoGenesis/docs/README.md) | [Previous: Documentation System](file:///c:/Mini-project_/AutoGenesis/docs/Documentation-System.md)

---

AutoGenesis features a high-end, premium SaaS interface built with **TailwindCSS v4**, **Framer Motion**, and a custom **Dark Glassmorphism** design token system.

---

## 1. Design Philosophy & Color Palette

The visual identity relies on deep dark backgrounds (`#0B0F19`, `#111827`) paired with vibrant accent gradients (`#3B82F6` Cyan Blue to `#8B5CF6` Indigo Violet) to produce a sleek futuristic developer workspace aesthetic.

```
┌─────────────────────────────────────────────────────────────┐
│ Background: #0B0F19 (Deep Obsidian Space)                  │
│ Card Surface: rgba(17, 24, 39, 0.7) + backdrop-filter blur  │
│ Primary Accent: #3B82F6 (Electric Blue)                    │
│ Secondary Accent: #8B5CF6 (Vibrant Violet)                  │
│ Text Primary: #F9FAFB (Off-White)                           │
│ Text Muted: #9CA3AF (Cool Slate)                            │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Interactive UI Components

### Background Animations (`src/components/NetworkBackground.tsx` & `HeroParticles.tsx`)
- HTML5 Canvas elements that render floating nodes, interconnecting vectors, and particle physics responding to cursor hover events.

### Monaco Editor Customization (`MonacoEditorWrapper.tsx`)
- Integrated dark VS Code theme (`vs-dark`).
- Custom scrollbar styling, active line highlighting, bracket matching, and multi-tab header tabs.

### Glassmorphic Card Containers
- Applied via custom CSS classes (`backdrop-blur-md`, `border border-white/10`, `bg-slate-900/60`).

---

## 3. Responsive Layout Strategy

- **Desktop Workspaces (`>= 1024px`)**: Multi-column split view displaying File Tree (20%), Monaco Code Editor (45%), and Live Iframe Preview (35%).
- **Tablet & Mobile Viewports (`< 1024px`)**: Tab-swapped layout allowing single-click switching between Editor, Preview, and Chat Drawer.

---

[Next: Workflow ➔](file:///c:/Mini-project_/AutoGenesis/docs/Workflow.md)
