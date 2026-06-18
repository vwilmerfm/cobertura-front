import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const roleGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const expectedRoles = route.data['roles'] as Array<string>;

  const currentRole = authService.userRole();

  if (currentRole && expectedRoles.includes(currentRole)) {
    return true;
  }

  console.warn('Acceso denegado: El rol actual no tiene permisos para esta sección.');
  // Aquí lo ideal es mandarlo a su dashboard principal, por ejemplo el mapa
  router.navigate(['/geo-ejemplo']);

  return false;
};
