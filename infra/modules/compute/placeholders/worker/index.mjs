const ERROR_MESSAGE = 'report-worker package has not been deployed';

export const handler = async () => {
  throw new Error(ERROR_MESSAGE);
};
