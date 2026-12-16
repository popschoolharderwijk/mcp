interface DevUser {
	email: string;
	firstName: string;
	description?: string;
}

export const DEV_TEACHERS: DevUser[] = [
	{ email: 'teacher-alice@test.nl', firstName: 'Alice', description: 'Gitaar, drums, zang' },
	{ email: 'teacher-bob@test.nl', firstName: 'Bob', description: 'Bas, keyboard' },
	{ email: 'teacher-charlie@test.nl', firstName: 'Charlotte', description: 'Saxofoon' },
	{ email: 'teacher-diana@test.nl', firstName: 'Diana', description: 'DJ / Beats' },
	{ email: 'teacher-eve@test.nl', firstName: 'Eva', description: 'Bandcoaching' },
	{ email: 'teacher-frank@test.nl', firstName: 'Frank', description: 'Gitaar' },
	{ email: 'teacher-grace@test.nl', firstName: 'Grace', description: 'Drums' },
	{ email: 'teacher-henry@test.nl', firstName: 'Hendrik', description: 'Zang' },
	{ email: 'teacher-iris@test.nl', firstName: 'Iris', description: 'Bas' },
	{ email: 'teacher-jack@test.nl', firstName: 'Jacques', description: 'Geen lestype' },
];

export const DEV_STUDENTS: DevUser[] = [
	{ email: 'student-001@test.nl', firstName: 'Lucas', description: 'Bandcoaching' },
	{ email: 'student-009@test.nl', firstName: 'Luuk', description: 'Gitaarles' },
	{ email: 'student-015@test.nl', firstName: 'Mees', description: 'Drumles' },
	{ email: 'student-013@test.nl', firstName: 'Sam', description: 'Gitaarles, Drumles' },
	{ email: 'student-021@test.nl', firstName: 'Gijs', description: 'Basles, Drumles' },
	{ email: 'student-027@test.nl', firstName: 'Boaz', description: 'Keyboardles, Drumles' },
	{ email: 'student-033@test.nl', firstName: 'Emma', description: 'Saxofoonles, Zangles' },
	{ email: 'student-045@test.nl', firstName: 'Ivy', description: 'DJ / Beats, Basles' },
	{ email: 'student-061@test.nl', firstName: 'Otto', description: 'Proefles Gitaarles' },
	{ email: 'student-062@test.nl', firstName: 'Pip', description: 'Proefles Bandcoaching' },
	{ email: 'student-063@test.nl', firstName: 'Niels', description: 'Stripe catch-up (midden maand, verleden)' },
	{ email: 'student-064@test.nl', firstName: 'Fleur', description: 'Stripe first_month (midden maand, toekomst)' },
];

export const DEV_USERS: DevUser[] = [
	{ email: 'user-001@test.nl', firstName: 'Koen' },
	{ email: 'user-002@test.nl', firstName: 'Rik' },
	{ email: 'user-003@test.nl', firstName: 'Tim' },
];

export const DEV_ROLES: DevUser[] = [
	{ email: 'site-admin@test.nl', firstName: 'Jan-Willem', description: 'Site Admin' },
	{ email: 'admin-one@test.nl', firstName: 'Sophie', description: 'Admin' },
	{ email: 'staff-one@test.nl', firstName: 'Lisa', description: 'Medewerker' },
];

function getAllDevLoginEmails(): string[] {
	return [...DEV_ROLES, ...DEV_TEACHERS, ...DEV_STUDENTS, ...DEV_USERS].map((user) => user.email);
}

export function resolveStoredDevLoginValue(storedDevUser: string | null): string {
	const allDevEmails = getAllDevLoginEmails();
	if (storedDevUser && allDevEmails.includes(storedDevUser)) {
		return storedDevUser;
	}
	return DEV_ROLES[0]?.email ?? 'site-admin@test.nl';
}

export function persistDevLoginSelection(selectedValue: string): void {
	localStorage.setItem('dev-login-selected-dev-user', selectedValue);
}

export function resolveDevLoginEmail(value: string): string | null {
	return getAllDevLoginEmails().includes(value) ? value : null;
}

export function getDevLoginErrorMessage(errorMessage: string, email: string): string {
	if (errorMessage.includes('Invalid login credentials')) {
		return `Inloggen mislukt voor ${email}. Controleer VITE_DEV_LOGIN_PASSWORD.`;
	}
	return `${errorMessage} (email: ${email})`;
}
