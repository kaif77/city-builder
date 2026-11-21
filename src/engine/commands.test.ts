import { describe, expect, it, vi } from 'vitest';
import { CommandBus, type Command } from './commands';

function makeCommand(log: string[], name: string, moneyDelta = 0): Command {
  return {
    labelKey: `cmd.${name}`,
    moneyDelta,
    do: () => log.push(`do:${name}`),
    undo: () => log.push(`undo:${name}`),
  };
}

describe('command/undo bus', () => {
  it('keeps only the last 100 actions, so 101 actions undo 100 times (bulldoze-undo aspect 17)', () => {
    const log: string[] = [];
    const bus = new CommandBus();
    for (let index = 0; index < 101; index += 1) bus.execute(makeCommand(log, `a${index}`));
    expect(bus.undoCount).toBe(100);
    let undone = 0;
    while (bus.canUndo()) {
      bus.undo();
      undone += 1;
    }
    expect(undone).toBe(100);
    // The first action fell off the stack; the other 100 came back in reverse order.
    expect(log.filter((entry) => entry.startsWith('undo:'))).toHaveLength(100);
    expect(log).not.toContain('undo:a0');
    expect(log[log.length - 1]).toBe('undo:a1');
  });

  it('executes a command and records its money', () => {
    const log: string[] = [];
    const bus = new CommandBus(100);
    const cmd = makeCommand(log, 'road', -120);
    bus.execute(cmd);
    expect(log).toEqual(['do:road']);
    expect(bus.lastCommand?.moneyDelta).toBe(-120);
    expect(bus.canUndo()).toBe(true);
  });

  it('undoes and redoes (Done -> Undone -> Redone)', () => {
    const log: string[] = [];
    const bus = new CommandBus(100);
    bus.execute(makeCommand(log, 'shop', -50));
    expect(bus.undo()).toEqual({ ok: true });
    expect(bus.undoCount).toBe(0);
    expect(bus.redoCount).toBe(1);
    expect(bus.redo()).toEqual({ ok: true });
    expect(bus.undoCount).toBe(1);
    expect(bus.redoCount).toBe(0);
    expect(log).toEqual(['do:shop', 'undo:shop', 'do:shop']);
  });

  it('reports nothing to undo or redo', () => {
    const bus = new CommandBus(100);
    expect(bus.undo()).toEqual({ ok: false, reasonKey: 'msg.undo.nothing' });
    expect(bus.redo()).toEqual({ ok: false, reasonKey: 'msg.redo.nothing' });
  });

  it('a new action after undo clears the redo stack', () => {
    const log: string[] = [];
    const bus = new CommandBus(100);
    bus.execute(makeCommand(log, 'a'));
    bus.undo();
    expect(bus.redoCount).toBe(1);
    bus.execute(makeCommand(log, 'b'));
    expect(bus.redoCount).toBe(0);
    expect(bus.undoCount).toBe(1);
  });

  it('keeps only the last 100 actions when 101 are performed', () => {
    const log: string[] = [];
    const bus = new CommandBus(100);
    for (let i = 0; i < 101; i += 1) bus.execute(makeCommand(log, `a${i}`));
    expect(bus.undoCount).toBe(100);
    let undone = 0;
    while (bus.canUndo()) {
      bus.undo();
      undone += 1;
    }
    expect(undone).toBe(100);
  });

  it('blocks an undo when a later action depends on it', () => {
    const log: string[] = [];
    const bus = new CommandBus(100);
    const road: Command = {
      ...makeCommand(log, 'road'),
      canUndo: () => ({ ok: false, reasonKey: 'msg.undo.blockedByLater' }),
    };
    bus.execute(road);
    expect(bus.undo()).toEqual({ ok: false, reasonKey: 'msg.undo.blockedByLater' });
    expect(bus.undoCount).toBe(1);
  });

  it('leaves state unchanged when an undo throws', () => {
    const bus = new CommandBus(100);
    const boom: Command = {
      labelKey: 'cmd.boom',
      moneyDelta: 0,
      do: vi.fn(),
      undo: () => {
        throw new Error('boom');
      },
    };
    bus.execute(boom);
    expect(bus.undo()).toEqual({ ok: false, reasonKey: 'msg.undo.failed' });
    expect(bus.undoCount).toBe(1);
  });

  it('names the command that Ctrl+Z would take back, so the toast can say "Undone: Road" (F-2.5)', () => {
    const log: string[] = [];
    const bus = new CommandBus(100);
    expect(bus.undoCommand).toBeUndefined();
    bus.execute(makeCommand(log, 'a'));
    bus.execute(makeCommand(log, 'b'));
    expect(bus.undoCommand?.labelKey).toMatch(/cmd\./);
    const top = bus.undoCommand;
    bus.undo();
    // After the undo the next one down is the one it would take back next.
    expect(bus.undoCommand).not.toBe(top);
    bus.undo();
    expect(bus.undoCommand).toBeUndefined();
  });

  it('clears the log on load', () => {
    const log: string[] = [];
    const bus = new CommandBus(100);
    bus.execute(makeCommand(log, 'a'));
    bus.undo();
    bus.clear();
    expect(bus.undoCount).toBe(0);
    expect(bus.redoCount).toBe(0);
  });
});
