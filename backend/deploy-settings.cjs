const parseList = (raw) =>
  raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

module.exports = {
  allowedOrigins: async ({ resolveVariable }) =>
    parseList(await resolveVariable('self:custom.infra.allowedOrigins')),
};
