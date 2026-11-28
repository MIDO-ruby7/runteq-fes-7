import { describe, expect, it } from "vitest";
import { signR2Request } from "./storage";

describe("R2 signing", () => {
  it("signs a put with SigV4 and does not send the secret", () => {
    const signed = signR2Request({
      method: "PUT",
      account: "abc",
      bucket: "runteq-fes-media",
      key: "shots/a.png",
      accessKey: "access",
      secret: "secret",
      body: Buffer.from("hello"),
      contentType: "image/png",
      now: new Date("2026-11-28T00:00:00.000Z"),
    });
    expect(signed.url).toBe("https://abc.r2.cloudflarestorage.com/runteq-fes-media/shots/a.png");
    expect(signed.headers.Authorization).toBe(
      "AWS4-HMAC-SHA256 Credential=access/20261128/auto/s3/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=549b0146ff8ef59ec6282f3ebfbc271d0130cff17412e7304861ccc7e028d486",
    );
    expect(signed.headers.Authorization).not.toContain("secret");
  });
});
