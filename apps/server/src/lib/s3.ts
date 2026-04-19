import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Buffer } from "node:buffer";

const region = process.env.AWS_REGION ?? "us-east-1";

const client = new S3Client({
  region,
  credentials:
    process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
      ? {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        }
      : undefined,
});

function getBucket() {
  const bucket = process.env.S3_BUCKET;
  if (!bucket) {
    throw new Error("S3_BUCKET is required");
  }
  return bucket;
}

export async function uploadToS3({
  key,
  body,
  contentType,
}: {
  key: string;
  body: Blob | Buffer | Uint8Array | string;
  contentType: string;
}) {
  await client.send(
    new PutObjectCommand({
      Bucket: getBucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );

  return key;
}

export async function downloadFromS3(key: string) {
  const response = await client.send(
    new GetObjectCommand({
      Bucket: getBucket(),
      Key: key,
    }),
  );

  if (!response.Body) {
    throw new Error(`S3 object has no body: ${key}`);
  }

  if ("transformToByteArray" in response.Body) {
    return Buffer.from(await response.Body.transformToByteArray());
  }

  const arrayBuffer = await new Response(response.Body as BodyInit).arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function getPresignedUrl(key: string, expiresIn = 60 * 60) {
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: getBucket(),
      Key: key,
    }),
    { expiresIn },
  );
}
