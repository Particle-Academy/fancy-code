import { cn } from "@particle-academy/react-fancy";
import { useCodeEditor } from "./CodeEditor.context";
import type { CodeEditorStatusBarProps } from "./CodeEditor.types";

export function CodeEditorStatusBar({ children, className }: CodeEditorStatusBarProps) {
  const { cursorPosition, selectionLength, language, tabSize } = useCodeEditor();

  return (
    <div
      data-fancy-code-statusbar=""
      className={cn(
        "flex items-center gap-3 border-t border-[color:var(--fancy-border,var(--color-zinc-200))] px-3 py-1 text-[11px] text-[color:var(--fancy-text-muted,var(--color-zinc-500))] dark:border-[color:var(--fancy-border-dark,var(--color-zinc-700))] dark:text-[color:var(--fancy-text-muted-dark,var(--color-zinc-400))]",
        className,
      )}
    >
      {children ?? (
        <>
          <span>Ln {cursorPosition.line}, Col {cursorPosition.col}</span>
          {selectionLength > 0 && <span>{selectionLength} selected</span>}
          <span className="ml-auto">{language}</span>
          <span>{tabSize} spaces</span>
        </>
      )}
    </div>
  );
}

CodeEditorStatusBar.displayName = "CodeEditorStatusBar";
