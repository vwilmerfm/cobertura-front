import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ImportacionService } from '../../core/services/importacion.service';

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
    const file = this.archivoSeleccionado();
    if (!file) return;

    this.isUploading.set(true);
    this.mensajeExito.set('');
    this.erroresLista.set([]);

    this.importService.subirExcelPersonal(file).subscribe({
      next: (res) => {
        this.mensajeExito.set(res.mensaje);
        if (res.errores) this.erroresLista.set(res.errores);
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
}
