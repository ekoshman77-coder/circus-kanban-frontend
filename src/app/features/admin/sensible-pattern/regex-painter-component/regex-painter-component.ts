import { Component, computed, effect, OnInit, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';

export type RegexBrickKind =
  | 'LITERAL'
  | 'DIGIT'
  | 'LETTER'
  | 'WORD'
  | 'WHITESPACE'
  | 'SYMBOL'
  | 'ANY'
  | 'WORD_BOUNDARY'
  | 'GROUP';

export type RegexQuantifier = 'ONE' | 'PLUS' | 'STAR' | 'OPTIONAL' | 'EXACT_N';

export interface GroupSubItem {
  uid: string;
  kind: Exclude<RegexBrickKind, 'GROUP'>;
  label: string;
  icon: string;
  rawValue: string;
}

export interface RegexBrickItem {
  uid: string;
  kind: RegexBrickKind;
  label: string;
  icon: string;
  rawValue: string;
  quantifier: RegexQuantifier;
  exactCount: number;
  groupItems?: GroupSubItem[];
}

interface BrickDefinition {
  kind: RegexBrickKind;
  icon: string;
  label: string;
  tooltip: string;
  defaultQuantifier: RegexQuantifier;
}

export interface RegexPainterState {
  regex: string;
  isValid: boolean;
  hasLiteralText?: boolean;
}

@Component({
  selector: 'app-regex-painter',
  standalone: true,
  imports: [CommonModule, FormsModule, DragDropModule],
  templateUrl: './regex-painter-component.html',
  styleUrl: './regex-painter-component.css',
})
export class RegexPainterComponent implements OnInit {
  public stateChange = output<RegexPainterState>();
  public literalAdded = output<string>();
  public testTextChange = output<string>();

  public readonly palette: BrickDefinition[] = [
    {
      kind: 'DIGIT',
      icon: '🔢',
      label: 'Ziffer',
      tooltip: 'Ziffer (0–9)',
      defaultQuantifier: 'ONE',
    },
    {
      kind: 'LETTER',
      icon: '🔡',
      label: 'Buchstabe',
      tooltip: 'Buchstabe (A–Z, äöüß)',
      defaultQuantifier: 'ONE',
    },
    {
      kind: 'WORD',
      icon: '🏷️',
      label: 'Wortzeichen',
      tooltip: 'Buchstabe, Ziffer oder Unterstrich',
      defaultQuantifier: 'PLUS',
    },
    {
      kind: 'WHITESPACE',
      icon: '␣',
      label: 'Leerzeichen',
      tooltip: 'Leerzeichen / Tab',
      defaultQuantifier: 'ONE',
    },
    {
      kind: 'SYMBOL',
      icon: '🔣',
      label: 'Symbol',
      tooltip: 'Sonderzeichen / Symbol (kein Buchstabe, keine Ziffer, kein Leerzeichen)',
      defaultQuantifier: 'ONE',
    },
    {
      kind: 'ANY',
      icon: '✨',
      label: 'Beliebig',
      tooltip: 'Beliebiges Zeichen',
      defaultQuantifier: 'PLUS',
    },
    {
      kind: 'WORD_BOUNDARY',
      icon: '🚧',
      label: 'Grenze',
      tooltip: 'Wortgrenze',
      defaultQuantifier: 'ONE',
    },
    {
      kind: 'GROUP',
      icon: '📦',
      label: 'Gruppe',
      tooltip: 'Mehrere Bausteine bündeln und zusammen wiederholen (z. B. 5× Ziffer+Buchstabe)',
      defaultQuantifier: 'ONE',
    },
  ];

  public readonly quickCounts = [1, 2, 3, 4, 5, 6, 8];

  public literalText = signal<string>('');
  public bricks = signal<RegexBrickItem[]>([]);
  public openPopoverBrickUid = signal<string | null>(null);
  public customCountDraft = signal<number>(5);
  public groupLiteralDraft = signal<string>('');

  public manualOverride = signal<string | null>(null);
  public testText = signal<string>('Code 1a2b3c4d5e oder DE-2026-48192 prüfen.');

  public builtRegex = computed<string>(() =>
    this.bricks()
      .map((b) => this.serializeBrick(b))
      .join('')
  );

  public activeRegex = computed<string>(() => {
    const ov = this.manualOverride();
    return ov !== null ? ov : this.builtRegex();
  });

  public evaluation = computed<{
    isValid: boolean;
    segments: Array<{ text: string; isMatch: boolean }>;
    matchCount: number;
  }>(() => {
    const raw = this.activeRegex();
    const text = this.testText();

    if (!raw.trim()) {
      return {
        isValid: true,
        segments: text ? [{ text, isMatch: false }] : [],
        matchCount: 0,
      };
    }

    try {
      const rx = new RegExp(raw, 'gi');
      if (!text) {
        return { isValid: true, segments: [], matchCount: 0 };
      }

      const segments: Array<{ text: string; isMatch: boolean }> = [];
      let lastIndex = 0;
      let matchCount = 0;
      let m: RegExpExecArray | null;

      while ((m = rx.exec(text)) !== null) {
        if (m[0].length === 0) {
          rx.lastIndex++;
          if (rx.lastIndex > text.length) break;
          continue;
        }
        matchCount++;
        if (m.index > lastIndex) {
          segments.push({ text: text.slice(lastIndex, m.index), isMatch: false });
        }
        segments.push({ text: m[0], isMatch: true });
        lastIndex = m.index + m[0].length;
      }

      if (lastIndex < text.length) {
        segments.push({ text: text.slice(lastIndex), isMatch: false });
      }

      return { isValid: true, segments, matchCount };
    } catch {
      return {
        isValid: false,
        segments: text ? [{ text, isMatch: false }] : [],
        matchCount: 0,
      };
    }
  });

  constructor() {
    effect(() => {
      this.stateChange.emit({
        regex: this.activeRegex().trim(),
        isValid: this.evaluation().isValid,
      });
    });
  }

  public ngOnInit(): void {
    this.testTextChange.emit(this.testText());
  }

  public onTestTextInput(val: string): void {
    this.testText.set(val);
    this.testTextChange.emit(val);
  }

  public onDropFromPalette(event: CdkDragDrop<unknown>): void {
    const data = event.item.data;
    if (!data) return;

    if (data === 'LITERAL_DRAFT') {
      this.addLiteralBrick();
      return;
    }

    if (typeof data === 'object' && data !== null && 'kind' in data) {
      this.addPaletteBrick(data as BrickDefinition);
    }
  }

  public addLiteralBrick(): void {
    const rawInput = this.literalText();
    if (!rawInput) return;

    const escaped = this.escapeRegex(rawInput);
    this.appendBrick('LITERAL', `„${rawInput}“`, '🔤', escaped, 'ONE');
    this.literalText.set('');
    this.literalAdded.emit(rawInput)
  }

  public addPaletteBrick(def: BrickDefinition): void {
    if (def.kind === 'GROUP') {
      this.appendBrick('GROUP', 'Gruppe', '📦', '', 'ONE', []);
      return;
    }

    this.appendBrick(
      def.kind,
      def.label,
      def.icon,
      this.tokenForKind(def.kind),
      def.defaultQuantifier
    );
  }

  private appendBrick(
    kind: RegexBrickKind,
    label: string,
    icon: string,
    rawValue: string,
    quantifier: RegexQuantifier,
    groupItems?: GroupSubItem[]
  ): void {
    const uid = this.createUid();
    this.manualOverride.set(null);
    this.bricks.update((list) => [
      ...list,
      {
        uid,
        kind,
        label,
        icon,
        rawValue,
        quantifier,
        exactCount: 1,
        groupItems,
      },
    ]);

    // Bei Wortgrenze braucht es kein Wiederholungs-Dropdown, sonst direkt öffnen
    if (kind !== 'WORD_BOUNDARY') {
      this.customCountDraft.set(5);
      this.openPopoverBrickUid.set(uid);
    }
  }

  public togglePopover(uid: string): void {
    if (this.openPopoverBrickUid() === uid) {
      this.openPopoverBrickUid.set(null);
      return;
    }
    const target = this.bricks().find((b) => b.uid === uid);
    if (target && target.quantifier === 'EXACT_N') {
      this.customCountDraft.set(target.exactCount);
    }
    this.openPopoverBrickUid.set(uid);
  }

  public closePopover(): void {
    this.openPopoverBrickUid.set(null);
  }

  public pickExactCount(uid: string, count: number): void {
    const safe = Math.max(1, Math.min(50, Math.floor(count || 1)));
    this.manualOverride.set(null);
    this.bricks.update((list) =>
      list.map((b) =>
        b.uid === uid
          ? {
              ...b,
              quantifier: safe === 1 ? 'ONE' : 'EXACT_N',
              exactCount: safe,
            }
          : b
      )
    );
    // Schließt sofort bei Klick auf Option
    this.openPopoverBrickUid.set(null);
  }

  public pickSymbolQuantifier(
    uid: string,
    quantifier: Exclude<RegexQuantifier, 'EXACT_N'>
  ): void {
    this.manualOverride.set(null);
    this.bricks.update((list) =>
      list.map((b) => (b.uid === uid ? { ...b, quantifier } : b))
    );
    // Schließt sofort bei Klick auf Option
    this.openPopoverBrickUid.set(null);
  }

  // Gruppen-Unterbausteine bearbeiten
public addSubItemToGroup(
    brickUid: string,
    kind: Exclude<RegexBrickKind, 'GROUP' | 'LITERAL'>
  ): void {
    const def = this.palette.find((p) => p.kind === kind);
    if (!def) return;

    this.manualOverride.set(null);
    this.bricks.update((list) =>
      list.map((b) => {
        if (b.uid !== brickUid) return b;
        const nextSub: GroupSubItem = {
          uid: this.createUid(),
          kind,
          label: def.label,
          icon: def.icon,
          rawValue: this.tokenForKind(kind),
        };
        return { ...b, groupItems: [...(b.groupItems ?? []), nextSub] };
      })
    );
  }

  public addLiteralToGroup(brickUid: string): void {
    const text = this.groupLiteralDraft();
    if (!text) return;

    this.manualOverride.set(null);
    this.bricks.update((list) =>
      list.map((b) => {
        if (b.uid !== brickUid) return b;
        const nextSub: GroupSubItem = {
          uid: this.createUid(),
          kind: 'LITERAL',
          label: `„${text}“`,
          icon: '🔤',
          rawValue: this.escapeRegex(text),
        };
        return { ...b, groupItems: [...(b.groupItems ?? []), nextSub] };
      })
    );
    this.groupLiteralDraft.set('');
  }

  public removeSubItemFromGroup(brickUid: string, subUid: string): void {
    this.manualOverride.set(null);
    this.bricks.update((list) =>
      list.map((b) => {
        if (b.uid !== brickUid) return b;
        return {
          ...b,
          groupItems: (b.groupItems ?? []).filter((s) => s.uid !== subUid),
        };
      })
    );
  }

  public removeBrick(uid: string): void {
    if (this.openPopoverBrickUid() === uid) {
      this.openPopoverBrickUid.set(null);
    }
    this.manualOverride.set(null);
    this.bricks.update((list) => list.filter((b) => b.uid !== uid));
  }

  public clearAll(): void {
    this.openPopoverBrickUid.set(null);
    this.manualOverride.set(null);
    this.bricks.set([]);
  }

  public onManualInput(val: string): void {
    this.manualOverride.set(val);
  }

  public formatQuantifierBadge(b: RegexBrickItem): string {
    switch (b.quantifier) {
      case 'ONE':
        return '1×';
      case 'PLUS':
        return '1+';
      case 'STAR':
        return '0+';
      case 'OPTIONAL':
        return '?';
      case 'EXACT_N':
        return `${b.exactCount}×`;
    }
  }

  public formatGroupSummary(b: RegexBrickItem): string {
    const items = b.groupItems ?? [];
    if (items.length === 0) return 'Leere Gruppe';
    return items.map((i) => i.label).join(' + ');
  }

  private createUid(): string {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  private escapeRegex(input: string): string {
    return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private tokenForKind(kind: RegexBrickKind): string {
    switch (kind) {
      case 'DIGIT':
        return '\\d';
      case 'LETTER':
        return '[A-Za-zÄÖÜäöüß]';
      case 'WORD':
        return '\\w';
      case 'WHITESPACE':
        return '\\s';
      case 'SYMBOL':
        return '[^A-Za-z0-9ÄÖÜäöüß\\s]';
      case 'ANY':
        return '.';
      case 'WORD_BOUNDARY':
        return '\\b';
      case 'LITERAL':
      case 'GROUP':
        return '';
    }
  }

  private serializeBrick(b: RegexBrickItem): string {
    if (b.kind === 'WORD_BOUNDARY') return b.rawValue;

    let target = '';
    if (b.kind === 'GROUP') {
      const inner = (b.groupItems ?? []).map((s) => s.rawValue).join('');
      if (!inner) return '';
      target = `(?:${inner})`;
    } else {
      if (!b.rawValue) return '';
      const plainLen = b.rawValue.replace(/\\(.)/g, '$1').length;
      target = b.kind === 'LITERAL' && plainLen > 1 ? `(?:${b.rawValue})` : b.rawValue;
    }

    switch (b.quantifier) {
      case 'ONE':
        return target;
      case 'PLUS':
        return `${target}+`;
      case 'STAR':
        return `${target}*`;
      case 'OPTIONAL':
        return `${target}?`;
      case 'EXACT_N':
        return `${target}{${b.exactCount}}`;
    }
  }
}