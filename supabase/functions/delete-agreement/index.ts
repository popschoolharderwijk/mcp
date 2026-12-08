// Delete a lesson agreement. Unlinks Stripe billing first; only then deletes the DB row.
import { handleDeleteAgreementRequest } from './handler.ts';

Deno.serve((req) => handleDeleteAgreementRequest(req));
