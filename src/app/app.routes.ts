import { Routes } from '@angular/router';

import { LoginComponent } from './features/auth/login.component';
import { LayoutComponent } from './layout/layout.component';

import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';

import { DashboardComponent } from './features/dashboard/dashboard.component';
import { AmbientesComponent } from './features/ambientes/ambientes.component';
import { PersonalComponent } from './features/personal/personal.component';
import { CargaComponent } from './features/carga/carga.component';
import { SeguimientoComponent } from './features/seguimiento/seguimiento.component';
import { ReportesComponent } from './features/reportes/reportes.component';
import {ImportacionComponent} from './features/importacion/importacion.component';
import {Cobertura } from './features/cobertura/cobertura';
import {adminGuard} from './core/guards/admin.guard';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [guestGuard]
  },
  {
    path: 'admin-usuarios',
    loadComponent: () => import('./features/admin-usuarios/admin-usuarios.component').then(m => m.AdminUsuariosComponent),
    canActivate: [authGuard, adminGuard]
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',component: DashboardComponent
      },
      { path: 'geo-ejemplo', component: Cobertura },
      { path: 'ambientes', component: AmbientesComponent },
      { path: 'personal', component: PersonalComponent },
      { path: 'carga/formacion', component: CargaComponent },
      {
          path: 'asignacion',
          loadChildren: () => import('./features/carga/asignacion.routes')
      },
      { path: 'seguimiento', component: SeguimientoComponent },
      { path: 'reportes', component: ReportesComponent, title: 'Reporte de Personal - Monitoreo' },
      { path: 'importacion', component: ImportacionComponent },

      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  { path: '**', redirectTo: '/login' }
];
