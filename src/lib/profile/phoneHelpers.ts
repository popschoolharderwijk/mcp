/** Dutch mobile/landline style: exactly 10 digits after stripping spaces. */
export function isValidNlPhone(phone: string): boolean {
	return /^[0-9]{10}$/.test(phone.replace(/\s/g, ''));
}
