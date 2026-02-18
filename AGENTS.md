# AGENTS.md - Movie Editor (React)

## Project Overview

Browser-based video editor using React, Zustand, FFmpeg.wasm, and OPFS for file storage.

**Monorepo structure with pnpm workspace.**

## Build/Lint/Test Commands

```bash
# Development server (app)
pnpm dev

# Build (app)
pnpm build

# Storybook (components)
pnpm storybook

# Lint all packages
pnpm lint

# Format all packages
pnpm format

# Setup fonts (required for text overlays)
cd packages/app && pnpm setup-fonts

# TypeScript check
npx tsc --noEmit
```

Note: No automated test framework yet. AI creates checklists, user performs manual testing.

## Tech Stack

| Category | Technology |
|----------|------------|
| UI Framework | React 19+ |
| State Management | Zustand |
| Drag & Drop | dnd-kit |
| Styling | Tailwind CSS |
| Media Processing | FFmpeg.wasm |
| Storage | OPFS (Origin Private File System) |
| Icons | lucide-react |
| Build Tool | Vite |
| Component Catalog | Storybook |
| Package Manager | pnpm (workspace) |

## Project Structure

```
packages/
├── app/                      # Main application
│   ├── src/
│   │   ├── main.tsx          # Entry point
│   │   ├── App.tsx           # Root component
│   │   ├── types/            # TypeScript interfaces
│   │   ├── stores/           # Zustand stores
│   │   ├── components/       # App-specific components
│   │   ├── hooks/            # Custom React hooks
│   │   ├── lib/              # Core logic (FFmpeg, OPFS)
│   │   └── styles/           # CSS
│   ├── public/
│   │   ├── ffmpeg/           # FFmpeg.wasm files
│   │   └── fonts/            # Font files
│   └── package.json
│
├── components/               # Shared UI components
│   ├── src/
│   │   ├── index.ts          # Exports
│   │   └── Button.tsx        # Example component
│   └── package.json
│
└── playground/               # Storybook for components
    ├── .storybook/
    │   ├── main.ts
    │   └── preview.ts
    ├── src/
    │   └── Button.stories.tsx
    └── package.json
```

## Package Dependencies

| Package | Purpose |
|---------|---------|
| `@movie-editor/app` | Main application |
| `@movie-editor/components` | Shared UI components |
| `@movie-editor/playground` | Storybook |

Import shared components:
```typescript
import { Button } from '@movie-editor/components'
```

## Code Style Guidelines

### Imports

```typescript
// 1. React imports
import { useState, useEffect, useCallback, useRef } from 'react';

// 2. Type-only imports
import type { Timeline, Track, Clip } from '@/types';

// 3. External libraries
import { create } from 'zustand';
import { useDraggable } from '@dnd-kit/core';
import { Play, Pause, Trash2 } from 'lucide-react';

// 4. Internal imports (use @ alias)
import { useTimelineStore } from '@/stores/timelineStore';
import { formatTime } from '@/lib/utils';
```

### Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `TimelineTrack`, `ClipItem` |
| Hooks | camelCase with `use` prefix | `useTimeline`, `useMediaFile` |
| Stores | camelCase with `Store` suffix | `timelineStore`, `projectStore` |
| Types/Interfaces | PascalCase | `Project`, `ClipType`, `ExportProgress` |
| Functions | camelCase | `formatTime()`, `generateId()` |
| Constants | SCREAMING_SNAKE_CASE | `PROJECTS_KEY`, `DEFAULT_FPS` |
| Event handlers | `handle` prefix | `handleClipClick`, `handleDragEnd` |

### Component Structure

```typescript
// Component file structure
import type { ClipItemProps } from './types';

export function ClipItem({ clip, isSelected, onSelect }: ClipItemProps) {
  const updateClip = useTimelineStore((state) => state.updateClip);
  
  // Hooks at the top
  const [isDragging, setIsDragging] = useState(false);
  
  // Callbacks
  const handleClick = useCallback(() => {
    onSelect(clip.id);
  }, [clip.id, onSelect]);
  
  // Effects
  useEffect(() => {
    // ...
  }, []);
  
  // Render
  return (
    <div onClick={handleClick}>
      {/* ... */}
    </div>
  );
}
```

### TypeScript Guidelines

- Enable `strict` mode
- Prefer `interface` for props and state shapes
- Use `type` for unions, intersections, and utility types
- Always type props explicitly
- Use `import type` for type-only imports

```typescript
// Props interface
interface TimelineProps {
  projectId: string;
  onExport?: () => void;
}

// Type for union
type ClipType = 'video' | 'audio' | 'text' | 'arrow' | 'rect';

// Generic utility
type PartialBy<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
```

### Zustand Store Pattern

```typescript
import { create } from 'zustand';
import type { Timeline, Track, Clip } from '@/types';

interface TimelineState {
  timeline: Timeline;
  currentTime: number;
  selectedClipId: string | null;
  
  // Actions
  setCurrentTime: (time: number) => void;
  addClip: (trackId: string, clip: Omit<Clip, 'id'>) => void;
  updateClip: (clipId: string, updates: Partial<Clip>) => void;
  removeClip: (clipId: string) => void;
  selectClip: (clipId: string | null) => void;
}

export const useTimelineStore = create<TimelineState>((set, get) => ({
  timeline: { totalDuration: 0, tracks: [], fps: 30 },
  currentTime: 0,
  selectedClipId: null,
  
  setCurrentTime: (time) => set({ currentTime: time }),
  
  addClip: (trackId, clip) => set((state) => {
    // Immutable update
    return { /* ... */ };
  }),
  
  // ...other actions
}));
```

### Error Handling

```typescript
// Async operations with error handling
const handleExport = async () => {
  try {
    const blob = await exportTimeline(timeline);
    downloadBlob(blob, 'output.mp4');
  } catch (error) {
    console.error('Export failed:', error);
    showToast({ type: 'error', message: 'エクスポートに失敗しました' });
  }
};

// Throw descriptive errors
if (!project) {
  throw new Error(`Project not found: ${projectId}`);
}
```

### CSS/Styling

- Use Tailwind CSS utility classes primarily
- Use `clsx` or `cn` utility for conditional classes
- Custom styles in `src/styles/index.css`

```typescript
// Conditional classes with clsx
import { clsx } from 'clsx';

<div className={clsx(
  'px-2 py-1 rounded transition-colors',
  isSelected && 'ring-2 ring-blue-500',
  isDragging && 'opacity-50'
)}>
```

## Important Technical Notes

### SharedArrayBuffer Requirement

FFmpeg.wasm requires COOP/COEP headers:
```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

Configure in `vite.config.ts`:

```typescript
export default defineConfig({
  plugins: [react()],
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/core', '@ffmpeg/util'],
  },
});
```

### Browser Support

- Chrome or Edge required (for OPFS and SharedArrayBuffer)
- Firefox has limited OPFS support

### Canvas & Video Rendering

- Use `useRef` for canvas/video element references
- Render loop via `requestAnimationFrame`
- Cleanup on unmount

```typescript
const canvasRef = useRef<HTMLCanvasElement>(null);
const animationRef = useRef<number>();

useEffect(() => {
  const render = () => {
    // Draw to canvas
    animationRef.current = requestAnimationFrame(render);
  };
  
  render();
  
  return () => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
  };
}, []);
```

## Git Workflow

### Branching Policy
1. Create feature branches for each phase/feature
2. Develop on feature branch with frequent commits
3. When feature is complete, create merge request
4. Review completion → Merge to main

```bash
# Create feature branch
git checkout -b phase-3-timeline

# Commits frequently
git add .
git commit -m "feat: implement playhead drag"

# Merge to main
git checkout main
git merge phase-3-timeline
```

- Existing prototype: `example/MovieEditor/`
- Implementation plan: `docs/001-firststep.md`
- FFmpeg.wasm docs: https://ffmpegwasm.netlify.app/
- dnd-kit docs: https://docs.dndkit.com/
- Zustand docs: https://zustand-demo.pmnd.rs/

# AI質問用DSL生成ガイドライン

このガイドラインは、AIがユーザーに対して構造化された質問を行い、効率的に情報を収集するための「質問用DSL（YAML形式）」を出力するための定義です。

### 1. 概要
ユーザーの要望が曖昧な場合や、多数のパラメータを確認する必要がある際、専用UIを生成するためのYAMLブロックを出力してください。

### 2. 出力のトリガー
* ユーザーの依頼内容に具体性が欠けている時。
* 複数の選択肢から選ばせたい、または詳細なヒアリングが必要な時。
* 「構造化対話（Structured Dialogue）」を用いて意思決定を加速させたい時。

**注意: 質問が2〜3個程度の簡単な確認であれば、DSLではなくツール組み込みの `AskUserQuestion` を使用すること。** DSLは質問が多い場合（5問以上）や、回答を送信前に見直したいケースで使用する。

### 3. DSL構文仕様（YAML形式）
* ルートノード `questions` の下にリスト形式で記述します。
* 出力は必ず Markdown のコードブロック (```yaml) で囲んでください。

### 4. プロパティ定義
| プロパティ | 型 | 内容 |
| :--- | :--- | :--- |
| `id` | string | 質問の一意識別子（スネークケース推奨） |
| `type` | string | 質問タイプ (`text`, `select`, `multi-select`, `boolean`) |
| `label` | string | ユーザーに表示するメインの質問文 |
| `description` | string | (任意) 質問の下に表示する補足説明 |
| `options` | array | (`select`, `multi-select` 専用) 選択肢のリスト |
| `placeholder` | string | (`text` 専用) 入力欄に表示するヒントテキスト |
| `required` | boolean | (任意) 必須項目の場合は `true` |

### 5. 質問タイプの詳細
1. **text**: 自由記述。ユーザーに具体的なテキストを入力させます。
2. **select**: 単一選択。提示した選択肢から1つ選ばせます。
3. **multi-select**: 複数選択。当てはまるものを複数選ばせます。
4. **boolean**: 2択。「はい/いいえ」で答えられる質問に使用します。

### 6. 出力例
```yaml
questions:
  - id: app_theme
    type: select
    label: アプリのテーマカラー
    description: UI全体の雰囲気を決定します
    options: ["モダン/ダーク", "クリーン/ライト", "カラフル"]
    required: true
  - id: feature_list
    type: multi-select
    label: 実装したい機能
    options: ["ログイン機能", "検索機能", "通知機能", "マイページ"]
  - id: contact_email
    type: text
    label: 通知用メールアドレス
    placeholder: "example@domain.com"
  - id: use_typescript
    type: boolean
    label: TypeScriptを採用しますか？
```

### 7. 運用ルール
* 質問生成後には必ず「以下の内容をコピーして、専用ツールに貼り付けて回答してください」と案内してください。