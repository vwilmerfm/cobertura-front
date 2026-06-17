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
import {Cobertura } from './features/cobertura/cobertura';
import {adminGuard} from './core/guards/admin.guard';
import {roleGuard} from './core/guards/role.guard';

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
    canActivate: [roleGuard],
    data: { roles: [32, 33, 34, 35, 36, 38, 39, 40] },
    children: [
      {
        path: 'dashboard',
        component: DashboardComponent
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
      {
        path: 'importacion',
        loadComponent: () => import('./features/importacion/importacion.component').then(m => m.ImportacionComponent),
        canActivate: [roleGuard],
        data: { roles: [37] }
      },

      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  { path: '**', redirectTo: '/login' }
];
