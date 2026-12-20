import { HttpErrorResponse } from '@angular/common/http';
import { FormGroup } from '@angular/forms';
import { ApiError } from '../models/user.model';

/**
 * Extracts a human-readable error message from an HttpErrorResponse and attaches
 * any field-level server errors (`errors: [{ field, message }]`) onto matching form controls.
 */
export function applyServerErrors(form: FormGroup, err: HttpErrorResponse): string {
  const body = err.error as ApiError | null;
  if (body?.errors?.length) {
    for (const item of body.errors) {
      const control = form.get(item.field);
      if (control) {
        control.setErrors({ server: item.message });
        control.markAsTouched();
      }
    }
  }
  if (body?.message) return body.message;
  if (err.status === 0) return 'Cannot reach the backend server. Make sure it is running on port 3000.';
  return 'Something went wrong. Please try again.';
}
