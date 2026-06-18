import {Component, signal, inject, computed} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ImportacionService } from '../../core/services/importacion.service';
import * as XLSX from 'xlsx';

type TabType = 'personal' | 'brigadas' | 'otro';

@Component({
  selector: 'app-importacion',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './importacion.component.html',
  styleUrl: './importacion.component.scss'
})
export class ImportacionComponent {
  private importService = inject(ImportacionService);

  archivoSeleccionado = signal<File | null>(null);
  isUploading = signal(false);

  mensajeExito = signal<string>('');
  erroresLista = signal<string[]>([]);

  currentTab = signal<TabType>('personal');
  resultadosBrigadas = signal<any[]>([]);
  isDragging = signal(false);

  textosInterfaz = computed(() => {
    const tab = this.currentTab();

    if (tab === 'personal') {
      return {
        tituloPagina: 'Importación Masiva de Personal',
        textoDragDrop: 'Arrastre y suelte el archivo de Personal aquí',
        textoSecundario: 'Solo se permiten archivos Excel (.xlsx, .xls) con el formato de personal. Si no conoce el formato, puede descargar la plantilla utilizando el botón “Descargar Plantilla Personal”.',
        nombrePlantilla: 'Plantilla Personal'
      };
    } else if (tab === 'brigadas') {
      return {
        tituloPagina: 'Importación Masiva de Brigadas',
        textoDragDrop: 'Arrastre y suelte el archivo de Brigadas aquí',
        textoSecundario: 'Solo se permiten archivos Excel (.xlsx) con el formato de departamentos y áreas. Si no conoce el formato, puede descargar la plantilla utilizando el botón “Descargar Plantilla Brigadas”.',
        nombrePlantilla: 'Plantilla Brigadas'
      };
    } else {
      // Para el hipotético 3er tab
      return {
        tituloPagina: 'Importación de Otros Datos',
        textoDragDrop: 'Arrastre y suelte el archivo correspondiente aquí',
        textoSecundario: 'Asegúrese de usar la plantilla correcta.',
        nombrePlantilla: 'Plantilla Otros'
      };
    }
  });

  onFileSelected(event: any) {
    const file: File = event.target.files[0];
    if (file) {
      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        this.archivoSeleccionado.set(file);
        this.mensajeExito.set('');
        this.erroresLista.set([]);
      } else {
        alert('Por favor, seleccione un archivo Excel válido (.xlsx o .xls)');
      }
    }
  }

  procesarArchivo() {
    if (this.currentTab() === 'personal') {
      this.procesarArchivoPersonal();
    } else if (this.currentTab() === 'brigadas') {
      this.procesarArchivoBrigadas();
    }
  }

  procesarArchivoPersonal() {
    const file = this.archivoSeleccionado();

    if (!file)
      return;

    this.isUploading.set(true);
    this.mensajeExito.set('');
    this.erroresLista.set([]);

    this.importService.subirExcelPersonal(file).subscribe({
      next: (res) => {
        this.mensajeExito.set(res.mensaje);

        if (res.errores)
          this.erroresLista.set(res.errores);

        this.isUploading.set(false);
        this.archivoSeleccionado.set(null);
      },
      error: (err) => {
        this.isUploading.set(false);
        this.erroresLista.set(err.error?.errores || [err.error?.error || 'Error de conexión']);
      }
    });
  }

  descargarFormato() {
    const link = document.createElement('a');
    link.href = '/formato_sugerencia.xlsx';
    link.download = 'formato_personal_censal.xlsx';
    link.target = '_blank';

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  setTab(tab: TabType) {
    this.currentTab.set(tab);
    this.archivoSeleccionado.set(null);
    this.erroresLista.set([]);
    this.mensajeExito.set('');
    this.resultadosBrigadas.set([]);
  }

  // descargarPlantilla() {
  //   if (this.currentTab() === 'brigadas') {
  //     this.importService.descargarPlantillaBrigadas().subscribe(blob => {
  //       const url = window.URL.createObjectURL(blob);
  //       const a = document.createElement('a');
  //       a.href = url;
  //       a.download = 'formato_brigada.xlsx';
  //       a.click();
  //       window.URL.revokeObjectURL(url);
  //     });
  //   } else {
  //     console.log("Tab, diferente a brigadas.")
  //   }
  // }

  descargarPlantilla() {
    if (this.currentTab() === 'personal') {
      this.importService.descargarPlantillaPersonal().subscribe(blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'formato_personal.xlsx'; // Nombre del archivo a descargar
        a.click();
        window.URL.revokeObjectURL(url);
      });
    } else if (this.currentTab() === 'brigadas') {
      this.importService.descargarPlantillaBrigadas().subscribe(blob => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'formato_brigada.xlsx';
        a.click();
        window.URL.revokeObjectURL(url);
      });
    }
  }

  procesarArchivoBrigadas() {
    const file = this.archivoSeleccionado();

    if (!file)
      return;

    this.isUploading.set(true);
    this.mensajeExito.set('');
    this.erroresLista.set([]);
    this.resultadosBrigadas.set([]);

    this.importService.importarBrigadas(file).subscribe({
      next: (res) => {
        this.mensajeExito.set(res.mensaje);

        if (res.resultados) {
          this.resultadosBrigadas.set(res.resultados);
        }

        this.isUploading.set(false);
        this.archivoSeleccionado.set(null);
      },
      error: (err) => {
        this.isUploading.set(false);
        this.erroresLista.set(err.error?.errores || [err.error?.error || 'Error de conexión al procesar brigadas']);
      }
    });
  }

  // exportarResultados() {
  //   const data = this.resultadosBrigadas();
  //
  //   if (!data.length)
  //     return;
  //
  //   const cabeceras = ['Fila', 'Departamento', 'Municipio', 'Área', 'Código Creado', 'Estado', 'Detalle'];
  //   const filasCSV = data.map(r =>
  //     [r.fila, r.departamento, r.municipio, r.area, r.codigo_brigada, r.estado, r.mensaje].join(',')
  //   );
  //
  //   const csvContent = "data:text/csv;charset=utf-8," + cabeceras.join(',') + "\n" + filasCSV.join('\n');
  //   const encodedUri = encodeURI(csvContent);
  //   const link = document.createElement("a");
  //   link.setAttribute("href", encodedUri);
  //   link.setAttribute("download", "resultado_creacion_brigadas.csv");
  //   document.body.appendChild(link);
  //   link.click();
  //   document.body.removeChild(link);
  // }

  exportarResultados() {
    const data = this.resultadosBrigadas();
    if (!data.length) return;

    const datosParaExcel = data.map(r => ({
      'Fila Excel': r.fila,
      'Departamento': r.departamento,
      'Provincia': r.provincia,
      'Municipio': r.municipio,
      'Área Censal': r.area,
      'Código Generado': r.codigo_brigada,
      'Estado': r.estado,
      'Detalle del Mensaje': r.mensaje
    }));

    const worksheet: XLSX.WorkSheet = XLSX.utils.json_to_sheet(datosParaExcel);

    const anchos = [
      { wch: 10 },
      { wch: 20 },
      { wch: 35 },
      { wch: 35 },
      { wch: 10 },
      { wch: 25 },
      { wch: 15 },
      { wch: 40 }
    ];
    worksheet['!cols'] = anchos;

    const workbook: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Resultados Importación');

    XLSX.writeFile(workbook, 'Resumen_Creacion_Brigadas.xlsx');
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      const file = files[0];

      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        this.archivoSeleccionado.set(file);
      } else {
        this.erroresLista.set(['Por favor, suba un archivo Excel válido (.xlsx, .xls)']);
      }
    }
  }

}
