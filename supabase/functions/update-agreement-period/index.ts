// Update lesson agreement period dates. With a Stripe schedule: update Stripe first,
// then persist end_date. Without a schedule: persist start_date + end_date only.
import { handleUpdateAgreementPeriodRequest } from './handler.ts';

Deno.serve((req) => handleUpdateAgreementPeriodRequest(req));
