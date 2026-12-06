import { z } from 'zod';
import { S3_OBJECT_CREATED_EVENT_PREFIX } from '../constants/case-documents';

const s3NotificationSchema = z.object({
  Records: z.array(
    z.object({
      eventName: z.string(),
      s3: z.object({
        bucket: z.object({ name: z.string() }),
        object: z.object({ key: z.string() }),
      }),
    }),
  ),
});

const decodeKey = (key: string): string | null => {
  try {
    return decodeURIComponent(key.replace(/\+/g, ' '));
  } catch {
    return null;
  }
};

const parseJson = (body: string): unknown => {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
};

export const createdObjectKeys = (body: string, bucket: string): string[] => {
  const parsed = s3NotificationSchema.safeParse(parseJson(body));
  if (!parsed.success) {
    return [];
  }
  return parsed.data.Records.filter(
    (record) =>
      record.eventName.startsWith(S3_OBJECT_CREATED_EVENT_PREFIX) &&
      record.s3.bucket.name === bucket,
  ).flatMap((record) => {
    const key = decodeKey(record.s3.object.key);
    return key === null ? [] : [key];
  });
};
