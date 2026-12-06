import { PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  SIGNED_REQUEST_HEADERS,
  UPLOAD_ENCRYPTION,
  UPLOAD_HEADER_NAMES,
} from '../../constants/document-uploads';

export interface UploadSignRequest {
  key: string;
  contentType: string;
  sizeBytes: number;
  expiresInSeconds: number;
}

export interface SignedUpload {
  url: string;
  headers: Record<string, string>;
}

export interface UploadUrlSigner {
  sign: (request: UploadSignRequest) => Promise<SignedUpload>;
}

export interface S3UploadUrlSignerOptions {
  client: S3Client;
  bucket: string;
  kmsKeyArn: string;
}

const MUST_BE_SENT_HEADERS = new Set([
  UPLOAD_HEADER_NAMES.encryption,
  UPLOAD_HEADER_NAMES.kmsKeyId,
]);

export const createS3UploadUrlSigner = ({
  client,
  bucket,
  kmsKeyArn,
}: S3UploadUrlSignerOptions): UploadUrlSigner => ({
  sign: async ({ key, contentType, sizeBytes, expiresInSeconds }) => {
    const url = await getSignedUrl(
      client,
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: sizeBytes,
        ServerSideEncryption: UPLOAD_ENCRYPTION,
        SSEKMSKeyId: kmsKeyArn,
      }),
      {
        expiresIn: expiresInSeconds,
        signableHeaders: new Set(SIGNED_REQUEST_HEADERS),
        unhoistableHeaders: MUST_BE_SENT_HEADERS,
      },
    );
    return {
      url,
      headers: {
        [UPLOAD_HEADER_NAMES.contentType]: contentType,
        [UPLOAD_HEADER_NAMES.encryption]: UPLOAD_ENCRYPTION,
        [UPLOAD_HEADER_NAMES.kmsKeyId]: kmsKeyArn,
      },
    };
  },
});
