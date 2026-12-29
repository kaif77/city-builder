export interface UndoCheck {
  ok: boolean;
  reasonKey?: string;
  /** The blanks in the reason's text (a price, a name). */
  reasonVars?: Record<string, string | number>;
}

export interface Command {
  readonly labelKey: string;
  readonly moneyDelta: number;
  do(): void;
  undo(): void;
  /** Optional guard, e.g. "something was built here since". */
  canUndo?(): UndoCheck;
  canRedo?(): UndoCheck;
}

export type CommandResult =
  | { ok: true }
  | { ok: false; reasonKey: string; reasonVars?: Record<string, string | number> };

export const MAX_UNDO_STEPS = 100;

/**
 * Holds the undo and redo stacks. Each player action is a command with
 * its own do/undo and the money it moved. The log is never saved.
 */
export class CommandBus {
  private undoStack: Command[] = [];
  private redoStack: Command[] = [];
  private recorded: Command[] = [];
  /** Told about every new step, not about undo and redo (the money that floats up on the map). */
  onNew: ((command: Command) => void) | null = null;

  constructor(private readonly maxSteps: number = MAX_UNDO_STEPS) {}

  execute(command: Command): void {
    command.do();
    this.push(command);
  }

  /** Record a command whose effect has already been applied (e.g. a live terrain stroke). */
  push(command: Command): void {
    this.undoStack.push(command);
    if (this.undoStack.length > this.maxSteps) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this.recorded.push(command);
    this.onNew?.(command);
  }

  get undoCount(): number {
    return this.undoStack.length;
  }

  get redoCount(): number {
    return this.redoStack.length;
  }

  get lastCommand(): Command | undefined {
    return this.recorded[this.recorded.length - 1];
  }

  /** The command Ctrl+Z would take back right now, so the toast can name it ("Undone: Road"). */
  get undoCommand(): Command | undefined {
    return this.undoStack[this.undoStack.length - 1];
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undo(): CommandResult {
    const command = this.undoStack[this.undoStack.length - 1];
    if (!command) return { ok: false, reasonKey: 'msg.undo.nothing' };

    const check = command.canUndo?.();
    if (check && !check.ok) {
      return { ok: false, reasonKey: check.reasonKey ?? 'msg.undo.blockedByLater', reasonVars: check.reasonVars };
    }

    try {
      command.undo();
    } catch {
      return { ok: false, reasonKey: 'msg.undo.failed' };
    }
    this.undoStack.pop();
    this.redoStack.push(command);
    return { ok: true };
  }

  redo(): CommandResult {
    const command = this.redoStack[this.redoStack.length - 1];
    if (!command) return { ok: false, reasonKey: 'msg.redo.nothing' };

    const check = command.canRedo?.();
    if (check && !check.ok) {
      return { ok: false, reasonKey: check.reasonKey ?? 'msg.undo.blockedByLater', reasonVars: check.reasonVars };
    }

    try {
      command.do();
    } catch {
      return { ok: false, reasonKey: 'msg.undo.failed' };
    }
    this.redoStack.pop();
    this.undoStack.push(command);
    return { ok: true };
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
