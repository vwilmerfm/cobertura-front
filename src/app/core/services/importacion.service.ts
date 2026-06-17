import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ImportacionService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/importacion`;

  subirExcelPersonal(archivo: File): Observable<any> {
    const formData = new FormData();
    formData.append('archivoExcel', archivo);

    return this.http.post(`${this.apiUrl}/personal`, formData);
  }
}
