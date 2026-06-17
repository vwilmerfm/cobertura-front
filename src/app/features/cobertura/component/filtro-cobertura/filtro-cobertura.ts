import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgSelectModule, NgSelectComponent } from '@ng-select/ng-select';
import { AsignacionCargaService } from '../../../carga/services/asignacion-carga.service';
import { AsignacionService } from '../../../../core/services/asignacion.service';
import { CoberturaStateService } from '../../services/cobertura-state.service';

@Component({
  selector: 'filtro-cobertura',
  imports: [NgSelectModule, NgSelectComponent, FormsModule],
  templateUrl: './filtro-cobertura.html',
  styleUrl: './filtro-cobertura.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FiltroCobertura {
  private asignacionCargaService = inject(AsignacionCargaService);
  private cargaService           = inject(AsignacionService);
  private coberturaState         = inject(CoberturaStateService);

  isLoading     = signal(false);
  departamentos = signal<any[]>([]);
  municipios    = signal<any[]>([]);
  areasCensales = signal<any[]>([]);
  sectorCensales = signal<any[]>([]);

  selectedDepto  = signal<any>(null);
  selectedMpio   = signal<any>(null);
  selectedArea   = signal<any>(null);
  selectedSector = signal<any>(null);

  ngOnInit() {
    this.cargarDepartamentos();
  }

  private emitEstado(): void {
    const snap = this.coberturaState.snapshot();
    this.coberturaState.updateFiltro({
      depto:            this.selectedDepto(),
      mpio:             this.selectedMpio(),
      area:             this.selectedArea(),
      sector:           this.selectedSector(),
      sectorCensales:   [...this.sectorCensales()],
      avancePorcentaje: snap.avancePorcentaje,
      totalPlanificado: snap.totalPlanificado,
      totalAvance:      snap.totalAvance,
    });
  }

  onDeptoChange(depto: any) {
    this.selectedDepto.set(depto);
    this.selectedMpio.set(null);
    this.selectedArea.set(null);
    this.selectedSector.set(null);
    this.municipios.set([]);
    this.areasCensales.set([]);
    this.sectorCensales.set([]);
    this.emitEstado();
    if (depto) this.cargarMunicipios(depto);
  }

  onMpioChange(mpio: any) {
    this.selectedMpio.set(mpio);
    this.selectedArea.set(null);
    this.selectedSector.set(null);
    this.areasCensales.set([]);
    this.sectorCensales.set([]);
    this.emitEstado();
    if (mpio) this.cargarAreasCensales(mpio);
  }

  onAreaChange(area: any) {
    this.selectedArea.set(area);
    this.selectedSector.set(null);
    this.sectorCensales.set([]);
    this.emitEstado();
    if (area) this.cargarSectorCensales(area);
  }

  onSectorChange(sector: any) {
    this.selectedSector.set(sector);
    if (!sector) {
      const area = this.selectedArea();
      if (area) this.cargarSectorCensales(area);
      else { this.sectorCensales.set([]); this.emitEstado(); }
      return;
    }
    this.emitEstado();
  }

  private cargarDepartamentos() {
    this.isLoading.set(true);
    this.cargaService.getDepartamentos().subscribe({
      next: (data) => { this.departamentos.set(data); this.isLoading.set(false); this.emitEstado(); },
      error: () => { this.isLoading.set(false); this.emitEstado(); },
    });
  }

  private cargarMunicipios(depto: any) {
    const cod = depto.codigo_depto || depto.cod_depto;
    if (!cod) return;
    this.isLoading.set(true);
    this.asignacionCargaService.getMunicipiosFilterDepto(cod).subscribe({
      next: (data) => { this.municipios.set(data); this.isLoading.set(false); this.emitEstado(); },
      error: () => { this.isLoading.set(false); this.emitEstado(); },
    });
  }

  private cargarAreasCensales(mpio: any) {
    const cod = mpio.con_mpio;
    if (!cod) return;
    this.isLoading.set(true);
    this.asignacionCargaService.getAreasCensalesFiltroMpio(cod).subscribe({
      next: (data) => { this.areasCensales.set(data); this.isLoading.set(false); this.emitEstado(); },
      error: () => { this.isLoading.set(false); this.emitEstado(); },
    });
  }

  private cargarSectorCensales(area: any) {
    const mpio      = this.selectedMpio();
    const conMpio   = mpio?.con_mpio;
    const conAreaCa = area?.areacensal_ca;
    const supAreaCa = area?.superarea_ca;
    if (!conMpio || !conAreaCa || !supAreaCa) return;
    this.isLoading.set(true);
    this.asignacionCargaService.getSectorCensalGeom(conMpio + supAreaCa + conAreaCa).subscribe({
      next: (data) => {
        this.sectorCensales.set(data.map((s: any) => ({ ...s, selected: false })));
        this.isLoading.set(false);
        this.emitEstado();
      },
      error: () => { this.isLoading.set(false); this.emitEstado(); },
    });
  }

  resetearFiltros() {
    this.selectedDepto.set(null);
    this.selectedMpio.set(null);
    this.selectedArea.set(null);
    this.selectedSector.set(null);
    this.municipios.set([]);
    this.areasCensales.set([]);
    this.sectorCensales.set([]);
    this.emitEstado();
  }
}
