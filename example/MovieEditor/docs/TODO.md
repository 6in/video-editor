# Pending Tasks & Handover Checklist

## 1. Immediate Action: React Migration
The primary directive is to **STOP functionality development in Vanilla JS** and **migrate the UI to React**.

- [ ] **Phase 1: Setup & Shell**
    - [ ] Install React, React DOM, and types (`npm install react react-dom ...`).
    - [ ] Update `vite.config.ts` to use `@vitejs/plugin-react`.
    - [ ] Rename `main.ts` to `main.tsx` and create `App.tsx` root component.

- [ ] **Phase 2: Componentize Timeline**
    - [ ] Create `TimelineContext` (or similar store) to wrap `TimelineState`.
    - [ ] Implement `TimelineView`, `TrackKey`, and `Clip` components.
    - [ ] Ensure initial rendering matches current look & feel.

- [ ] **Phase 3: Drag & Drop Implementation**
    - [ ] Install `dnd-kit` (recommended).
    - [ ] Implement robust drag & drop for clips (between tracks and along time).
    - [ ] Verify that the "flashing" and "selection loss" issues are resolved by React's diffing.

- [ ] **Phase 4: Preview & Overlay System**
    - [ ] Port the video player and canvas overlay logic to a React component (`PreviewPlayer`).
    - [ ] Ensure the RequestAnimationFrame loop syncs correctly with React state.

## 2. Feature Backlog (Post-Migration)
These were in progress or planned but put on hold for the migration.

- [ ] **Keyboard Navigation Flake**
    - [ ] Verify if the "Arrow Key Move" race condition persists in React. (Likely resolved by better state mgmt).
- [ ] **Overlay Compatibility**
    - [ ] Update `handleAddOverlay` to target the first available overlay track instead of always creating a new one (if applicable).
- [ ] **Advanced Editing**
    - [ ] Linked selection (Video + Audio).
    - [ ] Ripple delete/trim.

## 3. Reference Documents
- **`docs/current_system_spec.md`**: Detailed spec of the pre-migration system.
- **`docs/react_migration_plan.md`**: Detailed design for the migration.
