import {
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "crypto";

type StatePayload = {
  clerkId: string;
  nonce: string;
  expiresAt: number;
};

function getSecret() {
  const secret = process.env.GITHUB_STATE_SECRET;

  if (!secret) {
    throw new Error(
      "GITHUB_STATE_SECRET is missing."
    );
  }

  return secret;
}

export function createGithubState(
  clerkId: string
) {
  const payload: StatePayload = {
    clerkId,
    nonce: randomBytes(32).toString("hex"),
    expiresAt: Date.now() + 10 * 60 * 1000,
  };

  const encoded = Buffer.from(
    JSON.stringify(payload)
  ).toString("base64url");

  const signature = createHmac(
    "sha256",
    getSecret()
  )
    .update(encoded)
    .digest("base64url");

  return `${encoded}.${signature}`;
}

export function verifyGithubState(
  state: string,
  expectedClerkId: string
): boolean {
  try {
    const [encoded, suppliedSignature] =
      state.split(".");

    if (!encoded || !suppliedSignature) {
      return false;
    }

    const expectedSignature = createHmac(
      "sha256",
      getSecret()
    )
      .update(encoded)
      .digest("base64url");

    const supplied = Buffer.from(
      suppliedSignature
    );

    const expected = Buffer.from(
      expectedSignature
    );

    if (
      supplied.length !== expected.length ||
      !timingSafeEqual(supplied, expected)
    ) {
      return false;
    }

    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString()
    ) as StatePayload;

    return (
      payload.clerkId === expectedClerkId &&
      payload.expiresAt > Date.now() &&
      typeof payload.nonce === "string"
    );
  } catch {
    return false;
  }
}