import { Component, signal, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgSelectModule } from '@ng-select/ng-select';
import { AsignacionService } from '../../core/services/asignacion.service';
import { ReportesService } from '../../core/services/reportes.service';

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [CommonModule, FormsModule, NgSelectModule],
  templateUrl: './reportes.component.html',
  styleUrl: './reportes.component.scss',
})
export class ReportesComponent implements OnInit {
  private asignacionService = inject(AsignacionService);
  private reportesService = inject(ReportesService);

  departamentos = signal<any[]>([]);
  municipios = signal<any[]>([]);

  selectedDepto = signal<any>(null);
  selectedMpio = signal<any>(null);

  resultados = signal<any[]>([]);
  isLoading = signal(false);
  isDownloading = signal(false);
  busquedaRealizada = signal(false);

  ngOnInit() {
    this.cargarDepartamentos();
  }

  cargarDepartamentos() {
    this.asignacionService.getDepartamentos().subscribe(res => {
      this.departamentos.set(res);
    });
  }

  onDeptoChange() {
    this.selectedMpio.set(null);
    this.municipios.set([]);

    const depto = this.selectedDepto();
    if (depto) {
      this.buscarReporte();

      this.asignacionService.getMunicipiosPorDepto(depto.codigo_depto).subscribe(res => {
        this.municipios.set(res);
      });
    } else {
      this.resultados.set([]);
      this.busquedaRealizada.set(false);
    }
  }

  onMpioChange() {
    if (this.selectedDepto()) {
      this.buscarReporte();
    }
  }

  buscarReporte() {
    const idDepto = this.selectedDepto()?.id;
    const codProv = this.selectedMpio()?.codigo_prov;
    const codMpio = this.selectedMpio()?.codigo_mpio;

    this.isLoading.set(true);

    this.reportesService.getReportePersonal(idDepto, codProv, codMpio).subscribe({
      next: (data) => {
        this.resultados.set(data);
        this.busquedaRealizada.set(true);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        alert('Error al generar el reporte');
      }
    });
  }

  descargarExcel() {
    const idDepto = this.selectedDepto()?.id;
    const codProv = this.selectedMpio()?.codigo_prov;
    const codMpio = this.selectedMpio()?.codigo_mpio;

    this.isDownloading.set(true);

    this.reportesService.descargarExcel(idDepto, codProv, codMpio).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Reporte_Personal_${new Date().getTime()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);
        this.isDownloading.set(false);
      },
      error: () => {
        this.isDownloading.set(false);
        alert('Error al descargar el archivo Excel');
      }
    });
  }
}
