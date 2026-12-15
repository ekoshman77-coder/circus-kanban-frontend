import { SensitivePatternDto } from "../repositories/dto/sensitive-pattern-dto";
import { generateLocalId } from "../shared/constants/id-const";
import { DomainModel } from "./domain-model";
import { Identifiable } from "./identifable";
import { SanitizationPatternType } from "./sanitization-pattern-type";

export class SensitivePattern implements Identifiable, DomainModel<SensitivePattern> {
    id: string;
    patternValue: string;
    patternType: SanitizationPatternType;
    reason: string;

    constructor(init: {
        id?: string;
        patternValue: string;
        patternType: SanitizationPatternType;
        reason: string;
    }) {
        this.id = init.id ?? generateLocalId();
        this.patternValue = init.patternValue;
        this.patternType = init.patternType;
        this.reason = init.reason;
    }

public getReadableDescription(): string {
        const value = this.patternValue.trim();

        switch (this.patternType) {
            case 'EXACT':
                return `Exakt: „${value}“`;

            case 'KEYWORD_VALUE_AFTER':
                return `Wert nach „${value}“`;

            case 'KEYWORD_VALUE_BEFORE':
                return `Wert vor „${value}“`;

            case 'REGEX':
                return this.describeRegexShort(value);

            default:
                return value || 'Unbekanntes Muster';
        }
    }

    /** Ausführliche Erklärung für den Hover-Tooltip */
    public getReadableTooltip(): string {
        const value = this.patternValue.trim();

        switch (this.patternType) {
            case 'EXACT':
                return `Erkennt das exakte Wort „${value}“ unabhängig von Groß- und Kleinschreibung.`;

            case 'KEYWORD_VALUE_AFTER':
                return `Erkennt den Wert direkt nach dem Schlüsselwort „${value}“ (auch nach :, =, - oder Füllwörtern).`;

            case 'KEYWORD_VALUE_BEFORE':
                return `Erkennt den Wert direkt vor dem Schlüsselwort „${value}“ (auch vor :, =, - oder Füllwörtern).`;

            case 'REGEX':
                return `Regulärer Ausdruck: ${value}`;

            default:
                return value;
        }
    }

    private describeRegexShort(rawRegex: string): string {
        if (!rawRegex) {
            return 'Regex-Muster';
        }

        const hints: string[] = [];

        if (rawRegex.includes('@')) {
            hints.push('E-Mail');
        }
        if (/token|bearer|secret|key|api/i.test(rawRegex)) {
            hints.push('Token/Key');
        }
        if (/\\d|\[\d|0-9/.test(rawRegex)) {
            hints.push('Zahlen');
        }

        return hints.length > 0
            ? `Regex (${hints.join(', ')})`
            : 'Regex-Muster';
    }

    toJson(): SensitivePatternDto {
        return {
            id: this.id,
            patternValue: this.patternValue,
            patternType: this.patternType,
            reason: this.reason,
        }
    }

    cloneWith(changes: Partial<SensitivePattern>): SensitivePattern {
        return new SensitivePattern({
            ...this,
            ...changes
        })
    }

    static fromJson(json: SensitivePatternDto): SensitivePattern {
        return new SensitivePattern({
            id: json.id,
            patternValue: json.patternValue,
            patternType: json.patternType,
            reason: json.reason,
        })
    }
}