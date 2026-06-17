import { Injectable, signal } from '@angular/core';

export interface CoberturaState {
  depto: any | null;
  mpio: any | null;
  area: any | null;
  sector: any | null;
  sectorCensales: any[];
  avancePorcentaje: number;
  totalPlanificado: number;
  totalAvance: number;
  variacionGlobal: number;
}

const initialState: CoberturaState = {
  depto: null,
  mpio: null,
  area: null,
  sector: null,
  sectorCensales: [],
  avancePorcentaje: 0,
  totalPlanificado: 0,
  totalAvance: 0,
  variacionGlobal: 0,
};

@Injectable({
  providedIn: 'root'
})
export class CoberturaStateService {
  private state = signal<CoberturaState>(initialState);

  snapshot(): CoberturaState {
    return this.state();
  }

  updateFiltro(partialState: Partial<CoberturaState>): void {
    Promise.resolve().then(() => {
      this.state.update(current => {
        let hasChanges = false;
        for (const key in partialState) {
          if ((current as any)[key] !== (partialState as any)[key]) {
            hasChanges = true;
            break;
          }
        }
        if (!hasChanges) return current;
        return { ...current, ...partialState };
      });
    });
  }

  resetFiltros(): void {
    Promise.resolve().then(() => this.state.set({ ...initialState }));
  }
}
