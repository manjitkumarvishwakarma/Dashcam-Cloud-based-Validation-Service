import { createVerify } from 'crypto';

export function spkiDerToPem(spkiDer: Buffer): string {
  const b64 = spkiDer.toString('base64');
  const lines = b64.match(/.{1,64}/g)?.join('\n') ?? b64;
  return `-----BEGIN PUBLIC KEY-----\n${lines}\n-----END PUBLIC KEY-----\n`;
}

// Android Keystore uses "SHA256withECDSA" => verify with "SHA256"
export function verifyEcdsaSha256(preimage: Buffer, signatureDer: Buffer, publicKeySpkiDer: Buffer): boolean {
  const pem = spkiDerToPem(publicKeySpkiDer);
  const v = createVerify('SHA256');
  v.update(preimage);
  v.end();
  return v.verify(pem, signatureDer);
}