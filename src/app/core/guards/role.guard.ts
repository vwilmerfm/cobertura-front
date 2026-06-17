import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const roleGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const expectedRoles = (route.data['roles'] as number[]) || [];
  const currentUser = authService.currentUser();

  const url = state.url;

  if (currentUser && expectedRoles.includes(currentUser.id_rol)) {
    return true;
  }

  const isImportacion = url.includes('/importacion');
  const isDashboard = url.includes('/dashboard');

  if (currentUser?.id_rol === 37) {
    if (isImportacion)
      return true;

    return router.createUrlTree(['/importacion']);
  }

  if (isDashboard)
    return true;

  return router.createUrlTree(['/dashboard']);
};
