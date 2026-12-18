import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { RegexPainterComponent, RegexPainterState } from './regex-painter-component';

describe('RegexPainterComponent', () => {
  let component: RegexPainterComponent;
  let fixture: ComponentFixture<RegexPainterComponent>;

beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegexPainterComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(RegexPainterComponent);
    component = fixture.componentInstance;
  });

  it('sollte erstellt werden und initial einen gültigen leeren Regex emittieren', () => {
    const emitted: RegexPainterState[] = [];
    const sub = component.stateChange.subscribe((s) => emitted.push(s));

    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(component.activeRegex()).toBe('');
    expect(component.evaluation().isValid).toBe(true);
    expect(emitted.at(-1)).toEqual({ regex: '', isValid: true });

    sub.unsubscribe();
  });

  it('sollte einen Literal-Baustein escapen, hinzufügen und literalAdded emittieren', () => {
    const addedLiterals: string[] = [];
    component.literalAdded.subscribe((val) => addedLiterals.push(val));

    component.literalText.set('DE-12.3');
    component.addLiteralBrick();

    expect(addedLiterals).toEqual(['DE-12.3']);
    expect(component.literalText()).toBe('');
    expect(component.bricks().length).toBe(1);
    expect(component.builtRegex()).toBe('(?:DE-12\\.3)');
  });

  it('sollte Quantoren und exakte Wiederholungen (inkl. Clamping auf 1..50) setzen', () => {
    const digitDef = component.palette.find((p) => p.kind === 'DIGIT')!;
    component.addPaletteBrick(digitDef);
    const brickId = component.bricks()[0].uid;

    expect(component.openPopoverBrickUid()).toBe(brickId);

    component.pickSymbolQuantifier(brickId, 'PLUS');
    expect(component.builtRegex()).toBe('\\d+');
    expect(component.openPopoverBrickUid()).toBeNull();

    component.pickExactCount(brickId, 4);
    expect(component.builtRegex()).toBe('\\d{4}');

    // Oberes Limit 50
    component.pickExactCount(brickId, 999);
    expect(component.bricks()[0].exactCount).toBe(50);
    expect(component.builtRegex()).toBe('\\d{50}');

    // Unteres Limit 1 -> zurück auf 'ONE'
    component.pickExactCount(brickId, 0);
    expect(component.bricks()[0].quantifier).toBe('ONE');
    expect(component.builtRegex()).toBe('\\d');
  });

  it('sollte Gruppen mit Sub-Bausteinen und Trennern aufbauen und serialisieren', () => {
    const groupDef = component.palette.find((p) => p.kind === 'GROUP')!;
    component.addPaletteBrick(groupDef);
    const groupId = component.bricks()[0].uid;

    component.addSubItemToGroup(groupId, 'DIGIT');
    component.groupLiteralDraft.set('-');
    component.addLiteralToGroup(groupId);
    component.addSubItemToGroup(groupId, 'LETTER');
    component.pickExactCount(groupId, 3);

    expect(component.builtRegex()).toBe('(?:\\d-[A-Za-zÄÖÜäöüß]){3}');
    expect(component.formatGroupSummary(component.bricks()[0])).toBe(
      'Ziffer + „-“ + Buchstabe'
    );

    const secondSubId = component.bricks()[0].groupItems![1].uid;
    component.removeSubItemFromGroup(groupId, secondSubId);
    expect(component.builtRegex()).toBe('(?:\\d[A-Za-zÄÖÜäöüß]){3}');
  });

  it('sollte manuellen Input, ungültige Regex-Ausdrücke und Live-Treffer auswerten', () => {
    component.testText.set('ID-123 und ID-456');
    component.onManualInput('ID-\\d{3}');

    expect(component.activeRegex()).toBe('ID-\\d{3}');
    expect(component.evaluation().isValid).toBe(true);
    expect(component.evaluation().matchCount).toBe(2);
    expect(component.evaluation().segments.filter((s) => s.isMatch)).toEqual([
      { text: 'ID-123', isMatch: true },
      { text: 'ID-456', isMatch: true },
    ]);

    // Ungültige Regex
    component.onManualInput('[unclosed');
    expect(component.evaluation().isValid).toBe(false);
    expect(component.evaluation().matchCount).toBe(0);
  });

  it('sollte einzelne Bausteine entfernen und mit clearAll alles zurücksetzen', () => {
    const digitDef = component.palette.find((p) => p.kind === 'DIGIT')!;
    const letterDef = component.palette.find((p) => p.kind === 'LETTER')!;

    component.addPaletteBrick(digitDef);
    component.addPaletteBrick(letterDef);
    expect(component.bricks().length).toBe(2);

    const firstId = component.bricks()[0].uid;
    component.removeBrick(firstId);
    expect(component.bricks().length).toBe(1);
    expect(component.bricks()[0].kind).toBe('LETTER');

    component.clearAll();
    expect(component.bricks()).toEqual([]);
    expect(component.activeRegex()).toBe('');
  });
});