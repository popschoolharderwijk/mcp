// Edge Function to create user accounts
// Only admins and site_admins can create users
// Admins cannot assign site_admin roles
// Site_admins can assign any role

import { serveAuthenticatedJsonRequest } from '../_shared/http/httpServe.ts';
import { processCreateUserRequest } from '../_shared/users/createUserHandlers.ts';

serveAuthenticatedJsonRequest(processCreateUserRequest);
