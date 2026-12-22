// Approve a lesson signup request (staff only).
// - Creates auth user + profile + student record (if no user exists yet for the email)
// - When the request names a scheduled class with a free seat: insert the agreement on that class
// - Otherwise: leave the request for waitlist / AgreementWizard (fromRequest=<id>)
// Marks the request as agreement_created and links created_agreement_id when seated.

import { handleApproveSignupRequest } from './handler.ts';

Deno.serve(handleApproveSignupRequest);
