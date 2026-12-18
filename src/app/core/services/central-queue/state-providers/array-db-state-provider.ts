import { inject } from '@angular/core';
import { DomainModel } from '../../../models/domain-model';
import { ArrayStateProvider } from './array-state-provider';
import { DbService, StoreName } from '../../db-service/db-service';

export abstract class ArrayDbStateProvider<TItem extends DomainModel<TItem>>
  extends ArrayStateProvider<TItem> {
  protected dbService = inject(DbService);
  protected abstract dbStoreName: StoreName;

  private hasWrittenFromState = false;

  constructor(initialItems: TItem[] = []) {
    super(initialItems);
  }

  protected override saveToCache(): void {
    if (!this.dbStoreName) return;
    this.hasWrittenFromState = true;

    const jsonItems = this.getState().map((item) => item.toJson());
    void this.persistToStore(jsonItems);
  }

  private async persistToStore(jsonItems: any[]): Promise<void> {
    try {
      await this.dbService.clearStore(this.dbStoreName);
      if (jsonItems.length > 0) {
        await this.dbService.putMany(this.dbStoreName, jsonItems);
      }
    } catch (err) {
      console.warn(`⚠️ [ArrayDbStateProvider] Konnte Store "${this.dbStoreName}" nicht speichern:`, err);
    }
  }

  public override resetState(): void {
    this.hasWrittenFromState = true;
    if (this.dbStoreName) {
      void this.dbService.clearStore(this.dbStoreName).catch((err) => {
        console.warn(`⚠️ [ArrayDbStateProvider] Konnte Store "${this.dbStoreName}" nicht leeren:`, err);
      });
    }
    this.setRawStateWithoutCache(this.initialState);
  }

  public override loadFromCache(): void {
    if (!this.dbStoreName) return;

    void this.dbService
      .getAll<any>(this.dbStoreName)
      .then((cached) => {
        // Falls inzwischen schon frische Daten gesetzt oder geleert wurden, alten Cache nicht drüberbügeln
        if (this.hasWrittenFromState) return;

        if (Array.isArray(cached) && cached.length > 0) {
          const restored = cached.map((json) => this.modelStatic.fromJson(json));
          this.rawState = restored;
          if (!this.isInShadowMode()) {
            this.uiSignal.set(this.rawState);
          }
        }
      })
      .catch((err) => {
        console.warn(`⚠️ [ArrayDbStateProvider] Konnte Cache aus "${this.dbStoreName}" nicht laden:`, err);
      });
  }

  private setRawStateWithoutCache(newState: TItem[]): void {
    this.rawState = newState;
    if (!this.isInShadowMode()) {
      this.uiSignal.set(this.rawState);
    }
  }
}