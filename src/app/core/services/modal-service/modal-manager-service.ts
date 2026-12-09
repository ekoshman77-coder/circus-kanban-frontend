import { Injectable, signal } from '@angular/core';

// 🗂️ Alle zentralen Modals als Enum für absolute Typsicherheit
export enum ModalType {
  WORK_LOG = 'WORK_LOG',
  TODO_EDIT = 'TODO_EDIT',
  EFFORT = 'EFFORT',
  GROUP_PLANNER = 'GROUP_PLANNER'
}

@Injectable({
  providedIn: 'root'
})
export class ModalManagerService {
  // Welches Modal ist gerade aktiv? (null = keins ist offen)
  public activeModal = signal<ModalType | null>(null);

  // Übergabedaten (z.B. { todoId, todoTitle })
  public modalData = signal<any>(null);
  private onCloseCallback: ((result?: any) => void) | null = null;

  public open(modal: ModalType, data?: any, onClose?: (result?: any) => void): void {
    this.modalData.set(data || null);
    this.onCloseCallback = onClose ?? null;
    this.activeModal.set(modal);
  }

  public close(result?: any): void {
    const callback = this.onCloseCallback;
    this.onCloseCallback = null;
    this.activeModal.set(null);
    this.modalData.set(null);
    callback?.(result);
  }
}