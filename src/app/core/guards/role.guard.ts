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

  router.navigate(['/dashboard']);

  return false;
};
