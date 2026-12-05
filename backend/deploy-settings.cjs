const readAllowedOrigins = () => {
  const raw = process.env.ALLOWED_ORIGINS;
  if (!raw) {
    throw new Error('Missing environment variable: ALLOWED_ORIGINS');
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

module.exports = {
  allowedOrigins: readAllowedOrigins,
};
