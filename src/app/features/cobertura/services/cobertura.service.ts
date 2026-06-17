import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Cobertura } from '../cobertura';

@Injectable({
  providedIn: 'root'
})

export class CoberturaService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/cobertura`;

  getSectorCensalGeom(con_area_ca: string): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/getSectorCensalGeom/${con_area_ca}`);
  }


  getFilterDeptoGeoJson(filtros: any): Observable<any[]> {
    return this.http.post<any>(`${this.apiUrl}/getFilterDeptoGeoJson`, filtros);
  }

  getFilterMpioGeoJson(filtros: any): Observable<any[]> {
    return this.http.post<any>(`${this.apiUrl}/getFilterMpioGeoJson`, filtros);
  }

  getFilterPredioGeoJson(filtros: any): Observable<any[]> {
    return this.http.post<any>(`${this.apiUrl}/getFilterPredioGeoJson`, filtros);
  }

  getVariacion(filtros: any): Observable<any[]> {
    return this.http.post<any>(`${this.apiUrl}/getVariacion`, filtros);
  }
  getEstadoUC(filtros: any): Observable<any[]> {
    return this.http.post<any[]>(`${this.apiUrl}/getEstadoUC`, filtros);
  }

  getTipoProd(filtros: any): Observable<any[]> {
    return this.http.post<any[]>(`${this.apiUrl}/getTipoProd`, filtros);
  }
    // con_area_ca null => carga todas las áreas del municipio
  getAreaGeom(filtros:any): Observable<any[]> {
    return this.http.post<any[]>(`${this.apiUrl}/getAreaGeom`, filtros);
  }
  
  getPreguntasGeom(filtros:any): Observable<any[]> {
    return this.http.post<any[]>(`${this.apiUrl}/getPreguntasGeom`, filtros);
  }
  
  



}