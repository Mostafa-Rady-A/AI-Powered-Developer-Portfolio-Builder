export function getPort(): number {
  return Number(process.env.PORT || 3000);
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}
