export function isValidUsername(value: string): boolean {
  return /^[a-zA-Z0-9_.]{3,30}$/.test(value.trim());
}
