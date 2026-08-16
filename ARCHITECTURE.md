# BookLens — Architecture & Implementation Decisions

**BookLens** is an augmented reality reading companion and spatial organizer for Snap Spectacles built in Lens Studio using TypeScript, Spectacles Interaction Kit (SIK), and Spectacles UI Kit (UIKit).

---

## 1. System Architecture

```mermaid
graph TD
    A[BookLensMain] --> B[BookLensDataStore]
    A --> C[BookLensHudUI]
    A --> D[BookLensBookmarkUI]
    A --> E[BookLensLookupUI]
    A --> F[BookLocatorController]
    
    subgraph Persistent Storage
    B -.->|JSON| PS[persistentStorageSystem]
    end
    
    subgraph 3D Spatial Content
    F --> P1[BookPin.glb - Room Anchor]
    F --> P2[DirectionArrow.glb - 3D Compass]
    end
    
    subgraph World-Space UI (SIK + UIKit)
    C -->|Upper HUD| H1[Timer & Daily Stats]
    D -->|Above Book| H2[Smart Bookmark & Page Progress]
    E -->|Next to Book| H3[OCR Lookup & Notes Shelf]
    end
```

---

## 2. Core Features & Module Breakdown

### 2.1 Book Locator (`BookLocatorController.ts` & `BookPin.glb`)
* **Spatial Anchoring:** Allows users to drop a 3D pin in the physical room (desk, shelf, bedside) to mark where a physical book is kept.
* **Persistent Coordinate Storage:** Pin positions (`vec3`) and labels are serialized to `global.persistentStorageSystem.store` via `BookLensDataStore`.
* **Directional Compass Arrow:** A 3D pointer (`DirectionArrow.glb`) floats in the user's field of view when tracking a book, smoothly rotating in world space toward the target pin location with real-time distance readouts in meters.

### 2.2 Smart 3D Bookmark (`BookLensBookmarkUI.ts`)
* **Floating World-Space Card:** Sits comfortably in the user's reading field (85 cm in front, -15 cm left) with smooth follow-dampening and billboard orientation so it stays in clear view wherever the reader moves.
* **Progress Tracking:** Shows current page, total pages, percentage done with a visual fill bar, and last read timestamp.
* **Steppers & Navigation:** Fast page jump buttons (`-5`, `-1`, `+1`, `+5`) and multi-book switcher (`Prev Book`, `Next Book`).
* **Interactive Triggers:** Direct buttons to drop a room pin, trigger text OCR lookup, or open saved quotes.

### 2.3 Text OCR & Quick Lookup (`BookLensLookupUI.ts`)
* **Companion Card:** Positioned adjacent to the bookmark card (85 cm in front, +15.5 cm right) with smooth follow-dampening.
* **Passage Scanner:** Recognizes and displays key passages with page reference badges.
* **Dictionary & Translation:** Contextual definition of complex phrases and multilingual translation notes.
* **Quotes & Notes Notebook:** Save button archives passages into a persistent quotes list, with interactive pagination controls (`Prev Quote`, `Next Quote`).

### 2.4 Reading Session Timer & Peripheral HUD (`BookLensHudUI.ts`)
* **Soft Follow-Dampening:** Positioned in the upper visual periphery (`[0, 16, -100]` cm) with smoothed lerp/slerp following the camera without rigid head-locking.
* **Proportional 3-Section Layout:** Sized at 46.0 × 5.2 cm to accommodate Left (Book & Page pill), Center (Timer & Streak stats), and Right (Play/Pause, Reset, Nav buttons) with zero overflow.
* **Pomodoro / Stopwatch:** 25-minute default countdown timer with Start, Pause, and Reset controls.
* **Streak & Stats Tracking:** Automatically accumulates daily reading minutes and updates reading streaks.

---

## 3. Asset & UI Conventions

* **Typography & Palette:** High-contrast layout designed for Spectacles additive display (pure white primary text `vec4(1,1,1,1)`, cyan accents `vec4(0.35, 0.85, 0.95, 1.0)`, and warm amber accents `vec4(0.98, 0.75, 0.28, 1.0)` over semi-transparent dark `BackPlate` containers).
* **Audio Feedback:** Real-time synthesized SFX generated via the `build-sfx` algorithmic synthesizer (`Click.wav`, `PinDrop.wav`, `Chime.wav`, `Scan.wav`).
* **3D Meshes:** Procedural GLBs normalized to centimeters (`BookPin.glb`, `DirectionArrow.glb`).

---

## 4. Coding & Event Guidelines

* **Passive View Pattern:** All UI modules (`*UI.ts`) expose typed SIK `Event<T>` emitters (`onToggleTimer`, `onPageChange`, `onDropPin`, etc.) and public setter methods (`setTimerText`, `setBook`, `showLookup`).
* **Zero Inline UI in Orchestrators:** [`BookLensMain.ts`](file:///C:/Asim/Others/BookLens/Assets/Scripts/BookLensMain.ts) contains no raw text or UI creation, acting purely as the state orchestrator.
* **Deterministic Spatial Layout:** HUD and world-space panels use explicit local transform coordinate offsets for all icons, text blocks, progress bars, and SIK `Button` components. This prevents flex-measure ambiguity or item collapse across nested layouts and ensures 100% stable spatial separation.
* **Camera-Relative Positioning:** Spatial UI cards (Bookmark and Lookup panels) are dynamically positioned relative to camera forward, right, and up vectors on start (`OnStartEvent`) to guarantee immediate visibility regardless of default simulation camera offset.

